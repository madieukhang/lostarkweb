import {
  AlertCircle,
  Check,
  ExternalLink,
  Eye,
  Info,
  Loader2,
  Plus,
  RefreshCw,
  Settings2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import ClassIcon from '@/components/ClassIcon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCreateEntryMutation } from '../../list-manager/queries';
import { buildDefaultSupportListReason } from '../supportEvaluator';

const FILTER_OPTIONS = [
  { id: 'actionable', label: 'Đề xuất' },
  { id: 'whitelist', label: 'Whitelist' },
  { id: 'near', label: 'Near-Miss' },
  { id: 'blacklist', label: 'Blacklist' },
  { id: 'partial', label: 'Thiếu gate' },
  { id: 'listed', label: 'Đã trong list' },
  { id: 'all', label: 'Tất cả' },
];

const UNSUPPORTED_MESSAGES = {
  missing_encounter_misc: 'File encounters.db thiếu cột encounter.misc nên không thể tách party.',
  missing_encounter_list_columns: 'Cấu trúc bảng encounter/encounter_preview chưa đủ cột để đọc Support PUG.',
};

const LIST_LABELS = {
  black: 'Blacklist',
  watch: 'Watchlist',
  white: 'Whitelist',
  trusted: 'Trusted User',
};

const LOW_BUFF_LABELS = {
  brand: 'Brand',
  buffAtk: 'Atk',
  identity: 'ID',
};

function isSafeHttpsUrl(raw) {
  try {
    const parsed = new URL(String(raw || ''));
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function formatClearedTime(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '—';
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '—';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${hh}:${mm} ${dd}-${mo}`;
}

function getMetricColorClass(valueTenths, wlBarTenths, blBarTenths) {
  if (typeof valueTenths !== 'number' || !Number.isFinite(valueTenths)) return 'text-zinc-400';
  if (typeof wlBarTenths === 'number' && valueTenths >= wlBarTenths) return 'text-emerald-300';
  if (typeof blBarTenths === 'number' && valueTenths < blBarTenths) return 'text-red-300';
  return 'text-amber-300';
}

function getCardBorderClass(group) {
  if (group.existing) return 'border-zinc-800/90';
  if (group.verdict === 'whitelist') return 'border-zinc-800/90 border-l-2 border-l-emerald-500';
  if (group.verdict === 'near') return 'border-zinc-800/90 border-l-2 border-l-amber-500';
  if (group.verdict === 'blacklist') return 'border-zinc-800/90 border-l-2 border-l-red-500';
  return 'border-zinc-800/90';
}

function VerdictBadge({ verdict, partialHint }) {
  if (verdict === 'whitelist') {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-emerald-500/30 bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-medium text-emerald-300">
        <ShieldCheck className="h-3 w-3" />
        Đạt Whitelist
      </span>
    );
  }
  if (verdict === 'near') {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-300">
        <Info className="h-3 w-3" />
        Near-Miss
      </span>
    );
  }
  if (verdict === 'blacklist') {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-red-500/30 bg-red-500/15 px-1.5 py-0.5 text-[11px] font-medium text-red-300">
        <ShieldAlert className="h-3 w-3" />
        Cảnh báo Blacklist
      </span>
    );
  }
  if (verdict === 'partial') {
    const hintText =
      partialHint === 'whitelist'
        ? 'tạm đạt WL'
        : partialHint === 'near'
          ? 'tạm Near-Miss'
          : partialHint === 'blacklist'
            ? 'tạm thấp'
            : 'đang gom gate';
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-sky-500/40 bg-sky-500/15 px-1.5 py-0.5 text-[11px] font-medium text-sky-200">
        Thiếu gate · {hintText}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center whitespace-nowrap rounded-md border border-white/10 bg-zinc-800/80 px-1.5 py-0.5 text-[11px] font-medium text-zinc-300">
      Bình thường
    </span>
  );
}

function ExistingBadge({ existing }) {
  if (!existing) return null;
  const label = LIST_LABELS[existing.status] || existing.status;
  const tone =
    existing.status === 'black'
      ? 'border-red-500/30 bg-red-500/15 text-red-300'
      : existing.status === 'watch'
        ? 'border-amber-500/30 bg-amber-500/15 text-amber-300'
        : existing.status === 'white'
          ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
          : 'border-sky-500/40 bg-sky-500/15 text-sky-200';
  return (
    <span
      title={existing.reason || label}
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${tone}`}
    >
      <Shield className="h-3 w-3" />
      Đã {label}
      {existing.matchedByAlt && existing.matchedEntryName && (
        <span className="opacity-75">· alt của {existing.matchedEntryName}</span>
      )}
    </span>
  );
}

export default function SupportPugPanel({
  groups,
  summary,
  isScanning,
  scanError,
  unsupportedReason,
  hasEligibleEncounters,
  whitelistConfig,
  blacklistConfig,
  lookupLoading,
  onRescan,
  onEntryCreated,
}) {
  const [filter, setFilter] = useState('actionable');
  const [activeForm, setActiveForm] = useState(null); // { groupId, targetType, reason, raid, logsUrl }
  const pillRefs = useRef([]);
  const createMutation = useCreateEntryMutation();

  const botAutoPaused =
    (whitelistConfig && whitelistConfig.enabled === false) ||
    (blacklistConfig && blacklistConfig.enabled === false);

  const filterCounts = useMemo(
    () => ({
      actionable: summary?.actionable || 0,
      whitelist: summary?.whitelist || 0,
      near: summary?.near || 0,
      blacklist: summary?.blacklist || 0,
      partial: summary?.partial || 0,
      listed: summary?.listed || 0,
      all: summary?.total || 0,
    }),
    [summary],
  );

  const visibleGroups = useMemo(() => {
    const list = Array.isArray(groups) ? groups : [];
    if (filter === 'all') return list;
    if (filter === 'actionable') return list.filter((g) => g.isActionable);
    if (filter === 'listed') return list.filter((g) => Boolean(g.existing));
    return list.filter((g) => g.verdict === filter);
  }, [filter, groups]);

  const handlePillKeyDown = (e, idx) => {
    let nextIdx = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      nextIdx = (idx + 1) % FILTER_OPTIONS.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      nextIdx = (idx - 1 + FILTER_OPTIONS.length) % FILTER_OPTIONS.length;
    }
    if (nextIdx >= 0) {
      setFilter(FILTER_OPTIONS[nextIdx].id);
      pillRefs.current[nextIdx]?.focus();
    }
  };

  const openQuickAdd = (group, targetType) => {
    if (activeForm?.groupId === group.id && activeForm?.targetType === targetType) {
      setActiveForm(null);
      return;
    }
    setActiveForm({
      groupId: group.id,
      targetType,
      reason: buildDefaultSupportListReason(group, targetType),
      raid: group.raidLabel || '',
      logsUrl: group.primaryLogsUrl || '',
    });
  };

  const handleSubmitQuickAdd = async (e, group) => {
    e.preventDefault();
    if (!activeForm || activeForm.groupId !== group.id || createMutation.isPending) return;
    const reason = activeForm.reason.trim();
    if (!reason) {
      toast.error('Vui lòng nhập lý do trước khi lưu.');
      return;
    }
    const payload = {
      type: activeForm.targetType,
      name: group.supportName,
      reason,
      raid: activeForm.raid.trim(),
      logsUrl: activeForm.logsUrl.trim(),
      ...(activeForm.targetType === 'black' ? { scope: 'global' } : {}),
    };
    try {
      await createMutation.mutateAsync(payload);
      toast.success(
        `Đã thêm ${group.supportName} vào ${LIST_LABELS[activeForm.targetType] || activeForm.targetType}.`,
      );
      setActiveForm(null);
      onEntryCreated?.();
    } catch (err) {
      toast.error(err?.message || 'Không thể thêm vào danh sách lúc này.');
    }
  };

  return (
    <div className="space-y-3">
      {/* Sub-toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800/90 bg-zinc-900/60 px-3 py-2">
        <div
          role="radiogroup"
          aria-label="Lọc đề xuất Support PUG"
          className="inline-flex min-h-9 flex-wrap items-center gap-0.5 rounded-xl border border-white/10 bg-zinc-950/75 p-0.5"
        >
          {FILTER_OPTIONS.map((opt, idx) => {
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                ref={(el) => {
                  pillRefs.current[idx] = el;
                }}
                type="button"
                role="radio"
                aria-checked={active}
                tabIndex={active ? 0 : -1}
                onClick={() => setFilter(opt.id)}
                onKeyDown={(e) => handlePillKeyDown(e, idx)}
                className={`inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition ${
                  active
                    ? 'bg-violet-500/15 text-violet-200 ring-1 ring-violet-500/40'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <span>{opt.label}</span>
                <span className="font-mono text-[10px] tabular-nums opacity-75">
                  {filterCounts[opt.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lookupLoading && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] text-zinc-400">
              <Loader2 className="h-3 w-3 animate-spin" />
              Đang đối chiếu list...
            </span>
          )}
          {typeof summary?.skippedGuildCount === 'number' && summary.skippedGuildCount > 0 && (
            <span className="whitespace-nowrap rounded-md border border-white/10 bg-zinc-800/80 px-2 py-1 text-[11px] text-zinc-300">
              Đã loại {summary.skippedGuildCount} lượt guild
            </span>
          )}
          {botAutoPaused && (
            <span
              title="Bật/tắt Auto-List trên bot không chặn kiểm tra thủ công tại đây."
              className="whitespace-nowrap rounded-md border border-amber-500/30 bg-amber-500/15 px-2 py-1 text-[11px] text-amber-300"
            >
              Bot tự động đang tắt · dùng ngưỡng đã lưu
            </span>
          )}
          <Link
            to="/admin/auto-list"
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 bg-zinc-900/80 px-2.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
          >
            <Settings2 className="h-3.5 w-3.5 text-zinc-400" />
            Chỉnh ngưỡng
          </Link>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isScanning}
            onClick={onRescan}
            className="h-8 gap-1.5 rounded-lg border-white/10 bg-zinc-900/80 text-xs text-zinc-200 hover:bg-zinc-800"
          >
            {isScanning ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Quét lại
          </Button>
        </div>
      </div>

      {/* States */}
      {scanError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/15 px-4 py-3 text-xs text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <div className="flex-1">
            <p className="font-semibold">Không thể phân tích buff Support từ encounters.db</p>
            <p className="mt-0.5 opacity-90">{scanError}</p>
          </div>
        </div>
      )}

      {!scanError && unsupportedReason && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/15 px-4 py-3 text-xs text-amber-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <p>
            {UNSUPPORTED_MESSAGES[unsupportedReason] ||
              `File SQLite thiếu dữ liệu cần thiết (${unsupportedReason}).`}
          </p>
        </div>
      )}

      {isScanning && visibleGroups.length === 0 && (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-zinc-800/90 bg-zinc-900/60 px-6 py-12 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-violet-300" />
          <p className="text-sm font-medium text-white">Đang giải nén buff Support PUG từ encounters.db...</p>
          <p className="text-xs text-zinc-400">
            Chỉ đọc các trận Hard/Nightmare (và Belgardin Normal) trong tuần hiện tại.
          </p>
        </div>
      )}

      {!isScanning && !scanError && !unsupportedReason && !hasEligibleEncounters && (
        <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/60 px-6 py-12 text-center">
          <ShieldCheck className="mx-auto h-7 w-7 text-zinc-500" />
          <p className="mt-2 text-sm font-medium text-white">Chưa có trận endgame đủ điều kiện tuần này</p>
          <p className="mt-1 text-xs text-zinc-400">
            Chỉ xét Kazeros Hard, Serca Hard/NM, Horizon Lv3 và Belgardin Normal/Hard/NM.
          </p>
        </div>
      )}

      {!isScanning && !scanError && !unsupportedReason && hasEligibleEncounters && visibleGroups.length === 0 && (
        <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/60 px-6 py-10 text-center">
          <p className="text-sm font-medium text-white">Không có Support PUG nào khớp bộ lọc</p>
          {filter !== 'all' && (summary?.total || 0) > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFilter('all')}
              className="mt-3 h-8 rounded-lg border-white/10 bg-zinc-900/80 text-xs text-zinc-200 hover:bg-zinc-800"
            >
              Xem tất cả ({summary.total})
            </Button>
          )}
        </div>
      )}

      {/* Cards */}
      {visibleGroups.length > 0 && (
        <div className="space-y-2.5">
          {visibleGroups.map((group) => {
            const isBard = group.className === 'Bard';
            const existingTypes = new Set(group.existing?.listTypes || []);
            const isTrusted = Boolean(group.existing?.isTrusted);
            const formOpen = activeForm?.groupId === group.id;

            const wlRecommended = group.verdict === 'whitelist' || group.verdict === 'near';
            const blRecommended = group.verdict === 'blacklist';

            return (
              <article
                key={group.id}
                className={`overflow-hidden rounded-xl border bg-zinc-900/60 ${getCardBorderClass(group)}`}
              >
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <ClassIcon classId={group.classId} size={22} className="shrink-0" />
                    <span className="truncate text-sm font-semibold text-white">
                      {group.supportName}
                    </span>
                    {group.itemLevel > 0 && (
                      <span className="font-mono text-xs tabular-nums text-zinc-400">
                        {group.itemLevel}
                      </span>
                    )}
                    <span className="whitespace-nowrap rounded-md border border-white/10 bg-zinc-800/80 px-1.5 py-0.5 text-[11px] text-zinc-300">
                      {group.spec || group.className}
                    </span>
                    <span className="whitespace-nowrap rounded-md border border-violet-500/40 bg-violet-500/15 px-1.5 py-0.5 text-[11px] font-medium text-violet-200">
                      {group.raidLabel} · {group.gates.map((g) => g.gate).join('-')}
                    </span>
                    <VerdictBadge verdict={group.verdict} partialHint={group.partialHint} />
                    <ExistingBadge existing={group.existing} />
                  </div>

                  {/* Quick Actions */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isTrusted ? (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-xs font-medium text-sky-200">
                        <Shield className="h-3.5 w-3.5" />
                        Được bảo vệ (Trusted)
                      </span>
                    ) : (
                      <>
                        {existingTypes.has('white') ? (
                          <span className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2 text-[11px] font-medium text-emerald-300">
                            <Check className="h-3 w-3" />
                            Whitelist
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openQuickAdd(group, 'white')}
                            className={`inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[11px] font-medium transition ${
                              formOpen && activeForm.targetType === 'white'
                                ? 'border-emerald-500/40 bg-emerald-600 text-white'
                                : wlRecommended && !group.existing
                                  ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-600 hover:text-white'
                                  : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800'
                            }`}
                          >
                            <Plus className="h-3 w-3" />
                            Whitelist
                          </button>
                        )}

                        {existingTypes.has('watch') ? (
                          <span className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border border-amber-500/30 bg-amber-500/15 px-2 text-[11px] font-medium text-amber-300">
                            <Check className="h-3 w-3" />
                            Watchlist
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openQuickAdd(group, 'watch')}
                            className={`inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[11px] font-medium transition ${
                              formOpen && activeForm.targetType === 'watch'
                                ? 'border-amber-500/30 bg-amber-600 text-white'
                                : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800'
                            }`}
                          >
                            <Eye className="h-3 w-3" />
                            Watchlist
                          </button>
                        )}

                        {existingTypes.has('black') ? (
                          <span className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border border-red-500/30 bg-red-500/15 px-2 text-[11px] font-medium text-red-300">
                            <Check className="h-3 w-3" />
                            Blacklist
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openQuickAdd(group, 'black')}
                            className={`inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[11px] font-medium transition ${
                              formOpen && activeForm.targetType === 'black'
                                ? 'border-red-500/30 bg-red-600 text-white'
                                : blRecommended && !group.existing
                                  ? 'border-red-500/30 bg-red-500/15 text-red-300 hover:bg-red-600 hover:text-white'
                                  : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800'
                            }`}
                          >
                            <Plus className="h-3 w-3" />
                            Blacklist
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Gate Table */}
                <div className="overflow-x-auto border-t border-white/10 bg-zinc-950/75">
                  <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-[11px] uppercase tracking-wide text-zinc-500">
                        <th className="px-3.5 py-1.5 font-medium">Gate</th>
                        <th className="px-2 py-1.5 font-medium">Brand</th>
                        <th className="px-2 py-1.5 font-medium">Atk</th>
                        <th className="px-2 py-1.5 font-medium">{isBard ? 'ID (Z1)' : 'Identity'}</th>
                        {isBard && <th className="px-2 py-1.5 font-medium">Z2</th>}
                        <th className="px-2 py-1.5 font-medium">Chết</th>
                        <th className="px-2 py-1.5 font-medium">Ghi chú</th>
                        <th className="px-3.5 py-1.5 text-right font-medium">Log</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 font-mono tabular-nums">
                      {group.gates.map((g) => {
                        const notes = [];
                        if (g.wlTier === 'pass' && g.wlBranch === 'alt') notes.push('Alt branch');
                        if (
                          g.wlTier === 'near' &&
                          typeof g.shortfallHundredths === 'number' &&
                          g.shortfallHundredths > 0
                        ) {
                          notes.push(`-${(g.shortfallHundredths / 100).toFixed(2).replace(/\.?0+$/, '')}pt`);
                        }
                        if (g.blQualified && Array.isArray(g.lowBuffs) && g.lowBuffs.length > 0) {
                          notes.push(`Thấp: ${g.lowBuffs.map((k) => LOW_BUFF_LABELS[k] || k).join(', ')}`);
                        }
                        const safeLogUrl = isSafeHttpsUrl(g.logsUrl) ? g.logsUrl : '';

                        return (
                          <tr key={g.gate} className="text-zinc-200">
                            <td className="px-3.5 py-1.5 font-semibold text-white">
                              {g.gate}
                              <span className="ml-1.5 font-sans text-[11px] font-normal text-zinc-500">
                                {formatClearedTime(g.clearedAtMs)}
                              </span>
                            </td>
                            <td
                              className={`px-2 py-1.5 ${getMetricColorClass(
                                g.metrics?.brandTenths,
                                g.wlThresholdsTenths?.brand,
                                g.blThresholdsTenths?.brand,
                              )}`}
                            >
                              {g.formatted?.brand || '—'}
                            </td>
                            <td
                              className={`px-2 py-1.5 ${getMetricColorClass(
                                g.metrics?.buffAtkTenths,
                                g.wlThresholdsTenths?.buffAtk,
                                g.blThresholdsTenths?.buffAtk,
                              )}`}
                            >
                              {g.formatted?.buffAtk || '—'}
                            </td>
                            <td
                              className={`px-2 py-1.5 ${getMetricColorClass(
                                g.metrics?.identityTenths,
                                g.wlThresholdsTenths?.identity,
                                g.blThresholdsTenths?.identity,
                              )}`}
                            >
                              {g.formatted?.identity || '—'}
                            </td>
                            {isBard && (
                              <td
                                className={`px-2 py-1.5 ${getMetricColorClass(
                                  g.metrics?.identityZ2Tenths,
                                  g.wlThresholdsTenths?.identityZ2,
                                  g.blThresholdsTenths?.identityZ2,
                                )}`}
                              >
                                {g.formatted?.identityZ2 || '—'}
                              </td>
                            )}
                            <td className="px-2 py-1.5 text-zinc-300">
                              {typeof g.deaths === 'number' ? (
                                g.deaths > 0 ? (
                                  <span className="text-red-300">{g.deaths}</span>
                                ) : (
                                  '0'
                                )
                              ) : (
                                <span
                                  title="LOA Logs chỉ ghi chi tiết số lần chết khi nhân vật nằm gục cuối trận"
                                  className="text-zinc-500"
                                >
                                  —
                                </span>
                              )}
                            </td>
                            <td className="px-2 py-1.5 font-sans text-[11px] text-zinc-400">
                              {notes.length > 0 ? notes.join(' · ') : '—'}
                            </td>
                            <td className="px-3.5 py-1.5 text-right">
                              {safeLogUrl ? (
                                <a
                                  href={safeLogUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`Mở log ${group.supportName} ${group.raidLabel} ${g.gate}`}
                                  className="inline-flex items-center gap-1 font-sans text-[11px] text-sky-300 hover:underline"
                                >
                                  <span>Bible</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              ) : (
                                <span className="font-sans text-[11px] text-zinc-500">Local</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Inline Quick-Add Form */}
                {formOpen && (
                  <form
                    onSubmit={(e) => handleSubmitQuickAdd(e, group)}
                    className="space-y-2.5 border-t border-white/10 bg-zinc-900/80 px-3.5 py-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-white">
                        Thêm <span className="text-violet-300">{group.supportName}</span> vào{' '}
                        {LIST_LABELS[activeForm.targetType] || activeForm.targetType}
                        {activeForm.targetType === 'black' && (
                          <span className="ml-1.5 font-normal text-zinc-400">(Global scope)</span>
                        )}
                      </p>
                      <button
                        type="button"
                        aria-label="Đóng biểu mẫu thêm nhanh"
                        onClick={() => setActiveForm(null)}
                        className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <label className="block sm:col-span-2">
                        <span className="mb-1 block text-[11px] text-zinc-400">Lý do</span>
                        <Input
                          value={activeForm.reason}
                          onChange={(e) =>
                            setActiveForm((prev) =>
                              prev ? { ...prev, reason: e.target.value } : prev,
                            )
                          }
                          maxLength={1000}
                          autoFocus
                          className="h-8 border-white/10 bg-zinc-950/75 text-xs text-white"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[11px] text-zinc-400">Raid</span>
                        <Input
                          value={activeForm.raid}
                          onChange={(e) =>
                            setActiveForm((prev) =>
                              prev ? { ...prev, raid: e.target.value } : prev,
                            )
                          }
                          maxLength={80}
                          className="h-8 border-white/10 bg-zinc-950/75 text-xs text-white"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <Input
                          value={activeForm.logsUrl}
                          onChange={(e) =>
                            setActiveForm((prev) =>
                              prev ? { ...prev, logsUrl: e.target.value } : prev,
                            )
                          }
                          placeholder="Link logs (tùy chọn, https://...)"
                          maxLength={500}
                          className="h-8 border-white/10 bg-zinc-950/75 text-xs text-zinc-200 placeholder-zinc-500"
                        />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setActiveForm(null)}
                          className="h-8 rounded-lg border-white/10 bg-zinc-900/80 text-xs text-zinc-300 hover:bg-zinc-800"
                        >
                          Hủy
                        </Button>
                        <Button
                          type="submit"
                          size="sm"
                          disabled={createMutation.isPending}
                          className={`h-8 gap-1.5 rounded-lg px-3 text-xs font-semibold text-white ${
                            activeForm.targetType === 'black'
                              ? 'bg-red-600 hover:bg-red-500'
                              : activeForm.targetType === 'watch'
                                ? 'bg-amber-600 hover:bg-amber-500'
                                : 'bg-emerald-600 hover:bg-emerald-500'
                          }`}
                        >
                          {createMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          Xác nhận thêm
                        </Button>
                      </div>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
