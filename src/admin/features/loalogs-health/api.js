import { adminFetch } from '../../lib/http';

export function fetchLoaLogsHealth(signal) {
  return adminFetch('/api/admin/loalogs/health', { signal });
}

export function resetServerMonitorState(serverName = '') {
  return adminFetch('/api/admin/loalogs/health/reset-monitor', {
    method: 'POST',
    body: serverName ? { serverName } : {},
  });
}
