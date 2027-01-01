import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GOLD_OVERVIEW_QUERY_KEY } from '../gold/queries';
import { RAID_CHECK_QUERY_KEY, memberRosterDetailQueryKey } from '../raid-check/queries';
import { fetchSyncHealthOverview, refreshRosterQuick, updateMemberSyncMode } from './api';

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

function patchMemberSyncModeInOverview(prev, discordId, nextMode, meta = {}) {
  const members = prev?.data?.members;
  if (!Array.isArray(members) || !discordId || !nextMode) return prev;
  let touched = false;
  const nextMembers = members.map((member) => {
    if (member?.discordId !== discordId) return member;
    touched = true;
    return {
      ...member,
      syncMode: nextMode,
      ...(meta.lastAutoManageAttemptAt !== undefined
        ? { lastAutoManageAttemptAt: meta.lastAutoManageAttemptAt }
        : {}),
    };
  });
  if (!touched) return prev;
  return {
    ...prev,
    data: {
      ...prev.data,
      members: nextMembers,
    },
  };
}

export function useUpdateMemberSyncModeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => updateMemberSyncMode(payload),
    onSuccess: (res, variables) => {
      const discordId = res?.data?.discordId || variables?.discordId;
      const nextMode = res?.data?.syncMode || variables?.syncMode;
      const patchMeta = {
        lastAutoManageAttemptAt: res?.data?.lastAutoManageAttemptAt,
      };
      if (discordId && nextMode) {
        queryClient.setQueryData(SYNC_HEALTH_QUERY_KEY, (prev) =>
          patchMemberSyncModeInOverview(prev, discordId, nextMode, patchMeta),
        );
        queryClient.setQueryData(RAID_CHECK_QUERY_KEY, (prev) =>
          patchMemberSyncModeInOverview(prev, discordId, nextMode, patchMeta),
        );
      }
      queryClient.invalidateQueries({ queryKey: SYNC_HEALTH_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: RAID_CHECK_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['admin', 'local-sync', 'snapshot'] });
      if (discordId) {
        queryClient.invalidateQueries({
          queryKey: memberRosterDetailQueryKey(discordId),
        });
      }
    },
  });
}
