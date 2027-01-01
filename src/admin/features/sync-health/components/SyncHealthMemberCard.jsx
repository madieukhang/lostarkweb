import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Copy,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  Folder,
  RefreshCw,
  Settings2,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import ClassIcon from '@/components/ClassIcon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { copyTextToClipboard } from '../../raid-check/reminder';
import { formatRelativeTimeVi } from '../../raid-check/selectors';
import {
  buildSyncHealthReminder,
  formatVnDateTime,
  getMemberLastSyncAt,
} from '../selectors';
import SyncModeSegmentedControl, { getSyncModeHint } from './SyncModeSegmentedControl';

const HEALTH_BADGE_MAP = {
  critical: {
    label: 'Lỗi',
    className: 'border-red-500/35 bg-red-500/15 text-red-200',
    Icon: ShieldAlert,
    borderAccent: 'border-l-2 border-l-red-500/70',
  },
  warning: {
    label: 'Cảnh báo',
    className: 'border-amber-400/35 bg-amber-400/12 text-amber-200',
    Icon: AlertTriangle,
    borderAccent: 'border-l-2 border-l-amber-400/70',
  },
  healthy: {
    label: 'Ổn định',
    className: 'border-emerald-500/30 bg-emerald-500/12 text-emerald-300',
    Icon: CheckCircle2,
    borderAccent: 'border-l-2 border-l-emerald-500/50',
  },
};

const SYNC_MODE_META = {
  auto: {
    label: 'Bible Auto',
    className: 'border-violet-500/35 bg-violet-500/15 text-violet-200',
  },
  local: {
    label: 'Local Sync',
    className: 'border-sky-500/35 bg-sky-500/15 text-sky-200',
  },
  off: {
    label: 'Off',
    className: 'border-zinc-700 bg-zinc-800/80 text-zinc-400',
  },
};

const OUTCOME_BADGE_CLASS = {
  ok: 'border-emerald-500/30 bg-emerald-500/12 text-emerald-300',
  warning: 'border-amber-400/35 bg-amber-400/12 text-amber-200',
  error: 'border-red-500/35 bg-red-500/15 text-red-200',
  neutral: 'border-zinc-700 bg-zinc-800/70 text-zinc-300',
};

