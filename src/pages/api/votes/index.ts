import { NextApiRequest, NextApiResponse } from 'next';
import { productStorage } from '@/utils/productStorageV2';
import { getSessionFromRequest } from '@/lib/session';
import { db } from '@/lib/db';
import { isRateLimited, getClientIp } from '@/lib/rateLimit';
import { recordGuildContribution } from '@/lib/guild';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') {
      const { productId, userId } = req.query;

      if (productId) {
        const votes = await productStorage.getProductVotes(parseInt(productId as string));
        const voteCount = await productStorage.getProductVoteCount(parseInt(productId as string));

        return res.status(200).json({
          votes,
          count: votes.length,
          total: voteCount
        });
      }

      if (userId) {
        const votes = await productStorage.getUserVotes(parseInt(userId as string));
        return res.status(200).json(votes);
      }

      // Return all votes if no specific filter provided
      const allVotes = await productStorage.getAllVotes();
      return res.status(200).json(allVotes);
    }

    if (req.method === 'POST') {
      const session = await getSessionFromRequest(req);
      if (!session) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      // Rate limit voting (20 votes per hour)
      const rateKey = `votes:${session.userId}:${getClientIp(req)}`;
      if (isRateLimited(rateKey, 20, 60 * 60 * 1000)) {
        return res.status(429).json({ error: 'Too many votes. Please try again later.' });
      }

      const { productId, colorOptionId } = req.body;

      if (!productId) {
        return res.status(400).json({ error: 'Valid productId is required' });
      }

      // Check if user has already voted today
      const hasVoted = await productStorage.hasUserVotedToday(session.userId, productId);
      if (hasVoted) {
        return res.status(400).json({ error: 'User has already voted today' });
      }

      const config = await db.getVotingConfig();
      const configuredValue = Number(config.tierMultipliers?.[session.tier] || 1);
      const value = Number.isFinite(configuredValue) && configuredValue > 0
        ? Math.min(configuredValue, 4)
        : 1;

      const colorId = colorOptionId === undefined ? null : Number(colorOptionId);
      if (colorId !== null) {
        if (!Number.isInteger(colorId) || colorId <= 0) {
          return res.status(400).json({ error: 'Invalid color option' });
        }
        const colors = await db.getProductColors(Number(productId));
        if (!colors.some((color) => Number(color.id) === colorId)) {
          return res.status(400).json({ error: 'Color option does not belong to this product' });
        }
      }

      const vote = await productStorage.createVote({
        productId,
        userId: session.userId,
        tier: session.tier,
        value
      });
      await db.createLaunchFunnelEvent({
        userId: session.userId,
        productId: Number(productId),
        eventType: 'vote',
        metadata: { voteWeight: value },
      });

      if (colorId !== null) {
        await db.castProductColorVote({
          productId: Number(productId),
          userId: session.userId,
          colorOptionId: colorId,
          voteWeight: value,
        });
      }
      await recordGuildContribution({
        userId: session.userId,
        type: 'product_participation',
        points: 5,
        sourceType: 'vote',
        sourceId: `${productId}:${vote.id || new Date().toISOString().slice(0, 10)}`,
      });
      return res.status(201).json(vote);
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

      await productStorage.deleteVote(productId, session.userId);
      return res.status(200).json({ message: 'Vote deleted successfully' });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error: unknown) {
    console.error('Votes API error:', error);
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'Internal server error'
    });
  }
}
