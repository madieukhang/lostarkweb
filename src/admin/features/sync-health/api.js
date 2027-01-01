import { adminFetch } from '../../lib/http';

export function fetchSyncHealthOverview(signal) {
  return adminFetch('/api/admin/sync-health/overview', { signal });
}

export function refreshRosterQuick({ discordId, accountKey, accountName }) {
  return adminFetch('/api/admin/roster/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ discordId, accountKey, accountName }),
  });
}

export function updateMemberSyncMode({ discordId, syncMode }) {
  return adminFetch('/api/admin/sync-health/sync-mode', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ discordId, syncMode }),
  });
}
