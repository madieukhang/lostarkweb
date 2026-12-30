import { adminFetch } from '../../lib/http';

export function fetchGoldOverview(signal) {
  return adminFetch('/api/admin/gold/overview', { signal });
}
