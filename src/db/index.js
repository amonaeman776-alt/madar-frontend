import { openDB } from 'idb';

export const DB_NAME = 'madar-db';
export const DB_VERSION = 1;

export const STORES = {
  alerts: 'alerts',
  reports: 'reports',
  priority: 'priority',
  meta: 'meta',
};

let dbPromise = null;

export function openDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORES.alerts)) {
          const alerts = db.createObjectStore(STORES.alerts, { keyPath: 'id' });
          alerts.createIndex('alert_datetime', 'alert_datetime');
        }

        if (!db.objectStoreNames.contains(STORES.reports)) {
          const reports = db.createObjectStore(STORES.reports, { keyPath: 'id' });
          reports.createIndex('tent_number', 'tent_number');
          reports.createIndex('status', 'status');
          reports.createIndex('type', 'type');
        }

        if (!db.objectStoreNames.contains(STORES.priority)) {
          const priority = db.createObjectStore(STORES.priority, { keyPath: 'id' });
          priority.createIndex('tent_number', 'tent_number', { unique: true });
          priority.createIndex('checkin_status', 'checkin_status');
        }

        if (!db.objectStoreNames.contains(STORES.meta)) {
          db.createObjectStore(STORES.meta, { keyPath: 'key' });
        }
      },
    }).catch((err) => {
      dbPromise = null;
      throw err;
    });
  }

  return dbPromise;
}

export function createId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  // Fallback for older Android WebViews without crypto.randomUUID
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function requestPersistentStorage() {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.storage &&
      typeof navigator.storage.persist === 'function'
    ) {
      return await navigator.storage.persist();
    }
  } catch {
    // Silent best-effort request; never block app startup
  }
  return false;
}

export async function wipeAllData() {
  const db = await openDb();
  const tx = db.transaction(
    [STORES.alerts, STORES.reports, STORES.priority, STORES.meta],
    'readwrite'
  );
  await Promise.all([
    tx.objectStore(STORES.alerts).clear(),
    tx.objectStore(STORES.reports).clear(),
    tx.objectStore(STORES.priority).clear(),
    tx.objectStore(STORES.meta).clear(),
    tx.done,
  ]);
}
