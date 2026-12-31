import { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/session';

interface ChatReport {
  id: number;
  reporter_id: number;
  reporter_name: string;
  reported_user_id: number;
  reported_user_name: string;
  message_id: number;
  message_content: string;
  product_id: number;
  reason: string;
  description?: string;
  status: 'pending' | 'reviewed' | 'resolved' | 'dismissed';
  created_at: string;
  reviewed_at?: string;
  reviewed_by?: number;
  action?: string;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'POST') {
    try {
      const session = await requireAdmin(req, res);
      if (!session) return;

      const { reportId, action, actionNote } = req.body;

      if (!reportId || !action) {
        return res.status(400).json({ error: 'Missing required fields: reportId, action' });
      }

      if (!['resolve', 'dismiss'].includes(action)) {
        return res.status(400).json({ error: 'Invalid action. Must be "resolve" or "dismiss"' });
      }

      // Update report in database
      const report = await db.updateReport(reportId, {
        status: action === 'resolve' ? 'resolved' : 'dismissed',
        reviewedBy: session.userId,
        actionTaken: actionNote || action
      });

      if (!report) {
        return res.status(404).json({ error: 'Report not found' });
      }

      // Log the moderation action
      await db.createModerationLog({
        type: 'report_action',
        action,
        reportId,
        moderatorId: session.userId,
        reportedUserId: report.reported_user_id
      });

      return res.status(200).json({
        success: true,
        message: `Report ${action === 'resolve' ? 'resolved' : 'dismissed'} successfully`,
        report
      });
    } catch (error) {
      console.error('Error processing report action:', error);
      return res.status(500).json({ error: 'Failed to process report action' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
