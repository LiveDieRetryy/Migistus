export function isOwnedProfileBlobUrl(
  value: unknown,
  userId: number,
  kind: 'avatars' | 'banners'
): value is string {
  if (typeof value !== 'string') return false;

  try {
    const url = new URL(value);
    if (!url.hostname.endsWith('.public.blob.vercel-storage.com')) return false;
    return url.pathname.startsWith(`/${kind}/${userId}_`);
  } catch {
    return false;
  }
}
