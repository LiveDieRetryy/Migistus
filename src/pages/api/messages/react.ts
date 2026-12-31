// pages/api/messages/react.ts
import { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@vercel/postgres';
import { getSessionFromRequest } from '@/lib/session';
import { toggleMessageReaction } from '@/lib/authorization';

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
    const { messageId, emoji } = req.body;

    if (!messageId || !emoji) {
      return res.status(400).json({ error: 'Message ID and emoji required' });
    }

    const client = createClient();
    await client.connect();
    await client.query('BEGIN');

    try {
      const message = await client.query(
        `SELECT dm.reactions
         FROM direct_messages dm
         JOIN conversations c ON c.id = dm.conversation_id
         WHERE dm.id = $1
           AND (c.user1_id = $2 OR c.user2_id = $2)
         FOR UPDATE`,
        [messageId, userId]
      );

      if (message.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Message not found' });
      }

      let storedReactions = message.rows[0].reactions || [];
      if (typeof storedReactions === 'string') {
        try {
          storedReactions = JSON.parse(storedReactions);
        } catch {
          storedReactions = [];
        }
      }
      const reactions = toggleMessageReaction(storedReactions, userId, String(emoji));

      await client.query(
        'UPDATE direct_messages SET reactions = $1 WHERE id = $2',
        [JSON.stringify(reactions), messageId]
      );
      await client.query('COMMIT');

      console.log(`[react] User ${userId} reacted to message ${messageId} with ${emoji}`);

      return res.status(200).json({
        success: true,
        reactions: reactions
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      await client.end();
    }
  } catch (error) {
    console.error('Error updating reaction:', error);
    return res.status(500).json({ error: 'Failed to update reaction' });
  }
}
