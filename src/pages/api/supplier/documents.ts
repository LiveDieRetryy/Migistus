import { NextApiRequest, NextApiResponse } from 'next';
import formidable from 'formidable';
import fs from 'fs';
import path from 'path';
import { getSessionFromRequest } from '@/lib/session';
import { db } from '@/lib/db';

export const config = { api: { bodyParser: false } };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getSessionFromRequest(req);
  if (!session || session.tier !== 'Supplier') {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  if (req.method === 'GET') {
    return res.status(200).json({ requests: await db.getSupplierDocumentRequests(session.userId) });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const form = formidable({
    maxFileSize: 10 * 1024 * 1024,
    filter: ({ mimetype }) => [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
    ].includes(mimetype || ''),
  });

  try {
    const [fields, files] = await form.parse(req);
    const requestId = Number(Array.isArray(fields.requestId) ? fields.requestId[0] : fields.requestId);
    const file = Array.isArray(files.document) ? files.document[0] : files.document;
    if (!requestId || !file) {
      return res.status(400).json({ error: 'Request and document are required' });
    }
    const fileData = fs.readFileSync(file.filepath);
    const submission = await db.submitSupplierDocument({
      requestId,
      supplierUserId: session.userId,
      originalName: path.basename(file.originalFilename || 'supplier-document'),
      mimeType: file.mimetype || 'application/octet-stream',
      fileData,
    });
    fs.unlink(file.filepath, () => undefined);
    if (!submission) return res.status(404).json({ error: 'Document request not found' });
    return res.status(201).json({ submission });
  } catch (error) {
    console.error('Supplier document upload failed:', error);
    return res.status(400).json({ error: 'Upload failed. Accepted formats: PDF, JPG, PNG, or WebP up to 10 MB.' });
  }
}
