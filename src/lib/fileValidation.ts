import fs from 'fs/promises';
import path from 'path';

const IMAGE_TYPES = {
  'image/jpeg': { extension: 'jpg', signature: [0xff, 0xd8, 0xff] },
  'image/png': { extension: 'png', signature: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  'image/gif': { extension: 'gif', signature: null },
  'image/webp': { extension: 'webp', signature: null },
} as const;

function startsWith(buffer: Buffer, signature: number[]): boolean {
  return signature.every((byte, index) => buffer[index] === byte);
}

function isGif(buffer: Buffer): boolean {
  return buffer.subarray(0, 6).toString('ascii') === 'GIF87a'
    || buffer.subarray(0, 6).toString('ascii') === 'GIF89a';
}

function isWebP(buffer: Buffer): boolean {
  return buffer.subarray(0, 4).toString('ascii') === 'RIFF'
    && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
}

export function isAllowedImageMime(mime: string): boolean {
  return Object.prototype.hasOwnProperty.call(IMAGE_TYPES, mime);
}

export async function normalizeImageFile(
  filePath: string,
  declaredMime: string
): Promise<{ extension: string; mime: string }> {
  if (!isAllowedImageMime(declaredMime)) {
    throw new Error('Unsupported image type');
  }

  const buffer = await fs.readFile(filePath);
  let extension: string | null = null;

  if (declaredMime === 'image/jpeg' && startsWith(buffer, [...IMAGE_TYPES['image/jpeg'].signature])) {
    extension = 'jpg';
  } else if (declaredMime === 'image/png' && startsWith(buffer, [...IMAGE_TYPES['image/png'].signature])) {
    extension = 'png';
  } else if (declaredMime === 'image/gif' && isGif(buffer)) {
    extension = 'gif';
  } else if (declaredMime === 'image/webp' && isWebP(buffer)) {
    extension = 'webp';
  }

  if (!extension) {
    throw new Error('File contents do not match the declared image type');
  }

  const parsed = path.parse(filePath);
  const normalizedPath = path.join(parsed.dir, `${parsed.name}.${extension}`);
  if (normalizedPath !== filePath) {
    await fs.rename(filePath, normalizedPath);
  }

  return { extension, mime: declaredMime };
}

export async function validateAttachmentFile(
  filePath: string,
  originalName: string,
  declaredMime?: string
): Promise<{ mime: string; extension: string }> {
  const extension = path.extname(originalName).toLowerCase();
  const buffer = await fs.readFile(filePath);

  const accepted: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.pdf': 'application/pdf',
    '.mp4': 'video/mp4',
    '.mp3': 'audio/mpeg',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  };

  const mime = accepted[extension];
  if (!mime || (declaredMime && declaredMime !== mime)) {
    throw new Error('Unsupported attachment type');
  }

  let valid = false;
  if (mime === 'image/jpeg') valid = startsWith(buffer, [0xff, 0xd8, 0xff]);
  if (mime === 'image/png') valid = startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (mime === 'image/gif') valid = isGif(buffer);
  if (mime === 'image/webp') valid = isWebP(buffer);
  if (mime === 'application/pdf') valid = buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  if (mime === 'video/mp4') valid = buffer.subarray(4, 8).toString('ascii') === 'ftyp';
  if (mime === 'audio/mpeg') valid = buffer.subarray(0, 3).toString('ascii') === 'ID3'
    || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0);
  if (mime === 'application/msword') valid = startsWith(buffer, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  if (mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    valid = buffer.subarray(0, 4).toString('hex') === '504b0304';
  }

  if (!valid) {
    throw new Error('File contents do not match the declared attachment type');
  }

  return { mime, extension: extension.slice(1) };
}
