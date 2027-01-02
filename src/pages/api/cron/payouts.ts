import { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { safeSecretEqual } from '@/lib/security';
import { recordBackgroundJob } from '@/lib/backgroundJobs';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!safeSecretEqual(req.headers.authorization, `Bearer ${process.env.CRON_SECRET || ''}`)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  if (!['GET', 'POST'].includes(req.method || '')) {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!process.env.PAYOUT_PROCESSOR_URL || !process.env.PAYOUT_PROCESSOR_KEY) {
    return res.status(503).json({
      error: 'Payout processor is not configured',
      processed: 0,
    });
  }

  const outcome = await recordBackgroundJob('supplier-payouts', async () => {
  const candidates = await db.releaseEligibleSupplierPayouts();
  const results = [];
  for (const payout of candidates) {
    const locked = await db.markPayoutProcessing(Number(payout.id));
    if (!locked) continue;
    try {
      const response = await fetch(`${process.env.PAYOUT_PROCESSOR_URL}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.PAYOUT_PROCESSOR_KEY || ''}`,
        },
        body: JSON.stringify({
          idempotencyKey: `migistus-payout-${payout.id}`,
          payoutId: payout.id,
          supplierId: payout.supplier_id,
          amount: Number(payout.net_amount || payout.amount),
          currency: payout.currency || 'USD',
          orderNumber: payout.order_number,
        }),
      });
      if (!response.ok) throw new Error(`Payout processor returned ${response.status}`);
      const transfer = await response.json();
      await db.completePayout(Number(payout.id), String(transfer.id || transfer.transferId));
      await db.createNotification({
        userId: Number(payout.supplier_id),
        type: 'payout',
        title: 'Supplier payout sent',
        message: `$${Number(payout.net_amount || payout.amount).toFixed(2)} was released for ${payout.order_number}.`,
        actionUrl: '/supplier-dashboard',
        actionText: 'View payout',
        metadata: { payoutId: payout.id },
      });
      results.push({ id: payout.id, status: 'completed' });
    } catch (error) {
      await db.failPayout(Number(payout.id), error instanceof Error ? error.message : 'Payout transfer failed');
      results.push({ id: payout.id, status: 'failed' });
    }
  }
  return { processed: results.length, metadata: { results } };
  });
  return res.status(200).json({ processed: outcome.processed || 0, results: outcome.metadata?.results || [] });
}
