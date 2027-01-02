import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { requireAdmin } from '@/lib/session';
import { ensureStaffChatMember, createOrGetDirectChannel } from '@/lib/staffChat';
import { isMasterAdminEmail } from '@/lib/adminEmail';
import { getClientIp } from '@/lib/rateLimit';
import { del } from '@vercel/blob';

const SAFE_EMOJI = /^(?:👍|❤️|👀|✅|🔥)$/;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session) return;

  try {
  if (req.method === 'GET') {
    const action = String(req.query.action || 'channels');

    if (action === 'staff') {
      const result = await sql`
        SELECT u.id, u.username, u.email,
          COALESCE(sp.role, 'super_admin') AS role,
          u.avatar
        FROM users u
        LEFT JOIN staff_profiles sp ON sp.user_id = u.id
        WHERE u.tier = 'Admin'
          AND COALESCE(u.is_active, true) = true
          AND (sp.user_id IS NULL OR sp.active = true)
          AND u.id <> ${session.userId}
        ORDER BY COALESCE(sp.role, 'super_admin'), u.username
      `;
      return res.status(200).json({ staff: result.rows });
    }

    if (action === 'unread-mentions') {
      const result = await sql`
        SELECT COUNT(*)::int AS count
        FROM staff_chat_mentions
        WHERE mentioned_user_id = ${session.userId}
          AND read_at IS NULL
      `;
      return res.status(200).json({ mentions: result.rows[0].count });
    }

    if (action === 'presence') {
      const channelId = String(req.query.channelId || '');
      await ensureStaffChatMember(session, channelId);
      const result = await sql`
        SELECT p.user_id, u.username, p.typing_at, p.last_seen_at
        FROM staff_chat_presence p
        JOIN users u ON u.id = p.user_id
        WHERE p.channel_id = ${channelId}::uuid
          AND p.last_seen_at > CURRENT_TIMESTAMP - INTERVAL '2 minutes'
        ORDER BY u.username
      `;
      return res.status(200).json({ presence: result.rows });
    }

    if (action === 'moderation') {
      if (!isMasterAdminEmail(session.email)) {
        return res.status(403).json({ error: 'Master Admin access required' });
      }
      const result = await sql`
        SELECT c.id, c.name, c.channel_type, c.created_at,
          jsonb_agg(jsonb_build_object(
            'id', u.id,
            'username', u.username,
            'role', COALESCE(sp.role, 'super_admin')
          ) ORDER BY u.username) AS members
        FROM staff_chat_channels c
        JOIN staff_chat_members m ON m.channel_id = c.id
        JOIN users u ON u.id = m.user_id
        LEFT JOIN staff_profiles sp ON sp.user_id = u.id
        WHERE c.channel_type = 'direct' AND c.archived_at IS NULL
        GROUP BY c.id
        ORDER BY c.created_at DESC
        LIMIT 200
      `;
      return res.status(200).json({ channels: result.rows });
    }

    if (action === 'messages') {
      const channelId = String(req.query.channelId || '');
      if (!channelId) return res.status(400).json({ error: 'channelId is required' });
      const masterModeration = String(req.query.moderation || '') === '1'
        && isMasterAdminEmail(session.email);
      await ensureStaffChatMember(session, channelId, { allowMasterModeration: masterModeration });
      if (masterModeration) {
        await sql`
          INSERT INTO admin_audit_logs (admin_id, action, target_type, target_id, details)
          VALUES (
            ${session.userId},
            'staff_chat_master_moderation_read',
            'staff_chat_channel',
            ${channelId},
            ${JSON.stringify({ moderation: true })}
          )
        `;
      }
      const before = Number(req.query.before || 0);
      const search = String(req.query.search || '').trim().slice(0, 100);
      const result = await sql.query(
        `SELECT m.id, m.channel_id, m.sender_id, m.content, m.reply_to_id,
          m.pinned, m.edited_at, m.deleted_at, m.created_at,
          u.username AS sender_name, u.avatar AS sender_avatar,
          COALESCE(sp.role, 'super_admin') AS sender_role,
          ARRAY_REMOVE(ARRAY_AGG(DISTINCT
            CASE WHEN r.emoji IS NOT NULL
              THEN jsonb_build_object('emoji', r.emoji, 'user_id', r.user_id)
            END
          ), NULL) AS reactions,
          COALESCE(
            jsonb_agg(DISTINCT jsonb_build_object(
              'id', a.id,
              'file_name', a.file_name,
              'mime_type', a.mime_type,
              'file_size', a.file_size
            )) FILTER (WHERE a.id IS NOT NULL),
            '[]'::jsonb
          ) AS attachments
        FROM staff_chat_messages m
        JOIN users u ON u.id = m.sender_id
        LEFT JOIN staff_profiles sp ON sp.user_id = m.sender_id
        LEFT JOIN staff_chat_reactions r ON r.message_id = m.id
        LEFT JOIN staff_chat_attachments a ON a.message_id = m.id
        WHERE m.channel_id = $1
          AND ($2 = 0 OR m.id < $2)
          AND ($3 = '' OR m.content ILIKE '%' || $3 || '%')
        GROUP BY m.id, u.id, sp.role
        ORDER BY m.id DESC
        LIMIT 75`,
        [channelId, before, search]
      );
      return res.status(200).json({ messages: result.rows.reverse() });
    }

    const groupChannels = await sql`
      SELECT *
      FROM staff_chat_channels
      WHERE channel_type IN ('group', 'role')
        AND archived_at IS NULL
        AND (
          channel_type = 'group'
          OR role_scope = ${session.staffRole || 'super_admin'}
          OR ${isMasterAdminEmail(session.email)}
        )
    `;
    for (const channel of groupChannels.rows) {
      try {
        await ensureStaffChatMember(session, String(channel.id));
      } catch {
        continue;
      }
      await sql`
        INSERT INTO staff_chat_members (channel_id, user_id)
        VALUES (${channel.id}::uuid, ${session.userId})
        ON CONFLICT DO NOTHING
      `;
    }

    const result = await sql`
      SELECT c.*,
        member.last_read_at,
        (
          SELECT COUNT(*)::int
          FROM staff_chat_messages m
          WHERE m.channel_id = c.id
            AND m.deleted_at IS NULL
            AND m.created_at > member.last_read_at
            AND m.sender_id <> ${session.userId}
        ) AS unread_count,
        (
          SELECT jsonb_agg(
            jsonb_build_object(
              'id', u.id,
              'username', u.username,
              'role', COALESCE(sp.role, 'super_admin')
            ) ORDER BY u.username
          )
          FROM staff_chat_members peer_member
          JOIN users u ON u.id = peer_member.user_id
          LEFT JOIN staff_profiles sp ON sp.user_id = u.id
          WHERE peer_member.channel_id = c.id
        ) AS members
      FROM staff_chat_channels c
      JOIN staff_chat_members member
        ON member.channel_id = c.id AND member.user_id = ${session.userId}
      WHERE c.archived_at IS NULL
        AND (
          c.channel_type <> 'role'
          OR c.role_scope = ${session.staffRole || 'super_admin'}
          OR ${isMasterAdminEmail(session.email)}
        )
        AND (
          c.access_permission IS NULL
          OR ${isMasterAdminEmail(session.email)}
          OR c.access_permission IN (
            SELECT jsonb_array_elements_text(${JSON.stringify([
              ...(session.staffAllowedPermissions || []),
              ...(session.roleAllowedPermissions || []),
            ])}::jsonb)
          )
        )
      ORDER BY
        CASE c.channel_type WHEN 'group' THEN 0 WHEN 'role' THEN 1 ELSE 2 END,
        c.created_at
    `;

    return res.status(200).json({ channels: result.rows });
  }

  if (req.method === 'POST') {
    const action = String(req.body?.action || 'message');

    if (action === 'direct') {
      const channelId = await createOrGetDirectChannel(session, Number(req.body?.recipientId));
      return res.status(200).json({ channelId });
    }

    if (action === 'read') {
      const channelId = String(req.body.channelId || '');
      await ensureStaffChatMember(session, channelId);
      await sql`
        UPDATE staff_chat_members
        SET last_read_at = CURRENT_TIMESTAMP
        WHERE channel_id = ${channelId}::uuid AND user_id = ${session.userId}
      `;
      await sql`
        UPDATE staff_chat_mentions
        SET read_at = CURRENT_TIMESTAMP
        WHERE mentioned_user_id = ${session.userId}
          AND message_id IN (
            SELECT id FROM staff_chat_messages WHERE channel_id = ${channelId}::uuid
          )
          AND read_at IS NULL
      `;
      return res.status(200).json({ success: true });
    }

    if (action === 'typing') {
      const channelId = String(req.body.channelId || '');
      await ensureStaffChatMember(session, channelId);
      await sql`
        INSERT INTO staff_chat_presence (user_id, channel_id, typing_at, last_seen_at)
        VALUES (${session.userId}, ${channelId}::uuid, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT (user_id) DO UPDATE SET
          channel_id = ${channelId}::uuid,
          typing_at = CURRENT_TIMESTAMP,
          last_seen_at = CURRENT_TIMESTAMP
      `;
      return res.status(200).json({ success: true });
    }

    if (action === 'reaction') {
      const messageId = Number(req.body.messageId);
      const emoji = String(req.body.emoji || '');
      if (!Number.isInteger(messageId) || !SAFE_EMOJI.test(emoji)) {
        return res.status(400).json({ error: 'Valid message and reaction are required' });
      }
      const message = await sql`
        SELECT m.channel_id
        FROM staff_chat_messages m
        WHERE m.id = ${messageId} AND m.deleted_at IS NULL
        LIMIT 1
      `;
      if (!message.rows[0]) return res.status(404).json({ error: 'Message not found' });
      await ensureStaffChatMember(session, message.rows[0].channel_id);
      const removed = await sql`
        DELETE FROM staff_chat_reactions
        WHERE message_id = ${messageId} AND user_id = ${session.userId} AND emoji = ${emoji}
        RETURNING *
      `;
      if (!removed.rows[0]) {
        await sql`
          INSERT INTO staff_chat_reactions (message_id, user_id, emoji)
          VALUES (${messageId}, ${session.userId}, ${emoji})
          ON CONFLICT DO NOTHING
        `;
      }
      return res.status(200).json({ success: true });
    }

    if (action === 'pin') {
      const messageId = Number(req.body.messageId);
      const message = await sql`
        SELECT channel_id, pinned
        FROM staff_chat_messages
        WHERE id = ${messageId} AND deleted_at IS NULL
        LIMIT 1
      `;
      if (!message.rows[0]) return res.status(404).json({ error: 'Message not found' });
      await ensureStaffChatMember(session, message.rows[0].channel_id);
      await sql`
        UPDATE staff_chat_messages
        SET pinned = NOT pinned
        WHERE id = ${messageId}
        RETURNING pinned
      `;
      return res.status(200).json({ success: true });
    }

    const channelId = String(req.body.channelId || '');
    const content = String(req.body.content || '').trim();
    if (!channelId || !content || content.length > 8000) {
      return res.status(400).json({ error: 'Channel and message text (max 8000 characters) are required' });
    }
    await ensureStaffChatMember(session, channelId);
    const replyToId = Number(req.body.replyToId || 0) || null;
    if (replyToId) {
      const reply = await sql`
        SELECT id FROM staff_chat_messages
        WHERE id = ${replyToId} AND channel_id = ${channelId}::uuid AND deleted_at IS NULL
      `;
      if (!reply.rows[0]) return res.status(400).json({ error: 'Reply target not found' });
    }
    const inserted = await sql`
      INSERT INTO staff_chat_messages (channel_id, sender_id, content, reply_to_id)
      VALUES (${channelId}::uuid, ${session.userId}, ${content}, ${replyToId})
      RETURNING *
    `;
    const mentions = Array.from(
      new Set(String(content).match(/@([A-Za-z0-9_-]{3,40})/g)?.map((match) => match.slice(1)) || [])
    );
    if (mentions.length) {
      const mentionedUsers = await sql.query(
        `SELECT u.id
         FROM users u
         JOIN staff_chat_members m ON m.user_id = u.id
         WHERE m.channel_id = $1
           AND LOWER(u.username) = ANY($2::text[])`,
        [channelId, mentions.map((name) => name.toLowerCase())]
      );
      for (const mentioned of mentionedUsers.rows) {
        await sql`
          INSERT INTO staff_chat_mentions (message_id, mentioned_user_id)
          VALUES (${inserted.rows[0].id}, ${mentioned.id})
          ON CONFLICT DO NOTHING
        `;
      }
    }
    await sql`
      UPDATE staff_chat_members
      SET last_read_at = CURRENT_TIMESTAMP
      WHERE channel_id = ${channelId}::uuid AND user_id = ${session.userId}
    `;
    await sql`
      INSERT INTO admin_audit_logs (admin_id, action, target_type, target_id, details, ip_address, user_agent)
      VALUES (
        ${session.userId},
        'staff_chat_message_sent',
        'staff_chat_channel',
        ${channelId},
        ${JSON.stringify({ messageId: inserted.rows[0].id })},
        ${getClientIp(req)},
        ${String(req.headers['user-agent'] || '')}
      )
    `;
    return res.status(201).json({ message: inserted.rows[0] });
  }

  if (req.method === 'DELETE') {
    const messageId = Number(req.body?.messageId);
    const result = await sql`
      SELECT m.channel_id, m.sender_id
      FROM staff_chat_messages m
      WHERE m.id = ${messageId} AND m.deleted_at IS NULL
      LIMIT 1
    `;
    if (!result.rows[0]) return res.status(404).json({ error: 'Message not found' });
    await ensureStaffChatMember(session, result.rows[0].channel_id);
    if (Number(result.rows[0].sender_id) !== session.userId && !isMasterAdminEmail(session.email)) {
      return res.status(403).json({ error: 'Only the sender or Master Admin can delete this message' });
    }
    const attachments = await sql`
      SELECT storage_url FROM staff_chat_attachments WHERE message_id = ${messageId}
    `;
    await sql`
      UPDATE staff_chat_messages
      SET deleted_at = CURRENT_TIMESTAMP, content = '[Message removed]'
      WHERE id = ${messageId}
    `;
    await sql`DELETE FROM staff_chat_attachments WHERE message_id = ${messageId}`;
    for (const attachment of attachments.rows) {
      try {
        await del(attachment.storage_url);
      } catch (error) {
        console.error('Failed to remove staff attachment blob:', error);
      }
    }
    return res.status(200).json({ success: true });
  }

  res.setHeader('Allow', ['GET', 'POST', 'DELETE']);
  return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('Staff chat API failed:', error);
    return res.status(500).json({
      error: 'Staff chat request failed',
    });
  }
}
