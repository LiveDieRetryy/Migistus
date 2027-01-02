import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { db } from '@/lib/db';
import { recordBackgroundJob } from '@/lib/backgroundJobs';
import { safeSecretEqual } from '@/lib/security';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!safeSecretEqual(req.headers.authorization, `Bearer ${process.env.CRON_SECRET || ''}`)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const outcome = await recordBackgroundJob('guild_event_reminders', async () => {
      const upcoming = await sql`
        UPDATE guild_event_rsvps r
        SET reminder_sent_at = CURRENT_TIMESTAMP
        FROM guild_events e
        WHERE r.event_id = e.id
          AND r.status = 'going'
          AND r.reminder_sent_at IS NULL
          AND e.status = 'published'
          AND e.starts_at BETWEEN CURRENT_TIMESTAMP AND CURRENT_TIMESTAMP + INTERVAL '24 hours'
        RETURNING r.id, r.user_id, e.id AS event_id, e.title, e.starts_at, e.location_url
      `;
      for (const event of upcoming.rows) {
        await db.createNotification({
          userId: Number(event.user_id),
          type: 'system_update',
          title: `Guild event starts soon: ${event.title}`,
          message: `Your gathering starts ${new Date(event.starts_at).toLocaleString()}.`,
          actionUrl: `/community/events?event=${event.event_id}`,
          actionText: 'View event',
          metadata: { eventId: event.event_id, locationUrl: event.location_url },
          priority: 'normal',
        });
      }
      return { processed: upcoming.rows.length, metadata: { remindersSent: upcoming.rows.length } };
    });
    return res.status(200).json({ processed: outcome.processed || 0 });
  } catch (error) {
    console.error('Guild event reminder failed:', error);
    return res.status(500).json({ error: 'Guild event reminders failed' });
  }
}
