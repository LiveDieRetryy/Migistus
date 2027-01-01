import { randomUUID } from 'crypto';
import { sql } from '@vercel/postgres';
import type { Session } from '@/lib/session';
import { isMasterAdminEmail } from '@/lib/adminEmail';
import { hasStaffPermission, type StaffPermission } from '@/lib/staffRoles';

function sessionPermissions(session: Session) {
  return {
    allowed: session.staffAllowedPermissions,
    denied: session.staffDeniedPermissions,
    roleAllowed: session.roleAllowedPermissions,
    roleDenied: session.roleDeniedPermissions,
  };
}

export async function ensureStaffChatMember(
  session: Session,
  channelId: string,
  options?: { allowMasterModeration?: boolean }
) {
  const channel = await sql`
    SELECT *
    FROM staff_chat_channels
    WHERE id = ${channelId}::uuid
      AND archived_at IS NULL
    LIMIT 1
  `;
  if (!channel.rows[0]) throw new Error('Channel not found');
  if (channel.rows[0].access_permission
    && !isMasterAdminEmail(session.email)
    && !hasStaffPermission(
      session.staffRole || 'super_admin',
      channel.rows[0].access_permission as StaffPermission,
      sessionPermissions(session)
    )) {
    throw new Error('Channel access denied');
  }

  if (channel.rows[0].channel_type === 'role'
    && channel.rows[0].role_scope !== (session.staffRole || 'super_admin')
    && !isMasterAdminEmail(session.email)) {
    throw new Error('Channel access denied');
  }
  if (options?.allowMasterModeration && isMasterAdminEmail(session.email)) {
    return channel.rows[0];
  }

  const member = await sql`
    SELECT 1
    FROM staff_chat_members
    WHERE channel_id = ${channelId}::uuid AND user_id = ${session.userId}
    LIMIT 1
  `;
  if (member.rows[0]) return channel.rows[0];

  if (channel.rows[0].channel_type !== 'direct') {
    await sql`
      INSERT INTO staff_chat_members (channel_id, user_id)
      VALUES (${channelId}::uuid, ${session.userId})
      ON CONFLICT DO NOTHING
    `;
    return channel.rows[0];
  }
  throw new Error('Channel access denied');
}

export async function createOrGetDirectChannel(session: Session, recipientId: number) {
  const recipient = await sql`
    SELECT u.id
    FROM users u
    LEFT JOIN staff_profiles sp ON sp.user_id = u.id
    WHERE u.id = ${recipientId}
      AND u.tier = 'Admin'
      AND COALESCE(u.is_active, true) = true
      AND (sp.user_id IS NULL OR sp.active = true)
    LIMIT 1
  `;
  if (!recipient.rows[0]) throw new Error('Staff member not found');

  const existing = await sql`
    SELECT c.id
    FROM staff_chat_channels c
    WHERE c.channel_type = 'direct'
      AND EXISTS (
        SELECT 1 FROM staff_chat_members m
        WHERE m.channel_id = c.id AND m.user_id = ${session.userId}
      )
      AND EXISTS (
        SELECT 1 FROM staff_chat_members m
        WHERE m.channel_id = c.id AND m.user_id = ${recipientId}
      )
      AND (
        SELECT COUNT(*) FROM staff_chat_members m WHERE m.channel_id = c.id
      ) = 2
    LIMIT 1
  `;
  if (existing.rows[0]) return String(existing.rows[0].id);

  const channelId = randomUUID();
  await sql`
    INSERT INTO staff_chat_channels (id, name, slug, channel_type, created_by)
    VALUES (
      ${channelId}::uuid,
      'Direct message',
      ${`direct-${session.userId}-${recipientId}-${channelId}`},
      'direct',
      ${session.userId}
    )
  `;
  await sql`
    INSERT INTO staff_chat_members (channel_id, user_id)
    VALUES (${channelId}::uuid, ${session.userId}),
           (${channelId}::uuid, ${recipientId})
  `;
  return channelId;
}
