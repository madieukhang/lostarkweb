import {
  AlertTriangle,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Folder,
  Hash,
  Lock,
  MoreVertical,
  PanelRightOpen,
  RotateCcw,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import ClassIcon from '@/components/ClassIcon';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { getCharacterQuickTickState, makeQuickTickKey } from '../quickTick';
import { copyTextToClipboard } from '../reminder';
import { formatCombatPower, formatRelativeTimeVi, isTimestampStale } from '../selectors';
import RaidSetPopover from './RaidSetPopover';

const SYNC_MODE_META = {
  auto: {
    label: 'Auto-Sync',
    dotClass: 'bg-emerald-400',
  },
  local: {
    label: 'Local Sync',
    dotClass: 'bg-sky-400',
  },
  off: {
    label: 'Manual',
    dotClass: 'bg-zinc-500',
  },
};

const RAID_PILL_STYLES = {
  done: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20',
  partial: 'border-amber-400/35 bg-amber-400/12 text-amber-200 hover:bg-amber-400/20',
  pending: 'border-zinc-800 bg-zinc-950/90 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200',
};

function computeAccountProgress(account) {
  let done = 0;
  let total = 0;
  let pendingSup = 0;
  let pendingDps = 0;

  for (const char of account.characters) {
    for (const raid of char.raids) {
      total += 1;
      if (raid.status === 'done') {
        done += 1;
      } else if (char.role === 'support') {
        pendingSup += 1;
      } else {
        pendingDps += 1;
      }
    }
  }
  return { done, total, pending: total - done, pendingSup, pendingDps };
}

function computeMemberProgress(member) {
  let done = 0;
  let total = 0;
  let pendingSup = 0;
  let pendingDps = 0;
  let totalChars = 0;

  for (const acc of member.accounts) {
    totalChars += acc.characters.length;
    const accStats = computeAccountProgress(acc);
    done += accStats.done;
    total += accStats.total;
    pendingSup += accStats.pendingSup;
    pendingDps += accStats.pendingDps;
  }
  return { done, total, pending: total - done, pendingSup, pendingDps, totalChars };
}

export default function MemberRaidCard({
  member,
  expanded,
  onToggle,
  nowMs,
  isHidden = false,
  onToggleHidden,
  onOpenDetail,
  onCopyReminder,
  selectedRaidIds = [],
  onToggleRaidId,
  onRaidSet,
  busyRaidKey = null,
  defaultRosterExpanded = false,
  rosterResetKey = '',
  quickTickMode = false,
  isBatchSaving = false,
  stagedMap = null,
  stagedMemberCount = 0,
  stagedByAccount = null,
  onQuickToggleRaid,
  onQuickToggleCharacter,
}) {
  const [toggledAccounts, setToggledAccounts] = useState(() => new Set());
  const [menuOpen, setMenuOpen] = useState(false);
  const selectedRaidSet = new Set(Array.isArray(selectedRaidIds) ? selectedRaidIds : []);

  useEffect(() => {
    setToggledAccounts(new Set());
  }, [rosterResetKey]);

  const syncMeta = SYNC_MODE_META[member.syncMode] || SYNC_MODE_META.off;
  const stats = computeMemberProgress(member);
  const syncStale =
    member.syncMode === 'auto' && isTimestampStale(member.lastAutoManageSyncAt, nowMs);
  const multiRoster = member.accounts.length > 1;
  const dotClass = syncStale ? 'bg-amber-400' : syncMeta.dotClass;

  const toggleAccount = (accountKey) => {
    setToggledAccounts((prev) => {
      const next = new Set(prev);
      if (next.has(accountKey)) next.delete(accountKey);
      else next.add(accountKey);
      return next;
    });
  };

  const handleCopyId = async () => {
    setMenuOpen(false);
    const ok = await copyTextToClipboard(member.discordId);
    if (ok) {
      toast.success(`Đã copy Discord ID của ${member.displayName}`);
    } else {
      toast.error('Không thể copy Discord ID.');
    }
  };

  return (
    <article className="overflow-hidden rounded-2xl border border-zinc-800/90 bg-[#111114] shadow-sm">
      {/* Collapsible header */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3.5 transition hover:bg-zinc-900/70">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3 text-left"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="text-zinc-400">
              {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </span>

            {member.avatarUrl ? (
              <img
                src={member.avatarUrl}
                alt={member.displayName}
                className="h-8 w-8 shrink-0 rounded-full border border-zinc-700 object-cover"
              />
            ) : (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-800 text-xs font-semibold text-zinc-200">
                {String(member.displayName || '?').slice(0, 1).toUpperCase()}
              </span>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {member.isManagerRoster && (
                  <span title="Raid Manager" className="inline-flex shrink-0 text-amber-400">
                    <Crown className="h-3.5 w-3.5" aria-label="Raid Manager" />
                  </span>
                )}
                <span className="truncate text-sm font-semibold text-white">
                  {member.displayName}
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] ${
                    syncStale ? 'text-amber-300' : 'text-zinc-400'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${dotClass}`} />
                  <span>
                    {syncMeta.label}
                    {member.syncMode === 'auto'
                      ? ` · ${formatRelativeTimeVi(member.lastAutoManageSyncAt, nowMs)}`
                      : ''}
                  </span>
                </span>

                {isHidden && (
                  <Badge className="border-zinc-700 bg-zinc-800 text-[11px] text-zinc-300">
                    Đang ẩn
                  </Badge>
                )}

                {member.inGuild === false && (
                  <Badge variant="destructive" className="text-[11px]">
                    Rời server
                  </Badge>
                )}

                {stagedMemberCount > 0 && (
                  <Badge className="border-violet-400/45 bg-violet-500/20 font-mono text-[10px] tabular-nums text-violet-200">
                    +{stagedMemberCount} chờ lưu
                  </Badge>
                )}
              </div>

              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-500">
                {member.username && <span className="font-mono">@{member.username}</span>}
                <span>
                  {member.username ? '· ' : ''}
                  {multiRoster ? `${member.accounts.length} roster · ` : ''}
                  {stats.totalChars} char
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5 font-mono text-xs tabular-nums">
            {stats.pending > 0 ? (
              <>
                {stats.pendingSup > 0 && (
                  <span className="font-semibold text-emerald-300">
                    SUP {stats.pendingSup}
                  </span>
                )}
                {stats.pendingDps > 0 && (
                  <span className="font-semibold text-zinc-300">
                    DPS {stats.pendingDps}
                  </span>
                )}
                <Badge className="border-amber-400/30 bg-amber-400/15 text-amber-200">
                  {stats.done}/{stats.total} xong
                </Badge>
              </>
            ) : (
              <Badge className="border-emerald-500/30 bg-emerald-500/15 text-emerald-300">
                ✓ {stats.done}/{stats.total} xong
              </Badge>
            )}
          </div>
        </button>

        {/* Action cluster outside accordion button */}
        <div className="flex shrink-0 items-center gap-1">
          {isHidden && typeof onToggleHidden === 'function' && (
            <button
              type="button"
              onClick={onToggleHidden}
              title="Hiện lại member này trong Raid Check"
              aria-label="Hiện lại member"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800/90 px-2 py-1 text-[11px] font-medium text-zinc-200 transition hover:border-violet-500/50 hover:bg-zinc-800 hover:text-white"
            >
              <Eye className="h-3.5 w-3.5 text-violet-300" />
              <span>Hiện lại</span>
            </button>
          )}

          {typeof onOpenDetail === 'function' && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={onOpenDetail}
                  aria-label={`Xem chi tiết ${member.displayName} trong Drawer`}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-800 hover:text-violet-300"
                >
                  <PanelRightOpen className="h-3.5 w-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent>Xem chi tiết trong Drawer</TooltipContent>
            </Tooltip>
          )}

          <Popover open={menuOpen} onOpenChange={setMenuOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={`Thêm thao tác cho ${member.displayName}`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
              >
                <MoreVertical className="h-3.5 w-3.5" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-52 p-1.5" role="menu">
              {typeof onOpenDetail === 'function' && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenDetail();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-200 transition hover:bg-zinc-800"
                >
                  <PanelRightOpen className="h-3.5 w-3.5 text-violet-400" />
                  <span>Xem chi tiết (Drawer)</span>
                </button>
              )}

              {typeof onCopyReminder === 'function' && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onCopyReminder();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-200 transition hover:bg-zinc-800"
                >
                  <Copy className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Copy nhắc raid Discord</span>
                </button>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={handleCopyId}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-200 transition hover:bg-zinc-800"
              >
                <Hash className="h-3.5 w-3.5 text-zinc-400" />
                <span>Copy Discord ID</span>
              </button>

              {typeof onToggleHidden === 'function' && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onToggleHidden();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-amber-300 transition hover:bg-zinc-800"
                >
                  {isHidden ? (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span>Hiện lại member</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Ẩn khỏi Raid Check</span>
                    </>
                  )}
                </button>
              )}
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* Expanded body */}
      {expanded && (
        <div className="divide-y divide-zinc-800/80 border-t border-zinc-800/80 bg-zinc-950/60">
          {member.accounts.map((account) => {
            const refreshStale = isTimestampStale(account.lastRefreshedAt, nowMs);
            const accountExpanded = !multiRoster
              ? true
              : toggledAccounts.has(account.accountKey)
                ? !defaultRosterExpanded
                : defaultRosterExpanded;
            const accStats = multiRoster ? computeAccountProgress(account) : null;
            const accStagedCount = stagedByAccount
              ? stagedByAccount.get(`${member.discordId}:${account.accountKey}`) || 0
              : 0;

            return (
              <div key={account.accountKey} className={multiRoster ? 'px-4 py-3' : 'p-4'}>
                {multiRoster ? (
                  <button
                    type="button"
                    onClick={() => toggleAccount(account.accountKey)}
                    aria-expanded={accountExpanded}
                    className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg px-1 py-1 text-left transition hover:bg-zinc-900/70"
                  >
                    <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
                      <span className="text-zinc-400">
                        {accountExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" />
                        )}
                      </span>
                      {account.isManagerRoster ? (
                        <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-label="Raid Manager" />
                      ) : (
                        <Folder className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      )}
                      <span>{account.accountName}</span>
                      <span className="font-mono text-[11px] text-zinc-500">
                        ({account.characters.length} char)
                      </span>
                      {accStagedCount > 0 && (
                        <Badge className="border-violet-400/45 bg-violet-500/20 px-1.5 py-0 font-mono text-[10px] tabular-nums text-violet-200">
                          +{accStagedCount}
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
                      {accStats.pending > 0 ? (
                        <>
                          {accStats.pendingSup > 0 && (
                            <span className="text-emerald-300">SUP {accStats.pendingSup}</span>
                          )}
                          {accStats.pendingDps > 0 && (
                            <span className="text-zinc-300">DPS {accStats.pendingDps}</span>
                          )}
                          <span className="rounded border border-amber-400/30 bg-amber-400/15 px-1.5 py-0.5 text-[10px] text-amber-200">
                            {accStats.done}/{accStats.total}
                          </span>
                        </>
                      ) : (
                        <span className="rounded border border-emerald-500/30 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                          ✓ {accStats.done}/{accStats.total}
                        </span>
                      )}

                      <span
                        className={`flex items-center gap-1 font-sans text-[11px] ${
                          refreshStale ? 'text-amber-300' : 'text-zinc-400'
                        }`}
                      >
                        {refreshStale && <AlertTriangle className="h-3 w-3 shrink-0" />}
                        <span>
                          Refresh: {formatRelativeTimeVi(account.lastRefreshedAt, nowMs)}
                        </span>
                      </span>
                    </div>
                  </button>
                ) : (
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
                      {account.isManagerRoster ? (
                        <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-label="Raid Manager" />
                      ) : (
                        <Folder className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      )}
                      <span>{account.accountName}</span>
                      <span className="font-mono text-[11px] text-zinc-500">
                        ({account.characters.length} char)
                      </span>
                    </div>

                    <div
                      className={`flex items-center gap-1 text-[11px] ${
                        refreshStale ? 'text-amber-300' : 'text-zinc-400'
                      }`}
                    >
                      {refreshStale && <AlertTriangle className="h-3 w-3 shrink-0" />}
                      <span>
                        Refresh roster: {formatRelativeTimeVi(account.lastRefreshedAt, nowMs)}
                      </span>
                    </div>
                  </div>
                )}

                {accountExpanded && (
                  <div className={`grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 ${multiRoster ? 'mt-2.5' : ''}`}>
                    {account.characters.map((character) => {
                      const cpText = formatCombatPower(character);
                      const charRaids = character.raids || [];
                      const charTickState = stagedMap
                        ? getCharacterQuickTickState(stagedMap, {
                            discordId: member.discordId,
                            accountKey: account.accountKey,
                            character,
                            raids: charRaids,
                          })
                        : {
                            totalRaids: charRaids.length,
                            effectiveDoneCount: charRaids.filter((r) => r.status === 'done').length,
                            stagedCount: 0,
                            allEffectiveDone: false,
                            nextIntent: 'none',
                          };
                      return (
                      <div
                        key={character.id}
                        className={`space-y-2.5 rounded-xl border border-zinc-800/90 bg-zinc-900/75 p-3 transition hover:border-zinc-700/90 ${
                          charTickState.stagedCount > 0 ? 'admin-quick-card-staged' : ''
                        }`}
                      >
                        {/* Top row: Character + CP/Role/iLvl */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <ClassIcon classId={character.classId} size="md" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-sm font-medium text-white">
                                  {character.name}
                                </span>
                                {character.publicLogDisabled && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <span className="inline-flex shrink-0 text-amber-300">
                                        <Lock className="h-3 w-3" />
                                      </span>
                                    </TooltipTrigger>
                                    <TooltipContent side="bottom">
                                      lostark.bible báo Logs not enabled cho nhân vật này
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                              </div>
                              {character.renamedFrom && (
                                <p className="truncate text-[11px] text-zinc-500">
                                  ↳ {character.renamedFrom}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="shrink-0 text-right font-mono tabular-nums">
                            <div className="flex items-center justify-end gap-1.5 text-xs">
                              <span
                                className={
                                  cpText ? 'font-semibold text-zinc-100' : 'text-zinc-500'
                                }
                              >
                                {cpText ? `CP ${cpText}` : 'CP —'}
                              </span>
                              <span
                                className={`rounded px-1 py-0.5 text-[10px] font-semibold ${
                                  character.role === 'support'
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : 'bg-zinc-800 text-zinc-300'
                                }`}
                              >
                                {character.role === 'support' ? 'SUP' : 'DPS'}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[10px] text-zinc-500">
                              iLvl {character.itemLevel.toFixed(0)}
                            </div>
                          </div>
                        </div>

                        {/* Per-character Quick Tick bar */}
                        {quickTickMode &&
                          charRaids.length > 0 &&
                          typeof onQuickToggleCharacter === 'function' && (
                            <div className="flex items-center justify-between gap-2 border-t border-zinc-800/70 pt-2">
                              <span className="font-mono text-[10px] tabular-nums text-zinc-400">
                                {charTickState.effectiveDoneCount}/{charTickState.totalRaids} raid
                                {charTickState.stagedCount > 0 && (
                                  <span className="ml-1.5 text-violet-300">
                                    ({charTickState.stagedCount} chờ lưu)
                                  </span>
                                )}
                              </span>
                              <button
                                type="button"
                                disabled={isBatchSaving}
                                data-intent={charTickState.nextIntent}
                                aria-pressed={charTickState.allEffectiveDone}
                                onClick={() =>
                                  onQuickToggleCharacter({
                                    member,
                                    account,
                                    character,
                                    raids: charRaids,
                                  })
                                }
                                className="admin-quick-char-btn inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium disabled:opacity-55"
                              >
                                {charTickState.nextIntent === 'complete_all' && (
                                  <>
                                    <CheckCheck className="h-3 w-3" />
                                    <span>Tick cả {charTickState.totalRaids}</span>
                                  </>
                                )}
                                {charTickState.nextIntent === 'undo_staged' && (
                                  <>
                                    <CheckCheck className="h-3 w-3" />
                                    <span>
                                      {charTickState.effectiveDoneCount}/{charTickState.totalRaids} · Bỏ nháp
                                    </span>
                                  </>
                                )}
                                {charTickState.nextIntent === 'reset_all' && (
                                  <>
                                    <RotateCcw className="h-3 w-3" />
                                    <span>Reset cả {charTickState.totalRaids}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}

                        {/* Bottom row: Color-coded Raid Pills */}
                        <div className="flex flex-wrap gap-1.5">
                          {charRaids.map((raid) => {
                            const gates = raid.gates || [];
                            const doneGates = gates.filter((g) => g.done).length;
                            const active = selectedRaidSet.has(raid.raidId);
                            const rowKey = makeQuickTickKey(
                              member.discordId,
                              account.accountKey,
                              character.id,
                              raid.raidKey,
                            );
                            const staged = stagedMap ? stagedMap.get(rowKey) : undefined;
                            const basePillStyle =
                              RAID_PILL_STYLES[raid.status] || RAID_PILL_STYLES.pending;
                            const pillStyle =
                              staged?.action === 'complete'
                                ? 'admin-quick-pill-complete'
                                : staged?.action === 'reset'
                                  ? 'admin-quick-pill-reset'
                                  : basePillStyle;
                            const isBusy = busyRaidKey === rowKey;

                            if (quickTickMode && typeof onQuickToggleRaid === 'function') {
                              const nextActionLabel = staged
                                ? `Bỏ nháp ${staged.action === 'complete' ? 'Complete' : 'Reset'} ${character.name} · ${raid.label}`
                                : raid.status === 'done'
                                  ? `Đánh dấu Reset ${character.name} · ${raid.label}`
                                  : `Đánh dấu Complete ${character.name} · ${raid.label}`;
                              return (
                                <button
                                  key={raid.raidId}
                                  type="button"
                                  disabled={isBatchSaving}
                                  aria-pressed={Boolean(staged)}
                                  aria-label={nextActionLabel}
                                  title={nextActionLabel}
                                  onClick={() =>
                                    onQuickToggleRaid({
                                      member,
                                      account,
                                      character,
                                      raid,
                                    })
                                  }
                                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-medium transition disabled:opacity-55 ${pillStyle} ${
                                    active ? 'ring-1 ring-violet-500/60' : ''
                                  }`}
                                >
                                  {staged?.action === 'complete' ? (
                                    <span className="font-mono text-[10px] font-bold">+✓</span>
                                  ) : staged?.action === 'reset' ? (
                                    <span className="font-mono text-[10px] font-bold">↺</span>
                                  ) : raid.status === 'done' ? (
                                    <span>✓</span>
                                  ) : null}
                                  <span className={staged?.action === 'reset' ? 'line-through' : ''}>
                                    {raid.label}
                                    {raid.retired ? ' (retired)' : ''}
                                  </span>
                                  {!staged && raid.status === 'partial' && (
                                    <span className="rounded bg-amber-400/20 px-1 font-mono text-[10px] tabular-nums text-amber-200">
                                      {doneGates}/{gates.length}
                                    </span>
                                  )}
                                </button>
                              );
                            }

                            const pillButton = (
                              <button
                                type="button"
                                disabled={isBusy || isBatchSaving}
                                onClick={(e) => {
                                  if (
                                    (e.ctrlKey || e.metaKey) &&
                                    !isBatchSaving &&
                                    typeof onQuickToggleRaid === 'function'
                                  ) {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    onQuickToggleRaid({
                                      member,
                                      account,
                                      character,
                                      raid,
                                    });
                                  }
                                }}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-medium transition disabled:opacity-60 ${pillStyle} ${
                                  active ? 'ring-1 ring-violet-500/60' : ''
                                }`}
                              >
                                {staged?.action === 'complete' ? (
                                  <span className="font-mono text-[10px] font-bold">+✓</span>
                                ) : staged?.action === 'reset' ? (
                                  <span className="font-mono text-[10px] font-bold">↺</span>
                                ) : raid.status === 'done' ? (
                                  <span>✓</span>
                                ) : null}
                                <span className={staged?.action === 'reset' ? 'line-through' : ''}>
                                  {raid.label}
                                  {raid.retired ? ' (retired)' : ''}
                                </span>
                                {!staged && raid.status === 'partial' && (
                                  <span className="rounded bg-amber-400/20 px-1 font-mono text-[10px] tabular-nums text-amber-200">
                                    {doneGates}/{gates.length}
                                  </span>
                                )}
                              </button>
                            );

                            if (typeof onRaidSet === 'function') {
                              return (
                                <RaidSetPopover
                                  key={raid.raidId}
                                  raid={raid}
                                  characterName={character.name}
                                  isBusy={isBusy || isBatchSaving}
                                  isFiltered={active}
                                  onSelectAction={({ action, gate }) =>
                                    onRaidSet({
                                      member,
                                      account,
                                      character,
                                      raid,
                                      action,
                                      gate,
                                    })
                                  }
                                  onToggleFilter={
                                    typeof onToggleRaidId === 'function'
                                      ? () => onToggleRaidId(raid.raidId)
                                      : undefined
                                  }
                                >
                                  {pillButton}
                                </RaidSetPopover>
                              );
                            }

                            return (
                              <button
                                key={raid.raidId}
                                type="button"
                                onClick={() =>
                                  typeof onToggleRaidId === 'function' &&
                                  onToggleRaidId(raid.raidId)
                                }
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-medium transition ${pillStyle} ${
                                  active ? 'ring-1 ring-violet-500/60' : ''
                                }`}
                              >
                                {raid.status === 'done' && <span>✓</span>}
                                <span>
                                  {raid.label}
                                  {raid.retired ? ' (retired)' : ''}
                                </span>
                                {raid.status === 'partial' && (
                                  <span className="rounded bg-amber-400/20 px-1 font-mono text-[10px] tabular-nums text-amber-200">
                                    {doneGates}/{gates.length}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}
