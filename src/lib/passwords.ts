export const MIN_PASSWORD_LENGTH = 10;
export const BCRYPT_COST = 12;
const COMMON_COMPROMISED_PASSWORDS = new Set([
  'password1', 'password123', 'qwerty12345', 'letmein123', 'welcome123',
  'iloveyou1', 'admin12345', 'changeme123',
]);

export function validateNewPassword(password: unknown): string | null {
  if (typeof password !== 'string') return 'Password is required';
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  if (password.length > 128) return 'Password must be no longer than 128 characters';

  const characterTypes = [
    /[a-z]/,
    /[A-Z]/,
    /[0-9]/,
    /[^A-Za-z0-9]/,
  ].filter((pattern) => pattern.test(password)).length;
  if (characterTypes < 2) {
    return 'Use at least two character types, such as letters and numbers';
  }

  if (/(.)\1{3,}|^password\d*|^qwerty\d*|^admin\d*|^1234567890$/i.test(password)) {
    return 'Choose a less predictable password';
  }
  if (COMMON_COMPROMISED_PASSWORDS.has(password.toLowerCase())) {
    return 'This password is too commonly used';
  }

  return null;
}

export function needsPasswordRehash(hash: string): boolean {
  const match = /^\$2[aby]\$(\d{2})\$/.exec(hash);
  return !match || Number(match[1]) < BCRYPT_COST;
}
