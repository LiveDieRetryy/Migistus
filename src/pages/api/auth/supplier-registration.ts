import { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { getClientIp, isRateLimited } from '@/lib/rateLimit';
import { emitNotification } from '@/utils/socketEmitter';
import { emailTemplates, sendEmail } from '@/lib/email';
import { randomInt } from 'crypto';
import { validateNewPassword } from '@/lib/passwords';
const CURRENT_SUPPLIER_APPLICATION_TERMS_VERSION = '2026-12-30';

function generateVerificationCode() {
  return randomInt(100000, 1000000).toString();
}

async function generateUniqueVerificationCode(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = generateVerificationCode();
    if (!await db.getVerificationToken(code)) return code;
  }
  throw new Error('Unable to generate a unique verification code');
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'POST') {
    const rateLimitKey = `supplier-application:${getClientIp(req)}`;
    if (isRateLimited(rateLimitKey, 5, 60 * 60 * 1000)) {
      return res.status(429).json({ error: 'Too many applications. Please try again later.' });
    }

    let createdSupplierUserId: number | null = null;
    let normalizedEmail: string | null = null;

    try {
      const {
        companyName,
        contactPerson,
        contactTitle,
        email,
        phone,
        addressLine1,
        addressLine2,
        city,
        state,
        postalCode,
        country,
        productCategories,
        businessDescription,
        website,
        yearsInBusiness,
        expectedVolume,
        businessType,
        registrationNumber,
        taxId,
        warehouseName,
        warehouseAddress,
        warehouseCity,
        warehouseState,
        warehousePostalCode,
        warehouseCountry,
        fulfillmentModel,
        monthlyCapacity,
        averageDispatchDays,
        shippingRegions,
        shippingCarriers,
        productExamples,
        minimumOrderQuantity,
        leadTimeDays,
        priceRange,
        fulfillmentProofUrl,
        registrationProofUrl,
        insuranceProofUrl,
        certificationUrls,
        complianceNotes,
        termsAccepted,
        password,
        confirmPassword,
      } = req.body;

      // Validate required fields
      if (!companyName || !contactPerson || !email || !phone || !addressLine1 ||
          !city || !postalCode || !country || !productCategories ||
          !businessDescription || !yearsInBusiness || !expectedVolume ||
          !warehouseAddress || !warehouseCity || !warehouseCountry ||
          !fulfillmentModel || !monthlyCapacity || !averageDispatchDays ||
          !productExamples || !termsAccepted) {
        return res.status(400).json({ error: 'All required fields must be filled' });
      }
      const passwordError = validateNewPassword(password);
      if (passwordError) {
        return res.status(400).json({ error: passwordError });
      }
      if (password !== confirmPassword) {
        return res.status(400).json({ error: 'Passwords do not match' });
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({ error: 'Invalid email format' });
      }

      // Check if email already has an application
      const existingApplications = await db.getSupplierApplications();
      const existingApplication = existingApplications.find((app: any) => 
        app.email.toLowerCase() === email.toLowerCase()
      );

      if (existingApplication) {
        return res.status(409).json({ 
          error: 'An application with this email already exists' 
        });
      }
      if (await db.getUser(email.toLowerCase())) {
        return res.status(409).json({ error: 'An account with this email already exists' });
      }

      const proofUrls = [
        fulfillmentProofUrl,
        registrationProofUrl,
        insuranceProofUrl,
        ...(Array.isArray(certificationUrls) ? certificationUrls : []),
      ].filter(Boolean);
      if (proofUrls.some((value: string) => {
        try {
          return new URL(String(value)).protocol !== 'https:';
        } catch {
          return true;
        }
      })) {
        return res.status(400).json({ error: 'All document links must be valid HTTPS URLs' });
      }

      if (!fulfillmentProofUrl) {
        return res.status(400).json({ error: 'Proof of fulfillment is required' });
      }

      const usernameBase = String(companyName).toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40) || 'supplier';
      let username = usernameBase;
      let suffix = 1;
      while (await db.getUserByUsername(username)) {
        username = `${usernameBase}-${suffix++}`;
      }
      const supplierUser = await db.createUser({
        username,
        email: email.toLowerCase(),
        password,
        tier: 'Supplier',
        firstName: String(contactPerson).trim().split(' ')[0],
        lastName: String(contactPerson).trim().split(' ').slice(1).join(' '),
        country,
        state,
        city,
        phoneNumber: phone,
      });
      createdSupplierUserId = Number(supplierUser.id);
      normalizedEmail = email.toLowerCase();
      await db.updateUser(supplierUser.id, { emailVerified: false });

      const newApplication = await db.createSupplierApplication(supplierUser.id, {
        companyName: String(companyName).trim().slice(0, 255),
        contactPerson: String(contactPerson).trim().slice(0, 255),
        contactTitle: String(contactTitle || '').trim().slice(0, 255),
        email: email.toLowerCase(),
        phone,
        website: website || '',
        description: businessDescription,
        productCategories: String(productCategories).split(',').map((value: string) => value.trim()).filter(Boolean),
        certifications: Array.isArray(certificationUrls) ? certificationUrls : [],
        addressLine1,
        addressLine2,
        city,
        state,
        postalCode,
        country,
        yearsInBusiness,
        expectedVolume,
        applicationDetails: {
          businessType,
          registrationNumber,
          taxId,
          warehouse: {
            name: warehouseName,
            address: warehouseAddress,
            city: warehouseCity,
            state: warehouseState,
            postalCode: warehousePostalCode,
            country: warehouseCountry,
            fulfillmentModel,
            monthlyCapacity,
            averageDispatchDays,
            shippingRegions,
            shippingCarriers,
          },
          products: {
            examples: productExamples,
            minimumOrderQuantity,
            leadTimeDays,
            priceRange,
          },
          evidence: {
            fulfillmentProofUrl,
            registrationProofUrl,
            insuranceProofUrl,
            certificationUrls: Array.isArray(certificationUrls) ? certificationUrls : [],
            complianceNotes,
          },
          termsAccepted: true,
          termsAcceptedAt: new Date().toISOString(),
        },
        termsVersion: CURRENT_SUPPLIER_APPLICATION_TERMS_VERSION,
        termsAcceptedAt: new Date().toISOString(),
        termsAcceptedIp: getClientIp(req),
      });
      await db.createSupplierProfile(supplierUser.id, {
        companyName,
        slug: username,
        email: email.toLowerCase(),
        phone,
        website: website || undefined,
        description: businessDescription,
        address: [addressLine1, addressLine2, city, state, postalCode].filter(Boolean).join(', '),
        country,
        productCategories: String(productCategories).split(',').map((value: string) => value.trim()).filter(Boolean),
        certifications: Array.isArray(certificationUrls) ? certificationUrls : [],
        isActive: false,
      });

      const verificationCode = await generateUniqueVerificationCode();
      await db.createVerificationToken(
        email.toLowerCase(),
        verificationCode,
        new Date(Date.now() + 60 * 60 * 1000)
      );
      const verificationUrl = `${process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || 'https://www.migistus.com'}/verify-email?code=${verificationCode}&email=${encodeURIComponent(email.toLowerCase())}&supplier=1`;
      const applicationTemplate = emailTemplates.supplierApplicationReceived(
        companyName,
        verificationCode,
        verificationUrl,
        60
      );
      try {
        const sent = await sendEmail({
          to: email.toLowerCase(),
          subject: applicationTemplate.subject,
          text: applicationTemplate.text,
          html: applicationTemplate.html,
        });
        if (!sent) throw new Error('Email transport returned false');
      } catch (emailError) {
        console.error('Failed to send supplier application email:', emailError);
        await db.queueEmail({
          recipientEmail: email.toLowerCase(),
          recipientName: companyName,
          subject: applicationTemplate.subject,
          textContent: applicationTemplate.text,
          htmlContent: applicationTemplate.html,
          priority: 'high',
        });
      }

      const admins = (await db.getAllUsers()).filter((user: any) => user.tier === 'Admin');
      const reviewUrl = '/kingdom/suppliers';
      if (admins[0]) {
        try {
          await db.sendStaffDirectMessage({
            senderId: Number(admins[0].id),
            recipientId: Number(supplierUser.id),
            content: [
              'Welcome to MIGISTUS Supplier Review.',
              '',
              'To progress your application:',
              '1. Verify your email and sign in.',
              '2. Complete your private supplier profile.',
              '3. Reply here with any requested warehouse, fulfillment, business, or compliance documents.',
              '4. Answer MIGISTUS staff questions in this conversation.',
              '',
              'Your application, public profile, and product tools remain private until staff approval. Ask questions here at any time.',
            ].join('\n'),
          });
        } catch (messageError) {
          console.error('Failed to create supplier onboarding conversation:', messageError);
        }
      }
      for (const admin of admins) {
        try {
          const notification = await db.createNotification({
            userId: Number(admin.id),
            type: 'product_launch',
            title: 'New supplier application awaiting review',
            message: `${newApplication.company_name} submitted a detailed supplier application.`,
            actionUrl: reviewUrl,
            actionText: 'Review application',
            metadata: { applicationId: newApplication.id },
            priority: 'high',
          });
          await emitNotification(Number(admin.id), {
            id: Number(notification.id),
            type: notification.type,
            title: notification.title,
            message: notification.message,
            data: notification.metadata,
          });
          await db.queueEmail({
            recipientEmail: admin.email,
            recipientName: admin.username,
            subject: `Supplier application: ${newApplication.company_name}`,
            textContent: `${newApplication.company_name} submitted a supplier application. Review it at ${process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || 'https://www.migistus.com'}${reviewUrl}`,
            htmlContent: `<p><strong>${String(newApplication.company_name).replace(/[&<>"']/g, '')}</strong> submitted a supplier application.</p><p><a href="${process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || 'https://www.migistus.com'}${reviewUrl}">Review application</a></p>`,
            priority: 'high',
          });
        } catch (notificationError) {
          console.error('Failed to notify admin about supplier application:', notificationError);
        }
      }

      createdSupplierUserId = null;
      normalizedEmail = null;
      return res.status(200).json({ 
        message: 'Application submitted successfully',
        applicationId: newApplication.id,
        email: email.toLowerCase(),
        requiresVerification: true,
      });

    } catch (error) {
      if (normalizedEmail) {
        try {
          await db.deleteVerificationTokensForEmail(normalizedEmail);
        } catch (cleanupError) {
          console.error('Failed to clean up verification token:', cleanupError);
        }
      }
      if (createdSupplierUserId) {
        try {
          await db.deleteUser(createdSupplierUserId);
        } catch (cleanupError) {
          console.error('Failed to roll back supplier registration:', cleanupError);
        }
      }
      console.error('Supplier registration error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  } else if (req.method === 'GET') {
    // GET endpoint for admin to view applications
    const session = await requireAdmin(req, res);
    if (!session) return;

    try {
      const applications = await Promise.all((await db.getSupplierApplications()).map(async (application: any) => ({
        ...application,
        companyName: application.company_name,
        contactPerson: application.contact_person,
        contactTitle: application.contact_title,
        address: [
          application.address_line_1,
          application.address_line_2,
          application.city,
          application.state,
          application.postal_code,
          application.country,
        ].filter(Boolean).join(', '),
        businessDescription: application.description,
        productCategories: application.product_categories || [],
        yearsInBusiness: application.years_in_business,
        expectedVolume: application.expected_volume,
        submittedAt: application.submitted_at,
        details: application.application_details || {},
        documentRequests: application.user_id
          ? await db.getSupplierDocumentRequests(Number(application.user_id))
          : [],
        supplierProfile: application.user_id
          ? await db.getSupplierProfileByUserId(Number(application.user_id))
          : null,
        staffConversationId: application.user_id
          ? (await db.getConversationBetweenUsers(session.userId, Number(application.user_id)))?.id || null
          : null,
      })));
      return res.status(200).json({ applications });
    } catch (error) {
      console.error('Error fetching applications:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  } else {
    res.setHeader('Allow', ['POST', 'GET']);
    res.status(405).json({ error: 'Method not allowed' });
  }
}
