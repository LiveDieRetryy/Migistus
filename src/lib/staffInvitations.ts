import { randomBytes, randomUUID } from 'crypto';
import bcrypt from 'bcryptjs';
import { sql } from '@vercel/postgres';
import { BCRYPT_COST } from '@/lib/passwords';
import { db } from '@/lib/db';

const TEMPORARY_PASSWORD_BYTES = 15;

export function generateTemporaryPassword(): string {
  return randomBytes(TEMPORARY_PASSWORD_BYTES)
    .toString('base64url')
    .slice(0, 20);
}

export async function createStaffAccount(data: {
  email: string;
  username: string;
  firstName?: string;
  lastName?: string;
  role: string;
  supervisorId: number | null;
  title?: string;
  invitedBy: number;
}) {
  const normalizedEmail = data.email.trim().toLowerCase();
  if (!normalizedEmail || !data.username.trim()) throw new Error('Email and username are required');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('A valid staff email address is required');
  }
  if (!/^[A-Za-z0-9_-]{3,40}$/.test(data.username.trim())) {
    throw new Error('Username must be 3-40 characters using letters, numbers, underscores, or hyphens');
  }
  if (await db.getUser(normalizedEmail) || await db.getUserByUsername(data.username.trim())) {
    throw new Error('Email or username is already in use');
  }

  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await bcrypt.hash(temporaryPassword, BCRYPT_COST);
  const userResult = await sql`
    INSERT INTO users (
      username, email, password_hash, tier, email_verified,
      password_reset_required, first_name, last_name, created_at, updated_at
    )
    VALUES (
      ${data.username.trim()},
      ${normalizedEmail},
      ${passwordHash},
      'Admin',
      true,
      true,
      ${data.firstName?.trim() || null},
      ${data.lastName?.trim() || null},
      CURRENT_TIMESTAMP,
      CURRENT_TIMESTAMP
    )
    RETURNING *
  `;
  const user = userResult.rows[0];

  await sql`
    INSERT INTO staff_profiles (
      user_id, role, active, created_by, supervisor_id, title, provisional, invited_at
    )
    VALUES (
      ${user.id},
      ${data.role},
      true,
      ${data.invitedBy},
      ${data.supervisorId},
      ${data.title?.trim() || null},
      true,
      CURRENT_TIMESTAMP
    )
  `;
  const invitationId = randomUUID();
  await sql`
    INSERT INTO staff_invitations (id, user_id, invited_by, expires_at)
    VALUES (
      ${invitationId}::uuid,
      ${user.id},
      ${data.invitedBy},
      CURRENT_TIMESTAMP + INTERVAL '24 hours'
    )
  `;

  return { user, temporaryPassword, invitationId };
}
