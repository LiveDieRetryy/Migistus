import type { NextApiRequest, NextApiResponse } from 'next';
import formidable from 'formidable';
import fs from 'fs';
import { randomUUID } from 'crypto';
import { put } from '@vercel/blob';
import { sql } from '@vercel/postgres';
import { requireAdmin } from '@/lib/session';
import { ensureStaffChatMember } from '@/lib/staffChat';
import { validateAttachmentFile } from '@/lib/fileValidation';
import { encryptStaffAttachment } from '@/lib/staffChatCrypto';

export const config = {
  api: { bodyParser: false },
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const session = await requireAdmin(req, res);
  if (!session) return;

  let filePath = '';
  try {
    const form = formidable({ maxFileSize: 15 * 1024 * 1024 });
    const [fields, files] = await form.parse(req);
    const messageId = Number(Array.isArray(fields.messageId) ? fields.messageId[0] : fields.messageId);
    const upload = Array.isArray(files.file) ? files.file[0] : files.file;
    if (!Number.isInteger(messageId) || !upload) {
      return res.status(400).json({ error: 'messageId and file are required' });
    }
    const message = await sql`
      SELECT channel_id, sender_id
      FROM staff_chat_messages
      WHERE id = ${messageId} AND deleted_at IS NULL
      LIMIT 1
    `;
    if (!message.rows[0] || Number(message.rows[0].sender_id) !== session.userId) {
      return res.status(403).json({ error: 'Only the message sender can attach files' });
    }
    await ensureStaffChatMember(session, message.rows[0].channel_id);

    filePath = upload.filepath;
    const fileName = upload.originalFilename || 'staff-attachment';
    const validated = await validateAttachmentFile(filePath, fileName, upload.mimetype || undefined);
    const id = randomUUID();
    const storagePath = `staff-chat/${session.userId}/${id}-${fileName.replace(/[^A-Za-z0-9._-]/g, '_')}`;
    const encrypted = encryptStaffAttachment(fs.readFileSync(/* turbopackIgnore: true */ filePath));
    const blob = await put(storagePath, encrypted.ciphertext, {
      access: 'public',
      contentType: 'application/octet-stream',
    });
    await sql`
      INSERT INTO staff_chat_attachments (
        id, message_id, file_name, mime_type, file_size, storage_url, storage_path,
        encryption_iv, encryption_tag, created_by
      )
      VALUES (
        ${id}::uuid, ${messageId}, ${fileName}, ${validated.mime},
        ${upload.size}, ${blob.url}, ${storagePath},
        ${encrypted.iv}, ${encrypted.tag}, ${session.userId}
      )
    `;
    return res.status(201).json({ success: true });
  } catch (error) {
    console.error('Staff chat attachment failed:', error);
    return res.status(400).json({
      error: error instanceof Error ? error.message : 'Failed to upload attachment',
    });
  } finally {
    if (filePath && fs.existsSync(/* turbopackIgnore: true */ filePath)) {
      fs.unlinkSync(/* turbopackIgnore: true */ filePath);
    }
  }
}
