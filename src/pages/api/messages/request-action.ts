import { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { getSessionFromRequest } from '@/lib/session';
import { canActOnMessageRequest } from '@/lib/authorization';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const session = await getSessionFromRequest(req);

    if (!session) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const userId = session.userId;
    const { conversationId, action } = req.body;

    if (!conversationId) {
      return res.status(400).json({ error: 'Conversation ID required' });
    }

    if (!action || !['accept', 'ignore'].includes(action)) {
      return res.status(400).json({ error: 'Action must be "accept" or "ignore"' });
    }

    const conversation = await sql`
      SELECT user1_id, user2_id, initiated_by, status FROM conversations
      WHERE id = ${conversationId} 
    `;

    const current = conversation.rows[0];
    if (
      !current ||
      !canActOnMessageRequest(
        userId,
        [Number(current.user1_id), Number(current.user2_id)],
        current.initiated_by === null ? null : Number(current.initiated_by),
        String(current.status)
      )
    ) {
      return res.status(404).json({ error: 'Pending conversation not found' });
    }

    // Update status
    const newStatus = action === 'accept' ? 'accepted' : 'ignored';
    await sql`
      UPDATE conversations 
      SET status = ${newStatus}
      WHERE id = ${conversationId}
        AND initiated_by != ${userId}
        AND status = 'pending'
      RETURNING id
    `;

    console.log(`[message-request] User ${userId} ${action}ed conversation ${conversationId}`);

    return res.status(200).json({ 
      success: true, 
      message: `Message request ${action}ed`,
      status: newStatus
    });
  } catch (error) {
    console.error('Error updating message request:', error);
    return res.status(500).json({ error: 'Failed to update message request' });
  }
}
