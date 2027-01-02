import type { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';

function escapeHtml(value: unknown) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: 'Unauthorized' });
  const orderId = Number(req.query.id);
  if (!Number.isInteger(orderId)) return res.status(400).json({ error: 'Invalid order' });
  const order = await db.getOrder(orderId);
  if (!order || (Number(order.user_id) !== session.userId && session.tier !== 'Admin')) {
    return res.status(404).json({ error: 'Order not found' });
  }
  const items = order.items || order.order_items || [];
  const rows = items.map((item: any) => `
    <tr>
      <td style="padding:12px;border-bottom:1px solid #ddd">${escapeHtml(item.product_name || item.productName)}</td>
      <td style="padding:12px;border-bottom:1px solid #ddd;text-align:center">${Number(item.quantity || 0)}</td>
      <td style="padding:12px;border-bottom:1px solid #ddd;text-align:right">$${Number(item.unit_price || item.unitPrice || 0).toFixed(2)}</td>
      <td style="padding:12px;border-bottom:1px solid #ddd;text-align:right">$${Number(item.total_price || item.totalPrice || 0).toFixed(2)}</td>
    </tr>
  `).join('');
  const charged = Number(order.charged_amount || order.total_amount || 0);
  const finalAmount = Number(order.final_amount || charged);
  const html = `
    <!doctype html>
    <html><head><meta charset="utf-8"><title>MIGISTUS Receipt ${escapeHtml(order.order_number)}</title></head>
    <body style="font-family:Arial,sans-serif;max-width:900px;margin:40px auto;color:#111">
      <div style="display:flex;justify-content:space-between;align-items:start">
        <div><h1 style="margin:0;color:#a77b00">MIGISTUS</h1><p>Order receipt</p></div>
        <div style="text-align:right"><strong>${escapeHtml(order.order_number)}</strong><br>${new Date(order.created_at).toLocaleString()}<br>Status: ${escapeHtml(order.status)}</div>
      </div>
      <hr>
      <table style="width:100%;border-collapse:collapse"><thead><tr style="background:#f5f5f5"><th style="padding:12px;text-align:left">Item</th><th>Qty</th><th style="text-align:right">Unit</th><th style="text-align:right;padding-right:12px">Total</th></tr></thead><tbody>${rows}</tbody></table>
      <div style="margin-top:24px;margin-left:auto;width:320px">
        <p style="display:flex;justify-content:space-between"><span>Charged amount</span><strong>$${charged.toFixed(2)}</strong></p>
        <p style="display:flex;justify-content:space-between"><span>Final amount</span><strong>$${finalAmount.toFixed(2)}</strong></p>
        <p style="display:flex;justify-content:space-between"><span>Wallet credit/adjustment</span><strong>$${Math.max(0, charged - finalAmount).toFixed(2)}</strong></p>
        <p style="display:flex;justify-content:space-between;border-top:1px solid #ccc;padding-top:12px;font-size:18px"><span>Escrow status</span><strong>${escapeHtml(order.escrow_status || 'reserved')}</strong></p>
      </div>
      <p style="margin-top:50px;color:#666;font-size:12px">This receipt reflects MIGISTUS escrow and final guild pricing. The charged amount may exceed the finalized amount; eligible differences are returned to the MIGISTUS wallet.</p>
    </body></html>
  `;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Content-Disposition', `inline; filename="migistus-${order.order_number}-receipt.html"`);
  res.setHeader('Cache-Control', 'private, no-store');
  return res.send(html);
}
