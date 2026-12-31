import { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { email } = req.query;

  if (!email || typeof email !== 'string') {
    return res.status(400).json({ error: 'Email is required' });
  }

  // Basic email format validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(200).json({
      available: false,
      error: 'Invalid email format'
    });
  }

  try {
    const existing = await db.getUser(email.toLowerCase());
    return res.status(200).json({
      available: !existing
    });
  } catch (error: any) {
    console.error('Error checking email:', error);
    
    return res.status(500).json({ 
      error: 'Failed to check email availability',
      details: error.message 
    });
  }
}
