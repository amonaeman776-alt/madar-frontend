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

export function mergeRecordsById(localList = [], remoteList = []) {
  const merged = new Map();

  for (const item of remoteList) {
    if (item?.id) {
      merged.set(item.id, item);
    }
  }

  for (const item of localList) {
    if (!item?.id) continue;
    const existing = merged.get(item.id);
    if (!existing) {
      merged.set(item.id, item);
      continue;
    }

    const localTime = Date.parse(item.updatedAt || item.createdAt || 0) || 0;
    const remoteTime =
      Date.parse(existing.updatedAt || existing.createdAt || 0) || 0;

    merged.set(item.id, localTime >= remoteTime ? item : existing);
  }

  return Array.from(merged.values());
}
