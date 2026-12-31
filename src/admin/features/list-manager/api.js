import { adminFetch } from '../../lib/http';

export function fetchListEntries(params = {}, signal) {
  const qs = new URLSearchParams();
  if (params.type) qs.set('type', params.type);
  if (params.q) qs.set('q', params.q);
  if (params.scope) qs.set('scope', params.scope);
  if (params.raid) qs.set('raid', params.raid);
  if (params.evidence) qs.set('evidence', params.evidence);
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  return adminFetch(`/api/admin/loalogs/entries?${qs.toString()}`, { signal });
}

export function createListEntry(payload) {
  return adminFetch('/api/admin/loalogs/entries', {
    method: 'POST',
    body: payload,
  });
}

export function updateListEntry(id, payload) {
  return adminFetch(`/api/admin/loalogs/entries/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteListEntry(id, type) {
  return adminFetch(
    `/api/admin/loalogs/entries/${encodeURIComponent(id)}?type=${encodeURIComponent(type)}`,
    { method: 'DELETE' },
  );
}
