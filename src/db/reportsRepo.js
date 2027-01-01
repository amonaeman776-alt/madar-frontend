import { STORES, createId, openDb } from './index.js';

const REPORT_TYPES = new Set(['flooded', 'damaged', 'needs_help']);
const REPORT_STATUSES = new Set(['open', 'resolved']);

function normalizeTentNumber(value) {
  return String(value ?? '').trim().toUpperCase();
}

export async function listReports() {
  const db = await openDb();
  const items = await db.getAll(STORES.reports);
  return items.sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
}

export async function getReport(id) {
  const db = await openDb();
  return db.get(STORES.reports, id);
}

export async function saveReport(input) {
  const db = await openDb();
  const now = new Date().toISOString();
  const existing = input.id ? await db.get(STORES.reports, input.id) : null;
  const tentNumber = normalizeTentNumber(input.tent_number);
  const type = REPORT_TYPES.has(input.type) ? input.type : null;
  const status = REPORT_STATUSES.has(input.status)
    ? input.status
    : existing?.status || 'open';

  if (!tentNumber) {
    throw new Error('tent_number_required');
  }
  if (!type) {
    throw new Error('invalid_report_type');
  }

  let resolvedAt = existing?.resolved_at || null;
  if (status === 'resolved' && !resolvedAt) {
    resolvedAt = now;
  } else if (status === 'open') {
    resolvedAt = null;
  }

  // Whitelist schema fields only (no free-text notes or PII)
  const record = {
    id: existing ? existing.id : input.id || createId(),
    tent_number: tentNumber,
    type,
    status,
    created_at: existing ? existing.created_at : now,
    updated_at: now,
    resolved_at: resolvedAt,
  };

  await db.put(STORES.reports, record);
  return record;
}

export async function setReportStatus(id, status) {
  if (!REPORT_STATUSES.has(status)) {
    throw new Error('invalid_report_status');
  }
  const db = await openDb();
  const existing = await db.get(STORES.reports, id);
  if (!existing) {
    return null;
  }

  const now = new Date().toISOString();
  const updated = {
    ...existing,
    status,
    resolved_at: status === 'resolved' ? existing.resolved_at || now : null,
    updated_at: now,
  };

  await db.put(STORES.reports, updated);
  return updated;
}

export async function deleteReport(id) {
  const db = await openDb();
  await db.delete(STORES.reports, id);
}

export async function deleteResolvedReportsOlderThan(cutoffIso) {
  const db = await openDb();
  const tx = db.transaction(STORES.reports, 'readwrite');
  const store = tx.objectStore(STORES.reports);
  let cursor = await store.openCursor();
  let deletedCount = 0;

  while (cursor) {
    const item = cursor.value;
    if (item.status === 'resolved' && item.resolved_at && item.resolved_at < cutoffIso) {
      await cursor.delete();
      deletedCount += 1;
    }
    cursor = await cursor.continue();
  }

  await tx.done;
  return deletedCount;
}
export async function bulkUpsertReports(items = []) {
  if (!Array.isArray(items) || items.length === 0) return 0;
  const db = await openDb();
  const tx = db.transaction(STORES.reports, 'readwrite');
  const store = tx.objectStore(STORES.reports);
  const now = new Date().toISOString();
  let count = 0;

  for (const input of items) {
    if (!input?.id) continue;
    const existing = await store.get(input.id);
    const tentNumber = normalizeTentNumber(
      input.tent_number ?? input.tentNumber ?? existing?.tent_number
    );
    const type = REPORT_TYPES.has(input.type) ? input.type : existing?.type;
    if (!tentNumber || !type) continue;

    const status = REPORT_STATUSES.has(input.status)
      ? input.status
      : existing?.status || 'open';
    const createdAt = input.created_at || input.createdAt || existing?.created_at || now;
    const updatedAt = input.updated_at || input.updatedAt || now;
    const resolvedAt =
      status === 'resolved'
        ? input.resolved_at || input.resolvedAt || existing?.resolved_at || updatedAt
        : null;

    const record = {
      id: input.id,
      tent_number: tentNumber,
      type,
      status,
      created_at: createdAt,
      updated_at: updatedAt,
      resolved_at: resolvedAt,
    };

    await store.put(record);
    count += 1;
  }

  await tx.done;
  return count;
}
