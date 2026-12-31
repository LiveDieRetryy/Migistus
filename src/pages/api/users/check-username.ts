import { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { username } = req.query;

  if (!username || typeof username !== 'string') {
    return res.status(400).json({ error: 'Username is required' });
  }

  // Basic format validation
  const usernameRegex = /^[a-zA-Z0-9_]{3,30}$/;
  if (!usernameRegex.test(username)) {
    return res.status(200).json({
      available: false,
      error: 'Username must be 3-30 characters and contain only letters, numbers, and underscores'
    });
  }

  try {
    const existing = await db.getUserByUsername(username);
    return res.status(200).json({
      available: !existing,
      suggestions: existing
        ? [`${username}${Math.floor(Math.random() * 900 + 100)}`]
        : []
    });
  } catch (error: any) {
    console.error('Error checking username:', error);
    
    return res.status(500).json({ 
      error: 'Failed to check username availability',
      details: error.message 
    });
  }
}
