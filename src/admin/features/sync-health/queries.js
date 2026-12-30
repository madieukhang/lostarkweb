import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GOLD_OVERVIEW_QUERY_KEY } from '../gold/queries';
import { RAID_CHECK_QUERY_KEY, memberRosterDetailQueryKey } from '../raid-check/queries';
import { fetchSyncHealthOverview, refreshRosterQuick } from './api';

export const SYNC_HEALTH_QUERY_KEY = ['admin', 'sync-health', 'overview'];

export function useSyncHealthOverview() {
  return useQuery({
    queryKey: SYNC_HEALTH_QUERY_KEY,
    queryFn: ({ signal }) => fetchSyncHealthOverview(signal),
    staleTime: 45_000,
    refetchOnWindowFocus: true,
  });
}

export function useQuickRosterRefreshMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => refreshRosterQuick(payload),
    onSuccess: (_res, variables) => {
      queryClient.invalidateQueries({ queryKey: SYNC_HEALTH_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: RAID_CHECK_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: GOLD_OVERVIEW_QUERY_KEY });
      if (variables?.discordId) {
        queryClient.invalidateQueries({
          queryKey: memberRosterDetailQueryKey(variables.discordId),
        });
      }
    },
  });
}
