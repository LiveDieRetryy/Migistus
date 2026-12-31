export const MASTER_ADMIN_EMAIL = (
  process.env.MASTER_ADMIN_EMAIL
  || 'Migistuss@gmail.com'
).toLowerCase();

export function isMasterAdminEmail(email: string): boolean {
  return Boolean(MASTER_ADMIN_EMAIL)
    && email.toLowerCase().trim() === MASTER_ADMIN_EMAIL;
}
