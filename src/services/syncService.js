const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000';

export async function checkBackendHealth() {
  const res = await fetch(`${API_BASE}/api/health`);
  if (!res.ok) throw new Error('Backend unreachable');
  return res.json();
}

export async function syncWithBackend({ alerts = [], reports = [], priority = [] }) {
  const res = await fetch(`${API_BASE}/api/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ alerts, reports, priority }),
  });
  if (!res.ok) throw new Error('Sync failed');
  return res.json();
}

export async function pullFromBackend() {
  const res = await fetch(`${API_BASE}/api/sync`);
  if (!res.ok) throw new Error('Pull failed');
  return res.json();
}
