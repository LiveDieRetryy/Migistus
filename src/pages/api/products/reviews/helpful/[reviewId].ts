import { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { reviewId } = req.query;
  const numericReviewId = parseInt(reviewId as string, 10);

  if (isNaN(numericReviewId)) {
    return res.status(400).json({ error: 'Invalid review ID' });
  }

  if (req.method === 'POST') {
    const session = await getSessionFromRequest(req);
    if (!session) return res.status(401).json({ error: 'Unauthorized' });

    const { helpful } = req.body;
    if (typeof helpful !== 'boolean') {
      return res.status(400).json({ error: 'helpful must be a boolean' });
    }

    try {
      const updatedReview = await db.updateReviewHelpful(
        numericReviewId,
        session.userId,
        helpful
      );
      
      if (!updatedReview) {
        return res.status(404).json({ error: 'Review not found' });
      }

      return res.status(200).json(updatedReview);
    } catch (error) {
      console.error('Error updating review helpful:', error);
      return res.status(500).json({ error: 'Failed to update review' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
