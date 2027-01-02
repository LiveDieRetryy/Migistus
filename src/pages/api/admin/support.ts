import { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session) return;

  if (req.method === 'GET') {
    const ticketId = Number(req.query.id);
    if (Number.isInteger(ticketId)) {
      return res.status(200).json({ ticket: await db.getSupportTicket(ticketId, { includeInternal: true }) });
    }
    return res.status(200).json({
      tickets: await db.getAdminSupportQueue({
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
      }),
    });
  }

  if (req.method === 'POST') {
    const ticketId = Number(req.body.ticketId);
    const body = String(req.body.body || '').trim();
    if (!Number.isInteger(ticketId) || body.length < 2) {
      return res.status(400).json({ error: 'Ticket and reply are required' });
    }
    const message = await db.addSupportMessage({
      ticketId,
      authorId: session.userId,
      authorType: 'staff',
      body,
      isInternal: req.body.internal === true,
    });
    const ticket = await db.updateSupportTicket(ticketId, {
      status: req.body.status || 'waiting-on-customer',
      assignedTo: Number(req.body.assignedTo || session.userId),
      actorId: session.userId,
    });
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
    if (req.body.internal !== true && ticket.requester_email) {
      await db.queueEmail({
        recipientEmail: ticket.requester_email,
        recipientName: ticket.requester_name,
        subject: `New reply on ${ticket.ticket_number}`,
        textContent: `MIGISTUS replied to your support request:\n\n${body}\n\nView the full conversation in the Support Center.`,
        htmlContent: `<h2>New MIGISTUS support reply</h2><p>${body.replace(/[&<>]/g, '')}</p><p>Open the MIGISTUS Support Center to reply.</p>`,
      });
    }
    return res.status(201).json({ message, ticket });
  }

  if (req.method === 'PUT') {
    const ticketId = Number(req.body.ticketId);
    const ticket = await db.updateSupportTicket(ticketId, {
      status: req.body.status,
      priority: req.body.priority,
      assignedTo: req.body.assignedTo === null ? null : Number(req.body.assignedTo || session.userId),
      handoffNote: typeof req.body.handoffNote === 'string' ? req.body.handoffNote : undefined,
      actorId: session.userId,
    });
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
    await db.logAdminAction({
      adminId: session.userId,
      action: 'support_ticket_updated',
      targetType: 'support_ticket',
      targetId: ticketId,
      details: {
        status: req.body.status,
        priority: req.body.priority,
        assignedTo: req.body.assignedTo,
        handoffNote: req.body.handoffNote,
      },
      ipAddress: req.headers['x-forwarded-for']?.toString().split(',')[0],
    });
    return res.status(200).json({ ticket });
  }

  res.setHeader('Allow', ['GET', 'POST', 'PUT']);
  return res.status(405).json({ error: 'Method not allowed' });
}
