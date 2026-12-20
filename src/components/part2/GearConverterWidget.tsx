import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Lock,
  RotateCcw,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  GEAR_PRESETS,
  PART1_SLOTS,
  calculateGearConversion,
  createUniformPreset,
  type GearQuality,
  type Part1GearInputs,
  type Part1SlotKey,
} from '@/lib/part2Converter';

const QUALITY_STYLES: Record<GearQuality, string> = {
  Base: 'border-slate-500/40 bg-slate-500/10 text-slate-300',
  Uncommon: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  Rare: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
  Epic: 'border-purple-500/40 bg-purple-500/15 text-purple-300',
  Legendary: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  Relic: 'border-orange-500/50 bg-orange-500/15 text-orange-300',
  Ancient: 'border-yellow-200/50 bg-amber-200/15 text-amber-100',
};

function formatIlvl(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toFixed(2).replace(/\.?0+$/, '');
}

export default function GearConverterWidget() {
  const [inputs, setInputs] = useState<Part1GearInputs>(() => createUniformPreset(1775));
  const [rawStrings, setRawStrings] = useState<Record<Part1SlotKey, string>>({
    weapon: '1775',
    helmet: '1775',
    shoulders: '1775',
    chestpiece: '1775',
    pants: '1775',
    gloves: '1775',
  });

  const summary = useMemo(() => calculateGearConversion(inputs), [inputs]);

  const applyPreset = (ilvl: number) => {
    const str = String(ilvl);
    setInputs(createUniformPreset(ilvl));
    setRawStrings({
      weapon: str,
      helmet: str,
      shoulders: str,
      chestpiece: str,
      pants: str,
      gloves: str,
    });
  };

  const handleInputChange = (key: Part1SlotKey, value: string) => {
    setRawStrings((prev) => ({ ...prev, [key]: value }));
    const parsed = Number.parseFloat(value);
    setInputs((prev) => ({
      ...prev,
      [key]: Number.isFinite(parsed) ? parsed : 0,
    }));
  };

  return (
    <div className="space-y-5">
      {/* Input Panel */}
      <div className="part2-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h4 className="flex items-center gap-2 text-base font-bold text-amber-200">
              <Calculator className="h-4 w-4 text-amber-400" />
              <span>Bộ tính quy đổi Item Level (Part 1 → Part 2)</span>
            </h4>
            <p className="mt-0.5 text-xs text-slate-400">
              Nhập ilvl 6 món Part 1 (hỗ trợ số lẻ như <code className="text-sky-300">1725.5</code>) để nhân bản sang 16 slot mới theo thời gian thực.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {GEAR_PRESETS.map((preset) => {
              const allMatch = PART1_SLOTS.every((s) => inputs[s.key] === preset.ilvl);
              return (
                <button
                  key={preset.ilvl}
                  type="button"
                  onClick={() => applyPreset(preset.ilvl)}
                  title={preset.note}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold tabular-nums transition ${
                    allMatch
                      ? 'border-amber-400 bg-amber-500/25 text-amber-100 shadow-sm shadow-amber-500/20'
                      : 'border-amber-500/25 bg-[#121722] text-amber-200/85 hover:border-amber-400/60 hover:bg-amber-500/15'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => applyPreset(1680)}
              aria-label="Đặt lại preset 1680"
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#121722] px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-white/25 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </div>

        {/* 6 Inputs */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {PART1_SLOTS.map((slot) => {
            const isWeapon = slot.key === 'weapon';
            return (
              <label
                key={slot.key}
                className={`block rounded-xl border p-3 transition ${
                  isWeapon
                    ? 'border-amber-400/40 bg-amber-500/5 focus-within:border-amber-400'
                    : 'border-white/10 bg-[#121722]/90 focus-within:border-sky-400/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-100">{slot.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      isWeapon
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-sky-500/15 text-sky-300'
                    }`}
                  >
                    → {slot.targets.length} slot
                  </span>
                </div>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="1900"
                  inputMode="decimal"
                  value={rawStrings[slot.key]}
                  onChange={(e) => handleInputChange(slot.key, e.target.value)}
                  className="mt-2 w-full rounded-lg border border-white/10 bg-[#0b0e14] px-2.5 py-1.5 font-mono text-sm font-bold tabular-nums text-white focus:border-amber-400/60 focus:outline-none"
                />
                <p className="mt-1.5 line-clamp-2 text-[10px] leading-snug text-slate-400">
                  {slot.targets.join(', ')}
                </p>
              </label>
            );
          })}
        </div>
      </div>

      {/* Summary Banner */}
      <div
        className={`rounded-2xl p-4 sm:p-5 ${
          summary.hasLeapfrog
            ? 'border border-amber-400/50 bg-gradient-to-br from-amber-500/18 via-[#181f2e] to-sky-500/10 shadow-lg shadow-amber-500/10'
            : 'part2-card'
        }`}
      >
        <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Item Level cũ (TB 6 món)
              </p>
              <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-slate-200 sm:text-3xl">
                {formatIlvl(summary.oldAvg)}
              </p>
            </div>

            <ArrowRight className="h-5 w-5 text-amber-400" />

            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-amber-300">
                Item Level mới (TB 16 slot)
              </p>
              <div className="mt-0.5 flex items-baseline gap-2.5">
                <p className="part2-gold-text font-mono text-3xl font-extrabold tabular-nums sm:text-4xl">
                  {formatIlvl(summary.newAvg)}
                </p>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${
                    summary.delta > 0
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : summary.delta < 0
                        ? 'bg-red-500/20 text-red-300'
                        : 'bg-slate-500/20 text-slate-300'
                  }`}
                >
                  {summary.delta > 0 ? `+${formatIlvl(summary.delta)}` : formatIlvl(summary.delta)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 md:items-end">
            {summary.highestCharnier ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Mở khóa Charnier {summary.highestCharnier.name}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-500/40 bg-slate-500/15 px-3 py-1 text-xs font-semibold text-slate-300">
                <Lock className="h-3.5 w-3.5" />
                Chưa đủ Charnier Normal (1740)
              </span>
            )}
            {summary.nextCharnier && (
              <p className="text-[11px] text-slate-400">
                Còn thiếu <span className="font-mono font-semibold text-amber-300">{formatIlvl(summary.nextCharnier.gap)}</span> ilvl lên{' '}
                <strong className="text-slate-200">{summary.nextCharnier.name}</strong> ({summary.nextCharnier.requiredIlvl})
              </p>
            )}
          </div>
        </div>

        {/* Leapfrog highlight alert */}
        {summary.hasLeapfrog && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-400/45 bg-amber-500/12 px-3.5 py-2.5 text-xs text-amber-100">
            <Zap className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <div>
              <strong className="text-amber-300">
                Chạm mốc nhảy cóc (&gt;1770 → 1785–1815)!
              </strong>{' '}
              Có <span className="font-mono font-bold">{summary.leapfrogSlotCount}/16</span> slot được đẩy vượt mốc lên bậc Relic Lv.2–4 hoặc Ancient Lv.0–3.
              {summary.hasSiderealRange && (
                <span className="ml-1 inline-flex items-center gap-1 text-red-300">
                  <AlertTriangle className="inline h-3.5 w-3.5" />
                  Có món &gt;1800: kiểm tra tab <strong>Sidereal Weapon</strong> (Evo 9+E3 → 1840 / Evo 10+E3 → 1865).
                </span>
              )}
            </div>
          </div>
        )}

        {/* Charnier 4-tier Eligibility */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {summary.charnier.map((diff) => (
            <div
              key={diff.name}
              className={`rounded-xl border px-3 py-2 text-xs transition ${
                diff.unlocked
                  ? diff.name === 'Nightmare'
                    ? 'border-red-400/50 bg-red-500/15 text-red-200'
                    : 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200'
                  : 'border-white/10 bg-[#0b0e14]/65 text-slate-400'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold">{diff.name}</span>
                {diff.unlocked ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <Lock className="h-3.5 w-3.5 shrink-0 opacity-70" />
                )}
              </div>
              <div className="mt-1 flex items-center justify-between font-mono text-[11px] tabular-nums">
                <span>{diff.requiredIlvl}</span>
                <span className="font-sans text-[10px] opacity-85">{diff.modeTag}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 16 Converted Slots Grid */}
      <div className="grid gap-4 xl:grid-cols-2">
        {/* Left 8 Slots */}
        <div className="part2-card rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between">
            <h5 className="flex items-center gap-2 text-sm font-bold text-amber-200">
              <Shield className="h-4 w-4 text-amber-400" />
              <span>8 ô bên trái — Slot-based Honing</span>
            </h5>
            <span className="text-[11px] text-slate-400">Giữ Honing khi đổi đồ</span>
          </div>
          <div className="space-y-2">
            {summary.leftSlots.map((slot) => (
              <div
                key={slot.slotId}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                  slot.isLeapfrog
                    ? 'border-amber-400/40 bg-amber-500/8'
                    : 'border-white/10 bg-[#0d111a]/80'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">{slot.slotName}</span>
                    {slot.note && (
                      <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] font-medium text-red-300">
                        {slot.note}
                      </span>
                    )}
                    {slot.isLeapfrog && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                        <Zap className="h-2.5 w-2.5" />
                        Nhảy cóc
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    Từ {slot.sourceLabel} ({formatIlvl(slot.inputIlvl)}) • Mốc {slot.bracketLabel}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${QUALITY_STYLES[slot.quality]}`}
                  >
                    {slot.quality} Lv.{slot.refineLevel}
                  </span>
                  <span className="w-12 text-right font-mono text-sm font-bold tabular-nums text-white">
                    {slot.newIlvl}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right 8 Slots */}
        <div className="part2-card rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between">
            <h5 className="flex items-center gap-2 text-sm font-bold text-sky-200">
              <Sparkles className="h-4 w-4 text-sky-400" />
              <span>8 ô bên phải — Magick Infusion</span>
            </h5>
            <span className="text-[11px] text-slate-400">6 Acc + Halidom + Sigil</span>
          </div>
          <div className="space-y-2">
            {summary.rightSlots.map((slot) => (
              <div
                key={slot.slotId}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                  slot.isLeapfrog
                    ? 'border-sky-400/40 bg-sky-500/8'
                    : 'border-white/10 bg-[#0d111a]/80'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">{slot.slotName}</span>
                    {slot.isLeapfrog && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                        <Zap className="h-2.5 w-2.5" />
                        Nhảy cóc
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    Từ {slot.sourceLabel} ({formatIlvl(slot.inputIlvl)}) • Mốc {slot.bracketLabel}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${QUALITY_STYLES[slot.quality]}`}
                  >
                    {slot.quality} Lv.{slot.refineLevel}
                  </span>
                  <span className="w-12 text-right font-mono text-sm font-bold tabular-nums text-white">
                    {slot.newIlvl}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
