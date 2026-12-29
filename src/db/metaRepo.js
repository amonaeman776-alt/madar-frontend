import { STORES, openDb } from './index.js';

export const DEFAULT_RETENTION_DAYS = 14;
const ALLOWED_RETENTION_DAYS = new Set([7, 14, 30, null]);

export const META_KEYS = {
  retentionDays: 'retention_days',
  privacyBannerDismissed: 'privacy_banner_dismissed',
};

export async function getMeta(key, fallback = null) {
  const db = await openDb();
  const entry = await db.get(STORES.meta, key);
  return entry ? entry.value : fallback;
}

export async function setMeta(key, value) {
  const db = await openDb();
  await db.put(STORES.meta, {
    key,
    value,
    updated_at: new Date().toISOString(),
  });
}

export async function getRetentionDays() {
  const value = await getMeta(META_KEYS.retentionDays, DEFAULT_RETENTION_DAYS);
  return ALLOWED_RETENTION_DAYS.has(value) ? value : DEFAULT_RETENTION_DAYS;
}

export async function setRetentionDays(days) {
  const normalized = days === null || days === 'off' ? null : Number(days);
  if (!ALLOWED_RETENTION_DAYS.has(normalized)) {
    throw new Error('invalid_retention_days');
  }
  await setMeta(META_KEYS.retentionDays, normalized);
  return normalized;
}

export async function isPrivacyBannerDismissed() {
  return Boolean(await getMeta(META_KEYS.privacyBannerDismissed, false));
}

export async function setPrivacyBannerDismissed(dismissed) {
  await setMeta(META_KEYS.privacyBannerDismissed, Boolean(dismissed));
}
