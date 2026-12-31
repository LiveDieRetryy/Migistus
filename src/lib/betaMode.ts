import { db } from '@/lib/db';

const BETA_MODE_SETTING_KEY = 'beta_mode_enabled';

export async function isBetaModeEnabled(): Promise<boolean> {
  const setting = await db.getSystemSetting(BETA_MODE_SETTING_KEY);
  if (setting) {
    return String(setting.value).toLowerCase() === 'true';
  }

  return process.env.NEXT_PUBLIC_BETA_MODE_ENABLED !== 'false';
}

export async function setBetaModeEnabled(enabled: boolean, adminId: number) {
  return db.updateSystemSetting(
    BETA_MODE_SETTING_KEY,
    enabled,
    adminId,
    'Controls password-protected public beta access'
  );
}
