import { NextApiRequest, NextApiResponse } from 'next';
import { createHash, randomBytes } from 'crypto';
import { sql } from '@vercel/postgres';
import { requireAdmin } from '@/lib/session';

const hash = (value: string) => createHash('sha256').update(value).digest('hex');

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session) return;
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  await sql`UPDATE mfa_recovery_codes SET used_at = CURRENT_TIMESTAMP WHERE user_id = ${session.userId} AND used_at IS NULL`;
  const codes = Array.from({ length: 8 }, () =>
    `${randomBytes(4).toString('hex').toUpperCase()}-${randomBytes(2).toString('hex').toUpperCase()}`
  );
  for (const code of codes) {
    await sql`
      INSERT INTO mfa_recovery_codes (user_id, code_hash)
      VALUES (${session.userId}, ${hash(code)})
    `;
  }
  return res.status(201).json({
    codes,
    message: 'Store these one-time recovery codes securely. They will not be shown again.',
  });
}
