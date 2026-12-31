import type { NextApiRequest, NextApiResponse } from 'next';
import { serialize } from 'cookie';
import { isBetaModeEnabled } from '@/lib/betaMode';

const BETA_PASSWORD = process.env.BETA_PASSWORD || '';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  // Development environment - no beta password needed
  if (process.env.NODE_ENV === 'development') {
    const cookie = serialize('betaAuth', 'true', {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60,
      path: '/',
    });
    res.setHeader('Set-Cookie', cookie);
    return res.status(200).json({ success: true, message: 'Development mode - beta access granted' });
  }

  // Check if beta access is enabled (admin can disable it)
  const betaModeEnabled = await isBetaModeEnabled();

  if (!betaModeEnabled) {
    // Beta mode disabled - allow all access
    const cookie = serialize('betaAuth', 'true', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60,
      path: '/',
    });
    res.setHeader('Set-Cookie', cookie);
    return res.status(200).json({ success: true, message: 'Beta access granted (beta mode disabled)' });
  }

  const BETA_PASSWORD = process.env.BETA_PASSWORD || '';

  if (!BETA_PASSWORD) {
    return res.status(500).json({ error: 'Beta access not configured' });
  }

  const { password } = req.body;

  if (!password) {
    return res.status(400).json({ error: 'Password required' });
  }

  if (password !== BETA_PASSWORD) {
    return res.status(401).json({ error: 'Invalid beta access code' });
  }

  const cookie = serialize('betaAuth', 'true', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 30 * 24 * 60 * 60,
    path: '/',
  });

  res.setHeader('Set-Cookie', cookie);
  return res.status(200).json({ success: true, message: 'Beta access granted' });
}
