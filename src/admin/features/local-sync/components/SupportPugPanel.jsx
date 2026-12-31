import {
  AlertCircle,
  Ban,
  Check,
  Dices,
  ExternalLink,
  Eye,
  ImagePlus,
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
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import ClassIcon from '@/components/ClassIcon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCreateEntryMutation } from '../../list-manager/queries';
import { buildDefaultSupportListReason } from '../supportEvaluator';
import {
  extractClipboardImageFile,
  formatByteSize,
  renderSupportEvidenceCardPng,
  validateManualImageFile,
} from '../supportEvidenceCanvas';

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
  brand: 'B',
  buffAtk: 'A',
  identity: 'ID',
};

const BUFF_HEADERS = [
  { key: 'brand', src: '/support-icons/brand.png', title: 'Brand', srLabel: 'Brand' },
  { key: 'atk', src: '/support-icons/atk.png', title: 'Atk Power Buff', srLabel: 'Atk Buff' },
  { key: 'identity', src: '/support-icons/identity.png', title: 'Identity / Bard Z1', srLabel: 'Identity / Z1' },
  { key: 'z2', src: '/support-icons/identity_z2.png', title: 'Bard Z2', srLabel: 'Bard Z2' },
];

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

function getAccentBarClass(group) {
  if (group.existing) return '';
  if (group.verdict === 'whitelist') return 'bg-emerald-500';
  if (group.verdict === 'near') return 'bg-amber-500';
  if (group.verdict === 'blacklist') return 'bg-red-500';
  return '';
}

function collectGateMicroTags(group) {
  const perGate = [];
  for (const g of Array.isArray(group.gates) ? group.gates : []) {
    if (g.wlTier === 'pass' && g.wlBranch === 'alt') {
      perGate.push({ gate: g.gate, text: 'Alt', tone: 'violet' });
    }
    if (
      g.wlTier === 'near' &&
      typeof g.shortfallHundredths === 'number' &&
      g.shortfallHundredths > 0
    ) {
      const gap = (g.shortfallHundredths / 100).toFixed(2).replace(/\.?0+$/, '');
      perGate.push({ gate: g.gate, text: `-${gap}pt`, tone: 'amber' });
    }
    if (g.blQualified && Array.isArray(g.lowBuffs) && g.lowBuffs.length > 0) {
      const keys = g.lowBuffs.map((k) => LOW_BUFF_LABELS[k] || k).join(', ');
      perGate.push({ gate: g.gate, text: `Thấp: ${keys}`, tone: 'red' });
    }
  }
  if (perGate.length === 0) return [];
  const uniqueTexts = [...new Set(perGate.map((t) => t.text))];
  if (uniqueTexts.length === 1) {
    return [{ key: uniqueTexts[0], text: uniqueTexts[0], tone: perGate[0].tone }];
  }
  return perGate.map((t, idx) => ({
    key: `${t.gate}:${t.text}:${idx}`,
    text: `${t.gate} ${t.text}`,
    tone: t.tone,
  }));
}

function getMicroTagClass(tone) {
  if (tone === 'violet') return 'border-violet-500/40 bg-violet-500/15 text-violet-200';
  if (tone === 'amber') return 'border-amber-500/30 bg-amber-500/15 text-amber-300';
  return 'border-red-500/30 bg-red-500/15 text-red-300';
}

