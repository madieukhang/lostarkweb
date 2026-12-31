import { adminFetch } from '../../lib/http';

export function fetchRaidCheckOverview(signal) {
  return adminFetch('/api/admin/raid-check/overview', { signal });
}

export function postRaidSet(payload) {
  return adminFetch('/api/admin/raid-check/raid-set', {
    method: 'POST',
    body: payload,
  });
}

export function postRaidSetBatch(payload) {
  return adminFetch('/api/admin/raid-check/raid-set-batch', {
    method: 'POST',
    body: payload,
  });
}

export function fetchMemberRosterDetail(discordId, signal) {
  return adminFetch(`/api/admin/roster/member?discordId=${encodeURIComponent(discordId)}`, {
    signal,
  });
}

export function patchGoldEarners(payload) {
  return adminFetch('/api/admin/roster/gold-earners', {
    method: 'PATCH',
    body: payload,
  });
}

export function patchCharacterRaidConfig(payload) {
  return adminFetch('/api/admin/roster/character-raid-config', {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteRosterCharacter(payload) {
  return adminFetch('/api/admin/roster/character', {
    method: 'DELETE',
    body: payload,
  });
}

export function deleteRosterAccount(payload) {
  return adminFetch('/api/admin/roster/account', {
    method: 'DELETE',
    body: payload,
  });
}

export function fetchGuildMembers(signal) {
  return adminFetch('/api/admin/roster/guild-members', { signal });
}

export function postPreviewBibleRoster(payload) {
  return adminFetch('/api/admin/roster/preview-bible', {
    method: 'POST',
    body: payload,
  });
}

export function postSaveBibleRoster(payload) {
  return adminFetch('/api/admin/roster/save', {
    method: 'POST',
    body: payload,
  });
}
