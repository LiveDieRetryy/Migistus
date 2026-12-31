import crypto from 'crypto';

export function safeSecretEqual(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;

  const aDigest = crypto.createHash('sha256').update(a).digest();
  const bDigest = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aDigest, bDigest);
}

export function hashResetToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateResetToken(): string {
  return crypto.randomBytes(32).toString('hex');
}
