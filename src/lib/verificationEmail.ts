import { randomInt } from 'crypto';
import { db } from '@/lib/db';
import { emailTemplates, sendEmail } from '@/lib/email';

async function generateUniqueVerificationCode(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = randomInt(100000, 1000000).toString();
    if (!await db.getVerificationToken(code)) return code;
  }

  throw new Error('Unable to generate a unique verification code');
}

export type VerificationEmailStatus = 'active' | 'sent' | 'failed';

export async function ensureVerificationEmail(
  email: string,
  username: string
): Promise<VerificationEmailStatus> {
  if (await db.hasActiveVerificationToken(email)) return 'active';

  const code = await generateUniqueVerificationCode();
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
  await db.createVerificationToken(email, code, expiresAt);

  const template = emailTemplates.emailVerification(username, code, 60);
  const sent = await sendEmail({
    to: email,
    subject: template.subject,
    text: template.text,
    html: template.html,
  });

  if (!sent) {
    await db.deleteVerificationTokensForEmail(email);
    console.error(`Verification email could not be sent to ${email}`);
    return 'failed';
  }

  return 'sent';
}
