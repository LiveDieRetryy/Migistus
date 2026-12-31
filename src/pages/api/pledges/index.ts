// pages/api/pledges/index.ts
import type { NextApiRequest, NextApiResponse } from "next";
import { productStorage } from '@/utils/productStorageV2';
import { getSessionFromRequest } from '@/lib/session';
import { sql } from '@vercel/postgres';
import { CapacityError } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') {
      const { productId, userId } = req.query;

      if (productId) {
        const pledges = await productStorage.getProductPledges(parseInt(productId as string));
        const pledgeCount = await productStorage.getProductPledgeCount(parseInt(productId as string));
        
        return res.status(200).json({
          pledges,
          count: pledges.length,
          total: pledgeCount
        });
      }

      if (userId) {
        const session = await getSessionFromRequest(req);
        if (!session || session.userId !== parseInt(userId as string)) {
          return res.status(403).json({ error: 'Forbidden' });
        }
        const pledges = await productStorage.getUserPledges(parseInt(userId as string));
        return res.status(200).json({ pledges });
      }

      const result = await sql`
        SELECT * FROM pledges ORDER BY id DESC
      `;
      return res.status(200).json({ pledges: result.rows });
    }

    if (req.method === 'POST') {
      const session = await getSessionFromRequest(req);
      if (!session) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const { productId, quantity } = req.body;

      if (!productId || !Number.isInteger(quantity) || quantity <= 0) {
        return res.status(400).json({ error: 'Valid productId and quantity are required' });
      }

      const pledge = await productStorage.createPledge({
        productId,
        userId: session.userId,
        quantity
      });
      const { db } = await import('@/lib/db');
      await db.createLaunchFunnelEvent({
        userId: session.userId,
        productId: Number(productId),
        eventType: 'pledge',
        metadata: { quantity },
      });
      return res.status(201).json(pledge);
    }

    if (req.method === 'PUT') {
      const session = await getSessionFromRequest(req);
      if (!session) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const { productId, quantity } = req.body;

      if (!productId || !Number.isInteger(quantity) || quantity <= 0) {
        return res.status(400).json({ error: 'Valid productId and quantity are required' });
      }

      const pledge = await productStorage.updatePledge(productId, session.userId, quantity);
      return res.status(200).json(pledge);
    }

    if (req.method === 'DELETE') {
      const session = await getSessionFromRequest(req);
      if (!session) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const { productId } = req.body;

      if (!productId) {
        return res.status(400).json({ error: 'productId is required' });
      }

      await productStorage.deletePledge(productId, session.userId);
      return res.status(200).json({ message: 'Pledge deleted successfully' });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error: unknown) {
    console.error('Pledges API error:', error);
    if (error instanceof CapacityError) {
      return res.status(409).json({ error: error.message, code: 'CAPACITY_REACHED' });
    }
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'Internal server error',
      pledges: []
    });
  }
}
