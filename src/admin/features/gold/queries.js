import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { fetchGoldOverview } from './api';

export const GOLD_OVERVIEW_QUERY_KEY = ['admin', 'gold-overview'];
const MAX_TIMEOUT_MS = 2_147_483_647;

export function useGoldOverview() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: GOLD_OVERVIEW_QUERY_KEY,
    queryFn: ({ signal }) => fetchGoldOverview(signal),
    staleTime: 45_000,
    refetchOnWindowFocus: true,
  });

  const nextResetAt = query.data?.meta?.nextResetAt;

  useEffect(() => {
    if (!Number.isFinite(nextResetAt)) return undefined;
    const delayMs = nextResetAt - Date.now() + 1500;
    if (delayMs <= 0 || delayMs > MAX_TIMEOUT_MS) return undefined;

    const timer = window.setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: GOLD_OVERVIEW_QUERY_KEY });
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [nextResetAt, queryClient]);

  return query;
}
