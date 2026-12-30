import { useQuery } from '@tanstack/react-query';
import { fetchGoldOverview } from './api';

export const GOLD_OVERVIEW_QUERY_KEY = ['admin', 'gold-overview'];

export function useGoldOverview() {
  return useQuery({
    queryKey: GOLD_OVERVIEW_QUERY_KEY,
    queryFn: ({ signal }) => fetchGoldOverview(signal),
    staleTime: 45_000,
    refetchOnWindowFocus: true,
  });
}
