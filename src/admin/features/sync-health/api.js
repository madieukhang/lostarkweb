import { adminFetch } from '../../lib/http';

export function fetchSyncHealthOverview(signal) {
  return adminFetch('/api/admin/sync-health/overview', { signal });
}
