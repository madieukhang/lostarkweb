export const HIDDEN_MEMBERS_STORAGE_KEY = 'la_admin_raid_check_hidden_v1';

export function loadHiddenMemberIds() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return new Set();
  }
  try {
    const raw = window.localStorage.getItem(HIDDEN_MEMBERS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.map((id) => String(id || '').trim()).filter(Boolean));
  } catch {
    return new Set();
  }
}

export function saveHiddenMemberIds(idSet) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    const sorted = [...idSet].map((id) => String(id || '').trim()).filter(Boolean).sort();
    window.localStorage.setItem(HIDDEN_MEMBERS_STORAGE_KEY, JSON.stringify(sorted));
  } catch {
    // Ignore storage quota or privacy-mode failures
  }
}