export default function SyncHealthMemberCard({
  member,
  nowMs,
  expanded,
  isHidden = false,
  refreshingRosterKey = null,
  updatingSyncMode = null,
  onToggleExpand,
  onToggleHidden,
  onManageRoster,
  onQuickRefreshRoster,
  onChangeSyncMode,
}) {
  const healthMeta = HEALTH_BADGE_MAP[member.healthStatus] || HEALTH_BADGE_MAP.healthy;
  const HealthIcon = healthMeta.Icon;
  const syncMeta = SYNC_MODE_META[member.syncMode] || SYNC_MODE_META.off;
  const lastSyncAt = getMemberLastSyncAt(member);

  const handleCopyReminder = async (e) => {
    e.stopPropagation();
    const text = buildSyncHealthReminder(member);
    const ok = await copyTextToClipboard(text);
    if (ok) {
      toast.success(`Đã copy nhắc đồng bộ cho ${member.displayName}`);
    } else {
      toast.error('Không thể copy vào clipboard.');
    }
  };

  return (
    <article
      className={`overflow-hidden rounded-xl border border-zinc-800/90 bg-[#111114] transition ${healthMeta.borderAccent}`}
    >
      {/* Header row */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onClick={onToggleExpand}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggleExpand();
          }
        }}
        className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 transition hover:bg-zinc-900/60"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-150 ${
              expanded ? 'rotate-180 text-violet-300' : ''
            }`}
          />

          {member.avatarUrl ? (
            <img
              src={member.avatarUrl}
              alt={member.displayName}
              className="h-8 w-8 shrink-0 rounded-full border border-zinc-700 object-cover"
            />
          ) : (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-violet-500/40 bg-violet-500/20 text-xs font-semibold text-violet-200">
              {String(member.displayName || '?').slice(0, 1).toUpperCase()}
            </span>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {member.isManagerRoster && (
                <span title="Raid Manager" className="inline-flex shrink-0 text-amber-400">
                  <Crown className="h-3.5 w-3.5" aria-label="Raid Manager" />
                </span>
              )}
              <span className="truncate text-sm font-semibold text-white">
                {member.displayName}
              </span>
              {member.username && (
                <span className="truncate font-mono text-[11px] text-zinc-500">
                  @{member.username}
                </span>
              )}
              {member.inGuild === false && (
                <span className="rounded border border-red-500/30 bg-red-500/15 px-1.5 py-0.5 text-[10px] font-medium text-red-300">
                  Rời server
                </span>
              )}
            </div>

            {member.issues?.length > 0 && (
              <div className="mt-1 flex flex-wrap items-center gap-1">
                {member.issues.slice(0, 4).map((issue) => (
                  <span
                    key={issue.code}
                    className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${
                      issue.severity === 'critical'
                        ? 'border-red-500/30 bg-red-500/10 text-red-200'
                        : 'border-amber-400/25 bg-amber-400/10 text-amber-200'
                    }`}
                  >
                    {issue.label}
                  </span>
                ))}
                {member.issues.length > 4 && (
                  <span className="text-[10px] text-zinc-500">
                    +{member.issues.length - 4} vấn đề khác
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right badges & quick actions */}
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <Badge className={`gap-1 text-[10px] ${healthMeta.className}`}>
            <HealthIcon className="h-3 w-3" />
            <span>{healthMeta.label}</span>
          </Badge>

          <Badge className={`text-[10px] ${syncMeta.className}`}>{syncMeta.label}</Badge>

          <span
            title={lastSyncAt ? `Lần sync gần nhất: ${formatVnDateTime(lastSyncAt)} VN` : 'Chưa từng sync'}
            className="hidden font-mono text-[11px] tabular-nums text-zinc-400 sm:inline-block sm:min-w-[88px] sm:text-right"
          >
            {lastSyncAt ? formatRelativeTimeVi(lastSyncAt, nowMs) : 'Chưa sync'}
          </span>

          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            {typeof onManageRoster === 'function' && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onManageRoster(member)}
                title="Quản lý Roster (bao gồm char < 1720 & raid ẩn)"
                aria-label={`Quản lý Roster của ${member.displayName}`}
                className="h-7 w-7 p-0 text-zinc-400 hover:bg-zinc-800 hover:text-violet-300"
              >
                <Settings2 className="h-3.5 w-3.5" />
              </Button>
            )}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleCopyReminder}
              title="Copy tin nhắn nhắc Discord"
              aria-label={`Copy nhắc đồng bộ cho ${member.displayName}`}
              className="h-7 w-7 p-0 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>

            <Link
              to={`/admin/raid-check?user=${encodeURIComponent(member.discordId)}`}
              title="Xem tiến độ trong Raid Check"
              aria-label={`Mở Raid Check của ${member.displayName}`}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 transition hover:bg-zinc-800 hover:text-violet-300"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>

            {typeof onToggleHidden === 'function' && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onToggleHidden(member)}
                title={isHidden ? 'Hiện lại member' : 'Ẩn member khỏi danh sách'}
                aria-label={isHidden ? `Hiện lại ${member.displayName}` : `Ẩn ${member.displayName}`}
                className="h-7 w-7 p-0 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                {isHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Expanded Details */}
      {expanded && (
        <div className="space-y-3 border-t border-zinc-800/80 bg-zinc-950/50 px-4 py-3.5">
          {/* Sync Mode Switcher */}
          {typeof onChangeSyncMode === 'function' && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800/80 bg-zinc-900/50 px-3 py-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-zinc-200">Chế độ đồng bộ</p>
                <p className="text-[11px] text-zinc-400">{getSyncModeHint(member.syncMode)}</p>
              </div>
              <SyncModeSegmentedControl
                value={member.syncMode}
                pendingMode={
                  updatingSyncMode?.discordId === member.discordId
                    ? updatingSyncMode.targetMode
                    : null
                }
                disabled={Boolean(updatingSyncMode)}
                ariaLabel={`Chế độ đồng bộ của ${member.displayName}`}
                onChange={(nextMode) => onChangeSyncMode(member, nextMode)}
              />
            </div>
          )}

          {/* Telemetry strip */}
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-zinc-800/80 bg-zinc-900/50 px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">Sync thành công gần nhất</p>
              <p className="mt-0.5 font-mono text-xs text-zinc-200">
                {lastSyncAt ? formatVnDateTime(lastSyncAt) : 'Chưa có'}
              </p>
              {lastSyncAt && (
                <p className="text-[10px] text-zinc-500">{formatRelativeTimeVi(lastSyncAt, nowMs)}</p>
              )}
            </div>

            <div className="rounded-lg border border-zinc-800/80 bg-zinc-900/50 px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">Lần thử Auto-sync gần nhất</p>
              <p className="mt-0.5 font-mono text-xs text-zinc-200">
                {member.lastAutoManageAttemptAt
                  ? formatVnDateTime(member.lastAutoManageAttemptAt)
                  : 'Chưa có'}
              </p>
              {member.lastAutoManageAttemptAt && (
                <p className="text-[10px] text-zinc-500">
                  {formatRelativeTimeVi(member.lastAutoManageAttemptAt, nowMs)}
                </p>
              )}
            </div>

            <div className="rounded-lg border border-zinc-800/80 bg-zinc-900/50 px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">Daily Scheduler</p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <Badge
                  className={`text-[10px] ${
                    OUTCOME_BADGE_CLASS[member.dailyOutcomeSeverity] || OUTCOME_BADGE_CLASS.neutral
                  }`}
                >
                  {member.dailyOutcomeLabel}
                </Badge>
                {member.autoManageDailyAttemptCount > 1 && (
                  <span className="font-mono text-[10px] text-zinc-500">
                    x{member.autoManageDailyAttemptCount}
                  </span>
                )}
              </div>
              {member.autoManageDailyNextAttemptAt && (
                <p className="mt-0.5 text-[10px] text-amber-300">
                  Thử lại: {formatVnDateTime(member.autoManageDailyNextAttemptAt)}
                </p>
              )}
            </div>

            <div className="rounded-lg border border-zinc-800/80 bg-zinc-900/50 px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">Tuần Reset & Roster</p>
              <p className="mt-0.5 font-mono text-xs text-zinc-200">
                {member.weeklyResetKey || 'Chưa rõ'}{' '}
                {member.resetLagging && (
                  <span className="ml-1 rounded bg-amber-400/15 px-1 py-0.5 text-[10px] text-amber-200">
                    Trễ tuần
                  </span>
                )}
              </p>
              <p className="text-[10px] text-zinc-500">
                {member.counts.accounts} roster · {member.counts.eligibleCharacters}/{member.counts.characters} char 1720+
              </p>
            </div>
          </div>

          {/* Per-account details */}
          <div className="space-y-2">
            {member.accounts.map((acc) => (
              <div
                key={acc.accountKey}
                className="space-y-2 rounded-lg border border-zinc-800/80 bg-[#111114] p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Folder className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                    <span className="truncate text-xs font-semibold text-white">
                      {acc.accountName}
                    </span>
                    <span className="font-mono text-[10px] text-zinc-500">
                      {acc.eligibleCharacters}/{acc.totalCharacters} char 1720+
                    </span>
                    {acc.registeredBy && (
                      <span className="rounded border border-zinc-700 bg-zinc-800/70 px-1.5 py-0.5 text-[10px] text-zinc-300">
                        Manager thêm hộ
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 font-mono text-[11px]">
                    <RefreshCw
                      className={`h-3 w-3 ${
                        refreshingRosterKey === `${member.discordId}:${acc.accountKey}`
                          ? 'animate-spin text-violet-400'
                          : acc.refreshFailedRecent
                            ? 'text-red-400'
                            : acc.refreshStale
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                      }`}
                    />
                    <span
                      className={
                        acc.refreshFailedRecent
                          ? 'text-red-300'
                          : acc.refreshStale
                            ? 'text-amber-200'
                            : 'text-zinc-400'
                      }
                      title={acc.lastRefreshedAt ? formatVnDateTime(acc.lastRefreshedAt) : 'Chưa từng refresh'}
                    >
                      Refresh: {acc.lastRefreshedAt ? formatRelativeTimeVi(acc.lastRefreshedAt, nowMs) : 'Chưa có'}
                    </span>
                    {acc.refreshFailedRecent && (
                      <span className="rounded bg-red-500/15 px-1 py-0.5 text-[10px] text-red-300">
                        Lỗi gần nhất
                      </span>
                    )}
                    {typeof onQuickRefreshRoster === 'function' && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={Boolean(refreshingRosterKey)}
                        onClick={() => onQuickRefreshRoster(member, acc)}
                        title={`Refresh nhanh roster ${acc.accountName} từ lostark.bible`}
                        className="ml-1 h-6 gap-1 border-zinc-700/90 bg-zinc-900/90 px-2 font-sans text-[10px] text-zinc-200 hover:border-violet-500/50 hover:bg-violet-500/15 hover:text-violet-100 disabled:opacity-45"
                      >
                        <RefreshCw
                          className={`h-2.5 w-2.5 ${
                            refreshingRosterKey === `${member.discordId}:${acc.accountKey}`
                              ? 'animate-spin'
                              : ''
                          }`}
                        />
                        <span>
                          {refreshingRosterKey === `${member.discordId}:${acc.accountKey}`
                            ? 'Đang...'
                            : 'Refresh'}
                        </span>
                      </Button>
                    )}
                  </div>
                </div>

                {/* Private Log chars */}
                {acc.privateLogChars?.length > 0 && (
                  <div className="rounded-lg border border-red-500/25 bg-red-500/5 p-2">
                    <p className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-red-200">
                      <EyeOff className="h-3 w-3" />
                      <span>Nhân vật đang tắt Public Log ({acc.privateLogChars.length})</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {acc.privateLogChars.map((char) => (
                        <span
                          key={char.id}
                          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-950/80 px-2 py-1 text-[11px] text-zinc-200"
                        >
                          <ClassIcon classId={char.classId} size="sm" />
                          <span className="font-medium">{char.name}</span>
                          <span className="font-mono text-[10px] text-zinc-500">
                            {Math.floor(char.itemLevel)}
                          </span>
                          {char.raidCheckRelevant && (
                            <span className="rounded bg-red-500/20 px-1 py-0.2 text-[9px] font-semibold text-red-200">
                              1720+
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Renamed chars */}
                {acc.renamedChars?.length > 0 && (
                  <div className="rounded-lg border border-amber-400/25 bg-amber-400/5 p-2">
                    <p className="mb-1.5 text-[11px] font-medium text-amber-200">
                      Nhân vật vừa đổi tên trong 7 ngày ({acc.renamedChars.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {acc.renamedChars.map((char) => (
                        <span
                          key={char.id}
                          className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950/80 px-2 py-1 text-[11px] text-zinc-200"
                        >
                          <span className="text-zinc-400 line-through">{char.renamedFrom}</span>
                          <ArrowRight className="h-3 w-3 text-amber-400" />
                          <span className="font-medium text-white">{char.name}</span>
                          <span className="ml-1 font-mono text-[10px] text-zinc-500">
                            {formatRelativeTimeVi(char.renamedAt, nowMs)}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Newly discovered roster chars */}
                {acc.newRosterChars?.length > 0 && (
                  <div className="rounded-lg border border-violet-500/25 bg-violet-500/5 p-2">
                    <p className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-violet-200">
                      <UserPlus className="h-3 w-3" />
                      <span>Char mới xuất hiện trên Bible ({acc.newRosterChars.length})</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {acc.newRosterChars.map((entry) => (
                        <span
                          key={`${entry.name}-${entry.seenAt}`}
                          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-950/80 px-2 py-1 text-[11px] text-violet-100"
                        >
                          <span className="font-medium">{entry.name}</span>
                          <span className="font-mono text-[10px] text-zinc-500">
                            {formatRelativeTimeVi(entry.seenAt, nowMs)}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}
