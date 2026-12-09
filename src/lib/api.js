export const MAX_CHECK_NAMES = 8;
export const MAX_ADD_NAMES = 8;

export function parseNameList(input) {
  const seen = new Set();
  const names = [];
  for (const raw of String(input || '').split(/[\r\n,;\t\s]+/)) {
    const trimmed = raw.trim();
    const key = trimmed.toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    names.push(trimmed);
    if (names.length >= MAX_CHECK_NAMES) break;
  }
  return names;
}

export async function searchItems(q, signal) {
  const response = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Không thể tìm kiếm lúc này.');
  }
  const body = await response.json();
  return {
    results: body.results || [],
    elapsedMs: typeof body.elapsedMs === 'number' ? body.elapsedMs : null,
  };
}

export async function checkNames(names, signal) {
  const response = await fetch('/api/check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ names }),
    signal,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Không thể kiểm tra danh sách lúc này.');
  }
  const body = await response.json();
  return {
    results: body.results || [],
    counts: body.counts || { black: 0, watch: 0, white: 0, trusted: 0, clean: 0 },
    elapsedMs: typeof body.elapsedMs === 'number' ? body.elapsedMs : null,
  };
}

export async function fetchRecentEntries({ type = 'all', limit = 6 } = {}, signal) {
  const response = await fetch(
    `/api/recent?type=${encodeURIComponent(type)}&limit=${encodeURIComponent(limit)}`,
    { signal },
  );
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Không thể tải danh sách mới cập nhật.');
  }
  const body = await response.json();
  return {
    results: body.results || [],
    type: body.type || type,
    elapsedMs: typeof body.elapsedMs === 'number' ? body.elapsedMs : null,
  };
}

export async function submitListAddRequest({
  type,
  name = '',
  names = [],
  raid,
  reason,
  logsUrl = '',
  submittedBy = '',
  imageFile = null,
}) {
  const form = new FormData();
  form.append('type', type);
  if (Array.isArray(names) && names.length > 0) {
    form.append('name', names[0]);
    form.append('names', JSON.stringify(names));
  } else {
    form.append('name', name);
  }
  form.append('raid', raid);
  form.append('reason', reason);
  if (logsUrl) form.append('logsUrl', logsUrl);
  if (submittedBy) form.append('submittedBy', submittedBy);
  if (imageFile) form.append('image', imageFile);

  const response = await fetch('/api/list-add', {
    method: 'POST',
    body: form,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || 'Không thể gửi yêu cầu duyệt lúc này.');
  }
  return body;
}
