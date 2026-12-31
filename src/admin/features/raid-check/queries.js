import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { GOLD_OVERVIEW_QUERY_KEY } from '../gold/queries';
import { LOCAL_SYNC_SNAPSHOT_QUERY_KEY } from '../local-sync/queries';
import { SYNC_HEALTH_QUERY_KEY } from '../sync-health/queries';
import {
  deleteRosterAccount,
  deleteRosterCharacter,
  fetchGuildMembers,
  fetchMemberRosterDetail,
  fetchRaidCheckOverview,
  patchCharacterRaidConfig,
  patchGoldEarners,
  postPreviewBibleRoster,
  postRaidSet,
  postRaidSetBatch,
  postSaveBibleRoster,
} from './api';

export const RAID_CHECK_QUERY_KEY = ['admin', 'raid-check', 'overview'];
export const GUILD_MEMBERS_QUERY_KEY = ['admin', 'roster', 'guild-members'];
export const memberRosterDetailQueryKey = (discordId) => ['admin', 'roster', 'member', discordId];

const MAX_TIMEOUT_MS = 2_147_483_647;

export function useRaidCheckOverview() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: RAID_CHECK_QUERY_KEY,
    queryFn: ({ signal }) => fetchRaidCheckOverview(signal),
    staleTime: 45_000,
    refetchOnWindowFocus: true,
  });

  const nextResetAt = query.data?.meta?.nextResetAt;

  useEffect(() => {
    if (!Number.isFinite(nextResetAt)) return undefined;
    const delayMs = nextResetAt - Date.now() + 1500;
    if (delayMs <= 0 || delayMs > MAX_TIMEOUT_MS) return undefined;

    const timer = window.setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: RAID_CHECK_QUERY_KEY });
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [nextResetAt, queryClient]);

  return query;
}

export function useMemberRosterDetail(discordId, { enabled = true } = {}) {
  return useQuery({
    queryKey: memberRosterDetailQueryKey(discordId),
    queryFn: ({ signal }) => fetchMemberRosterDetail(discordId, signal),
    enabled: Boolean(enabled && discordId),
    staleTime: 15_000,
  });
}

function invalidateAdminRaidQueries(queryClient, discordId) {
  queryClient.invalidateQueries({ queryKey: RAID_CHECK_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: SYNC_HEALTH_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: GOLD_OVERVIEW_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: LOCAL_SYNC_SNAPSHOT_QUERY_KEY });
  if (discordId) {
    queryClient.invalidateQueries({ queryKey: memberRosterDetailQueryKey(discordId) });
  }
}

export function useRaidSetMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => postRaidSet(payload),
    onSuccess: (_res, variables) => {
      invalidateAdminRaidQueries(queryClient, variables?.discordId);
    },
  });
}

export function useRaidSetBatchMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => postRaidSetBatch(payload),
    onSuccess: (res, variables) => {
      const touchedIds = new Set();
      for (const item of variables?.items || []) {
        if (item?.discordId) touchedIds.add(item.discordId);
      }
      for (const entry of res?.data?.applied || []) {
        if (entry?.discordId) touchedIds.add(entry.discordId);
      }
      invalidateAdminRaidQueries(queryClient, null);
      for (const id of touchedIds) {
        queryClient.invalidateQueries({ queryKey: memberRosterDetailQueryKey(id) });
      }
    },
  });
}

export function useGoldEarnersMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => patchGoldEarners(payload),
    onSuccess: (res, variables) => {
      if (res?.data?.rosterDetail && variables?.discordId) {
        queryClient.setQueryData(memberRosterDetailQueryKey(variables.discordId), {
          data: res.data.rosterDetail,
          meta: res.meta || {},
        });
      }
      invalidateAdminRaidQueries(queryClient, variables?.discordId);
    },
  });
}

export function useCharacterRaidConfigMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => patchCharacterRaidConfig(payload),
    onSuccess: (res, variables) => {
      if (res?.data?.rosterDetail && variables?.discordId) {
        queryClient.setQueryData(memberRosterDetailQueryKey(variables.discordId), {
          data: res.data.rosterDetail,
          meta: res.meta || {},
        });
      }
      invalidateAdminRaidQueries(queryClient, variables?.discordId);
    },
  });
}

export function useRemoveCharacterMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => deleteRosterCharacter(payload),
    onSuccess: (res, variables) => {
      if (res?.data?.rosterDetail && variables?.discordId) {
        queryClient.setQueryData(memberRosterDetailQueryKey(variables.discordId), {
          data: res.data.rosterDetail,
          meta: res.meta || {},
        });
      }
      invalidateAdminRaidQueries(queryClient, variables?.discordId);
    },
  });
}

export function useRemoveAccountMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => deleteRosterAccount(payload),
    onSuccess: (res, variables) => {
      if (variables?.discordId) {
        if (res?.data?.rosterDetail) {
          queryClient.setQueryData(memberRosterDetailQueryKey(variables.discordId), {
            data: res.data.rosterDetail,
            meta: res.meta || {},
          });
        } else {
          queryClient.removeQueries({ queryKey: memberRosterDetailQueryKey(variables.discordId) });
        }
      }
      invalidateAdminRaidQueries(queryClient, variables?.discordId);
    },
  });
}

export function useGuildMembers({ enabled = true } = {}) {
  return useQuery({
    queryKey: GUILD_MEMBERS_QUERY_KEY,
    queryFn: ({ signal }) => fetchGuildMembers(signal),
    enabled,
    staleTime: 5 * 60_000,
  });
}

export function usePreviewBibleRosterMutation() {
  return useMutation({
    mutationFn: (payload) => postPreviewBibleRoster(payload),
  });
}

export function useSaveBibleRosterMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => postSaveBibleRoster(payload),
    onSuccess: (res, variables) => {
      if (res?.data?.rosterDetail && variables?.discordId) {
        queryClient.setQueryData(memberRosterDetailQueryKey(variables.discordId), {
          data: res.data.rosterDetail,
          meta: res.meta || {},
        });
      }
      invalidateAdminRaidQueries(queryClient, variables?.discordId);
    },
  });
}
