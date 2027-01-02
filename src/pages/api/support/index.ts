import { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { getClientIp, isRateLimited } from '@/lib/rateLimit';
import { getSessionFromRequest } from '@/lib/session';

const categories = new Set([
  'account', 'orders', 'payments', 'shipping', 'returns', 'supplier',
  'product', 'technical', 'privacy', 'other',
]);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: 'Sign in to contact support' });
  if (req.method === 'GET') {
    return res.status(200).json({ tickets: await db.getUserSupportTickets(session.userId) });
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (isRateLimited(`support:${getClientIp(req)}`, 5, 60 * 60 * 1000)) {
    return res.status(429).json({ error: 'Too many support requests. Please try again later.' });
  }
  const category = String(req.body.category || '');
  const subject = String(req.body.subject || '').trim();
  const description = String(req.body.description || '').trim();
  const requesterName = String(session.username || '').trim();
  const requesterEmail = String(session.email || '').trim().toLowerCase();
  if (!categories.has(category) || subject.length < 5 || description.length < 15 || !requesterName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(requesterEmail)) {
    return res.status(400).json({ error: 'Please provide valid contact, category, subject, and description fields.' });
  }
  const ticketNumber = `MIG-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
  const relatedOrderId = Number(req.body.orderId);
  if (Number.isInteger(relatedOrderId)) {
    const relatedOrder = await db.getOrder(relatedOrderId);
    if (!relatedOrder || Number(relatedOrder.user_id) !== session.userId) {
      return res.status(400).json({ error: 'The selected order could not be verified for your account.' });
    }
  }
  const ticket = await db.createSupportTicket({
    ticketNumber,
    userId: session.userId,
    requesterName,
    requesterEmail,
    accountType: session.tier || 'member',
    category,
    subject: subject.slice(0, 255),
    description: description.slice(0, 10000),
    relatedOrderId: Number.isInteger(relatedOrderId) ? relatedOrderId : undefined,
    priority: category === 'payments' || category === 'privacy' ? 'high' : 'normal',
  });
  const admins = (await db.getAllUsers()).filter((user: any) => user.tier === 'Admin');
  for (const admin of admins) {
    await db.createNotification({
      userId: Number(admin.id),
      type: 'system_update',
      title: `New support ticket ${ticket.ticket_number}`,
      message: `${ticket.category}: ${ticket.subject}`,
      actionUrl: '/kingdom/support',
      actionText: 'Open support queue',
      metadata: { ticketId: ticket.id },
      priority: ticket.priority === 'high' ? 'high' : 'normal',
    });
  }
  await db.queueEmail({
    recipientEmail: requesterEmail,
    recipientName: requesterName,
    subject: `MIGISTUS support request ${ticket.ticket_number}`,
    textContent: `We received your support request "${ticket.subject}". Ticket: ${ticket.ticket_number}. You can sign in and view updates through the Support Center.`,
    htmlContent: `<h2>Support request received</h2><p>Ticket <strong>${ticket.ticket_number}</strong></p><p>${ticket.subject}</p><p>View updates from the MIGISTUS Support Center.</p>`,
  });
  return res.status(201).json({ ticket });
}
