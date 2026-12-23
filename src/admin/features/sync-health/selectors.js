const HEALTH_FILTERS = new Set([
  'all',
  'attention',
  'critical',
  'private_log',
  'sync_issue',
  'roster_changes',
  'healthy',
]);

const SYNC_MODE_FILTERS = new Set(['all', 'auto', 'local', 'off']);

export const SYNC_ISSUE_CODES = new Set([
  'daily_sync_error',
  'sync_attempt_failed',
  'sync_never_succeeded',
  'daily_sync_deferred',
  'sync_stale',
  'roster_refresh_stale',
]);

export function normalizeHealthFilter(value) {
  const clean = String(value || '').trim();
  return HEALTH_FILTERS.has(clean) ? clean : 'all';
}

export function normalizeSyncModeFilter(value) {
  const clean = String(value || '').trim();
  return SYNC_MODE_FILTERS.has(clean) ? clean : 'all';
}

function matchesSearch(member, queryLower) {
  if (!queryLower) return true;
  if (String(member.displayName || '').toLowerCase().includes(queryLower)) return true;
  if (String(member.username || '').toLowerCase().includes(queryLower)) return true;
  if (String(member.discordId || '').toLowerCase().includes(queryLower)) return true;

  for (const acc of member.accounts || []) {
    if (String(acc.accountName || '').toLowerCase().includes(queryLower)) return true;
    for (const c of acc.privateLogChars || []) {
      if (String(c.name || '').toLowerCase().includes(queryLower)) return true;
    }
    for (const c of acc.renamedChars || []) {
      if (
        String(c.name || '').toLowerCase().includes(queryLower) ||
        String(c.renamedFrom || '').toLowerCase().includes(queryLower)
      ) {
        return true;
      }
    }
    for (const c of acc.newRosterChars || []) {
      if (String(c.name || '').toLowerCase().includes(queryLower)) return true;
    }
  }
  return false;
}

export function hasSyncIssue(member) {
  return (member?.issues || []).some((issue) => SYNC_ISSUE_CODES.has(issue.code));
}

export function hasRosterChanges(member) {
  return (
    (member?.counts?.renamedChars || 0) > 0 ||
    (member?.counts?.newRosterChars || 0) > 0
  );
}

export function filterSyncHealthMembers(
  members,
  { search = '', healthFilter = 'all', syncMode = 'all' } = {},
) {
  const activeHealth = normalizeHealthFilter(healthFilter);
  const activeMode = normalizeSyncModeFilter(syncMode);
  const queryLower = String(search || '').trim().toLowerCase();

  return (Array.isArray(members) ? members : []).filter((member) => {
    if (activeMode !== 'all' && member.syncMode !== activeMode) return false;

    if (activeHealth === 'attention' && member.healthStatus === 'healthy') return false;
    if (activeHealth === 'critical' && member.healthStatus !== 'critical') return false;
    if (activeHealth === 'private_log' && (member.counts?.privateLogChars || 0) === 0) return false;
    if (activeHealth === 'sync_issue' && !hasSyncIssue(member)) return false;
    if (activeHealth === 'roster_changes' && !hasRosterChanges(member)) return false;
    if (activeHealth === 'healthy' && member.healthStatus !== 'healthy') return false;

    return matchesSearch(member, queryLower);
  });
}

