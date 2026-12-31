import { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session) return;

  if (req.method === 'GET') {
    try {
      // Load all supplier products for admin review
      const products = await db.getSupplierProducts();

      // Sort by submission date (newest first)
      products.sort((a: any, b: any) => {
        const dateA = new Date(a.created_at).getTime();
        const dateB = new Date(b.created_at).getTime();
        return dateB - dateA;
      });

      return res.status(200).json({ products });

    } catch (error) {
      console.error('Error fetching supplier products:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  } else {
    res.setHeader('Allow', ['GET']);
    res.status(405).json({ error: 'Method not allowed' });
  }
}
