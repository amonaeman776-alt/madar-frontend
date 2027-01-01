import { STORES, createId, openDb } from './index.js';

const CHECKIN_STATUSES = new Set(['not_checked', 'checked_safe', 'needs_help']);
const MAX_COUNT = 20;

function normalizeTentNumber(value) {
  return String(value ?? '').trim().toUpperCase();
}

function normalizeFlagAndCount(flag, count) {
  const enabled = Boolean(flag);
  if (!enabled) {
    return { enabled: false, count: 0 };
  }
  const parsed = Number.isFinite(Number(count)) ? Math.floor(Number(count)) : 1;
  return {
    enabled: true,
    count: Math.min(MAX_COUNT, Math.max(1, parsed)),
  };
}

export async function listPriorityTents() {
  const db = await openDb();
  const items = await db.getAll(STORES.priority);
  return items.sort((a, b) => (a.tent_number || '').localeCompare(b.tent_number || ''));
}

export async function getPriorityTent(id) {
  const db = await openDb();
  return db.get(STORES.priority, id);
}

export async function getPriorityTentByNumber(tentNumber) {
  const db = await openDb();
  return db.getFromIndex(STORES.priority, 'tent_number', normalizeTentNumber(tentNumber));
}

export async function savePriorityTent(input) {
  const db = await openDb();
  const now = new Date().toISOString();
  const tentNumber = normalizeTentNumber(input.tent_number);
  if (!tentNumber) {
    throw new Error('tent_number_required');
  }

  const existing = input.id ? await db.get(STORES.priority, input.id) : null;
  const elderly = normalizeFlagAndCount(input.has_elderly, input.elderly_count);
  const sick = normalizeFlagAndCount(input.has_sick, input.sick_count);
  const children = normalizeFlagAndCount(input.has_children, input.children_count);
  const disability = normalizeFlagAndCount(input.has_disability, input.disability_count);

  if (!elderly.enabled && !sick.enabled && !children.enabled && !disability.enabled) {
    throw new Error('at_least_one_flag_required');
  }

  const checkinStatus = CHECKIN_STATUSES.has(input.checkin_status)
    ? input.checkin_status
    : existing?.checkin_status || 'not_checked';

  const checkinChanged = existing ? existing.checkin_status !== checkinStatus : true;

  // Whitelist schema fields only (flags & small counts; no names, ages, diagnoses, or notes)
  const record = {
    id: existing ? existing.id : input.id || createId(),
    tent_number: tentNumber,
    has_elderly: elderly.enabled,
    elderly_count: elderly.count,
    has_sick: sick.enabled,
    sick_count: sick.count,
    has_children: children.enabled,
    children_count: children.count,
    has_disability: disability.enabled,
    disability_count: disability.count,
    checkin_status: checkinStatus,
    checkin_updated_at: checkinChanged ? now : existing?.checkin_updated_at || now,
    created_at: existing ? existing.created_at : now,
    updated_at: now,
  };

  await db.put(STORES.priority, record);
  return record;
}

export async function setCheckinStatus(id, checkinStatus) {
  if (!CHECKIN_STATUSES.has(checkinStatus)) {
    throw new Error('invalid_checkin_status');
  }
  const db = await openDb();
  const existing = await db.get(STORES.priority, id);
  if (!existing) {
    return null;
  }

  const now = new Date().toISOString();
  const updated = {
    ...existing,
    checkin_status: checkinStatus,
    checkin_updated_at: now,
    updated_at: now,
  };

  await db.put(STORES.priority, updated);
  return updated;
}

export async function resetAllCheckins() {
  const db = await openDb();
  const tx = db.transaction(STORES.priority, 'readwrite');
  const store = tx.objectStore(STORES.priority);
  const now = new Date().toISOString();
  let cursor = await store.openCursor();
  let resetCount = 0;

  while (cursor) {
    const item = cursor.value;
    await cursor.update({
      ...item,
      checkin_status: 'not_checked',
      checkin_updated_at: now,
      updated_at: now,
    });
    resetCount += 1;
    cursor = await cursor.continue();
  }

  await tx.done;
  return resetCount;
}

export async function deletePriorityTent(id) {
  const db = await openDb();
  await db.delete(STORES.priority, id);
}
export async function bulkUpsertPriorityTents(items = []) {
  if (!Array.isArray(items) || items.length === 0) return 0;
  const db = await openDb();
  const tx = db.transaction(STORES.priority, 'readwrite');
  const store = tx.objectStore(STORES.priority);
  const now = new Date().toISOString();
  let count = 0;

  for (const input of items) {
    if (!input?.id) continue;
    const existing = await store.get(input.id);
    const tentNumber = normalizeTentNumber(
      input.tent_number ?? input.tentNumber ?? existing?.tent_number
    );
    if (!tentNumber) continue;

    const elderly = normalizeFlagAndCount(
      input.has_elderly ?? input.elderly ?? existing?.has_elderly,
      input.elderly_count ?? input.elderly ?? existing?.elderly_count
    );
    const sick = normalizeFlagAndCount(
      input.has_sick ?? input.sick ?? existing?.has_sick,
      input.sick_count ?? input.sick ?? existing?.sick_count
    );
    const children = normalizeFlagAndCount(
      input.has_children ?? input.children ?? existing?.has_children,
      input.children_count ?? input.children ?? existing?.children_count
    );
    const disability = normalizeFlagAndCount(
      input.has_disability ?? input.disabled ?? existing?.has_disability,
      input.disability_count ?? input.disabled ?? existing?.disability_count
    );

    const rawStatus = input.checkin_status ?? input.checkinStatus ?? existing?.checkin_status;
    const checkinStatus = CHECKIN_STATUSES.has(rawStatus) ? rawStatus : 'not_checked';
    const createdAt = input.created_at || input.createdAt || existing?.created_at || now;
    const updatedAt = input.updated_at || input.updatedAt || now;
    const checkinUpdatedAt =
      input.checkin_updated_at ||
      input.checkinUpdatedAt ||
      (existing && existing.checkin_status === checkinStatus
        ? existing.checkin_updated_at
        : updatedAt);

    const record = {
      id: input.id,
      tent_number: tentNumber,
      has_elderly: elderly.enabled,
      elderly_count: elderly.count,
      has_sick: sick.enabled,
      sick_count: sick.count,
      has_children: children.enabled,
      children_count: children.count,
      has_disability: disability.enabled,
      disability_count: disability.count,
      checkin_status: checkinStatus,
      checkin_updated_at: checkinUpdatedAt,
      created_at: createdAt,
      updated_at: updatedAt,
    };

    await store.put(record);
    count += 1;
  }

  await tx.done;
  return count;
}
