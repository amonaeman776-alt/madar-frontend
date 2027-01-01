const RAW_API_BASE =
  import.meta.env.VITE_API_URL || 'https://madar-backend-qauu.onrender.com';

const API_BASE = RAW_API_BASE.replace(/\/+$/, '');

async function fetchWithTimeout(url, options = {}, timeoutMs = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

export function getDeletedAt(item = {}) {
  return item?.deletedAt ?? item?.deleted_at ?? null;
}

export function isRecordDeleted(item = {}) {
  return Boolean(getDeletedAt(item));
}

export function splitActiveAndDeleted(list = []) {
  const active = [];
  const deletedIds = [];

  for (const item of list || []) {
    if (!item?.id) continue;
    if (isRecordDeleted(item)) {
      deletedIds.push(String(item.id));
    } else {
      active.push(item);
    }
  }

  return { active, deletedIds };
}

export async function checkBackendHealth() {
  const res = await fetchWithTimeout(`${API_BASE}/api/health`, {
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Backend unreachable (${res.status})`);
  }
  return res.json();
}

export async function syncWithBackend({
  alerts = [],
  reports = [],
  priority = [],
}) {
  const res = await fetchWithTimeout(`${API_BASE}/api/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ alerts, reports, priority }),
  });
  if (!res.ok) {
    throw new Error(`Sync failed (${res.status})`);
  }
  return res.json();
}

export async function pullFromBackend() {
  const res = await fetchWithTimeout(`${API_BASE}/api/sync`, {
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Pull failed (${res.status})`);
  }
  return res.json();
}

export async function deleteRemoteRecord(resource, id) {
  const endpointMap = {
    alerts: 'alerts',
    reports: 'reports',
    priority: 'priority',
  };
  const segment = endpointMap[resource];
  if (!segment || !id) return null;

  const res = await fetchWithTimeout(
    `${API_BASE}/api/${segment}/${encodeURIComponent(String(id))}`,
    { method: 'DELETE' }
  );
  if (!res.ok && res.status !== 404) {
    throw new Error(`Delete failed (${res.status})`);
  }
  return res.json().catch(() => null);
}

export function mergeRecordsById(localList = [], remoteList = []) {
  const merged = new Map();

  for (const item of remoteList) {
    if (item?.id) {
      merged.set(String(item.id), { ...item, id: String(item.id) });
    }
  }

  for (const item of localList) {
    if (!item?.id) continue;
    const id = String(item.id);
    const existing = merged.get(id);
    if (!existing) {
      merged.set(id, { ...item, id });
      continue;
    }

    const localTime = Date.parse(item.updatedAt || item.createdAt || 0) || 0;
    const remoteTime =
      Date.parse(existing.updatedAt || existing.createdAt || 0) || 0;

    if (localTime > remoteTime) {
      merged.set(id, { ...item, id });
    } else if (remoteTime > localTime) {
      merged.set(id, { ...existing, id });
    } else {
      // عند تساوي الوقت، نفضّل النسخة المحذوفة حتى لا يعود السجل المحذوف
      merged.set(
        id,
        isRecordDeleted(existing) ? { ...existing, id } : { ...item, id }
      );
    }
  }

  return Array.from(merged.values()).filter((item) => !isRecordDeleted(item));
}
