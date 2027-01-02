import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { GOLD_OVERVIEW_QUERY_KEY } from '../gold/queries';
import { RAID_CHECK_QUERY_KEY } from '../raid-check/queries';
import { SYNC_HEALTH_QUERY_KEY } from '../sync-health/queries';
import { fetchLocalSyncSnapshot, postLoaLogsEntriesLookup, postLocalSyncApply } from './api';

export const LOCAL_SYNC_SNAPSHOT_QUERY_KEY = ['admin', 'local-sync', 'snapshot'];
export const LOCAL_SYNC_SUPPORT_LOOKUP_QUERY_KEY = ['admin', 'local-sync', 'support-lookup'];

const MAX_TIMEOUT_MS = 2_147_483_647;

export function useLocalSyncSnapshot({ enabled = true } = {}) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: LOCAL_SYNC_SNAPSHOT_QUERY_KEY,
    queryFn: ({ signal }) => fetchLocalSyncSnapshot(signal),
    enabled: Boolean(enabled),
    staleTime: 25_000,
    refetchOnWindowFocus: true,
  });

  const nextResetAt = query.data?.meta?.nextResetAt;

  useEffect(() => {
    if (!enabled || !Number.isFinite(nextResetAt)) return undefined;
    const delayMs = nextResetAt - Date.now() + 1500;
    if (delayMs <= 0 || delayMs > MAX_TIMEOUT_MS) return undefined;

    const timer = window.setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: LOCAL_SYNC_SNAPSHOT_QUERY_KEY });
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [enabled, nextResetAt, queryClient]);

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

const LOOKUP_BATCH_SIZE = 100;
const LOOKUP_MAX_NAMES = 500;

async function fetchEntriesLookupChunked(names, signal) {
  const chunks = [];
  for (let i = 0; i < names.length; i += LOOKUP_BATCH_SIZE) {
    chunks.push(names.slice(i, i + LOOKUP_BATCH_SIZE));
  }
  const responses = await Promise.all(
    chunks.map((chunk) => postLoaLogsEntriesLookup(chunk, signal)),
  );
  const byName = {};
  let checkedCount = 0;
  for (const res of responses) {
    const chunkMap = res?.data?.byName;
    if (chunkMap && typeof chunkMap === 'object') {
      Object.assign(byName, chunkMap);
    }
    checkedCount += Number(res?.data?.checkedCount) || 0;
  }
  return { data: { byName, checkedCount } };
}

export function useLoaLogsEntriesLookup(names) {
  const uniqueSortedNames = [...new Set(
    (Array.isArray(names) ? names : [])
      .map((n) => String(n || '').trim())
      .filter(Boolean),
  )]
    .sort((a, b) => a.localeCompare(b))
    .slice(0, LOOKUP_MAX_NAMES);

  return useQuery({
    queryKey: [...LOCAL_SYNC_SUPPORT_LOOKUP_QUERY_KEY, uniqueSortedNames],
    queryFn: ({ signal }) => fetchEntriesLookupChunked(uniqueSortedNames, signal),
    enabled: uniqueSortedNames.length > 0,
    staleTime: 20_000,
    refetchOnWindowFocus: false,
  });
}

export const useSupportEntriesLookup = useLoaLogsEntriesLookup;
