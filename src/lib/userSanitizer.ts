type UserRecord = Record<string, unknown>;

function value(user: UserRecord, camel: string, snake: string): unknown {
  return user[camel] !== undefined ? user[camel] : user[snake];
}

function pick(user: UserRecord, fields: string[]) {
  const result: UserRecord = {};

  for (const field of fields) {
    const snake = field.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
    const current = value(user, field, snake);
    if (current !== undefined) {
      result[field] = current;
    }
  }

  return result;
}

const publicFields = [
  'id',
  'username',
  'email',
  'tier',
  'firstName',
  'lastName',
  'country',
  'state',
  'city',
  'avatar',
  'bio',
  'joinDate',
  'createdAt',
  'verified',
  'banned',
  'guildCoins',
  'avatarEffect',
  'profileEffect',
  'displayNameFont',
  'displayNameEffect',
  'displayNameColor',
  'displayNameColorSecondary',
  'location',
  'badges',
  'titles',
  'stats',
  'guild',
  'interests',
  'privacy',
  'sectionOrder',
  'hiddenSections',
  'comprehensive',
];

const adminFields = [
  'wallet',
  'phoneNumber',
  'dateOfBirth',
  'emailVerified',
  'isActive',
  'mutedUntil',
  'lastLogin',
  'updatedAt',
  'stripeCustomerId',
  'stripeSubscriptionId',
  'stripeSubscriptionStatus',
  'subscriptionCurrentPeriodEnd',
];

export function sanitizePublicUser(user: UserRecord): UserRecord {
  return pick(user, publicFields);
}

export function sanitizeAdminUser(user: UserRecord): UserRecord {
  return {
    ...sanitizePublicUser(user),
    ...pick(user, adminFields),
  };
}
