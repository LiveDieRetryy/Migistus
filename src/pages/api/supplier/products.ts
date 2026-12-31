import { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { getSessionFromRequest, requireAdmin } from '@/lib/session';
import { emitNotification } from '@/utils/socketEmitter';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    const session = await getSessionFromRequest(req);
    if (!session) return res.status(401).json({ error: 'Unauthorized' });
    if (session.tier !== 'Supplier' && session.tier !== 'Admin') {
      return res.status(403).json({ error: 'Forbidden' });
    }

    try {
      const { supplierId } = req.query;
      const effectiveSupplierId = session.tier === 'Admin'
        ? Number(supplierId)
        : session.userId;

      if (!Number.isInteger(effectiveSupplierId) || effectiveSupplierId <= 0) {
        return res.status(400).json({ error: 'Supplier ID is required' });
      }

      const supplierProducts = await db.getSupplierProductSummary(effectiveSupplierId);
      const profile = await db.getSupplierProfileByUserId(effectiveSupplierId);
      const totals = supplierProducts.reduce((summary, product: any) => {
        summary.totalProducts += 1;
        summary.weightedVotes += Number(product.metrics?.weightedVotes || 0);
        summary.totalPledges += Number(product.metrics?.totalPledges || 0);
        summary.estimatedRevenue += Number(product.metrics?.estimatedRevenue || 0);
        summary.pendingReview += ['pending', 'pending-review'].includes(product.status) ? 1 : 0;
        summary.activeDrops += product.stage === 'community-drops' ? 1 : 0;
        return summary;
      }, {
        totalProducts: 0,
        weightedVotes: 0,
        totalPledges: 0,
        estimatedRevenue: 0,
        pendingReview: 0,
        activeDrops: 0,
      });

      return res.status(200).json({
        products: supplierProducts,
        totals,
        approvalStatus: profile?.is_active ? 'approved' : 'pending-review',
      });

    } catch (error) {
      console.error('Error fetching supplier products:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  } else if (req.method === 'POST') {
    const session = await requireAdmin(req, res);
    if (!session) return;
    try {
      const {
        name,
        description,
        category,
        price,
        imageUrl,
        supplierId,
        supplierName
      } = req.body;

      // Validate required fields
      if (!name || !description || !category || !price || !supplierId || !supplierName) {
        return res.status(400).json({ error: 'All required fields must be provided' });
      }

      // Create new product in database
      const newProduct = await db.createProduct({
        name,
        description,
        category,
        goal: parseFloat(price),
        image: imageUrl || '',
        supplier_id: parseInt(supplierId),
        supplierName,
        status: 'pending',
        stage: 'pending',
        created_at: new Date().toISOString()
      });

      return res.status(200).json(newProduct);

    } catch (error) {
      console.error('Error creating supplier product:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  } else if (req.method === 'PUT') {
    const session = await requireAdmin(req, res);
    if (!session) return;
    try {
      const { productId, status, votingStats, reviewNotes } = req.body;

      if (!productId || !status) {
        return res.status(400).json({ error: 'Product ID and status are required' });
      }

      // Get product from database
      const product = await db.getProduct(parseInt(productId));
      if (!product) {
        return res.status(404).json({ error: 'Product not found' });
      }

      // Update product status
      const updates: any = {
        status,
        reviewNotes: typeof reviewNotes === 'string' ? reviewNotes.trim().slice(0, 2000) : '',
        reviewedBy: session.userId,
        reviewedAt: new Date().toISOString(),
      };
      
      if (status === 'approved') {
        updates.approvedAt = new Date().toISOString();
      } else if (status === 'voting') {
        updates.stage = 'voting';
        updates.stage_entered_at = new Date().toISOString();
        updates.votingStartedAt = new Date().toISOString();
        if (votingStats) {
          updates.votingStats = votingStats;
        }
      }

      if (votingStats && status === 'voting') {
        updates.votingStats = votingStats;
      }

      const updatedProduct = await db.updateProduct(parseInt(productId), updates);

      if (product.supplier_id) {
        const statusLabel = status === 'voting' ? 'added to Voting' : status;
        const notification = await db.createNotification({
          userId: Number(product.supplier_id),
          type: 'product_launch',
          title: `Product ${statusLabel}`,
          message: `"${product.name}" was ${statusLabel}.${updates.reviewNotes ? ` Feedback: ${updates.reviewNotes}` : ''}`,
          actionUrl: '/supplier-dashboard',
          actionText: 'View product status',
          metadata: { productId: product.id, status },
          priority: status === 'rejected' ? 'high' : 'normal',
        });
        await emitNotification(Number(product.supplier_id), {
          id: Number(notification.id),
          type: notification.type,
          title: notification.title,
          message: notification.message,
          data: notification.metadata,
        });
      }

      return res.status(200).json(updatedProduct);

    } catch (error) {
      console.error('Error updating supplier product:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  } else {
    res.setHeader('Allow', ['GET', 'POST', 'PUT']);
    res.status(405).json({ error: 'Method not allowed' });
  }
}
