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
  if (typeof Blob !== 'undefined' && payload?.imageFile instanceof Blob) {
    const form = new FormData();
    for (const [key, value] of Object.entries(payload)) {
      if (key === 'imageFile' || value === undefined || value === null) continue;
      form.append(key, String(value));
    }
    form.append('image', payload.imageFile, payload.imageFile.name || 'evidence.png');
    return adminFetch('/api/admin/loalogs/entries', {
      method: 'POST',
      body: form,
    });
  }
  const { imageFile: _unused, ...jsonBody } = payload || {};
  return adminFetch('/api/admin/loalogs/entries', {
    method: 'POST',
    body: jsonBody,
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
