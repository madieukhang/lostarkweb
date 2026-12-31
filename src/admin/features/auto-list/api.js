import { adminFetch } from '../../lib/http';

export function fetchAutoListOverview(signal) {
  return adminFetch('/api/admin/loalogs/auto-list', { signal });
}

export function patchAutoListConfig(payload) {
  return adminFetch('/api/admin/loalogs/auto-list', {
    method: 'PATCH',
    body: payload,
  });
}

export function clearAutoListCooldown(payload) {
  return adminFetch('/api/admin/loalogs/auto-list/clear-cooldown', {
    method: 'POST',
    body: payload,
  });
}
