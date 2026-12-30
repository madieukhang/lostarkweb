import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchBotSettings, updateBotSettings } from './api';

export const BOT_SETTINGS_QUERY_KEY = ['admin', 'bot-settings'];

export function useBotSettings() {
  return useQuery({
    queryKey: BOT_SETTINGS_QUERY_KEY,
    queryFn: ({ signal }) => fetchBotSettings(signal),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
}

export function useUpdateBotSettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => updateBotSettings(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: BOT_SETTINGS_QUERY_KEY });
    },
  });
}
