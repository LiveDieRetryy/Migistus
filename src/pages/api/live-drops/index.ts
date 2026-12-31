import type { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') {
      const liveDrops = await db.getAllLiveDrops();
      const stats = await db.getLiveDropStats();
      
      return res.status(200).json({
        liveDrops,
        stats
      });
    }

    if (req.method === 'POST') {
      const session = await requireAdmin(req, res);
      if (!session) return;

      const { productId, pledgeGoal, startTime, duration } = req.body;
      const parsedProductId = Number(productId);
      const parsedPledgeGoal = Number(pledgeGoal || 0);
      const durationHours = Number(duration || 24);
      const startDate = new Date(startTime);
      
      if (
        !Number.isInteger(parsedProductId) ||
        !startTime ||
        Number.isNaN(startDate.getTime()) ||
        !Number.isFinite(parsedPledgeGoal) ||
        parsedPledgeGoal < 0 ||
        !Number.isInteger(durationHours) ||
        durationHours <= 0 ||
        durationHours > 720
      ) {
        return res.status(400).json({ error: 'Invalid live drop fields' });
      }

      const product = await db.getProduct(parsedProductId);
      if (!product) return res.status(404).json({ error: 'Product not found' });

      const newLiveDrop = await db.createLiveDrop({
        productId: parsedProductId,
        productName: String(product.name),
        pledgeGoal: parsedPledgeGoal,
        startTime: startDate.toISOString(),
        durationHours
      });
      
      return res.status(201).json(newLiveDrop);
    }

    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  } catch (error) {
    console.error('Error in live-drops API:', error);
    res.status(500).json({ error: 'Failed to process request' });
  }
}
