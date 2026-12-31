import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { GOLD_OVERVIEW_QUERY_KEY } from '../gold/queries';
import { RAID_CHECK_QUERY_KEY } from '../raid-check/queries';
import { SYNC_HEALTH_QUERY_KEY } from '../sync-health/queries';
import { fetchLocalSyncSnapshot, postLoaLogsEntriesLookup, postLocalSyncApply } from './api';

export const LOCAL_SYNC_SNAPSHOT_QUERY_KEY = ['admin', 'local-sync', 'snapshot'];
export const LOCAL_SYNC_SUPPORT_LOOKUP_QUERY_KEY = ['admin', 'local-sync', 'support-lookup'];

const MAX_TIMEOUT_MS = 2_147_483_647;

export function useLocalSyncSnapshot() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: LOCAL_SYNC_SNAPSHOT_QUERY_KEY,
    queryFn: ({ signal }) => fetchLocalSyncSnapshot(signal),
    staleTime: 25_000,
    refetchOnWindowFocus: true,
  });

  const nextResetAt = query.data?.meta?.nextResetAt;

  useEffect(() => {
    if (!Number.isFinite(nextResetAt)) return undefined;
    const delayMs = nextResetAt - Date.now() + 1500;
    if (delayMs <= 0 || delayMs > MAX_TIMEOUT_MS) return undefined;

    const timer = window.setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: LOCAL_SYNC_SNAPSHOT_QUERY_KEY });
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [nextResetAt, queryClient]);

  return query;
}

export function useLocalSyncApplyMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => postLocalSyncApply(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: LOCAL_SYNC_SNAPSHOT_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: RAID_CHECK_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: GOLD_OVERVIEW_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: SYNC_HEALTH_QUERY_KEY });
    },
  });
}

export function useSupportEntriesLookup(names) {
  const uniqueSortedNames = [...new Set(
    (Array.isArray(names) ? names : [])
      .map((n) => String(n || '').trim())
      .filter(Boolean),
  )]
    .sort((a, b) => a.localeCompare(b))
    .slice(0, 100);

  return useQuery({
    queryKey: [...LOCAL_SYNC_SUPPORT_LOOKUP_QUERY_KEY, uniqueSortedNames],
    queryFn: ({ signal }) => postLoaLogsEntriesLookup(uniqueSortedNames, signal),
    enabled: uniqueSortedNames.length > 0,
    staleTime: 20_000,
    refetchOnWindowFocus: false,
  });
}
