import { sql } from '@vercel/postgres';

export type ProfilePrivacy = {
  profile: 'public' | 'members' | 'private';
  location: 'full' | 'country' | 'hidden';
  onlineStatus: boolean;
  activity: 'public' | 'members' | 'private';
  parties: 'public' | 'members' | 'private';
  events: 'public' | 'members' | 'private';
  achievements: 'public' | 'members' | 'private';
  search: boolean;
  messages: 'anyone' | 'members' | 'following' | 'none';
};

export const defaultProfilePrivacy: ProfilePrivacy = {
  profile: 'public',
  location: 'country',
  onlineStatus: true,
  activity: 'public',
  parties: 'public',
  events: 'public',
  achievements: 'public',
  search: true,
  messages: 'members',
};

export const profileSections = [
  'overview',
  'activity',
  'reviews',
  'collections',
  'achievements',
  'parties',
  'events',
  'gallery',
  'about',
] as const;

export function normalizeProfileSections(order: unknown, hidden: unknown) {
  const normalizedOrder = Array.isArray(order)
    ? Array.from(new Set(order.filter((section): section is string =>
        typeof section === 'string' && profileSections.includes(section as typeof profileSections[number])
      )))
    : [];
  for (const section of profileSections) {
    if (!normalizedOrder.includes(section)) normalizedOrder.push(section);
  }
  return {
    sectionOrder: normalizedOrder,
    hiddenSections: Array.isArray(hidden)
      ? Array.from(new Set(hidden.filter((section): section is string =>
          typeof section === 'string' && profileSections.includes(section as typeof profileSections[number])
        )))
      : [],
  };
}

const textArray = (value: unknown, maxItems = 12, maxLength = 80) =>
  Array.isArray(value)
    ? Array.from(new Set(value.filter((item) => item !== null && item !== undefined).map((item) => String(item).trim().slice(0, maxLength)).filter(Boolean))).slice(0, maxItems)
    : [];

export function normalizeInterests(value: unknown) {
  return textArray(value, 20, 60);
}

export function normalizePrivacy(value: unknown): ProfilePrivacy {
  const input = value && typeof value === 'object' ? value as Partial<ProfilePrivacy> : {};
  const visibility = (candidate: unknown, fallback: 'public' | 'members' | 'private') =>
    candidate === 'public' || candidate === 'members' || candidate === 'private' ? candidate : fallback;
  return {
    profile: visibility(input.profile, 'public'),
    location: input.location === 'full' || input.location === 'hidden' || input.location === 'country' ? input.location : 'country',
    onlineStatus: input.onlineStatus !== false,
    activity: visibility(input.activity, 'public'),
    parties: visibility(input.parties, 'public'),
    events: visibility(input.events, 'public'),
    achievements: visibility(input.achievements, 'public'),
    search: input.search !== false,
    messages: input.messages === 'anyone' || input.messages === 'following' || input.messages === 'none' || input.messages === 'members'
      ? input.messages
      : 'members',
  };
}

export function publicPrivacyAllows(scope: 'public' | 'members' | 'private', viewerAuthenticated: boolean) {
  return scope === 'public' || (scope === 'members' && viewerAuthenticated);
}

export function sanitizeUserProfile(profile: Record<string, any>, viewerAuthenticated: boolean, isOwner = false) {
  if (!profile || (!isOwner && profile.privacy?.profile === 'private')) return null;
  if (!isOwner && profile.privacy?.profile === 'members' && !viewerAuthenticated) return null;
  const privacy = normalizePrivacy(profile.privacy);
  const result: Record<string, any> = { ...profile, privacy };
  if (!isOwner && privacy.location === 'hidden') delete result.location;
  if (!isOwner && privacy.location === 'country' && result.location) {
    result.location = { country: result.location.country };
  }
  if (!isOwner && !privacy.onlineStatus) result.is_invisible = true;
  if (!isOwner && !privacy.search) result.hiddenFromSearch = true;
  if (!isOwner && !publicPrivacyAllows(privacy.activity, viewerAuthenticated)) delete result.activity;
  if (!isOwner && !publicPrivacyAllows(privacy.achievements, viewerAuthenticated)) result.guild = { ...result.guild, achievements: [] };
  return result;
}

export function publicSupplierProfile(profile: Record<string, any>) {
  const allowed = [
    'id', 'user_id', 'company_name', 'slug', 'logo', 'banner', 'description',
    'website', 'country', 'certifications', 'product_categories', 'social_links',
    'rating', 'total_reviews', 'total_products', 'is_verified', 'is_active',
    'created_at', 'updated_at', 'public_profile', 'trust_metrics', 'profile_completeness',
  ];
  return Object.fromEntries(allowed
    .filter((key) => profile[key] !== undefined)
    .map((key) => [key, profile[key]]));
}