export function computeSyncHealthSummary(members) {
  let healthyMembers = 0;
  let warningMembers = 0;
  let criticalMembers = 0;
  let autoSyncMembers = 0;
  let localSyncMembers = 0;
  let offSyncMembers = 0;
  let totalAccounts = 0;
  let totalCharacters = 0;
  let privateLogChars = 0;
  let privateLogMembers = 0;
  let syncIssueMembers = 0;
  let staleRosters = 0;
  let renamedChars = 0;
  let newRosterChars = 0;
  let rosterChangeMembers = 0;

  const list = Array.isArray(members) ? members : [];

  for (const member of list) {
    if (member.healthStatus === 'critical') criticalMembers += 1;
    else if (member.healthStatus === 'warning') warningMembers += 1;
    else healthyMembers += 1;

    if (member.syncMode === 'auto') autoSyncMembers += 1;
    else if (member.syncMode === 'local') localSyncMembers += 1;
    else offSyncMembers += 1;

    totalAccounts += member.counts?.accounts || 0;
    totalCharacters += member.counts?.characters || 0;
    privateLogChars += member.counts?.privateLogChars || 0;
    if ((member.counts?.privateLogChars || 0) > 0) privateLogMembers += 1;

    staleRosters += member.counts?.staleRosters || 0;
    renamedChars += member.counts?.renamedChars || 0;
    newRosterChars += member.counts?.newRosterChars || 0;
    if (hasRosterChanges(member)) rosterChangeMembers += 1;
    if (hasSyncIssue(member)) syncIssueMembers += 1;
  }

  return {
    totalMembers: list.length,
    totalAccounts,
    totalCharacters,
    healthyMembers,
    warningMembers,
    criticalMembers,
    autoSyncMembers,
    localSyncMembers,
    offSyncMembers,
    privateLogChars,
    privateLogMembers,
    syncIssueMembers,
    staleRosters,
    renamedChars,
    newRosterChars,
    rosterChangeMembers,
  };
}

export function formatVnDateTime(timestampMs) {
  const ts = Number(timestampMs);
  if (!Number.isFinite(ts) || ts <= 0) return 'Chưa có';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toISOString().slice(5, 16).replace('T', ' ');
  }
}

export function getMemberLastSyncAt(member) {
  if (!member) return null;
  if (member.syncMode === 'local') return member.lastLocalSyncAt || null;
  if (member.syncMode === 'auto') return member.lastAutoManageSyncAt || null;
  return member.lastAutoManageSyncAt || member.lastLocalSyncAt || null;
}

export function buildSyncHealthReminder(member) {
  if (!member) return '';
  const mention = member.username ? `@${member.username}` : member.displayName || 'Member';
  const lines = [];

  const privateNames = [];
  const newCharNames = [];
  const renamedNotes = [];

  for (const acc of member.accounts || []) {
    for (const c of acc.privateLogChars || []) {
      const ilvlTag = c.itemLevel ? ` (${Math.floor(c.itemLevel)})` : '';
      privateNames.push(`${c.name}${ilvlTag}`);
    }
    for (const c of acc.newRosterChars || []) {
      newCharNames.push(`${c.name} [${acc.accountName}]`);
    }
    for (const c of acc.renamedChars || []) {
      renamedNotes.push(`${c.renamedFrom} → ${c.name}`);
    }
  }

  if (privateNames.length > 0) {
    lines.push(
      `- Bật lại Public Log trên lostark.bible cho: ${privateNames.join(', ')} (để bot tự đồng bộ clear raid).`,
    );
  }

  if (member.syncMode === 'off') {
    lines.push(
      '- Bật đồng bộ tự động bằng `/raid-auto-manage action:on` (hoặc `/raid-auto-manage action:local-on` nếu dùng Local Reader).',
    );
  } else if (member.syncMode === 'local') {
    const issueCodes = new Set((member.issues || []).map((i) => i.code));
    if (issueCodes.has('sync_stale')) {
      lines.push(
        '- Mở Local Reader (lấy link mới trong `/raid-status` → Local Sync) để cập nhật clear raid tuần này.',
      );
    }
  } else if (member.syncMode === 'auto') {
    const issueCodes = new Set((member.issues || []).map((i) => i.code));
    if (
      issueCodes.has('sync_attempt_failed') ||
      issueCodes.has('sync_never_succeeded') ||
      issueCodes.has('daily_sync_error')
    ) {
      lines.push(
        '- Kiểm tra Public Log / thử chạy `/raid-auto-manage action:sync` để xác nhận bot đồng bộ được roster.',
      );
    }
  }

  if (newCharNames.length > 0) {
    lines.push(
      `- Phát hiện char mới trên roster: ${newCharNames.join(', ')} — dùng \`/raid-edit-roster\` nếu muốn thêm vào theo dõi.`,
    );
  }

  if (renamedNotes.length > 0) {
    lines.push(`- Bot đã tự cập nhật tên mới: ${renamedNotes.join(', ')}.`);
  }

  if (lines.length === 0) {
    return `${mention} trạng thái đồng bộ & roster hiện ổn định.`;
  }

  return `${mention} nhờ bạn kiểm tra đồng bộ raid giúp mình:\n${lines.join('\n')}`;
}