function CompactStatusBadge({ group }) {
  const existing = group.existing;
  if (existing) {
    const map = {
      black: { label: 'Đã BL', cls: 'border-red-500/30 bg-red-500/15 text-red-300' },
      watch: { label: 'Đã Watch', cls: 'border-amber-500/30 bg-amber-500/15 text-amber-300' },
      white: { label: 'Đã WL', cls: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300' },
      trusted: { label: 'Trusted', cls: 'border-sky-500/40 bg-sky-500/15 text-sky-200' },
    };
    const meta = map[existing.status] || {
      label: LIST_LABELS[existing.status] || existing.status,
      cls: 'border-white/10 bg-zinc-800/80 text-zinc-300',
    };
    return (
      <span
        title={existing.reason || LIST_LABELS[existing.status] || existing.status}
        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${meta.cls}`}
      >
        <Shield className="h-2.5 w-2.5" />
        {meta.label}
      </span>
    );
  }

  if (group.verdict === 'whitelist') {
    return (
      <span
        title="Đạt ngưỡng Whitelist"
        className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-emerald-500/30 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300"
      >
        <ShieldCheck className="h-2.5 w-2.5" />
        WL
      </span>
    );
  }
  if (group.verdict === 'near') {
    return (
      <span
        title="Near-Miss (suýt đạt Whitelist)"
        className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300"
      >
        <Info className="h-2.5 w-2.5" />
        Near
      </span>
    );
  }
  if (group.verdict === 'blacklist') {
    return (
      <span
        title="Cảnh báo Blacklist (≥ 2 buff thấp)"
        className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-red-500/30 bg-red-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-red-300"
      >
        <ShieldAlert className="h-2.5 w-2.5" />
        BL
      </span>
    );
  }
  if (group.verdict === 'partial') {
    const hintText =
      group.partialHint === 'whitelist'
        ? 'tạm đạt WL'
        : group.partialHint === 'near'
          ? 'tạm Near-Miss'
          : group.partialHint === 'blacklist'
            ? 'tạm thấp'
            : 'đang gom gate';
    const totalReq = Array.isArray(group.requiredGates) ? group.requiredGates.length : 2;
    return (
      <span
        title={`Thiếu gate · ${hintText}`}
        className="inline-flex items-center whitespace-nowrap rounded-md border border-sky-500/40 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200"
      >
        {group.gates.length}/{totalReq}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center whitespace-nowrap rounded-md border border-white/10 bg-zinc-800/80 px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
      —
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
  const [evidenceState, setEvidenceState] = useState({
    file: null,
    previewUrl: '',
    source: 'auto', // 'auto' | 'manual'
    generating: false,
  });
  const pillRefs = useRef([]);
  const fileInputRef = useRef(null);
  const evidenceRenderSeqRef = useRef(0);
  const evidencePreviewUrlRef = useRef('');
  const createMutation = useCreateEntryMutation();

  const replaceEvidencePreview = useCallback((nextState) => {
    const prevUrl = evidencePreviewUrlRef.current;
    if (prevUrl && prevUrl !== nextState.previewUrl) {
      URL.revokeObjectURL(prevUrl);
    }
    evidencePreviewUrlRef.current = nextState.previewUrl || '';
    setEvidenceState(nextState);
  }, []);

  const clearEvidence = useCallback(() => {
    evidenceRenderSeqRef.current += 1;
    replaceEvidencePreview({ file: null, previewUrl: '', source: 'auto', generating: false });
  }, [replaceEvidencePreview]);

  useEffect(
    () => () => {
      evidenceRenderSeqRef.current += 1;
      if (evidencePreviewUrlRef.current) {
        URL.revokeObjectURL(evidencePreviewUrlRef.current);
        evidencePreviewUrlRef.current = '';
      }
    },
    [],
  );

  const generateAutoEvidence = useCallback(
    async (group, targetType) => {
      const seq = evidenceRenderSeqRef.current + 1;
      evidenceRenderSeqRef.current = seq;
      replaceEvidencePreview({ file: null, previewUrl: '', source: 'auto', generating: true });
      try {
        const { file } = await renderSupportEvidenceCardPng(group, targetType);
        if (evidenceRenderSeqRef.current !== seq) return;
        const previewUrl = URL.createObjectURL(file);
        replaceEvidencePreview({ file, previewUrl, source: 'auto', generating: false });
      } catch (err) {
        if (evidenceRenderSeqRef.current !== seq) return;
        console.warn('[local-sync/support] auto evidence render failed:', err);
        replaceEvidencePreview({ file: null, previewUrl: '', source: 'auto', generating: false });
      }
    },
    [replaceEvidencePreview],
  );

  const attachManualEvidenceFile = useCallback(
    (file) => {
      const check = validateManualImageFile(file);
      if (!check.ok) {
        toast.error(check.message);
        return;
      }
      evidenceRenderSeqRef.current += 1;
      const previewUrl = URL.createObjectURL(file);
      replaceEvidencePreview({ file, previewUrl, source: 'manual', generating: false });
    },
    [replaceEvidencePreview],
  );

  const handleFormPaste = useCallback(
    (e) => {
      const imgFile = extractClipboardImageFile(e.clipboardData);
      if (!imgFile) return;
      e.preventDefault();
      attachManualEvidenceFile(imgFile);
      toast.info('Đã dán ảnh bằng chứng từ clipboard.');
    },
    [attachManualEvidenceFile],
  );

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

  const closeQuickAdd = () => {
    setActiveForm(null);
    clearEvidence();
  };

  const openQuickAdd = (group, targetType) => {
    if (activeForm?.groupId === group.id && activeForm?.targetType === targetType) {
      closeQuickAdd();
      return;
    }
    const reasonVariantIdx = Math.floor(Math.random() * 7);
    setActiveForm({
      groupId: group.id,
      targetType,
      reasonVariantIdx,
      reason: buildDefaultSupportListReason(group, targetType, { index: reasonVariantIdx }),
      raid: group.raidLabel || '',
      logsUrl: group.primaryLogsUrl || '',
    });
    void generateAutoEvidence(group, targetType);
  };

  const rerollReason = (group) => {
    setActiveForm((prev) => {
      if (!prev || prev.groupId !== group.id) return prev;
      const nextIdx = (Number.isInteger(prev.reasonVariantIdx) ? prev.reasonVariantIdx : 0) + 1;
      return {
        ...prev,
        reasonVariantIdx: nextIdx,
        reason: buildDefaultSupportListReason(group, prev.targetType, { index: nextIdx }),
      };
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
      ...(evidenceState.file ? { imageFile: evidenceState.file } : {}),
    };
    try {
      await createMutation.mutateAsync(payload);
      toast.success(
        `Đã thêm ${group.supportName} vào ${LIST_LABELS[activeForm.targetType] || activeForm.targetType}${evidenceState.file ? ' (kèm ảnh bằng chứng)' : ''}.`,
      );
      closeQuickAdd();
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
            className="h-8 gap-1.5 whitespace-nowrap rounded-lg border-white/10 bg-zinc-900/80 text-xs text-zinc-200 hover:bg-zinc-800"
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

      {/* Unified Dense Table */}
      {visibleGroups.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-zinc-800/90 bg-zinc-900/60">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-zinc-950/75 text-[11px] uppercase tracking-wide text-zinc-400">
                  <th className="py-2 pl-3.5 pr-2.5 font-medium">Support</th>
                  <th className="px-2.5 py-2 font-medium">Raid</th>
                  <th className="px-2.5 py-2 font-medium">Gate</th>
                  {BUFF_HEADERS.map((col) => (
                    <th key={col.key} className="px-2.5 py-2 text-center font-medium">
                      <span
                        title={col.title}
                        className="inline-flex cursor-help items-center justify-center"
                      >
                        <img
                          src={col.src}
                          alt={col.srLabel}
                          className="h-[18px] w-[18px] rounded object-cover"
                        />
                        <span className="sr-only">{col.srLabel}</span>
                      </span>
                    </th>
                  ))}
                  <th className="px-2.5 py-2 text-center font-medium">Log</th>
                  <th className="py-2 pl-2.5 pr-3.5 text-right font-medium">Thêm list</th>
                </tr>
              </thead>
              <tbody>
                {visibleGroups.map((group) => {
                  const isBard = group.className === 'Bard';
                  const existingTypes = new Set(group.existing?.listTypes || []);
                  const isTrusted = Boolean(group.existing?.isTrusted);
                  const formOpen = activeForm?.groupId === group.id;
                  const accentClass = getAccentBarClass(group);
                  const microTags = collectGateMicroTags(group);
                  const primaryIsBlack = group.verdict === 'blacklist' && !group.existing;
                  const primaryIsWhite =
                    (group.verdict === 'whitelist' || group.verdict === 'near') && !group.existing;

                  return (
                    <Fragment key={group.id}>
                      <tr
                        className={`border-b border-white/10 transition-colors hover:bg-zinc-900/80 ${
                          group.existing ? 'opacity-85' : ''
                        }`}
                      >
                        {/* Support */}
                        <td className="relative py-2 pl-3.5 pr-2.5 align-middle">
                          {accentClass && (
                            <span
                              aria-hidden="true"
                              className={`absolute inset-y-0 left-0 w-[3px] ${accentClass}`}
                            />
                          )}
                          <div className="flex min-w-0 items-center gap-2">
                            <ClassIcon classId={group.classId} size={20} className="shrink-0" />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate font-semibold text-white">
                                  {group.supportName}
                                </span>
                                {typeof group.itemLevel === 'number' && group.itemLevel > 0 && (
                                  <span className="font-mono text-[11px] tabular-nums text-zinc-400">
                                    {group.itemLevel}
                                  </span>
                                )}
                                <CompactStatusBadge group={group} />
                                {microTags.map((tag) => (
                                  <span
                                    key={tag.key}
                                    className={`inline-flex items-center whitespace-nowrap rounded border px-1 py-0.5 text-[10px] font-semibold leading-none ${getMicroTagClass(
                                      tag.tone,
                                    )}`}
                                  >
                                    {tag.text}
                                  </span>
                                ))}
                              </div>
                              <p className="truncate text-[11px] text-zinc-400">
                                {group.spec || group.className}
                                {group.existing?.matchedByAlt && group.existing?.matchedEntryName && (
                                  <span className="ml-1.5 text-zinc-500">
                                    · alt của {group.existing.matchedEntryName}
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Raid */}
                        <td className="whitespace-nowrap px-2.5 py-2 align-middle">
                          <span className="inline-flex whitespace-nowrap rounded-md border border-violet-500/40 bg-violet-500/15 px-1.5 py-0.5 text-[11px] font-medium text-violet-200">
                            {group.raidLabel}
                          </span>
                        </td>

                        {/* Gate */}
                        <td className="px-2.5 py-2 align-middle">
                          <div className="flex flex-col gap-0.5 font-mono text-[11px] font-semibold text-zinc-200">
                            {group.gates.map((g) => (
                              <span
                                key={g.gate}
                                title={`Clear lúc ${formatClearedTime(g.clearedAtMs)}`}
                                className="h-5 cursor-help leading-5 whitespace-nowrap"
                              >
                                {g.gate}
                              </span>
                            ))}
                          </div>
                        </td>

                        {/* Brand */}
                        <td className="px-2.5 py-2 text-center align-middle">
                          <div className="flex flex-col items-center gap-0.5 font-mono text-xs font-semibold tabular-nums">
                            {group.gates.map((g) => (
                              <span
                                key={g.gate}
                                className={`h-5 whitespace-nowrap leading-5 ${getMetricColorClass(
                                  g.metrics?.brandTenths,
                                  g.wlThresholdsTenths?.brand,
                                  g.blThresholdsTenths?.brand,
                                )}`}
                              >
                                {g.formatted?.brand || '—'}
                              </span>
                            ))}
                          </div>
                        </td>

                        {/* Atk */}
                        <td className="px-2.5 py-2 text-center align-middle">
                          <div className="flex flex-col items-center gap-0.5 font-mono text-xs font-semibold tabular-nums">
                            {group.gates.map((g) => (
                              <span
                                key={g.gate}
                                className={`h-5 whitespace-nowrap leading-5 ${getMetricColorClass(
                                  g.metrics?.buffAtkTenths,
                                  g.wlThresholdsTenths?.buffAtk,
                                  g.blThresholdsTenths?.buffAtk,
                                )}`}
                              >
                                {g.formatted?.buffAtk || '—'}
                              </span>
                            ))}
                          </div>
                        </td>

                        {/* Identity / Z1 */}
                        <td className="px-2.5 py-2 text-center align-middle">
                          <div className="flex flex-col items-center gap-0.5 font-mono text-xs font-semibold tabular-nums">
                            {group.gates.map((g) => (
                              <span
                                key={g.gate}
                                className={`h-5 whitespace-nowrap leading-5 ${getMetricColorClass(
                                  g.metrics?.identityTenths,
                                  g.wlThresholdsTenths?.identity,
                                  g.blThresholdsTenths?.identity,
                                )}`}
                              >
                                {g.formatted?.identity || '—'}
                              </span>
                            ))}
                          </div>
                        </td>

                        {/* Bard Z2 */}
                        <td className="px-2.5 py-2 text-center align-middle">
                          <div className="flex flex-col items-center gap-0.5 font-mono text-xs font-semibold tabular-nums">
                            {group.gates.map((g) =>
                              isBard ? (
                                <span
                                  key={g.gate}
                                  className={`h-5 whitespace-nowrap leading-5 ${getMetricColorClass(
                                    g.metrics?.identityZ2Tenths,
                                    g.wlThresholdsTenths?.identityZ2,
                                    g.blThresholdsTenths?.identityZ2,
                                  )}`}
                                >
                                  {g.formatted?.identityZ2 || '—'}
                                </span>
                              ) : (
                                <span key={g.gate} className="h-5 leading-5 text-zinc-500">
                                  —
                                </span>
                              ),
                            )}
                          </div>
                        </td>

                        {/* Log */}
                        <td className="px-2.5 py-2 text-center align-middle">
                          <div className="flex flex-col items-center gap-0.5">
                            {group.gates.map((g) => {
                              const safeLogUrl = isSafeHttpsUrl(g.logsUrl) ? g.logsUrl : '';
                              return safeLogUrl ? (
                                <a
                                  key={g.gate}
                                  href={safeLogUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={`Mở log Bible (${g.gate})`}
                                  aria-label={`Mở log ${group.supportName} ${group.raidLabel} ${g.gate}`}
                                  className="inline-flex h-5 w-6 items-center justify-center rounded text-sky-300 transition hover:bg-sky-500/15"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              ) : (
                                <span
                                  key={g.gate}
                                  title="Chỉ có trên máy local"
                                  className="inline-flex h-5 w-6 items-center justify-center text-zinc-500"
                                >
                                  —
                                </span>
                              );
                            })}
                          </div>
                        </td>

                        {/* Combo Action Buttons */}
                        <td className="py-2 pl-2.5 pr-3.5 text-right align-middle">
                          {isTrusted ? (
                            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-sky-500/40 bg-sky-500/15 px-2 py-1 text-[11px] font-medium text-sky-200">
                              <Shield className="h-3 w-3" />
                              Protected
                            </span>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              {/* Whitelist */}
                              {existingTypes.has('white') ? (
                                <span className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2 text-[11px] font-medium text-emerald-300">
                                  <Check className="h-3 w-3" />
                                  WL
                                </span>
                              ) : primaryIsBlack ? (
                                <button
                                  type="button"
                                  title="Thêm vào Whitelist"
                                  aria-label={`Thêm ${group.supportName} vào Whitelist`}
                                  aria-expanded={formOpen && activeForm.targetType === 'white'}
                                  onClick={() => openQuickAdd(group, 'white')}
                                  className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition ${
                                    formOpen && activeForm.targetType === 'white'
                                      ? 'border-emerald-500/40 bg-emerald-600 text-white'
                                      : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-emerald-600 hover:text-white'
                                  }`}
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  aria-expanded={formOpen && activeForm.targetType === 'white'}
                                  onClick={() => openQuickAdd(group, 'white')}
                                  className={`inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[11px] font-semibold transition ${
                                    formOpen && activeForm.targetType === 'white'
                                      ? 'border-emerald-500/40 bg-emerald-600 text-white'
                                      : primaryIsWhite
                                        ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-600 hover:text-white'
                                        : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800'
                                  }`}
                                >
                                  <Plus className="h-3 w-3" />
                                  WL
                                </button>
                              )}

                              {/* Watchlist */}
                              {existingTypes.has('watch') ? (
                                <span className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border border-amber-500/30 bg-amber-500/15 px-2 text-[11px] font-medium text-amber-300">
                                  <Check className="h-3 w-3" />
                                  Watch
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  title="Thêm vào Watchlist"
                                  aria-label={`Thêm ${group.supportName} vào Watchlist`}
                                  aria-expanded={formOpen && activeForm.targetType === 'watch'}
                                  onClick={() => openQuickAdd(group, 'watch')}
                                  className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition ${
                                    formOpen && activeForm.targetType === 'watch'
                                      ? 'border-amber-500/30 bg-amber-600 text-white'
                                      : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800'
                                  }`}
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </button>
                              )}

                              {/* Blacklist */}
                              {existingTypes.has('black') ? (
                                <span className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border border-red-500/30 bg-red-500/15 px-2 text-[11px] font-medium text-red-300">
                                  <Check className="h-3 w-3" />
                                  BL
                                </span>
                              ) : primaryIsBlack ? (
                                <button
                                  type="button"
                                  aria-expanded={formOpen && activeForm.targetType === 'black'}
                                  onClick={() => openQuickAdd(group, 'black')}
                                  className={`inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[11px] font-semibold transition ${
                                    formOpen && activeForm.targetType === 'black'
                                      ? 'border-red-500/30 bg-red-600 text-white'
                                      : 'border-red-500/30 bg-red-500/15 text-red-300 hover:bg-red-600 hover:text-white'
                                  }`}
                                >
                                  <Plus className="h-3 w-3" />
                                  BL
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  title="Thêm vào Blacklist"
                                  aria-label={`Thêm ${group.supportName} vào Blacklist`}
                                  aria-expanded={formOpen && activeForm.targetType === 'black'}
                                  onClick={() => openQuickAdd(group, 'black')}
                                  className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition ${
                                    formOpen && activeForm.targetType === 'black'
                                      ? 'border-red-500/30 bg-red-600 text-white'
                                      : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-red-600 hover:text-white'
                                  }`}
                                >
                                  <Ban className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>

                      {/* Expandable Inline Quick-Add Row */}
                      {formOpen && (
                        <tr className="border-b border-white/10 bg-zinc-900/80">
                          <td colSpan={9} className="px-3.5 py-3">
                            <form
                              onSubmit={(e) => handleSubmitQuickAdd(e, group)}
                              onPaste={handleFormPaste}
                              className="space-y-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-semibold text-white">
                                  Thêm <span className="text-violet-300">{group.supportName}</span>{' '}
                                  vào {LIST_LABELS[activeForm.targetType] || activeForm.targetType}
                                  {activeForm.targetType === 'black' && (
                                    <span className="ml-1.5 font-normal text-zinc-400">
                                      (Global scope)
                                    </span>
                                  )}
                                </p>
                                <button
                                  type="button"
                                  aria-label="Đóng biểu mẫu thêm nhanh"
                                  onClick={closeQuickAdd}
                                  className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>

                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                <div className="block sm:col-span-2">
                                  <div className="mb-1 flex items-center justify-between gap-2">
                                    <label
                                      htmlFor={`support-reason-${group.id}`}
                                      className="text-[11px] text-zinc-400"
                                    >
                                      Lý do
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => rerollReason(group)}
                                      className="inline-flex items-center gap-1 text-[11px] text-zinc-400 transition hover:text-zinc-200"
                                    >
                                      <Dices className="h-3 w-3" />
                                      Đổi câu
                                    </button>
                                  </div>
                                  <Input
                                    id={`support-reason-${group.id}`}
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
                                </div>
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

                              {/* Auto-generated + editable Evidence Image */}
                              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-zinc-950/75 px-2.5 py-2">
                                <input
                                  ref={fileInputRef}
                                  type="file"
                                  accept="image/png,image/jpeg,image/webp,image/gif"
                                  className="sr-only"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    e.target.value = '';
                                    if (file) attachManualEvidenceFile(file);
                                  }}
                                />

                                <div className="flex min-w-0 items-center gap-2.5">
                                  {evidenceState.generating ? (
                                    <div className="flex h-11 w-20 shrink-0 items-center justify-center rounded-md border border-white/10 bg-zinc-900/80">
                                      <Loader2 className="h-4 w-4 animate-spin text-violet-300" />
                                    </div>
                                  ) : evidenceState.previewUrl ? (
                                    <a
                                      href={evidenceState.previewUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title="Mở ảnh bằng chứng kích thước đầy đủ"
                                      className="block h-11 w-28 shrink-0 overflow-hidden rounded-md border border-white/10 bg-zinc-900/80"
                                    >
                                      <img
                                        src={evidenceState.previewUrl}
                                        alt="Ảnh bằng chứng"
                                        className="h-full w-full object-cover object-left"
                                      />
                                    </a>
                                  ) : (
                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-dashed border-white/10 bg-zinc-900/80 text-zinc-500">
                                      <ImagePlus className="h-4 w-4" />
                                    </div>
                                  )}

                                  <div className="min-w-0">
                                    <p className="truncate text-[11px] font-medium text-zinc-200">
                                      {evidenceState.generating
                                        ? 'Đang tự tạo ảnh bằng chứng từ bảng...'
                                        : evidenceState.file
                                          ? `${
                                              evidenceState.source === 'auto'
                                                ? 'Ảnh tự tạo từ bảng'
                                                : 'Ảnh tải lên'
                                            } · ${formatByteSize(evidenceState.file.size)}`
                                          : 'Chưa đính kèm ảnh bằng chứng'}
                                    </p>
                                    <p className="text-[10px] text-zinc-500">
                                      Lưu vào MongoDB (evidence_images) · tối đa 4 MB · hỗ trợ Ctrl+V dán ảnh
                                    </p>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={evidenceState.generating || createMutation.isPending}
                                    onClick={() => fileInputRef.current?.click()}
                                    className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-white/10 bg-zinc-900/80 px-2 text-[11px] font-medium text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-50"
                                  >
                                    <ImagePlus className="h-3 w-3" />
                                    {evidenceState.file ? 'Đổi ảnh' : 'Chọn ảnh'}
                                  </button>

                                  {(!evidenceState.file || evidenceState.source === 'manual') && (
                                    <button
                                      type="button"
                                      disabled={evidenceState.generating || createMutation.isPending}
                                      onClick={() =>
                                        void generateAutoEvidence(group, activeForm.targetType)
                                      }
                                      className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-violet-500/40 bg-violet-500/15 px-2 text-[11px] font-medium text-violet-200 transition hover:bg-zinc-800 disabled:opacity-50"
                                    >
                                      <RefreshCw className="h-3 w-3" />
                                      Tạo lại từ bảng
                                    </button>
                                  )}

                                  {evidenceState.file && (
                                    <button
                                      type="button"
                                      aria-label="Gỡ ảnh bằng chứng"
                                      title="Gỡ ảnh bằng chứng"
                                      disabled={createMutation.isPending}
                                      onClick={clearEvidence}
                                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/10 bg-zinc-900/80 text-zinc-400 transition hover:bg-zinc-800 hover:text-white disabled:opacity-50"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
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
                                    onClick={closeQuickAdd}
                                    className="h-8 rounded-lg border-white/10 bg-zinc-900/80 text-xs text-zinc-300 hover:bg-zinc-800"
                                  >
                                    Hủy
                                  </Button>
                                  <Button
                                    type="submit"
                                    size="sm"
                                    disabled={createMutation.isPending || evidenceState.generating}
                                    className={`h-8 gap-1.5 rounded-lg px-3 text-xs font-semibold text-white ${
                                      activeForm.targetType === 'black'
                                        ? 'bg-red-600 hover:bg-red-500'
                                        : activeForm.targetType === 'watch'
                                          ? 'bg-amber-600 hover:bg-amber-500'
                                          : 'bg-emerald-600 hover:bg-emerald-500'
                                    }`}
                                  >
                                    {createMutation.isPending && (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    )}
                                    Xác nhận thêm
                                  </Button>
                                </div>
                              </div>
                            </form>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
