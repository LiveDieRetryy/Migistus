import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

function encryptionKey(): Buffer {
  const secret = process.env.STAFF_CHAT_ATTACHMENT_KEY || process.env.BLOB_READ_WRITE_TOKEN;
  if (!secret) throw new Error('Staff attachment encryption is not configured');
  return createHash('sha256').update(secret).digest();
}

export function encryptStaffAttachment(input: Buffer) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(input), cipher.final()]);
  return {
    ciphertext,
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
  };
}

export function decryptStaffAttachment(input: Buffer, iv: string, tag: string) {
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decipher.update(input), decipher.final()]);
}
