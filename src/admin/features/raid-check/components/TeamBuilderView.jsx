import {
  AlertTriangle,
  Check,
  Copy,
  Crown,
  Lock,
  Plus,
  Shield,
  Swords,
  Trash2,
  UsersRound,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import ClassIcon from '@/components/ClassIcon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { buildTeamDraftDiscordText, copyTextToClipboard } from '../reminder';
import { buildTeamBuilderPool, formatCombatPower } from '../selectors';
import RaidSetPopover from './RaidSetPopover';

const TEAM_SIZE_OPTIONS = [
  { size: 8, sup: 2, dps: 6, label: '8 người (2/6)' },
  { size: 4, sup: 1, dps: 3, label: '4 người (1/3)' },
];

function computeAvgCp(entries) {
  const values = entries.map((e) => e.combatPower).filter((v) => v > 0);
  if (values.length === 0) return null;
  return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length).toLocaleString('en-US');
}

function getRaidStatusMeta(raid) {
  const gates = raid?.gates || [];
  const doneGates = gates.filter((g) => g.done).length;
  if (raid?.status === 'done') {
    return {
      text: '✓ Clear',
      className: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25',
    };
  }
  if (raid?.status === 'partial') {
    return {
      text: `${doneGates}/${gates.length}`,
      className: 'border-amber-400/35 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25',
    };
  }
  return {
    text: 'Chưa clear',
    className: 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-600 hover:text-white',
  };
}

