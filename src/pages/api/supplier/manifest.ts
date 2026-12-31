import { NextApiRequest, NextApiResponse } from 'next';
import { getSessionFromRequest } from '@/lib/session';
import { db } from '@/lib/db';

function csv(value: unknown) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getSessionFromRequest(req);
  if (!session || session.tier !== 'Supplier') {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const rows = await db.getSupplierShipmentManifest(session.userId);
  const header = [
    'Order Number',
    'Product',
    'Quantity',
    'Final Unit Price',
    'Final Total',
    'Recipient',
    'Address',
    'City',
    'State',
    'Postal Code',
    'Country',
    'Tracking Number',
    'Status',
  ];
  const lines = rows.map((row) => {
    const address = row.shipping_address || {};
    return [
      row.order_number,
      row.product_name,
      row.quantity,
      row.final_unit_price,
      row.final_total_price,
      address.name || [address.firstName, address.lastName].filter(Boolean).join(' '),
      address.address || address.address1,
      address.city,
      address.state,
      address.zip || address.zipCode || address.postalCode,
      address.country,
      row.tracking_number,
      row.status,
    ].map(csv).join(',');
  });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="migistus-shipping-manifest-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.setHeader('Cache-Control', 'private, no-store');
  return res.status(200).send([header.map(csv).join(','), ...lines].join('\n'));
}
