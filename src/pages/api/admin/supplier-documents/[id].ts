import { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session || req.method !== 'GET') {
    if (!session) return;
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const submission = await db.getSupplierDocumentSubmission(Number(req.query.id));
  if (!submission) return res.status(404).json({ error: 'Document not found' });
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Type', submission.mime_type);
  res.setHeader('Content-Length', submission.file_size);
  res.setHeader(
    'Content-Disposition',
    `inline; filename="${String(submission.original_name).replace(/["\r\n]/g, '')}"`
  );
  return res.send(submission.file_data);
}
