import { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { sendEmail, emailTemplates } from '@/lib/email';
import { requireAdmin } from '@/lib/session';
import crypto from 'crypto';

interface SupplierApplication {
  id: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  productCategories: string;
  businessDescription: string;
  website: string;
  yearsInBusiness: string;
  expectedVolume: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
}

interface Supplier {
  id: string;
  name: string;
  email: string;
  password: string;
  supplierCode: string;
  companyName: string;
  status: 'active' | 'pending' | 'suspended';
  joinedDate: string;
  contactPerson: string;
  phone: string;
  address: string;
  productCategories: string[];
  totalProducts: number;
  totalSales: number;
  rating: number;
}

// Send welcome email with credentials using luxury template
async function sendSupplierWelcomeEmail(
  email: string,
  companyName: string,
  supplierId: string
): Promise<boolean> {
  try {
    const loginUrl = `${process.env.APP_URL || 'http://localhost:3000'}/supplier-login`;
    const emailTemplate = emailTemplates.supplierWelcome(companyName, supplierId, loginUrl);

    const result = await sendEmail({
      to: email,
      subject: emailTemplate.subject,
      text: emailTemplate.text,
      html: emailTemplate.html
    });

    return result;
  } catch (error) {
    console.error('Email sending failed:', error);
    return false;
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'POST') {
    const session = await requireAdmin(req, res);
    if (!session) return;

    try {
      const { applicationId, action } = req.body;

      if (!applicationId || !action) {
        return res.status(400).json({ error: 'Application ID and action are required' });
      }

      if (action !== 'approve' && action !== 'reject') {
        return res.status(400).json({ error: 'Action must be "approve" or "reject"' });
      }

      const appId = parseInt(applicationId);
      const application = await db.getSupplierApplication(appId);

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }

      if (action === 'approve') {
        // Generate temporary password and supplier code
        const temporaryPassword = crypto.randomBytes(18).toString('base64url');
        // 1. Create user account with 'Supplier' tier
        const newUser = await db.createUser({
          username: application.company_name.toLowerCase().replace(/\\s+/g, '_'),
          email: application.email,
          password: temporaryPassword,
          tier: 'Supplier',
          firstName: application.contact_person.split(' ')[0] || application.contact_person,
          lastName: application.contact_person.split(' ').slice(1).join(' ') || ''
        });

        if (!newUser) {
          return res.status(500).json({ error: 'Failed to create user account' });
        }

        // 2. Update application status to approved
        await db.updateSupplierApplication(appId, newUser.id, {
          status: 'approved',
          reviewNotes: 'Application approved and account created'
        });

        // 3. Create supplier profile
        await db.createSupplierProfile(newUser.id, {
          companyName: application.company_name,
          slug: application.company_name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          email: application.email,
          phone: application.phone,
          website: application.website || undefined,
          description: application.business_description || undefined,
          productCategories: application.product_categories ? application.product_categories.split(',').map((c: string) => c.trim()) : []
        });

        // 4. Send welcome email with luxury template
        const emailSent = await sendSupplierWelcomeEmail(
          application.email,
          application.company_name,
          newUser.id.toString()
        );

        if (!emailSent) {
          console.warn('Email sending failed, but supplier account was created');
        }

        return res.status(200).json({
          success: true,
          message: 'Application approved and supplier account created',
          supplier: {
            id: newUser.id,
            email: newUser.email,
            username: newUser.username,
            emailSent
          }
        });

      } else {
        // Reject application
        await db.updateSupplierApplication(appId, 0, {
          status: 'rejected',
          reviewNotes: 'Application rejected by admin'
        });

        return res.status(200).json({
          success: true,
          message: 'Application rejected'
        });
      }

    } catch (error) {
      console.error('Application processing error:', error);
      return res.status(500).json({ error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' });
    }
  } else {
    res.setHeader('Allow', ['POST']);
    res.status(405).json({ error: 'Method not allowed' });
  }
}
