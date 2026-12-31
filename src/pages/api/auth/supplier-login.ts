import { NextApiRequest, NextApiResponse } from 'next';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import { createSession, setSessionCookie } from '@/lib/session';
import { getClientIp, isRateLimited } from '@/lib/rateLimit';
import { BCRYPT_COST, needsPasswordRehash } from '@/lib/passwords';
import { ensureVerificationEmail } from '@/lib/verificationEmail';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'POST') {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
      }
      if (typeof password !== 'string' || password.length > 128) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      const rateKey = `supplier:${getClientIp(req)}:${email.toLowerCase()}`;
      if (isRateLimited(rateKey, 5, 15 * 60 * 1000)) {
        return res.status(429).json({ error: 'Too many login attempts. Try again later.' });
      }

      const user = await db.getUserByEmailOrUsername(email.toLowerCase());
      const passwordHash = user?.password_hash || user?.password;

      if (
        !user ||
        user.tier !== 'Supplier' ||
        !passwordHash ||
        !(await bcrypt.compare(password, passwordHash))
      ) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }
      if (user.password_reset_required === true) {
        return res.status(403).json({
          error: 'A security update requires you to reset your password before signing in.',
          code: 'PASSWORD_RESET_REQUIRED',
        });
      }
      if (passwordHash && needsPasswordRehash(passwordHash)) {
        await db.updateUser(user.id, {
          passwordHash: await bcrypt.hash(password, BCRYPT_COST),
        });
      }
      if (user.email_verified === false) {
        const verificationEmailStatus = await ensureVerificationEmail(user.email, user.username);
        return res.status(403).json({
          error: 'Please verify your email address before signing in.',
          code: 'EMAIL_NOT_VERIFIED',
          email: user.email,
          username: user.username,
          requiresVerification: true,
          verificationEmailStatus,
        });
      }

      const supplier = await db.getSupplierProfileByUserId(user.id);
      if (!supplier) {
        return res.status(403).json({ error: 'Supplier profile not found. Please contact support.' });
      }

      const sessionToken = await createSession(
        user.id,
        supplier.contact_person || supplier.company_name,
        user.email,
        'Supplier'
      );
      setSessionCookie(res, sessionToken, 'Supplier');

      // Return supplier data
      return res.status(200).json({ 
        message: 'Login successful', 
        supplier: {
          id: supplier.id,
          userId: supplier.user_id,
          email: user.email,
          name: supplier.company_name,
          companyName: supplier.company_name,
          status: supplier.is_active ? 'active' : 'pending-review',
          contactPerson: supplier.contact_person,
          phone: supplier.phone,
          address: supplier.address,
          productCategories: supplier.product_categories
        }
      });

    } catch (error) {
      console.error('Supplier login error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  } else {
    res.setHeader('Allow', ['POST']);
    res.status(405).json({ error: 'Method not allowed' });
  }
}
