import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchLoaLogsHealth, resetServerMonitorState } from './api';

export const LOALOGS_HEALTH_QUERY_KEY = ['admin', 'loalogs', 'health'];

export function useLoaLogsHealth() {
  return useQuery({
    queryKey: LOALOGS_HEALTH_QUERY_KEY,
    queryFn: ({ signal }) => fetchLoaLogsHealth(signal),
    staleTime: 20_000,
    refetchOnWindowFocus: false,
  });
}

export function useResetMonitorMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (serverName) => resetServerMonitorState(serverName),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: LOALOGS_HEALTH_QUERY_KEY });
    },
  });
}
