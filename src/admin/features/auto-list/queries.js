import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { clearAutoListCooldown, fetchAutoListOverview, patchAutoListConfig } from './api';

export const AUTO_LIST_QUERY_KEY = ['admin', 'loalogs', 'auto-list'];

export function useAutoListOverview() {
  return useQuery({
    queryKey: AUTO_LIST_QUERY_KEY,
    queryFn: ({ signal }) => fetchAutoListOverview(signal),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
}

export function useUpdateAutoListConfigMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => patchAutoListConfig(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTO_LIST_QUERY_KEY });
    },
  });
}

export function useClearAutoCooldownMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => clearAutoListCooldown(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTO_LIST_QUERY_KEY });
    },
  });
}
