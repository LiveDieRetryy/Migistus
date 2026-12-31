import { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { sendEmail, emailTemplates } from '@/lib/email';
import { requireAdmin } from '@/lib/session';
import { APP_URL } from '@/lib/email';
import { requireStaffApproval } from '@/lib/staffApprovals';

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
    const loginUrl = `${APP_URL}/supplier-login`;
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
      const { applicationId, action, reviewNotes } = req.body;

      if (!applicationId || !action) {
        return res.status(400).json({ error: 'Application ID and action are required' });
      }

      if (!['approve', 'reject', 'request-revision'].includes(action)) {
        return res.status(400).json({ error: 'Invalid supplier application action' });
      }

      const appId = parseInt(applicationId);
      const application = await db.getSupplierApplication(appId);

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }
      if (!await requireStaffApproval(
        req,
        res,
        session,
        `supplier_application_${action}`,
        'supplier_application',
        appId,
        { action, reviewNotes }
      )) return;

      if (action === 'approve') {
        const supplierUser = await db.getUser(application.email);
        if (!supplierUser || supplierUser.tier !== 'Supplier') {
          return res.status(409).json({ error: 'Supplier account is missing or invalid' });
        }
        if (supplierUser.email_verified !== true) {
          return res.status(409).json({
            error: 'The supplier must verify their email before the application can be approved.',
          });
        }

        await db.updateSupplierApplication(appId, session.userId, {
          status: 'approved',
          reviewNotes: reviewNotes || 'Application approved and account created'
        });

        await db.createSupplierProfile(supplierUser.id, {
          companyName: application.company_name,
          slug: application.company_name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          email: application.email,
          phone: application.phone,
          website: application.website || undefined,
          description: application.description || undefined,
          address: [
            application.address_line_1,
            application.address_line_2,
            application.city,
            application.state,
            application.postal_code,
          ].filter(Boolean).join(', '),
          country: application.country || undefined,
          isActive: true,
          productCategories: Array.isArray(application.product_categories)
            ? application.product_categories
            : application.product_categories
              ? String(application.product_categories).split(',').map((c: string) => c.trim())
              : []
        });
        await db.activateSupplierProfile(supplierUser.id);
        const guideUrl = `${process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || 'https://www.migistus.com'}/supplier-guide`;
        const onboardingMessage = [
          'Welcome to the MIGISTUS Supplier Network — your application has been approved.',
          '',
          'Your Supplier Launch Guide is ready:',
          guideUrl,
          '',
          'First steps:',
          '1. Complete and review your supplier profile.',
          '2. Open “Add Product For Review” from the supplier dashboard.',
          '3. Submit complete images, specifications, pricing, MOQ, capacity, lead time, policy, and color details.',
          '4. Respond to reviewer notes before a product can enter Voting.',
          '',
          'Your product stays private until MIGISTUS staff approves it. Reply here if you need onboarding help.',
        ].join('\n');
        const onboardingDelivery = await db.sendStaffDirectMessage({
          senderId: session.userId,
          recipientId: Number(supplierUser.id),
          content: onboardingMessage,
        });
        await db.createNotification({
          userId: Number(supplierUser.id),
          type: 'product_launch',
          title: 'Your supplier launch guide has arrived',
          message: 'MIGISTUS sent your onboarding guide and product submission instructions to your inbox.',
          actionUrl: `/messages?conversation=${onboardingDelivery.conversationId}`,
          actionText: 'Open guide',
          metadata: {
            conversationId: onboardingDelivery.conversationId,
            guideUrl,
          },
          priority: 'high',
        });

        const emailSent = await sendSupplierWelcomeEmail(
          application.email,
          application.company_name,
          supplierUser.id.toString()
        );

        if (!emailSent) {
          console.warn('Email sending failed, but supplier account was created');
        }

        return res.status(200).json({
          success: true,
          message: 'Application approved and supplier profile published',
          supplier: {
            id: supplierUser.id,
            email: supplierUser.email,
            username: supplierUser.username,
            emailSent
          }
        });

      } else {
        const status = action === 'reject' ? 'rejected' : 'revision-requested';
        const notes = String(reviewNotes || '').trim();
        if (!notes) {
          return res.status(400).json({ error: 'Review notes are required' });
        }

        await db.updateSupplierApplication(appId, session.userId, {
          status,
          reviewNotes: notes
        });

        const notification = await db.createNotification({
          userId: Number(application.user_id),
          type: 'product_launch',
          title: action === 'reject'
            ? 'Supplier application decision'
            : 'Supplier application revisions requested',
          message: notes,
          actionUrl: '/supplier-dashboard',
          actionText: action === 'reject' ? 'View decision' : 'Review requested changes',
          metadata: { applicationId: application.id, status },
          priority: 'high',
        });
        const decisionTemplate = emailTemplates.supplierApplicationDecision(
          application.company_name,
          status,
          notes,
          `${process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || 'https://www.migistus.com'}/supplier-dashboard`
        );
        await db.queueEmail({
          recipientEmail: application.email,
          recipientName: application.company_name,
          subject: decisionTemplate.subject,
          textContent: decisionTemplate.text,
          htmlContent: decisionTemplate.html,
          priority: 'high',
        });

        return res.status(200).json({
          success: true,
          message: action === 'reject'
            ? 'Application rejected and supplier notified'
            : 'Revision request sent to supplier',
          notificationId: notification.id,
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
