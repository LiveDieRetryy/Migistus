import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalizeInterests,
  normalizePrivacy,
  normalizeProfileSections,
  profileCompletion,
  publicSupplierDraft,
  publicSupplierProfile,
} from '../src/lib/profiles';

test('profile interests are deduplicated and capped', () => {
  assert.deepEqual(normalizeInterests(['Gaming', 'Gaming', '  Collectibles ', '', null]), ['Gaming', 'Collectibles']);
});

test('profile privacy normalizes unsafe values to public-safe defaults', () => {
  assert.deepEqual(normalizePrivacy({
    profile: 'secret',
    location: 'postal-address',
    messages: 'anyone',
    onlineStatus: false,
  }), {
    profile: 'public',
    location: 'country',
    onlineStatus: false,
    activity: 'public',
    parties: 'public',
    events: 'public',
    achievements: 'public',
    search: true,
    messages: 'anyone',
  });
});

test('supplier public draft excludes tax and banking data', () => {
  const draft = publicSupplierDraft({
    name: 'Acme',
    description: 'A supplier',
    businessInfo: { taxId: 'secret-tax', registrationNumber: 'secret-registration' },
    bankingInfo: { accountNumber: 'secret-account', routingNumber: 'secret-routing' },
  });
  assert.equal(JSON.stringify(draft).includes('secret'), false);
});

test('supplier public response contains no restricted profile fields', () => {
  const profile = publicSupplierProfile({
    id: 1,
    company_name: 'Acme',
    profile_details: { bankingInfo: { accountNumber: 'secret' } },
    restricted_metadata: { taxIdLast4: '1234' },
    address: 'private address',
    email: 'private@example.com',
  });
  assert.equal('profile_details' in profile, false);
  assert.equal('restricted_metadata' in profile, false);
  assert.equal('address' in profile, false);
  assert.equal('email' in profile, false);
});

test('profile completion rewards public profile readiness', () => {
  assert.equal(profileCompletion({
    bio: 'Bio',
    avatar: '/avatar.png',
    banner: null,
    interests: ['Games'],
    links: [],
  }, 'user'), 43);
});

test('profile section ordering is allowlisted, complete, and deduplicated', () => {
  assert.deepEqual(
    normalizeProfileSections(['gallery', 'activity', 'unknown', 'gallery'], ['events', 'events', 'pronouns']),
    {
      sectionOrder: ['gallery', 'activity', 'overview', 'reviews', 'collections', 'achievements', 'parties', 'events', 'about'],
      hiddenSections: ['events'],
    }
  );
});
