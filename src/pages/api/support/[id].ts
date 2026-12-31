import { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: 'Unauthorized' });
  const ticketId = Number(req.query.id);
  const ticket = await db.getSupportTicket(ticketId);
  if (!ticket || Number(ticket.user_id) !== session.userId) return res.status(404).json({ error: 'Ticket not found' });

  if (req.method === 'GET') return res.status(200).json({ ticket });
  if (req.method === 'POST') {
    const body = String(req.body.body || '').trim();
    if (body.length < 2 || body.length > 10000) return res.status(400).json({ error: 'Reply must be 2–10,000 characters' });
    const message = await db.addSupportMessage({
      ticketId,
      authorId: session.userId,
      authorType: session.tier === 'Supplier' ? 'supplier' : 'customer',
      body,
    });
    await db.updateSupportTicket(ticketId, { status: 'waiting-on-staff', actorId: session.userId });
    return res.status(201).json({ message });
  }
  res.setHeader('Allow', ['GET', 'POST']);
  return res.status(405).json({ error: 'Method not allowed' });
}
