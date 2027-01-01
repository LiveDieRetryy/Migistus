import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { requireAdmin } from '@/lib/session';
import { ensureStaffChatMember } from '@/lib/staffChat';
import { isMasterAdminEmail } from '@/lib/adminEmail';
import { decryptStaffAttachment } from '@/lib/staffChatCrypto';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const session = await requireAdmin(req, res);
  if (!session) return;
  const id = String(req.query.id || '');
  const result = await sql`
    SELECT a.*, m.channel_id
    FROM staff_chat_attachments a
    JOIN staff_chat_messages m ON m.id = a.message_id
    WHERE a.id = ${id}::uuid AND m.deleted_at IS NULL
    LIMIT 1
  `;
  if (!result.rows[0]) return res.status(404).json({ error: 'Attachment not found' });
  const masterModeration = String(req.query.moderation || '') === '1'
    && isMasterAdminEmail(session.email);
  await ensureStaffChatMember(session, result.rows[0].channel_id, {
    allowMasterModeration: masterModeration,
  });
  if (masterModeration) {
    await sql`
      INSERT INTO admin_audit_logs (admin_id, action, target_type, target_id, details)
      VALUES (
        ${session.userId},
        'staff_chat_master_attachment_read',
        'staff_chat_attachment',
        ${id},
        ${JSON.stringify({ channelId: result.rows[0].channel_id })}
      )
    `;
  }
  const upstream = await fetch(result.rows[0].storage_url);
  if (!upstream.ok) return res.status(502).json({ error: 'Attachment unavailable' });
  res.setHeader('Content-Type', result.rows[0].mime_type);
  res.setHeader('Content-Disposition', `inline; filename="${String(result.rows[0].file_name).replace(/"/g, '')}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  if (!result.rows[0].encryption_iv || !result.rows[0].encryption_tag) {
    return res.status(409).json({ error: 'Attachment requires migration' });
  }
  return res.send(decryptStaffAttachment(
    Buffer.from(await upstream.arrayBuffer()),
    result.rows[0].encryption_iv,
    result.rows[0].encryption_tag
  ));
}
