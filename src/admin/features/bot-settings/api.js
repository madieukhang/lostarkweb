import { adminFetch } from '../../lib/http';

export function fetchBotSettings(signal) {
  return adminFetch('/api/admin/bot-settings', { signal });
}

export function updateBotSettings(payload) {
  return adminFetch('/api/admin/bot-settings', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
