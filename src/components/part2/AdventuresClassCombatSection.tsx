import { Crosshair, Map, ShieldAlert, Swords } from 'lucide-react';
import { useState } from 'react';
import {
  ADVENTURE_ITEMS,
  CLASS_TABS,
  COMBAT_CHANGES,
  COMBAT_META_IMPACT,
  PART2_MEDIA,
  TRACER_INTRO,
} from '@/data/part2Data';
import Part2MediaCard from './Part2MediaCard';

export function AdventuresClassesView() {
  const [activeClassTab, setActiveClassTab] = useState<string>(CLASS_TABS[0].id);
  const currentClass = CLASS_TABS.find((t) => t.id === activeClassTab) ?? CLASS_TABS[0];

  return (
    <div className="space-y-12">
      {/* SECTION 3: NEW ADVENTURES & HORIZONTAL CONTENT */}
      <section id="adventures" className="part2-section space-y-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
            <Map className="h-3 w-3" />
            Story &amp; Horizontal
          </span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            3. New Adventures &amp; Horizontal Content
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Mở rộng quy mô thế giới để Lost Ark không còn chỉ là &ldquo;raid simulator&rdquo;.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ADVENTURE_ITEMS.map((item) => {
            const badgeTone =
              item.accent === 'gold'
                ? 'border-amber-400/35 bg-amber-500/12 text-amber-300'
                : item.accent === 'emerald'
                  ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-300'
                  : item.accent === 'crimson'
                    ? 'border-red-400/35 bg-red-500/12 text-red-300'
                    : 'border-sky-400/35 bg-sky-500/12 text-sky-300';
            return (
              <article
                key={item.title}
                className="part2-card part2-card-hover flex flex-col rounded-2xl p-4 sm:p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-white">{item.title}</h3>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeTone}`}>
                    {item.tag}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-[13px]">
                  {item.desc}
                </p>
              </article>
            );
          })}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Part2MediaCard media={PART2_MEDIA.newAdventure1} />
          <Part2MediaCard media={PART2_MEDIA.newAdventure2} />
          <Part2MediaCard media={PART2_MEDIA.newAdventure3} />
        </div>
      </section>

      {/* SECTION 4: NEW CLASS TRACER & SHARPSHOOTER REWORK */}
      <section id="classes" className="part2-section space-y-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
            <Crosshair className="h-3 w-3" />
            New Class • 23/12/2026
          </span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            4. Class mới Tracer (Global: Sagitta) &amp; Rework Sharpshooter
          </h2>
        </div>

        <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div className="part2-card-cyan rounded-2xl p-5">
            <h3 className="text-xl font-extrabold text-sky-200">{TRACER_INTRO.name}</h3>
            <p className="mt-0.5 text-xs font-medium text-sky-300/90">{TRACER_INTRO.tagline}</p>
            <ul className="mt-4 space-y-2 text-sm text-slate-200">
              {TRACER_INTRO.highlights.map((hl) => (
                <li key={hl} className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                  <span className="leading-relaxed">{hl}</span>
                </li>
              ))}
            </ul>
          </div>

          <Part2MediaCard media={PART2_MEDIA.tracerTrailer} />
        </div>

        {/* Interactive Class Tabs */}
        <div className="space-y-4">
          <div
            role="tablist"
            aria-label="Phân tích class Tracer và Sharpshooter"
            className="part2-no-scrollbar flex gap-2 overflow-x-auto rounded-2xl border border-sky-500/20 bg-[#121722]/90 p-1.5"
          >
            {CLASS_TABS.map((tab) => {
              const active = tab.id === activeClassTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveClassTab(tab.id)}
                  className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                    active
                      ? 'border border-sky-400/50 bg-sky-500/20 text-sky-200'
                      : 'border border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            className={`rounded-2xl p-5 ${
              currentClass.tone === 'cyan'
                ? 'part2-card-cyan'
                : currentClass.tone === 'emerald'
                  ? 'part2-card-emerald'
                  : 'part2-card border-amber-400/35'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-lg font-extrabold text-white">{currentClass.label}</h4>
                <p className="mt-0.5 text-xs text-slate-300">{currentClass.playstyle}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <span className="rounded-full border border-white/15 bg-black/30 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                  Stat: {currentClass.statFocus}
                </span>
                <span className="rounded-full border border-white/15 bg-black/30 px-2.5 py-1 text-[11px] font-semibold text-sky-200">
                  {currentClass.badge}
                </span>
              </div>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-slate-200">{currentClass.summary}</p>

            <ul className="mt-3 space-y-1.5 text-xs text-slate-200 sm:text-[13px]">
              {currentClass.bullets.map((b) => (
                <li key={b} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-500/25 bg-black/25 p-3 text-xs">
                <p className="font-semibold text-emerald-300">Điểm mạnh</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                  {currentClass.strengths.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-amber-500/25 bg-black/25 p-3 text-xs">
                <p className="font-semibold text-amber-300">Lưu ý khi chơi</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                  {currentClass.considerations.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export function CombatView() {
  return (
    <section id="combat" className="part2-section space-y-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
            <Swords className="h-3 w-3" />
            Combat Overhaul
          </span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            5. Cải tổ Combat System, Combat UI &amp; Tác động Meta
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {COMBAT_CHANGES.map((item) => {
            const toneClass =
              item.tone === 'crimson'
                ? 'border-red-400/40 bg-red-500/12 text-red-300'
                : item.tone === 'emerald'
                  ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-300'
                  : item.tone === 'cyan'
                    ? 'border-sky-400/40 bg-sky-500/12 text-sky-300'
                    : 'border-amber-400/40 bg-amber-500/12 text-amber-300';

            return (
              <article
                key={item.title}
                className="part2-card part2-card-hover rounded-2xl p-4 sm:p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-white sm:text-base">{item.title}</h3>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${toneClass}`}>
                    {item.tag}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-[13px]">
                  {item.desc}
                </p>
              </article>
            );
          })}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Part2MediaCard media={PART2_MEDIA.combatReorg} />
          <Part2MediaCard media={PART2_MEDIA.combatUI} />
        </div>

        {/* Meta Impact Table */}
        <div className="part2-card overflow-hidden rounded-2xl">
          <div className="flex items-center gap-2 border-b border-amber-500/15 px-4 py-3.5 sm:px-5">
            <ShieldAlert className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-bold text-amber-200 sm:text-base">
              Bảng tác động Meta (Combat Rebalance)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead className="bg-[#0d111a]/90 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Thay đổi</th>
                  <th className="px-4 py-3">Phân tích tác động</th>
                  <th className="px-4 py-3">Hưởng lợi</th>
                  <th className="px-4 py-3">Cần thích nghi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-200">
                {COMBAT_META_IMPACT.map((row) => (
                  <tr key={row.change} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-3 font-semibold text-white">{row.change}</td>
                    <td className="px-4 py-3 leading-relaxed text-slate-300">{row.impact}</td>
                    <td className="px-4 py-3 font-medium text-emerald-300">{row.winners}</td>
                    <td className="px-4 py-3 font-medium text-amber-300">{row.watchout}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
  );
}

export default function AdventuresClassCombatSection() {
  return (
    <>
      <AdventuresClassesView />
      <CombatView />
    </>
  );
}
