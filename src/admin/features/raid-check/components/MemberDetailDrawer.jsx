import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Folder,
  Loader2,
  Lock,
  RotateCcw,
  Settings2,
  Swords,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import ClassIcon from '@/components/ClassIcon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { lockBodyScroll } from '@/lib/scrollLock';
import { buildDiscordRaidReminder, copyTextToClipboard } from '../reminder';
import { formatCombatPower, formatRelativeTimeVi, isTimestampStale } from '../selectors';
import SyncModeSegmentedControl, {
  getSyncModeLabel,
} from '../../sync-health/components/SyncModeSegmentedControl';
import { useUpdateMemberSyncModeMutation } from '../../sync-health/queries';
import RosterManageTab from './RosterManageTab';

export default function MemberDetailDrawer({
  member,
  nowMs,
  isHidden = false,
  rosterOnly = false,
  onClose,
  onToggleHidden,
  onRaidSet,
  busyRaidKey = null,
}) {
  const [activeTab, setActiveTab] = useState(rosterOnly ? 'roster' : 'progress');
  const [pendingSyncState, setPendingSyncState] = useState(null);
  const closeButtonRef = useRef(null);
  const previousFocusRef = useRef(null);
  const isMountedRef = useRef(true);
  const updateSyncModeMutation = useUpdateMemberSyncModeMutation();

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setActiveTab(rosterOnly ? 'roster' : 'progress');
  }, [member?.discordId, rosterOnly]);

  useEffect(() => {
    if (!member) return undefined;
    previousFocusRef.current = document.activeElement;
    const unlock = lockBodyScroll();

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 10);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      unlock();
      const prev = previousFocusRef.current;
      if (prev && typeof prev.focus === 'function') {
        prev.focus();
      }
    };
  }, [member, onClose]);

  if (!member) return null;

  let doneCount = 0;
  let totalCount = 0;
  let pendingChars = 0;
  for (const acc of member.accounts || []) {
    for (const char of acc.characters || []) {
      let charPending = false;
      for (const raid of char.raids || []) {
        totalCount += 1;
        if (raid.status === 'done') doneCount += 1;
        else charPending = true;
      }
      if (charPending) pendingChars += 1;
    }
  }

  const syncStale =
    member.syncMode === 'auto' && isTimestampStale(member.lastAutoManageSyncAt, nowMs);

  const handleCopyReminder = async () => {
    const text = buildDiscordRaidReminder(member);
    const ok = await copyTextToClipboard(text);
    if (ok) {
      toast.success(`Đã copy nhắc raid Discord cho ${member.displayName}`);
    } else {
      toast.error('Không thể copy vào clipboard.');
    }
  };

  const handleChangeSyncMode = async (nextMode) => {
    const targetId = member?.discordId;
    if (!targetId || pendingSyncState || member.syncMode === nextMode) return;
    setPendingSyncState({ discordId: targetId, targetMode: nextMode });
    try {
      const res = await updateSyncModeMutation.mutateAsync({
        discordId: targetId,
        syncMode: nextMode,
      });
      const label = getSyncModeLabel(res?.data?.syncMode || nextMode);
      toast.success(`Đã chuyển ${member.displayName} sang ${label}`);
    } catch (err) {
      toast.error(err?.message || `Không thể đổi chế độ đồng bộ của ${member.displayName}.`);
    } finally {
      if (isMountedRef.current) {
        setPendingSyncState((prev) => (prev?.discordId === targetId ? null : prev));
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Chi tiết raid của ${member.displayName}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="admin-drawer-panel flex h-full w-full max-w-2xl flex-col border-l border-zinc-800 bg-[#0d0d10] text-zinc-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            {member.avatarUrl ? (
              <img
                src={member.avatarUrl}
                alt={member.displayName}
                className="h-10 w-10 shrink-0 rounded-full border border-zinc-700 object-cover"
              />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-violet-500/40 bg-violet-500/20 text-sm font-semibold text-violet-200">
                {String(member.displayName || '?').slice(0, 1).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                {member.isManagerRoster && (
                  <span title="Raid Manager" className="inline-flex shrink-0 text-amber-400">
                    <Crown className="h-3.5 w-3.5" aria-label="Raid Manager" />
                  </span>
                )}
                <h2 className="truncate text-base font-semibold text-white">
                  {member.displayName}
                </h2>
                {!rosterOnly && (
                  <Badge
                    className={`font-mono text-[11px] tabular-nums ${
                      doneCount === totalCount
                        ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                        : 'border-amber-400/30 bg-amber-400/15 text-amber-200'
                    }`}
                  >
                    {doneCount}/{totalCount} xong
                  </Badge>
                )}
                {isHidden && (
                  <Badge className="border-zinc-700 bg-zinc-800 text-[11px] text-zinc-300">
                    Đang ẩn
                  </Badge>
                )}
              </div>
              <p className="mt-0.5 truncate text-xs text-zinc-400">
                {member.username ? `@${member.username} · ` : ''}
                {member.syncMode === 'auto' ? (
                  <span className={syncStale ? 'text-amber-300' : 'text-zinc-400'}>
                    Auto-Sync: {formatRelativeTimeVi(member.lastAutoManageSyncAt, nowMs)}
                  </span>
                ) : member.syncMode === 'local' ? (
                  'Local Sync'
                ) : (
                  'Manual'
                )}
              </p>
            </div>
          </div>

          <Button
            ref={closeButtonRef}
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Đóng chi tiết"
            className="h-8 gap-1 border border-zinc-800 bg-zinc-900 px-2.5 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Esc</span>
          </Button>
        </div>

        {/* Sync Mode Switcher Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950/50 px-5 py-2">
          <span className="text-[11px] font-medium text-zinc-400">Chế độ đồng bộ</span>
          <SyncModeSegmentedControl
            compact
            value={member.syncMode}
            pendingMode={
              pendingSyncState?.discordId === member.discordId
                ? pendingSyncState.targetMode
                : null
            }
            disabled={Boolean(pendingSyncState)}
            ariaLabel={`Chế độ đồng bộ của ${member.displayName}`}
            onChange={handleChangeSyncMode}
          />
        </div>

        {/* Tab Switcher */}
        {!rosterOnly && (
          <div className="flex items-center gap-1 border-b border-zinc-800 bg-zinc-950/50 px-5 py-2">
            <button
              type="button"
              onClick={() => setActiveTab('progress')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeTab === 'progress'
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100'
              }`}
            >
              <Swords className="h-3.5 w-3.5" />
              <span>Tiến độ Raid</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('roster')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeTab === 'roster'
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100'
              }`}
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>Quản lý Roster</span>
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {activeTab === 'roster' ? (
            <RosterManageTab
              discordId={member.discordId}
              enabled={activeTab === 'roster'}
              onAllAccountsRemoved={onClose}
            />
          ) : (
          (member.accounts || []).map((account) => {
            const refreshStale = isTimestampStale(account.lastRefreshedAt, nowMs);
            return (
              <section key={account.accountKey} className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-zinc-200">
                    {account.isManagerRoster ? (
                      <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-label="Raid Manager" />
                    ) : (
                      <Folder className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                    )}
                    <span>{account.accountName}</span>
                    <span className="font-mono text-zinc-500">
                      ({account.characters.length} char)
                    </span>
                  </div>
                  <span
                    className={`flex items-center gap-1 text-[11px] ${
                      refreshStale ? 'text-amber-300' : 'text-zinc-400'
                    }`}
                  >
                    {refreshStale && <AlertTriangle className="h-3 w-3 shrink-0" />}
                    <span>Refresh: {formatRelativeTimeVi(account.lastRefreshedAt, nowMs)}</span>
                  </span>
                </div>

                <div className="space-y-2.5">
                  {account.characters.map((character) => (
                    <div
                      key={character.id}
                      className="space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-900/85 p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <ClassIcon classId={character.classId} size="md" />
                          <span className="text-sm font-medium text-white">
                            {character.name}
                          </span>
                          {character.renamedFrom && (
                            <span className="text-[11px] text-zinc-500">
                              (↳ {character.renamedFrom})
                            </span>
                          )}
                          {(() => {
                            const cpText = formatCombatPower(character);
                            return (
                              <>
                                <code
                                  className={`rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-xs tabular-nums ${
                                    cpText ? 'font-semibold text-zinc-100' : 'text-zinc-500'
                                  }`}
                                >
                                  {cpText ? `CP ${cpText}` : 'CP —'}
                                </code>
                                <span className="font-mono text-[11px] tabular-nums text-zinc-500">
                                  {character.itemLevel.toFixed(2)}
                                </span>
                              </>
                            );
                          })()}
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                              character.role === 'support'
                                ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                                : 'border border-zinc-700 bg-zinc-800 text-zinc-300'
                            }`}
                          >
                            {character.role === 'support' ? 'SUP' : 'DPS'}
                          </span>
                        </div>

                        {character.publicLogDisabled && (
                          <span className="inline-flex items-center gap-1 rounded border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[10px] text-amber-300">
                            <Lock className="h-2.5 w-2.5" />
                            <span>Private Log</span>
                          </span>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        {character.raids.map((raid) => {
                          const rowKey = `${member.discordId}:${account.accountKey}:${character.id}:${raid.raidKey}`;
                          const isBusy = busyRaidKey === rowKey;
                          const allDone = raid.status === 'done';
                          const noneDone = (raid.gates || []).every((g) => !g.done);

                          return (
                            <div
                              key={raid.raidId}
                              className="space-y-2 rounded-lg border border-zinc-800/90 bg-zinc-950/75 px-2.5 py-2 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span
                                  className={`font-medium ${
                                    raid.status === 'done'
                                      ? 'text-emerald-300'
                                      : raid.status === 'partial'
                                        ? 'text-amber-200'
                                        : 'text-zinc-300'
                                  }`}
                                >
                                  {raid.label}
                                  {raid.retired ? ' (retired)' : ''}
                                </span>

                                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                                  {raid.gates.map((gate) => (
                                    <span
                                      key={gate.key}
                                      className={`rounded px-1.5 py-0.5 ${
                                        gate.done
                                          ? 'bg-emerald-500/20 text-emerald-200'
                                          : 'bg-zinc-800 text-zinc-400'
                                      }`}
                                    >
                                      {gate.key}
                                      {gate.done && gate.completedAt
                                        ? ` · ${new Date(gate.completedAt).toLocaleString('vi-VN', {
                                            day: '2-digit',
                                            month: '2-digit',
                                            hour: '2-digit',
                                            minute: '2-digit',
                                          })}`
                                        : ''}
                                    </span>
                                  ))}
                                </div>
                              </div>

                              {typeof onRaidSet === 'function' && (
                                <div className="flex flex-wrap items-center gap-1 border-t border-zinc-800/70 pt-1.5">
                                  <button
                                    type="button"
                                    disabled={isBusy || allDone}
                                    onClick={() =>
                                      onRaidSet({
                                        member,
                                        account,
                                        character,
                                        raid,
                                        action: 'complete',
                                      })
                                    }
                                    className="inline-flex h-6 items-center gap-1 rounded border border-violet-500/35 bg-violet-500/15 px-2 text-[10px] font-medium text-violet-200 transition hover:bg-violet-500/25 disabled:opacity-40"
                                  >
                                    {isBusy ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      <CheckCircle2 className="h-3 w-3" />
                                    )}
                                    <span>Complete</span>
                                  </button>

                                  {raid.gates.map((gate) => (
                                    <button
                                      key={gate.key}
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        onRaidSet({
                                          member,
                                          account,
                                          character,
                                          raid,
                                          action: 'process',
                                          gate: gate.key,
                                        })
                                      }
                                      className={`inline-flex h-6 items-center rounded border px-2 font-mono text-[10px] font-medium transition disabled:opacity-40 ${
                                        gate.done
                                          ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                                          : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-violet-500/40'
                                      }`}
                                    >
                                      {gate.key}
                                    </button>
                                  ))}

                                  <button
                                    type="button"
                                    disabled={isBusy || noneDone}
                                    onClick={() =>
                                      onRaidSet({
                                        member,
                                        account,
                                        character,
                                        raid,
                                        action: 'reset',
                                      })
                                    }
                                    className="ml-auto inline-flex h-6 items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 text-[10px] font-medium text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-40"
                                  >
                                    <RotateCcw className="h-2.5 w-2.5" />
                                    <span>Reset</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 bg-zinc-950/95 px-5 py-3">
          <div className="flex items-center gap-2">
            {typeof onToggleHidden === 'function' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onToggleHidden}
                className="h-8 gap-1.5 border-zinc-700 bg-zinc-900 text-xs text-zinc-200 hover:bg-zinc-800"
              >
                {isHidden ? (
                  <>
                    <Eye className="h-3.5 w-3.5 text-violet-300" />
                    <span>Hiện lại</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3.5 w-3.5 text-zinc-400" />
                    <span>Ẩn member</span>
                  </>
                )}
              </Button>
            )}
            {!rosterOnly && (
              <span className="text-xs text-zinc-400">
                {pendingChars > 0 ? `${pendingChars} nhân vật còn raid` : 'Đã clear hết tuần'}
              </span>
            )}
          </div>

          {!rosterOnly && (
            <Button
              type="button"
              size="sm"
              onClick={handleCopyReminder}
              className="h-8 gap-1.5 bg-violet-600 text-xs text-white hover:bg-violet-500"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy nhắc raid Discord</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
