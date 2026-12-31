import {
  AlertTriangle,
  CheckCircle2,
  CopyCheck,
  GitBranch,
  Info,
  Loader2,
  RotateCcw,
  Save,
  ShieldAlert,
  Sliders,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import ClassIcon from '@/components/ClassIcon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useUpdateAutoListConfigMutation } from '../queries';

const SUPPORT_CLASSES = ['Bard', 'Paladin', 'Artist', 'Valkyrie'];
const SUPPORT_CLASS_ID_MAP = {
  Bard: 'bard',
  Paladin: 'holyknight',
  Artist: 'yinyangshi',
  Valkyrie: 'holyknight_female',
};
const NEAR_MISS_OPTIONS = [
  {
    value: 0,
    label: 'Tắt',
    description: 'Không gửi thẻ vàng khi support thiếu nhẹ ngưỡng.',
  },
  {
    value: 10,
    label: '≤ 1.0 pt',
    description: 'Thiếu tối đa 1.0 điểm có trọng số → gửi thẻ vàng (tối đa 5 thẻ/ngày).',
  },
  {
    value: 15,
    label: '≤ 1.5 pt',
    description: 'Thiếu tối đa 1.5 điểm có trọng số → gửi thẻ vàng (tối đa 5 thẻ/ngày).',
  },
];
const NEAR_MISS_WEIGHT_CHIPS = [
  { label: 'Brand', weight: '25%' },
  { label: 'Atk', weight: '42.5%' },
  { label: 'Id', weight: '32.5%' },
];

function cloneConfig(config, target) {
  if (!config) return null;
  const thresholds = {};
  for (const cls of SUPPORT_CLASSES) {
    thresholds[cls] = { ...(config.thresholds?.[cls] || {}) };
  }
  if (target === 'whitelist') {
    return {
      _target: 'whitelist',
      enabled: Boolean(config.enabled),
      nearMissMarginTenths: Number(config.nearMissMarginTenths ?? 10),
      thresholds,
      altBranch: {
        enabled: Boolean(config.altBranch?.enabled),
        brand: Number(config.altBranch?.brand ?? 90),
        buffAtk: Number(config.altBranch?.buffAtk ?? 90),
        identity: Number(config.altBranch?.identity ?? 80),
        identityZ2: Number(config.altBranch?.identityZ2 ?? 80),
      },
    };
  }
  return {
    _target: target,
    enabled: Boolean(config.enabled),
    thresholds,
  };
}

function buildConfigPatch(target, original, draft) {
  if (!original || !draft || (draft._target && draft._target !== target)) return null;
  const patch = { target };
  let hasChange = false;

  if (draft.enabled !== original.enabled) {
    patch.enabled = draft.enabled;
    hasChange = true;
  }

  const thresholdsDiff = {};
  for (const cls of SUPPORT_CLASSES) {
    const keys = cls === 'Bard' ? ['brand', 'buffAtk', 'identity', 'identityZ2'] : ['brand', 'buffAtk', 'identity'];
    const rowDiff = {};
    for (const k of keys) {
      const nextVal = draft.thresholds?.[cls]?.[k];
      const origVal = original.thresholds?.[cls]?.[k];
      if (nextVal !== origVal) {
        rowDiff[k] = nextVal;
      }
    }
    if (Object.keys(rowDiff).length > 0) {
      thresholdsDiff[cls] = rowDiff;
    }
  }
  if (Object.keys(thresholdsDiff).length > 0) {
    patch.thresholds = thresholdsDiff;
    hasChange = true;
  }

  if (target === 'whitelist') {
    if (draft.nearMissMarginTenths !== original.nearMissMarginTenths) {
      patch.nearMissMarginTenths = draft.nearMissMarginTenths;
      hasChange = true;
    }
    if (draft.altBranch && original.altBranch) {
      const altDiff = {};
      if (draft.altBranch.enabled !== original.altBranch.enabled) {
        altDiff.enabled = draft.altBranch.enabled;
      }
      for (const k of ['brand', 'buffAtk', 'identity', 'identityZ2']) {
        if (draft.altBranch[k] !== original.altBranch[k]) {
          altDiff[k] = draft.altBranch[k];
        }
      }
      if (Object.keys(altDiff).length > 0) {
        patch.altBranch = altDiff;
        hasChange = true;
      }
    }
  }

  return hasChange ? patch : null;
}

function ToggleSwitch({ checked, onChange, disabled, label, tone = 'violet' }) {
  const activeBg =
    tone === 'emerald'
      ? 'border-emerald-500/70 bg-emerald-600'
      : tone === 'red'
        ? 'border-red-500/70 bg-red-600'
        : 'border-violet-500/70 bg-violet-600';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? activeBg : 'border-zinc-700 bg-zinc-800'
      }`}
    >
      <span
        className={`pointer-events-none block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-4' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

function ThresholdInput({ label, value, originalValue, onChange, disabled, tone = 'violet' }) {
  const invalid = !Number.isInteger(value) || value < 0 || value > 100;
  const isModified = typeof originalValue === 'number' && !invalid && value !== originalValue;
  const clampedPct = invalid ? 0 : Math.max(0, Math.min(100, value));
  const barFillClass = invalid
    ? 'bg-red-500'
    : isModified
      ? 'bg-violet-400'
      : tone === 'emerald'
        ? 'bg-emerald-500/75'
        : tone === 'red'
          ? 'bg-red-500/75'
          : 'bg-violet-500/75';

  return (
    <label className="block space-y-1">
      <div className="flex items-center justify-between gap-1">
        <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
          {label}
        </span>
        {isModified && (
          <span
            title={`Đã sửa (DB: ${originalValue}%)`}
            aria-label="Đã chỉnh sửa"
            className="h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400"
          />
        )}
      </div>
      <div className="relative">
        <input
          type="number"
          min={0}
          max={100}
          step={1}
          disabled={disabled}
          value={Number.isNaN(value) ? '' : value}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === '') {
              onChange(NaN);
              return;
            }
            const parsed = Number(raw);
            onChange(Number.isFinite(parsed) ? Math.trunc(parsed) : NaN);
          }}
          className={`admin-number-no-spin h-8 w-full rounded-lg border bg-zinc-950/80 pl-2.5 pr-6 font-mono text-xs tabular-nums text-white outline-none transition focus:border-violet-500 disabled:opacity-50 ${
            invalid ? 'border-red-500/70' : isModified ? 'border-violet-500/45' : 'border-zinc-800'
          }`}
        />
        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 font-mono text-[10px] text-zinc-500">
          %
        </span>
      </div>
      <div
        aria-hidden="true"
        className="h-[2px] w-full overflow-hidden rounded-full bg-zinc-800/80"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-150 ${barFillClass}`}
          style={{ width: `${clampedPct}%` }}
        />
      </div>
    </label>
  );
}

function validateDraft(draft, target) {
  if (!draft) return 'Chưa có dữ liệu cấu hình.';
  for (const cls of SUPPORT_CLASSES) {
    const keys = cls === 'Bard' ? ['brand', 'buffAtk', 'identity', 'identityZ2'] : ['brand', 'buffAtk', 'identity'];
    for (const k of keys) {
      const val = draft.thresholds?.[cls]?.[k];
      if (!Number.isInteger(val) || val < 0 || val > 100) {
        return `Ngưỡng ${cls}.${k} phải là số nguyên từ 0 đến 100.`;
      }
    }
  }
  if (target === 'whitelist') {
    for (const k of ['brand', 'buffAtk', 'identity', 'identityZ2']) {
      const val = draft.altBranch?.[k];
      if (!Number.isInteger(val) || val < 0 || val > 100) {
        return `Ngưỡng Alt Branch.${k} phải là số nguyên từ 0 đến 100.`;
      }
    }
  }
  return '';
}

export default function ConfigEditorPanel({ whitelistConfig, blacklistConfig }) {
  const [target, setTarget] = useState('whitelist');
  const [draft, setDraft] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkBrand, setBulkBrand] = useState('90');
  const [bulkAtk, setBulkAtk] = useState('90');
  const [bulkError, setBulkError] = useState('');
  const lastSyncKeyRef = useRef('');
  const nearMissRefs = useRef([]);
  const updateMutation = useUpdateAutoListConfigMutation();

  const sourceConfig = target === 'whitelist' ? whitelistConfig : blacklistConfig;
  const originalDraft = useMemo(() => cloneConfig(sourceConfig, target), [sourceConfig, target]);
  const activeDraft = draft && draft._target === target ? draft : originalDraft;
  const patch = useMemo(
    () => buildConfigPatch(target, originalDraft, activeDraft),
    [target, originalDraft, activeDraft],
  );
  const validationError = useMemo(() => validateDraft(activeDraft, target), [activeDraft, target]);
  const isDirty = Boolean(patch);

  useEffect(() => {
    if (!sourceConfig || !originalDraft) return;
    const syncKey = `${target}:${sourceConfig.updatedAt || ''}:${sourceConfig.enabled}`;
    const switchedTarget = !lastSyncKeyRef.current.startsWith(`${target}:`);
    if (switchedTarget || (!isDirty && lastSyncKeyRef.current !== syncKey)) {
      setDraft(originalDraft);
      lastSyncKeyRef.current = syncKey;
    }
  }, [sourceConfig, originalDraft, target, isDirty]);

  const handleSwitchTarget = (nextTarget) => {
    if (nextTarget === target) return;
    if (isDirty && !window.confirm('Bạn có thay đổi chưa lưu. Bỏ thay đổi và chuyển mục?')) {
      return;
    }
    const nextSource = nextTarget === 'whitelist' ? whitelistConfig : blacklistConfig;
    lastSyncKeyRef.current = '';
    setBulkOpen(false);
    setBulkError('');
    setDraft(cloneConfig(nextSource, nextTarget));
    setTarget(nextTarget);
  };

  const handleBulkOpenChange = (open) => {
    setBulkOpen(open);
    setBulkError('');
    if (open && activeDraft?.thresholds?.Bard) {
      setBulkBrand(
        Number.isInteger(activeDraft.thresholds.Bard.brand)
          ? String(activeDraft.thresholds.Bard.brand)
          : '90',
      );
      setBulkAtk(
        Number.isInteger(activeDraft.thresholds.Bard.buffAtk)
          ? String(activeDraft.thresholds.Bard.buffAtk)
          : '90',
      );
    }
  };

  const handleApplyBulkBrandAtk = () => {
    const parseStrictInt = (raw) => {
      const trimmed = String(raw ?? '').trim();
      if (!/^\d+$/.test(trimmed)) return NaN;
      const num = Number(trimmed);
      return Number.isInteger(num) && num >= 0 && num <= 100 ? num : NaN;
    };
    const nextBrand = parseStrictInt(bulkBrand);
    const nextAtk = parseStrictInt(bulkAtk);
    if (Number.isNaN(nextBrand) || Number.isNaN(nextAtk)) {
      setBulkError('Nhập số nguyên từ 0 đến 100 cho cả Brand và Atk Buff.');
      return;
    }
    updateDraft((base) => {
      const nextThresholds = {};
      for (const cls of SUPPORT_CLASSES) {
        nextThresholds[cls] = {
          ...base.thresholds[cls],
          brand: nextBrand,
          buffAtk: nextAtk,
        };
      }
      return { ...base, thresholds: nextThresholds };
    });
    setBulkOpen(false);
    setBulkError('');
    toast.info(`Đã áp dụng Brand ${nextBrand}% / Atk ${nextAtk}% cho cả 4 class (chưa lưu DB).`);
  };

  const handleNearMissKeyDown = (e, currentIdx) => {
    let nextIdx = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      nextIdx = (currentIdx + 1) % NEAR_MISS_OPTIONS.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      nextIdx = (currentIdx - 1 + NEAR_MISS_OPTIONS.length) % NEAR_MISS_OPTIONS.length;
    }
    if (nextIdx >= 0) {
      const nextOpt = NEAR_MISS_OPTIONS[nextIdx];
      updateDraft((base) => ({ ...base, nearMissMarginTenths: nextOpt.value }));
      nearMissRefs.current[nextIdx]?.focus();
    }
  };

  const handleSave = async () => {
    if (!patch || validationError || updateMutation.isPending) return;
    try {
      await updateMutation.mutateAsync(patch);
      lastSyncKeyRef.current = '';
      toast.success(
        target === 'whitelist'
          ? 'Đã lưu cấu hình Auto-Whitelist Support'
          : 'Đã lưu cấu hình Auto-Blacklist Support',
      );
    } catch (err) {
      toast.error(err?.message || 'Không thể lưu cấu hình Auto-List.');
    }
  };

  const handleResetDefaults = async () => {
    if (updateMutation.isPending) return;
    const label = target === 'whitelist' ? 'Auto-Whitelist' : 'Auto-Blacklist';
    if (
      !window.confirm(
        `Đặt lại toàn bộ ngưỡng số của ${label} về mặc định? (Các công tắc Bật/Tắt sẽ được giữ nguyên)`,
      )
    ) {
      return;
    }
    try {
      await updateMutation.mutateAsync({ target, action: 'reset' });
      lastSyncKeyRef.current = '';
      toast.success(`Đã đặt lại ngưỡng mặc định cho ${label}.`);
    } catch (err) {
      toast.error(err?.message || 'Không thể đặt lại cấu hình.');
    }
  };

  const updateDraft = (updater) => {
    setDraft((prev) => {
      const base = prev?._target === target ? prev : originalDraft;
      if (!base) return prev;
      return updater(base);
    });
  };

  const updateClassThreshold = (cls, key, val) => {
    updateDraft((base) => ({
      ...base,
      thresholds: {
        ...base.thresholds,
        [cls]: {
          ...base.thresholds[cls],
          [key]: val,
        },
      },
    }));
  };

  if (!activeDraft || !sourceConfig) return null;

  const isWhitelist = target === 'whitelist';
  const activeTone = isWhitelist ? 'emerald' : 'red';
  const selectedNearMissOption =
    NEAR_MISS_OPTIONS.find((opt) => opt.value === activeDraft.nearMissMarginTenths) ||
    NEAR_MISS_OPTIONS[1];

  return (
    <div className="space-y-4 pb-6">
      {/* Sub-switcher: Auto-Whitelist vs Auto-Blacklist */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Loại Auto-List"
          className="inline-flex rounded-xl border border-zinc-800 bg-[#111114] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={isWhitelist}
            onClick={() => handleSwitchTarget('whitelist')}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              isWhitelist
                ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/40'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Auto-Whitelist</span>
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                whitelistConfig?.enabled ? 'bg-emerald-400' : 'bg-zinc-600'
              }`}
            />
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isWhitelist}
            onClick={() => handleSwitchTarget('blacklist')}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              !isWhitelist
                ? 'bg-red-500/15 text-red-300 ring-1 ring-red-500/40'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>Auto-Blacklist</span>
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                blacklistConfig?.enabled ? 'bg-red-400' : 'bg-zinc-600'
              }`}
            />
          </button>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={updateMutation.isPending}
          onClick={handleResetDefaults}
          className="h-8 gap-1.5 border-zinc-800 bg-zinc-950/80 text-xs text-zinc-300 hover:bg-zinc-900"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset ngưỡng mặc định</span>
        </Button>
      </div>

      {/* Unified Status Header Card (Master Toggle + Rule Summary) */}
      <section
        className={`rounded-2xl border border-zinc-800/90 border-l-2 bg-[#111114] p-4 ${
          isWhitelist ? 'border-l-emerald-500' : 'border-l-red-500'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-white">
                {isWhitelist
                  ? 'Bật đề xuất Support Auto-Whitelist'
                  : 'Bật đề xuất Support Auto-Blacklist'}
              </h2>
              <Badge
                className={
                  activeDraft.enabled
                    ? isWhitelist
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-[10px] text-emerald-200'
                      : 'border-red-500/40 bg-red-500/15 text-[10px] text-red-200'
                    : 'border-zinc-700 bg-zinc-800 text-[10px] text-zinc-400'
                }
              >
                {activeDraft.enabled ? 'Đang bật' : 'Đang tắt'}
              </Badge>
              {!sourceConfig.existsInDb && (
                <Badge className="border-amber-400/35 bg-amber-400/12 text-[10px] text-amber-200">
                  Mặc định (chưa lưu DB)
                </Badge>
              )}
            </div>
            <p className="text-xs text-zinc-400">
              {sourceConfig.updatedAt ? (
                <>
                  Lần cập nhật cuối:{' '}
                  <span className="font-mono text-zinc-300">
                    {new Date(sourceConfig.updatedAt).toLocaleString('vi-VN')}
                  </span>
                  {sourceConfig.updatedByTag ? ` · bởi ${sourceConfig.updatedByTag}` : ''}
                </>
              ) : (
                'Đang dùng thông số mặc định từ bot.'
              )}
            </p>
          </div>
          <ToggleSwitch
            checked={activeDraft.enabled}
            tone={activeTone}
            label={isWhitelist ? 'Bật Auto-Whitelist' : 'Bật Auto-Blacklist'}
            onChange={(val) => updateDraft((base) => ({ ...base, enabled: val }))}
          />
        </div>
        <div className="mt-3 flex items-start gap-2 border-t border-zinc-800/80 pt-2.5 text-xs text-zinc-400">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400" />
          <p>
            {isWhitelist ? (
              <>
                Ngưỡng <strong className="text-zinc-200">tối thiểu để đạt</strong> (mặc định 90/90/60, Bard Z2: 60).
                Mọi đề xuất đều gửi DM duyệt cho Officer/Senior — bot không tự động thêm vào danh sách khi chưa có người duyệt.
              </>
            ) : (
              <>
                Ngưỡng <strong className="text-zinc-200">sàn cảnh báo buff thấp</strong> (mặc định 90/90/50).
                Gate bị đánh dấu thấp khi có ≥ 2 chỉ số dưới mức sàn ở cả trung bình thường và trung bình theo sát thương.
              </>
            )}
          </p>
        </div>
      </section>

      {/* Class Thresholds Grid */}
      <section className="rounded-2xl border border-zinc-800/90 bg-[#111114] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-violet-400" />
            <h2 className="text-sm font-semibold text-white">Ngưỡng buff theo class (0–100%)</h2>
          </div>

          <Popover open={bulkOpen} onOpenChange={handleBulkOpenChange}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 gap-1.5 rounded-lg border-white/10 bg-zinc-900/80 px-2.5 text-[11px] text-zinc-200 hover:bg-zinc-800"
              >
                <CopyCheck className="h-3.5 w-3.5 text-violet-400" />
                <span>Áp dụng chung Brand / Atk</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="w-64 border-zinc-800 bg-[#111114] p-3 text-zinc-100"
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleApplyBulkBrandAtk();
                }}
                className="space-y-3"
              >
                <div>
                  <p className="text-xs font-semibold text-white">Đặt chung Brand &amp; Atk Buff</p>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    Cập nhật nhanh cả 4 class, giữ nguyên ngưỡng Identity / Z2.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                      Brand (%)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={bulkBrand}
                      onChange={(e) => {
                        setBulkBrand(e.target.value);
                        if (bulkError) setBulkError('');
                      }}
                      className="admin-number-no-spin h-8 w-full rounded-lg border border-zinc-800 bg-zinc-950/80 px-2.5 font-mono text-xs tabular-nums text-white outline-none focus:border-violet-500"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                      Atk Buff (%)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={bulkAtk}
                      onChange={(e) => {
                        setBulkAtk(e.target.value);
                        if (bulkError) setBulkError('');
                      }}
                      className="admin-number-no-spin h-8 w-full rounded-lg border border-zinc-800 bg-zinc-950/80 px-2.5 font-mono text-xs tabular-nums text-white outline-none focus:border-violet-500"
                    />
                  </label>
                </div>
                {bulkError && <p className="text-[11px] text-red-300">{bulkError}</p>}
                <Button
                  type="submit"
                  size="sm"
                  className="h-8 w-full bg-violet-600 text-xs font-semibold text-white hover:bg-violet-500"
                >
                  Áp dụng cho cả 4 class
                </Button>
              </form>
            </PopoverContent>
          </Popover>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {SUPPORT_CLASSES.map((cls) => {
            const row = activeDraft.thresholds?.[cls] || {};
            const origRow = originalDraft?.thresholds?.[cls] || {};
            const isBard = cls === 'Bard';
            const keys = isBard
              ? ['brand', 'buffAtk', 'identity', 'identityZ2']
              : ['brand', 'buffAtk', 'identity'];
            const classDirty = keys.some((k) => row[k] !== origRow[k]);
            const formatNum = (v) => (Number.isInteger(v) ? v : '?');
            const summaryTuple = isBard
              ? `${formatNum(row.brand)}/${formatNum(row.buffAtk)}/${formatNum(row.identity)}/${formatNum(row.identityZ2)}`
              : `${formatNum(row.brand)}/${formatNum(row.buffAtk)}/${formatNum(row.identity)}`;

            return (
              <div
                key={cls}
                className={`rounded-xl border bg-zinc-950/60 p-3.5 transition ${
                  classDirty ? 'border-violet-500/35' : 'border-zinc-800/80'
                }`}
              >
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <ClassIcon classId={SUPPORT_CLASS_ID_MAP[cls]} size="md" />
                    <span className="truncate text-xs font-semibold text-white">{cls}</span>
                    {isBard && (
                      <span className="whitespace-nowrap rounded border border-violet-500/30 bg-violet-500/10 px-1.5 py-0.5 text-[10px] text-violet-300">
                        Z1 &amp; Z2 riêng
                      </span>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {classDirty && (
                      <span
                        title="Có thay đổi chưa lưu"
                        aria-label="Có thay đổi chưa lưu"
                        className="h-1.5 w-1.5 rounded-full bg-violet-400"
                      />
                    )}
                    <span className="whitespace-nowrap font-mono text-[11px] tabular-nums text-zinc-400">
                      {summaryTuple}
                    </span>
                  </div>
                </div>
                <div className={`grid gap-2.5 ${isBard ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
                  <ThresholdInput
                    label="Brand"
                    value={row.brand}
                    originalValue={origRow.brand}
                    tone={activeTone}
                    onChange={(v) => updateClassThreshold(cls, 'brand', v)}
                  />
                  <ThresholdInput
                    label="Atk Buff"
                    value={row.buffAtk}
                    originalValue={origRow.buffAtk}
                    tone={activeTone}
                    onChange={(v) => updateClassThreshold(cls, 'buffAtk', v)}
                  />
                  <ThresholdInput
                    label={isBard ? 'Id (Z1)' : 'Identity'}
                    value={row.identity}
                    originalValue={origRow.identity}
                    tone={activeTone}
                    onChange={(v) => updateClassThreshold(cls, 'identity', v)}
                  />
                  {isBard && (
                    <ThresholdInput
                      label="Id (Z2)"
                      value={row.identityZ2}
                      originalValue={origRow.identityZ2}
                      tone={activeTone}
                      onChange={(v) => updateClassThreshold(cls, 'identityZ2', v)}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Whitelist-only: Alt Branch & Near-Miss Margin */}
      {isWhitelist && (
        <div className="grid gap-4 lg:grid-cols-3">
          <section className="rounded-2xl border border-zinc-800/90 bg-[#111114] p-4 lg:col-span-2">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitBranch className="h-4 w-4 text-violet-400" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-white">Nhánh phụ (Alt Branch)</h2>
                    <Badge
                      className={
                        activeDraft.altBranch.enabled
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-[10px] text-emerald-200'
                          : 'border-zinc-700 bg-zinc-800 text-[10px] text-zinc-400'
                      }
                    >
                      {activeDraft.altBranch.enabled ? 'Đang bật' : 'Đang tắt'}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    Dùng chung cho cả 4 class Support khi Identity cao (mặc định 90/90/80/80).
                  </p>
                </div>
              </div>
              <ToggleSwitch
                checked={activeDraft.altBranch.enabled}
                tone="emerald"
                label="Bật nhánh phụ Alt Branch"
                onChange={(val) =>
                  updateDraft((base) => ({
                    ...base,
                    altBranch: { ...base.altBranch, enabled: val },
                  }))
                }
              />
            </div>

            <div
              className={`grid grid-cols-2 gap-2.5 transition-opacity sm:grid-cols-4 ${
                activeDraft.altBranch.enabled ? '' : 'opacity-50'
              }`}
            >
              {[
                { key: 'brand', label: 'Brand' },
                { key: 'buffAtk', label: 'Atk Buff' },
                { key: 'identity', label: 'Identity / Z1' },
                { key: 'identityZ2', label: 'Bard Z2' },
              ].map(({ key, label }) => (
                <ThresholdInput
                  key={key}
                  label={label}
                  value={activeDraft.altBranch[key]}
                  originalValue={originalDraft?.altBranch?.[key]}
                  tone="emerald"
                  disabled={!activeDraft.altBranch.enabled}
                  onChange={(v) =>
                    updateDraft((base) => ({
                      ...base,
                      altBranch: { ...base.altBranch, [key]: v },
                    }))
                  }
                />
              ))}
            </div>
            {!activeDraft.altBranch.enabled && (
              <p className="mt-2.5 text-[11px] text-zinc-500">
                Đang tắt — chỉ xét ngưỡng nhánh chính theo từng class.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-zinc-800/90 bg-[#111114] p-4">
            <div>
              <h2 className="text-sm font-semibold text-white">Biên Near-Miss</h2>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {NEAR_MISS_WEIGHT_CHIPS.map((chip) => (
                  <span
                    key={chip.label}
                    className="whitespace-nowrap rounded-md border border-zinc-800 bg-zinc-950/75 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-zinc-300"
                  >
                    {chip.label} {chip.weight}
                  </span>
                ))}
              </div>
            </div>
            <div
              role="radiogroup"
              aria-label="Biên Near-Miss"
              className="mt-3 grid grid-cols-3 gap-1 rounded-xl border border-zinc-800 bg-zinc-950/70 p-1"
            >
              {NEAR_MISS_OPTIONS.map((opt, idx) => {
                const active = activeDraft.nearMissMarginTenths === opt.value;
                return (
                  <button
                    key={opt.value}
                    ref={(el) => {
                      nearMissRefs.current[idx] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    onKeyDown={(e) => handleNearMissKeyDown(e, idx)}
                    onClick={() =>
                      updateDraft((base) => ({ ...base, nearMissMarginTenths: opt.value }))
                    }
                    className={`rounded-lg border py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                        : 'border-transparent text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-2.5 text-[11px] leading-relaxed text-zinc-400">
              {selectedNearMissOption.description}
            </p>
          </section>
        </div>
      )}

      {/* Validation error */}
      {validationError && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Sticky Save Bar (centered inside main content area) */}
      {isDirty && (
        <div className="sticky bottom-4 z-30 mx-auto w-fit max-w-full">
          <div
            data-has-selection="true"
            className="admin-glass admin-sync-dock flex flex-wrap items-center gap-3 rounded-2xl border border-violet-500/40 px-4 py-2.5"
          >
            <span className="text-xs font-medium text-violet-100">Có thay đổi chưa lưu</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={updateMutation.isPending}
              onClick={() => {
                setDraft(originalDraft);
                lastSyncKeyRef.current = `${target}:${sourceConfig.updatedAt || ''}:${sourceConfig.enabled}`;
              }}
              className="h-8 gap-1.5 border-zinc-700 bg-zinc-900 text-xs text-zinc-200 hover:bg-zinc-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Hoàn tác</span>
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={Boolean(validationError) || updateMutation.isPending}
              onClick={handleSave}
              className="h-8 gap-1.5 bg-violet-600 text-xs text-white hover:bg-violet-500"
            >
              {updateMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>Lưu thay đổi</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
