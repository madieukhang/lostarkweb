import { useQuery } from '@tanstack/react-query';
import { fetchSyncHealthOverview } from './api';

export const SYNC_HEALTH_QUERY_KEY = ['admin', 'sync-health', 'overview'];

export function useSyncHealthOverview() {
  return useQuery({
    queryKey: SYNC_HEALTH_QUERY_KEY,
    queryFn: ({ signal }) => fetchSyncHealthOverview(signal),
    staleTime: 45_000,
    refetchOnWindowFocus: true,
  });
}
