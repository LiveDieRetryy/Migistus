import type { NextApiRequest, NextApiResponse } from 'next';
import { notificationStorage } from '@/utils/notificationStorage';
import { getSessionFromRequest } from '@/lib/session';
import { sql } from '@vercel/postgres';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  try {
    // Authenticate user
    const session = await getSessionFromRequest(req);
    if (!session || !session.userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const userId = session.userId;

    if (req.method === 'GET') {
      // GET /api/notifications/preferences - Get user's notification preferences
      const preferences = await notificationStorage.getNotificationPreferences(userId);
      return res.status(200).json(preferences);
    }

    if (req.method === 'PUT') {
      // PUT /api/notifications/preferences - Update notification preferences
      const {
        email_enabled,
        push_enabled,
        product_launches,
        product_votes,
        product_comments,
        new_followers,
        direct_messages,
        order_updates,
        system_announcements,
        marketing_emails,
        digest_frequency,
        quiet_hours_start,
        quiet_hours_end
      } = req.body;

      // Validate boolean values
      const booleanFields = [
        'email_enabled',
        'push_enabled',
        'product_launches',
        'product_votes',
        'product_comments',
        'new_followers',
        'direct_messages',
        'order_updates',
        'system_announcements',
        'marketing_emails',
        'notify_on_guild_rank',
        'notify_on_supplier_updates',
        'notify_on_profile_questions',
        'notify_on_community_events'
      ];

      const updates: any = {};
      for (const field of booleanFields) {
        if (req.body[field] !== undefined) {
          if (typeof req.body[field] !== 'boolean') {
            return res.status(400).json({
              error: `Invalid value for ${field}: must be a boolean`
            });
          }
          if (digest_frequency !== undefined) {
            if (!['realtime', 'daily', 'weekly'].includes(digest_frequency)) {
              return res.status(400).json({ error: 'Invalid digest frequency' });
            }
            updates.digest_frequency = digest_frequency;
          }
          const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
          for (const [key, value] of [
            ['quiet_hours_start', quiet_hours_start],
            ['quiet_hours_end', quiet_hours_end],
          ] as const) {
            if (value !== undefined) {
              if (!timePattern.test(value)) return res.status(400).json({ error: `${key} must use HH:MM` });
              updates[key] = value;
            }
          }
          updates[field] = req.body[field];
        }
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({
          error: 'No valid preference fields provided'
        });
      }

      const preferences = await notificationStorage.updateNotificationPreferences(
        userId,
        {
          emailEnabled: updates.email_enabled,
          pushEnabled: updates.push_enabled,
          notifyOnVotes: updates.product_votes,
          notifyOnComments: updates.product_comments,
          notifyOnFollows: updates.new_followers,
          notifyOnMessages: updates.direct_messages,
          notifyOnProductUpdates: updates.product_launches,
          notifyOnOrders: updates.order_updates,
          digestFrequency: updates.digest_frequency,
          quietHoursStart: updates.quiet_hours_start,
          quietHoursEnd: updates.quiet_hours_end,
        }
      );
      const profilePreferenceFields = [
        'notify_on_guild_rank',
        'notify_on_supplier_updates',
        'notify_on_profile_questions',
        'notify_on_community_events',
      ];
      for (const field of profilePreferenceFields) {
        if (typeof updates[field] === 'boolean') {
          await sql.query(
            `UPDATE notification_preferences SET ${field} = $1, updated_at = CURRENT_TIMESTAMP WHERE user_id = $2`,
            [updates[field], userId]
          );
        }
      }

      return res.status(200).json(preferences);
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('Notification preferences API error:', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}
