import { STORES, createId, openDb } from './index.js';

const SEVERITIES = new Set(['normal', 'warning', 'urgent']);
const RAIN_LEVELS = new Set(['none', 'light', 'heavy']);
const WIND_LEVELS = new Set(['none', 'moderate', 'strong']);
const MAX_SUMMARY_LENGTH = 400;
const MAX_TIME_WINDOW_LENGTH = 80;

function normalizeText(value, maxLength) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : null;
}

export async function listAlerts() {
  const db = await openDb();
  const items = await db.getAll(STORES.alerts);
  return items.sort((a, b) =>
    (b.alert_datetime || b.created_at || '').localeCompare(
      a.alert_datetime || a.created_at || ''
    )
  );
}

export async function getAlert(id) {
  const db = await openDb();
  return db.get(STORES.alerts, id);
}

export async function saveAlert(input) {
  const db = await openDb();
  const now = new Date().toISOString();
  const existing = input.id ? await db.get(STORES.alerts, input.id) : null;

  const record = {
    id: existing ? existing.id : input.id || createId(),
    severity: SEVERITIES.has(input.severity) ? input.severity : 'normal',
    rain_level: RAIN_LEVELS.has(input.rain_level) ? input.rain_level : 'none',
    wind_level: WIND_LEVELS.has(input.wind_level) ? input.wind_level : 'none',
    alert_datetime:
      typeof input.alert_datetime === 'string' && input.alert_datetime
        ? input.alert_datetime
        : existing?.alert_datetime || now,
    time_window: normalizeText(input.time_window, MAX_TIME_WINDOW_LENGTH),
    summary_ar: normalizeText(input.summary_ar, MAX_SUMMARY_LENGTH),
    source: 'manual',
    created_at: existing ? existing.created_at : now,
    updated_at: now,
  };

  await db.put(STORES.alerts, record);
  return record;
}

export async function deleteAlert(id) {
  const db = await openDb();
  await db.delete(STORES.alerts, id);
}

export async function deleteAlertsOlderThan(cutoffIso) {
  const db = await openDb();
  const tx = db.transaction(STORES.alerts, 'readwrite');
  const store = tx.objectStore(STORES.alerts);
  let cursor = await store.openCursor();
  let deletedCount = 0;

  while (cursor) {
    const timestamp = cursor.value.alert_datetime || cursor.value.created_at;
    if (timestamp && timestamp < cutoffIso) {
      await cursor.delete();
      deletedCount += 1;
    }
    cursor = await cursor.continue();
  }

  await tx.done;
  return deletedCount;
}
export async function bulkUpsertAlerts(items = []) {
  if (!Array.isArray(items) || items.length === 0) return 0;
  const db = await openDb();
  const tx = db.transaction(STORES.alerts, 'readwrite');
  const store = tx.objectStore(STORES.alerts);
  const now = new Date().toISOString();
  let count = 0;

  for (const input of items) {
    if (!input?.id) continue;
    const existing = await store.get(input.id);
    const createdAt = input.created_at || input.createdAt || existing?.created_at || now;
    const updatedAt = input.updated_at || input.updatedAt || now;
    const summaryRaw = input.summary_ar ?? input.summaryAr ?? input.message ?? existing?.summary_ar ?? null;

    const record = {
      id: input.id,
      severity: SEVERITIES.has(input.severity) ? input.severity : existing?.severity || 'normal',
      rain_level: RAIN_LEVELS.has(input.rain_level || input.rainLevel)
        ? input.rain_level || input.rainLevel
        : existing?.rain_level || 'none',
      wind_level: WIND_LEVELS.has(input.wind_level || input.windLevel)
        ? input.wind_level || input.windLevel
        : existing?.wind_level || 'none',
      alert_datetime:
        input.alert_datetime || input.alertDatetime || existing?.alert_datetime || createdAt,
      time_window: normalizeText(
        input.time_window ?? input.timeWindow ?? existing?.time_window,
        MAX_TIME_WINDOW_LENGTH
      ),
      summary_ar: normalizeText(summaryRaw, MAX_SUMMARY_LENGTH),
      source: input.source || existing?.source || 'manual',
      created_at: createdAt,
      updated_at: updatedAt,
    };

    await store.put(record);
    count += 1;
  }

  await tx.done;
  return count;
}
