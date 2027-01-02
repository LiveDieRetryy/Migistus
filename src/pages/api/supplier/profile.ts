import { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';
import { getClientIp } from '@/lib/rateLimit';
import { profileCompletion, publicSupplierDraft, restrictedSupplierMetadata } from '@/lib/profiles';

const CURRENT_SUPPLIER_TERMS_VERSION = '2026-01-01';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getSessionFromRequest(req);
  if (!session || session.tier !== 'Supplier') {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  if (req.method === 'GET') {
    const profile = await db.getSupplierProfileByUserId(session.userId);
    if (!profile) return res.status(404).json({ error: 'Supplier profile not found' });
    const application = await db.getSupplierApplicationByUserId(session.userId);
    return res.status(200).json({
      profile,
      approvalStatus: profile.is_active
        ? 'approved'
        : profile.is_verified
          ? 'suspended'
          : application?.status || 'pending-review',
      suspensionReason: profile.suspension_reason || '',
      reviewNotes: application?.review_notes || '',
      reviewedAt: application?.reviewed_at || null,
      operationalAccess: Boolean(
        profile.is_active
        && profile.is_verified
        && profile.terms_version === CURRENT_SUPPLIER_TERMS_VERSION
        && profile.terms_accepted_at
      ),
      termsVersion: CURRENT_SUPPLIER_TERMS_VERSION,
      onboardingSeenAt: profile.profile_details?.onboardingSeenAt || null,
      completeness: profileCompletion(profile, 'supplier'),
      checklist: [
        { id: 'email', label: 'Email verified', complete: Boolean((await db.getUserById(session.userId))?.email_verified) },
        { id: 'profile', label: 'Private supplier profile started', complete: Boolean(profile.profile_details && Object.keys(profile.profile_details).length > 0) },
        { id: 'application', label: 'Application submitted', complete: Boolean(application) },
        { id: 'approval', label: 'MIGISTUS staff approval', complete: Boolean(profile.is_active && profile.is_verified) },
        { id: 'agreement', label: 'Supplier Agreement accepted', complete: Boolean(profile.terms_accepted_at && profile.terms_version === CURRENT_SUPPLIER_TERMS_VERSION) },
      ],
    });
  }

  if (req.method === 'PUT') {
    const draft = req.body.profile;
    const safeDraft = publicSupplierDraft(draft);
    if (!safeDraft.name) {
      return res.status(400).json({ error: 'A complete supplier profile draft is required' });
    }

    const profile = await db.updateSupplierProfileDraft(session.userId, {
      companyName: safeDraft.name,
      description: safeDraft.description,
      website: safeDraft.website,
      email: safeDraft.email,
      phone: safeDraft.phone,
      address: safeDraft.location ? [
        safeDraft.location.city,
        safeDraft.location.state,
      ].filter(Boolean).join(', ') : undefined,
      country: safeDraft.location.country,
      productCategories: safeDraft.specialties,
      certifications: safeDraft.certifications,
      profileDetails: safeDraft,
      publicProfile: {
        story: safeDraft.story,
        teamStory: safeDraft.teamStory,
        sourcingStandards: safeDraft.sourcingStandards,
        qualityProcess: safeDraft.qualityProcess,
        specialties: safeDraft.specialties,
        socialMedia: safeDraft.socialMedia,
        shipping: safeDraft.shippingInfo,
        capabilities: {
          minimumOrderValue: safeDraft.minimumOrderValue,
          paymentTerms: safeDraft.paymentTerms,
          returnPolicy: safeDraft.returnPolicy,
        },
      },
      restrictedMetadata: restrictedSupplierMetadata(draft),
      completeness: profileCompletion({
        ...safeDraft,
        company_name: safeDraft.name,
        product_categories: safeDraft.specialties,
        public_profile: {
          story: safeDraft.story,
          shipping: safeDraft.shippingInfo,
          capabilities: { returnPolicy: safeDraft.returnPolicy },
        },
      }, 'supplier'),
    });

    if (!profile) return res.status(404).json({ error: 'Supplier profile not found' });
    return res.status(200).json({
      profile,
      completeness: profile.profile_completeness,
      approvalStatus: profile.is_active ? 'approved' : 'pending-review',
    });
  }

  if (req.method === 'POST' && req.body.action === 'accept-terms') {
    if (req.body.termsVersion !== CURRENT_SUPPLIER_TERMS_VERSION || req.body.accepted !== true) {
      return res.status(400).json({ error: 'Current supplier terms must be explicitly accepted' });
    }

    if (req.method === 'POST' && req.body.action === 'acknowledge-onboarding') {
      const profile = await db.recordSupplierOnboardingSeen(session.userId);
      if (!profile) return res.status(404).json({ error: 'Supplier profile not found' });
      return res.status(200).json({ profile });
    }
    try {
      const profile = await db.acceptSupplierTerms({
        userId: session.userId,
        termsVersion: CURRENT_SUPPLIER_TERMS_VERSION,
        ipAddress: getClientIp(req),
        userAgent: req.headers['user-agent'],
      });
      return res.status(200).json({ profile, operationalAccess: true });
    } catch (error) {
      console.error('Failed to accept supplier terms:', error);
      return res.status(409).json({ error: 'Terms can only be accepted by an approved supplier' });
    }
  }

  if (req.method === 'POST' && req.body.action === 'resubmit') {
    const application = await db.resubmitSupplierApplication(session.userId);
    if (!application) {
      return res.status(409).json({ error: 'Only revision-requested applications can be resubmitted' });
    }

    const admins = (await db.getAllUsers()).filter((user: any) => user.tier === 'Admin');
    for (const admin of admins) {
      await db.createNotification({
        userId: Number(admin.id),
        type: 'product_launch',
        title: 'Supplier application revised',
        message: `${application.company_name} resubmitted their application after requested revisions.`,
        actionUrl: '/kingdom/suppliers',
        actionText: 'Review application',
        metadata: { applicationId: application.id },
        priority: 'high',
      });
    }
    return res.status(200).json({ application });
  }

  res.setHeader('Allow', ['GET', 'PUT', 'POST']);
  return res.status(405).json({ error: 'Method not allowed' });
}
