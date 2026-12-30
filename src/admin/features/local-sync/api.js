import { adminFetch } from '../../lib/http';

export function fetchLocalSyncSnapshot(signal) {
  return adminFetch('/api/admin/local-sync/snapshot', { signal });
}

export function postLocalSyncApply(payload) {
  return adminFetch('/api/admin/local-sync/apply', {
    method: 'POST',
    body: payload,
  });
}
