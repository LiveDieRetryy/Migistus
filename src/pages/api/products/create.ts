import type { NextApiRequest, NextApiResponse } from 'next';
import { productStorage } from '@/utils/productStorageV2';
import { db } from '@/lib/db';
import { requireAuth } from '@/lib/session';
import { sanitizeRichText } from '@/lib/htmlSanitizer';
import { emitNotification } from '@/utils/socketEmitter';

function escapeHtml(value: unknown): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  try {
    const session = await requireAuth(req, res);
    if (!session) return;

    const productData = req.body;
    let supplierProfile = null;

    if (session.tier !== 'Admin') {
      supplierProfile = await db.getSupplierProfileByUserId(session.userId);
      if (!supplierProfile || session.tier !== 'Supplier') {
        return res.status(403).json({ error: 'Forbidden' });
      }
      productData.supplierId = supplierProfile.user_id;
      productData.status = 'pending-review';
      productData.stage = 'pending-review';
    }
    
    // Validate required fields
    if (!productData.name || !productData.description) {
      return res.status(400).json({ error: 'Missing required fields: name and description' });
    }

    productData.description = sanitizeRichText(productData.description);
    if (productData.fullDescription !== undefined) {
      productData.fullDescription = sanitizeRichText(productData.fullDescription);
    }

    // Create slug from name
    const slug = productData.name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');

    const details = {
      ...(productData.details || {}),
      supplier: supplierProfile ? {
        name: supplierProfile.company_name,
        rating: Number(supplierProfile.rating || 5),
        verified: Boolean(supplierProfile.is_verified),
        location: supplierProfile.country || supplierProfile.address || 'Supplier'
      } : {
        name: 'MIGISTUS Partners',
        rating: 5,
        verified: true,
        location: 'MIGISTUS Verified'
      },
      warranty: productData.warranty || productData.warrantyInfo || productData.details?.warranty,
      shipping: productData.shipping || productData.details?.shipping,
      returnPolicy: productData.returnPolicy || productData.details?.returnPolicy,
      faqs: productData.faqs || productData.details?.faqs || [],
    };

    const newProduct = await db.createProduct({
      ...productData,
      slug,
      supplierId: productData.supplierId || null,
      supplierName: supplierProfile?.company_name || 'MIGISTUS Partners',
      details,
      votes: 0,
      pledges: productData.pledgeCount || 0,
      goal: productData.targetAmount || 100,
      timeframe: '30 days',
      link: `https://migistus.com/products/${slug}`,
      pricingTiers: productData.pricingTiers || [],
      featured: false
    });

    if (supplierProfile) {
      const admins = (await db.getAllUsers()).filter((user: any) => user.tier === 'Admin');
      const reviewUrl = '/kingdom/supplier-products';

      for (const admin of admins) {
        const notification = await db.createNotification({
          userId: Number(admin.id),
          type: 'product_launch',
          title: 'New supplier product awaiting review',
          message: `${supplierProfile.company_name} submitted "${productData.name}".`,
          actionUrl: reviewUrl,
          actionText: 'Review product',
          metadata: {
            productId: newProduct.id,
            supplierId: supplierProfile.id,
          },
          priority: 'high',
        });

        await emitNotification(Number(admin.id), {
          id: Number(notification.id),
          type: notification.type,
          title: notification.title,
          message: notification.message,
          data: notification.metadata,
        });

        await db.queueEmail({
          recipientEmail: admin.email,
          recipientName: admin.username,
          subject: `Supplier product review required: ${productData.name}`,
          textContent: `${supplierProfile.company_name} submitted "${productData.name}" for review. Review it at ${process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || 'https://www.migistus.com'}${reviewUrl}`,
          htmlContent: `<p><strong>${escapeHtml(supplierProfile.company_name)}</strong> submitted a new product for review.</p><p><strong>${escapeHtml(productData.name)}</strong></p><p><a href="${process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || 'https://www.migistus.com'}${reviewUrl}">Review pending products</a></p>`,
          priority: 'high',
        });
      }
    }
    
    // Clear cache headers to ensure fresh data
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    
    res.status(201).json({ 
      success: true, 
      product: newProduct,
      cacheInvalidate: true // Signal to frontend to invalidate cache
    });
  } catch (error) {
    console.error('Error creating product:', error);
    res.status(500).json({ error: 'Failed to create product' });
  }
}