export function publicSupplierDraft(value: unknown) {
  const draft = value && typeof value === 'object' ? value as Record<string, any> : {};
  return {
    name: String(draft.name || '').trim().slice(0, 255),
    description: String(draft.description || '').trim().slice(0, 5000),
    website: String(draft.website || '').trim().slice(0, 500),
    email: String(draft.email || '').trim().slice(0, 255),
    phone: String(draft.phone || '').trim().slice(0, 50),
    logo: String(draft.logo || '').trim().slice(0, 1000),
    bannerImage: String(draft.bannerImage || '').trim().slice(0, 1000),
    location: {
      city: String(draft.location?.city || '').trim().slice(0, 120),
      state: String(draft.location?.state || '').trim().slice(0, 120),
      country: String(draft.location?.country || '').trim().slice(0, 120),
    },
    businessInfo: {
      businessName: String(draft.businessInfo?.businessName || '').trim().slice(0, 255),
      businessType: String(draft.businessInfo?.businessType || '').trim().slice(0, 80),
      yearEstablished: Number(draft.businessInfo?.yearEstablished) || null,
    },
    contactInfo: {
      primaryContact: String(draft.contactInfo?.primaryContact || '').trim().slice(0, 255),
      supportEmail: String(draft.contactInfo?.supportEmail || '').trim().slice(0, 255),
      supportPhone: String(draft.contactInfo?.supportPhone || '').trim().slice(0, 50),
    },
    shippingInfo: {
      shippingMethods: textArray(draft.shippingInfo?.shippingMethods, 20, 100),
      averageProcessingTime: String(draft.shippingInfo?.averageProcessingTime || '').trim().slice(0, 120),
      regionsServed: textArray(draft.shippingInfo?.regionsServed, 30, 100),
    },
    socialMedia: Object.fromEntries(
      ['facebook', 'twitter', 'instagram', 'linkedin', 'youtube'].map((key) => [key, String(draft.socialMedia?.[key] || '').trim().slice(0, 500)])
    ),
    certifications: textArray(draft.certifications, 30, 160),
    specialties: textArray(draft.specialties, 30, 120),
    story: String(draft.story || draft.description || '').trim().slice(0, 5000),
    teamStory: String(draft.teamStory || '').trim().slice(0, 3000),
    sourcingStandards: String(draft.sourcingStandards || '').trim().slice(0, 3000),
    qualityProcess: String(draft.qualityProcess || '').trim().slice(0, 3000),
    minimumOrderValue: Math.max(0, Number(draft.minimumOrderValue) || 0),
    paymentTerms: String(draft.paymentTerms || '').trim().slice(0, 1000),
    returnPolicy: String(draft.returnPolicy || '').trim().slice(0, 3000),
  };
}

export function restrictedSupplierMetadata(value: unknown) {
  const draft = value && typeof value === 'object' ? value as Record<string, any> : {};
  return {
    businessType: String(draft.businessInfo?.businessType || '').slice(0, 80),
    taxIdLast4: String(draft.businessInfo?.taxId || '').replace(/\s/g, '').slice(-4),
    registrationLast4: String(draft.businessInfo?.registrationNumber || '').replace(/\s/g, '').slice(-4),
    primaryEmail: Boolean(draft.contactInfo?.primaryEmail),
    bankingManagedExternally: true,
  };
}

export function profileCompletion(profile: Record<string, any>, type: 'user' | 'supplier') {
  const checks = type === 'user'
    ? [profile.bio, profile.avatar, profile.banner, profile.interests?.length, profile.links?.length, profile.featured_post_id, profile.featured_product_id]
    : [
        profile.company_name, profile.logo, profile.banner, profile.description, profile.website,
        profile.product_categories?.length, profile.certifications?.length,
        profile.public_profile?.story, profile.public_profile?.shipping?.averageProcessingTime,
        profile.public_profile?.capabilities?.returnPolicy,
      ];
  return Math.round(checks.filter(Boolean).length / checks.length * 100);
}

export async function recordProfileAnalytics(
  profileType: 'user' | 'supplier',
  profileId: number,
  event: 'views' | 'product_clicks' | 'follows' | 'contact_clicks' | 'event_clicks' | 'shares'
) {
  if (!Number.isInteger(profileId)) return;
  const column = event;
  await sql.query(
    `INSERT INTO profile_analytics_daily (profile_type, profile_id, day, ${column})
     VALUES ($1, $2, CURRENT_DATE, 1)
     ON CONFLICT (profile_type, profile_id, day)
     DO UPDATE SET ${column} = profile_analytics_daily.${column} + 1`,
    [profileType, profileId]
  );
}