function PoolColumn({
  title,
  roleTag,
  accentClass,
  icon: Icon,
  entries,
  pendingCount,
  pickedKeys,
  pickedMemberCounts,
  hidePickedMembers,
  activeRaidId,
  onTogglePick,
  onOpenMemberDetail,
  onRaidSet,
  onSelectSingleRaid,
  busyRaidKey,
}) {
  const visibleEntries = hidePickedMembers
    ? entries.filter(
        (e) => pickedKeys.has(e.entryKey) || !pickedMemberCounts.has(e.member.discordId),
      )
    : entries;

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-zinc-800/90 bg-[#111114]">
      <div className="flex items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950/75 px-4 py-3">
        <div className="flex items-center gap-2">
          <Icon className={`h-4 w-4 shrink-0 ${accentClass}`} />
          <h3 className="text-sm font-semibold text-white">{title}</h3>
          <Badge className={`font-mono text-[11px] tabular-nums ${
            roleTag === 'SUP'
              ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
              : 'border-zinc-700 bg-zinc-800 text-zinc-200'
          }`}>
            {pendingCount} trống
          </Badge>
        </div>
        <span className="font-mono text-[11px] text-zinc-500">
          {visibleEntries.length} char · CP ↓
        </span>
      </div>

      {visibleEntries.length === 0 ? (
        <div className="flex flex-1 items-center justify-center px-4 py-10 text-xs text-zinc-500">
          Không còn {roleTag} phù hợp bộ lọc hiện tại.
        </div>
      ) : (
        <div className="divide-y divide-zinc-800/70">
          {visibleEntries.map((entry) => {
            const { member, account, character, raid } = entry;
            const picked = pickedKeys.has(entry.entryKey);
            const memberCount = pickedMemberCounts.get(member.discordId) || 0;
            const sameMemberPickedOther = !picked && memberCount > 0;
            const cpText = formatCombatPower(character);
            const multiRoster = (member.accounts || []).length > 1;
            const rowKey = `${member.discordId}:${account.accountKey}:${character.id}:${raid.raidKey}`;
            const isBusy = busyRaidKey === rowKey;
            const statusMeta = getRaidStatusMeta(raid);

            const statusPill = (
              <button
                type="button"
                disabled={isBusy}
                className={`shrink-0 rounded-md border px-2 py-1 font-mono text-[11px] font-medium tabular-nums transition disabled:opacity-60 ${statusMeta.className}`}
              >
                {statusMeta.text}
              </button>
            );

            return (
              <div
                key={entry.entryKey}
                className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 transition ${
                  picked
                    ? 'bg-violet-500/12'
                    : entry.isDone
                      ? 'bg-zinc-950/35 opacity-70 hover:bg-zinc-900/50'
                      : 'hover:bg-zinc-900/60'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onTogglePick(entry.entryKey)}
                    aria-pressed={picked}
                    aria-label={picked ? `Bỏ chọn ${character.name}` : `Chọn ${character.name} vào team`}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition ${
                      picked
                        ? 'border-violet-400 bg-violet-600 text-white'
                        : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:border-violet-500/60 hover:text-white'
                    }`}
                  >
                    {picked ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  </button>

                  <ClassIcon classId={character.classId} size="md" />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-white">
                        {character.name}
                      </span>
                      {character.publicLogDisabled && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="inline-flex shrink-0 text-amber-300">
                              <Lock className="h-3 w-3" />
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="bottom">Private Log</TooltipContent>
                        </Tooltip>
                      )}
                      {sameMemberPickedOther && (
                        <span className="rounded border border-amber-400/35 bg-amber-400/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                          Cùng member
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        typeof onOpenMemberDetail === 'function' &&
                        onOpenMemberDetail(member.discordId)
                      }
                      className="inline-flex max-w-full items-center gap-1 truncate text-[11px] text-zinc-400 transition hover:text-violet-300 hover:underline"
                    >
                      {member.isManagerRoster && (
                        <Crown className="h-3 w-3 shrink-0 text-amber-400" aria-label="Raid Manager" />
                      )}
                      <span className="truncate">
                        {member.displayName}
                        {multiRoster ? ` · ${account.accountName}` : ''}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <div className="text-right font-mono tabular-nums">
                    <div className={`text-xs ${cpText ? 'font-semibold text-zinc-100' : 'text-zinc-500'}`}>
                      {cpText ? `CP ${cpText}` : 'CP —'}
                    </div>
                    <div className="text-[10px] text-zinc-500">
                      {character.itemLevel.toFixed(0)}
                    </div>
                  </div>

                  {typeof onRaidSet === 'function' ? (
                    <RaidSetPopover
                      raid={raid}
                      characterName={character.name}
                      isBusy={isBusy}
                      isFiltered={false}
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
                        typeof onSelectSingleRaid === 'function'
                          ? () => onSelectSingleRaid(activeRaidId)
                          : undefined
                      }
                    >
                      {statusPill}
                    </RaidSetPopover>
                  ) : (
                    statusPill
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function TeamBuilderView({
  members,
  breakdown = [],
  selectedRaidIds = [],
  persistedRaidId = '',
  onChangePersistedRaidId,
  pickedKeys: controlledPickedKeys,
  onChangePickedKeys,
  onSelectSingleRaid,
  onOpenMemberDetail,
  onRaidSet,
  busyRaidKey = null,
}) {
  const defaultRaidId = useMemo(() => {
    const firstPending = breakdown.find((b) => b.pending > 0);
    return firstPending?.raidId || breakdown[0]?.raidId || '';
  }, [breakdown]);

  const [internalRaidId, setInternalRaidId] = useState(defaultRaidId);
  const [teamSize, setTeamSize] = useState(8);
  const [pendingOnly, setPendingOnly] = useState(true);
  const [hidePickedMembers, setHidePickedMembers] = useState(false);
  const [internalPickedKeys, setInternalPickedKeys] = useState(() => new Set());

  const localRaidId = persistedRaidId || internalRaidId;
  const pickedKeys = controlledPickedKeys ?? internalPickedKeys;
  const updatePickedKeys = onChangePickedKeys ?? setInternalPickedKeys;

  const activeRaidId =
    selectedRaidIds.length === 1
      ? selectedRaidIds[0]
      : breakdown.some((b) => b.raidId === localRaidId)
        ? localRaidId
        : defaultRaidId;

  const prevRaidIdRef = useRef(activeRaidId);
  useEffect(() => {
    if (prevRaidIdRef.current !== activeRaidId) {
      prevRaidIdRef.current = activeRaidId;
      updatePickedKeys(new Set());
    }
    if (activeRaidId && persistedRaidId !== activeRaidId && typeof onChangePersistedRaidId === 'function') {
      onChangePersistedRaidId(activeRaidId);
    }
  }, [activeRaidId, persistedRaidId, onChangePersistedRaidId, updatePickedKeys]);

  const activeRaidMeta = breakdown.find((b) => b.raidId === activeRaidId) || null;
  const sizeSpec = TEAM_SIZE_OPTIONS.find((opt) => opt.size === teamSize) || TEAM_SIZE_OPTIONS[0];

  const pool = useMemo(
    () => buildTeamBuilderPool(members, { raidId: activeRaidId, pendingOnly }),
    [members, activeRaidId, pendingOnly],
  );

  // Full pool (including done) so picked draft chips remain visible even if user marks Complete
  const fullPoolMap = useMemo(() => {
    const full = buildTeamBuilderPool(members, { raidId: activeRaidId, pendingOnly: false });
    const map = new Map();
    for (const entry of [...full.supports, ...full.dps]) {
      map.set(entry.entryKey, entry);
    }
    return map;
  }, [members, activeRaidId]);

  const pickedEntries = useMemo(() => {
    const list = [];
    for (const key of pickedKeys) {
      const entry = fullPoolMap.get(key);
      if (entry) list.push(entry);
    }
    return list;
  }, [pickedKeys, fullPoolMap]);

  const pickedMemberCounts = useMemo(() => {
    const counts = new Map();
    for (const entry of pickedEntries) {
      counts.set(entry.member.discordId, (counts.get(entry.member.discordId) || 0) + 1);
    }
    return counts;
  }, [pickedEntries]);

  const duplicateMemberNames = useMemo(() => {
    const seen = new Map();
    for (const entry of pickedEntries) {
      const id = entry.member.discordId;
      seen.set(id, {
        name: entry.member.displayName,
        count: (seen.get(id)?.count || 0) + 1,
      });
    }
    return [...seen.values()].filter((v) => v.count > 1).map((v) => v.name);
  }, [pickedEntries]);

  const pickedSupports = pickedEntries.filter((e) => e.character.role === 'support');
  const pickedDps = pickedEntries.filter((e) => e.character.role !== 'support');
  const avgCp = computeAvgCp(pickedEntries);
  const avgDpsCp = computeAvgCp(pickedDps);

  const handleSelectRaid = (raidId) => {
    setInternalRaidId(raidId);
    if (typeof onChangePersistedRaidId === 'function') {
      onChangePersistedRaidId(raidId);
    }
    if (typeof onSelectSingleRaid === 'function') {
      onSelectSingleRaid(raidId);
    }
  };

  const togglePick = (entryKey) => {
    updatePickedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(entryKey)) next.delete(entryKey);
      else next.add(entryKey);
      return next;
    });
  };

  const handleCopyDraft = async () => {
    const text = buildTeamDraftDiscordText({
      raidLabel: activeRaidMeta?.label || activeRaidId,
      teamSize,
      entries: pickedEntries,
    });
    const ok = await copyTextToClipboard(text);
    if (ok) {
      toast.success(`Đã copy đội hình ${activeRaidMeta?.label || 'Raid'} (${pickedEntries.length}/${teamSize})`);
    } else {
      toast.error('Không thể copy vào clipboard.');
    }
  };

  if (breakdown.length === 0) {
    return (
      <div className="rounded-2xl border border-zinc-800/90 bg-[#111114] px-4 py-12 text-center text-xs text-zinc-400">
        Không có dữ liệu raid để xếp team.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Raid selector strip (ordered newest endgame first from breakdown) */}
      <div className="overflow-x-auto rounded-2xl border border-zinc-800/90 bg-[#111114] p-2.5">
        <div className="flex items-center gap-2">
          {breakdown.map((item) => {
            const active = item.raidId === activeRaidId;
            const isAllClear = item.pending === 0;
            return (
              <button
                key={item.raidId}
                type="button"
                onClick={() => handleSelectRaid(item.raidId)}
                className={`flex shrink-0 flex-col gap-0.5 rounded-xl border px-3 py-1.5 text-left transition ${
                  active
                    ? 'border-violet-500/70 bg-violet-500/15 ring-1 ring-violet-500/40'
                    : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-700 hover:bg-zinc-900'
                }`}
              >
                <span className="whitespace-nowrap text-xs font-semibold text-zinc-100">
                  {item.label}
                  {item.retired && (
                    <span className="ml-1 text-[10px] font-normal text-zinc-500">(retired)</span>
                  )}
                </span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    isAllClear ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {isAllClear ? '✓ Clear' : `S:${item.supports} · D:${item.dps}`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Team builder controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800/90 bg-[#111114] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-full border border-zinc-800 bg-zinc-950/75 p-0.5">
            {TEAM_SIZE_OPTIONS.map((opt) => (
              <button
                key={opt.size}
                type="button"
                onClick={() => setTeamSize(opt.size)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                  teamSize === opt.size
                    ? 'bg-violet-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPendingOnly((v) => !v)}
            aria-pressed={pendingOnly}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
              pendingOnly
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Chỉ hiện chưa xong
          </button>

          <button
            type="button"
            onClick={() => setHidePickedMembers((v) => !v)}
            aria-pressed={hidePickedMembers}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
              hidePickedMembers
                ? 'border-amber-400/45 bg-amber-400/15 text-amber-200'
                : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Ẩn member đã chọn
          </button>
        </div>

        <span className="text-[11px] text-zinc-500">
          Mẹo: bấm <strong className="text-zinc-300">+</strong> để ghép nháp · bấm trạng thái để đánh dấu Clear
        </span>
      </div>

      {/* Draft party scratchpad */}
      <div className="space-y-2.5 rounded-2xl border border-zinc-800/90 bg-[#111114] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <UsersRound className="h-4 w-4 text-violet-400" />
            <span className="text-xs font-semibold text-white">
              Nháp đội hình · {activeRaidMeta?.label || activeRaidId}
            </span>
            <Badge className={`font-mono text-[11px] tabular-nums ${
              pickedSupports.length === sizeSpec.sup
                ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                : 'border-zinc-700 bg-zinc-800 text-zinc-300'
            }`}>
              SUP {pickedSupports.length}/{sizeSpec.sup}
            </Badge>
            <Badge className={`font-mono text-[11px] tabular-nums ${
              pickedDps.length === sizeSpec.dps
                ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                : 'border-zinc-700 bg-zinc-800 text-zinc-300'
            }`}>
              DPS {pickedDps.length}/{sizeSpec.dps}
            </Badge>
            <Badge className="border-violet-500/30 bg-violet-500/15 font-mono text-[11px] tabular-nums text-violet-200">
              {pickedEntries.length}/{teamSize}
            </Badge>
            {avgCp && (
              <span className="font-mono text-[11px] tabular-nums text-zinc-400">
                Avg CP <strong className="text-zinc-200">{avgCp}</strong>
                {avgDpsCp && pickedDps.length > 0 && (
                  <>
                    {' '}· DPS <strong className="text-zinc-200">{avgDpsCp}</strong>
                  </>
                )}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              disabled={pickedEntries.length === 0}
              onClick={handleCopyDraft}
              className="h-7 gap-1 bg-violet-600 px-2.5 text-[11px] text-white hover:bg-violet-500 disabled:opacity-40"
            >
              <Copy className="h-3 w-3" />
              <span>Copy đội hình</span>
            </Button>
            {pickedEntries.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => updatePickedKeys(new Set())}
                className="h-7 gap-1 border-zinc-700 bg-zinc-900 px-2 text-[11px] text-zinc-300 hover:bg-zinc-800"
              >
                <Trash2 className="h-3 w-3" />
                <span>Xóa nháp</span>
              </Button>
            )}
          </div>
        </div>

        {duplicateMemberNames.length > 0 && (
          <div className="flex items-center gap-2 rounded-lg border border-amber-400/35 bg-amber-400/10 px-3 py-1.5 text-xs text-amber-200">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>
              Trùng member trong cùng party: <strong>{duplicateMemberNames.join(', ')}</strong>
            </span>
          </div>
        )}

        {pickedEntries.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {pickedEntries.map((entry) => {
              const isSup = entry.character.role === 'support';
              const isDup = (pickedMemberCounts.get(entry.member.discordId) || 0) > 1;
              const cpText = formatCombatPower(entry.character);
              return (
                <span
                  key={entry.entryKey}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs ${
                    isDup
                      ? 'border-amber-400/45 bg-amber-400/12 text-amber-100'
                      : isSup
                        ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-100'
                        : 'border-zinc-700 bg-zinc-900 text-zinc-200'
                  }`}
                >
                  <ClassIcon classId={entry.character.classId} size="sm" />
                  <span className="font-medium">{entry.character.name}</span>
                  {cpText && (
                    <span className="font-mono text-[10px] text-zinc-400">{cpText}</span>
                  )}
                  <span className="text-[10px] text-zinc-400">· {entry.member.displayName}</span>
                  <button
                    type="button"
                    onClick={() => togglePick(entry.entryKey)}
                    aria-label={`Bỏ ${entry.character.name}`}
                    className="rounded p-0.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              );
            })}
          </div>
        ) : (
          <p className="text-[11px] text-zinc-500">
            Chưa chọn nhân vật nào. Bấm dấu <strong className="text-zinc-300">+</strong> ở 2 cột bên dưới để ghép team theo CP.
          </p>
        )}
      </div>

      {/* 2-Column SUP / DPS Pool */}
      <div className="grid gap-3 lg:grid-cols-2">
        <PoolColumn
          title="Support (SUP)"
          roleTag="SUP"
          accentClass="text-emerald-400"
          icon={Shield}
          entries={pool.supports}
          pendingCount={pool.counts.pendingSupports}
          pickedKeys={pickedKeys}
          pickedMemberCounts={pickedMemberCounts}
          hidePickedMembers={hidePickedMembers}
          activeRaidId={activeRaidId}
          onTogglePick={togglePick}
          onOpenMemberDetail={onOpenMemberDetail}
          onRaidSet={onRaidSet}
          onSelectSingleRaid={handleSelectRaid}
          busyRaidKey={busyRaidKey}
        />
        <PoolColumn
          title="DPS"
          roleTag="DPS"
          accentClass="text-violet-400"
          icon={Swords}
          entries={pool.dps}
          pendingCount={pool.counts.pendingDps}
          pickedKeys={pickedKeys}
          pickedMemberCounts={pickedMemberCounts}
          hidePickedMembers={hidePickedMembers}
          activeRaidId={activeRaidId}
          onTogglePick={togglePick}
          onOpenMemberDetail={onOpenMemberDetail}
          onRaidSet={onRaidSet}
          onSelectSingleRaid={handleSelectRaid}
          busyRaidKey={busyRaidKey}
        />
      </div>
    </div>
  );
}
