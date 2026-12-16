import { adminFetch } from '../../lib/http';

export function fetchRaidCheckOverview(signal) {
  return adminFetch('/api/admin/raid-check/overview', { signal });
}
