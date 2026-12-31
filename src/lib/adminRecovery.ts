import { createHash, randomBytes, randomUUID } from 'crypto';
import { sql } from '@vercel/postgres';

const hash = (value: string) => createHash('sha256').update(value).digest('hex');

export async function createAdminRecoveryRequest(adminUserId: number, requestedBy?: number) {
  const token = randomBytes(32).toString('hex');
  const id = randomUUID();
  const result = await sql`
    INSERT INTO admin_recovery_requests (
      id, admin_user_id, requested_by, token_hash, expires_at
    ) VALUES (
      ${id}::uuid, ${adminUserId}, ${requestedBy || null}, ${hash(token)},
      CURRENT_TIMESTAMP + INTERVAL '1 hour'
    )
    RETURNING *
  `;
  return { request: result.rows[0], token };
}
