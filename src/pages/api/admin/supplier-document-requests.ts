import { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session) return;

  if (req.method === 'POST') {
    const applicationId = Number(req.body.applicationId);
    const title = String(req.body.title || '').trim();
    const description = String(req.body.description || '').trim();
    if (!Number.isInteger(applicationId) || !title) {
      return res.status(400).json({ error: 'Application and document title are required' });
    }
    const application = await db.getSupplierApplication(applicationId);
    if (!application?.user_id) {
      return res.status(404).json({ error: 'Supplier application account not found' });
    }
    const request = await db.createSupplierDocumentRequest({
      applicationId,
      supplierUserId: Number(application.user_id),
      requestedBy: session.userId,
      title: title.slice(0, 255),
      description: description.slice(0, 2000),
      dueAt: req.body.dueAt,
    });
    await db.createNotification({
      userId: Number(application.user_id),
      type: 'system_update',
      title: 'MIGISTUS requested a document',
      message: `${title}: ${description || 'Please upload the requested document.'}`,
      actionUrl: '/supplier-dashboard',
      actionText: 'Upload document',
      metadata: { requestId: request.id },
      priority: 'high',
    });
    await db.sendStaffDirectMessage({
      senderId: session.userId,
      recipientId: Number(application.user_id),
      content: `Document request: ${title}\n\n${description || 'Please upload the requested document from your supplier dashboard.'}`,
    });
    return res.status(201).json({ request });
  }

  res.setHeader('Allow', ['POST']);
  return res.status(405).json({ error: 'Method not allowed' });
}
