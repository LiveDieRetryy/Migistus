import type { NextApiRequest, NextApiResponse } from 'next';
import { productStorage } from '@/utils/productStorageV2';
import { requireAdmin } from '@/lib/session';
import { sql } from '@vercel/postgres';
import { db } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  try {
    const session = await requireAdmin(req, res);
    if (!session) return;

    const { productId, status } = req.body;
    
    if (!productId || !status) {
      return res.status(400).json({ error: 'Missing productId or status' });
    }

    const updatedProduct = await productStorage.updateProduct(parseInt(productId), {
      status,
      updatedAt: new Date().toISOString()
    });
    if (['active', 'community-drops', 'coming-soon'].includes(String(status))) {
      const product = await sql`
        SELECT p.name, p.slug, sp.id AS supplier_profile_id
        FROM products p
        JOIN supplier_profiles sp ON sp.user_id = p.supplier_id
        WHERE p.id = ${Number(productId)}
        LIMIT 1
      `;
      if (product.rows[0]) {
        const followers = await sql`
          SELECT sf.user_id
          FROM supplier_follows sf
          LEFT JOIN notification_preferences np ON np.user_id = sf.user_id
          WHERE sf.supplier_profile_id = ${product.rows[0].supplier_profile_id}
            AND sf.notify_launches = true
            AND COALESCE(np.notify_on_supplier_updates, true) = true
        `;
        for (const follower of followers.rows) {
          await db.createNotification({
            userId: Number(follower.user_id),
            type: 'product_launch',
            title: `${product.rows[0].name} entered ${status}`,
            message: 'A supplier you follow published a product update.',
            actionUrl: `/products/${product.rows[0].slug || productId}`,
            actionText: 'View product',
            metadata: { productId: Number(productId), supplierProfileId: product.rows[0].supplier_profile_id },
            priority: 'normal',
          });
        }
      }
    }
    
    res.status(200).json({ success: true, product: updatedProduct });
  } catch (error) {
    console.error('Error updating product status:', error);
    res.status(500).json({ error: 'Failed to update product status' });
  }
}
