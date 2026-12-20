import { CheckCircle2, Sparkles, Users } from 'lucide-react';
import { useState } from 'react';
import {
  PART2_MEDIA,
  QOL_CARDS,
  ROSTER_COMPARE_ROWS,
  ROSTER_TABS,
} from '@/data/part2Data';
import GlobalChecklistWidget from './GlobalChecklistWidget';
import Part2MediaCard from './Part2MediaCard';

export function RosterSection() {
  const [activeRosterTab, setActiveRosterTab] = useState<string>(ROSTER_TABS[0].id);
  const currentTab = ROSTER_TABS.find((t) => t.id === activeRosterTab) ?? ROSTER_TABS[0];

  return (
    <section id="roster" className="part2-section space-y-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
            <Users className="h-3 w-3" />
            Roster Strategy
          </span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            9. Tác động 1 Main vs 6 Alt (So sánh trực quan)
          </h2>
        </div>

        {/* Interactive Toggle Tabs */}
        <div
          role="tablist"
          aria-label="So sánh 1 Main và 6 Alt"
          className="inline-flex w-full gap-2 rounded-2xl border border-amber-500/20 bg-[#121722]/90 p-1.5 sm:w-auto"
        >
          {ROSTER_TABS.map((tab) => {
            const active = tab.id === activeRosterTab;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveRosterTab(tab.id)}
                className={`flex-1 rounded-xl px-4 py-2 text-xs font-semibold transition sm:flex-none sm:text-sm ${
                  active
                    ? tab.tone === 'cyan'
                      ? 'border border-sky-400/50 bg-sky-500/20 text-sky-200'
                      : 'border border-amber-400/50 bg-amber-500/20 text-amber-200'
                    : 'border border-transparent text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className={currentTab.tone === 'cyan' ? 'part2-card-cyan rounded-2xl p-5' : 'part2-card rounded-2xl border-amber-400/35 p-5'}>
          <h3 className="text-lg font-extrabold text-white">{currentTab.label}</h3>
          <p className="mt-0.5 text-xs text-slate-300">{currentTab.subtitle}</p>
          <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {currentTab.points.map((pt) => (
              <li
                key={pt}
                className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-black/25 p-3 text-xs leading-relaxed text-slate-200"
              >
                <CheckCircle2 className={`mt-0.5 h-4 w-4 shrink-0 ${currentTab.tone === 'cyan' ? 'text-sky-400' : 'text-amber-400'}`} />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Comparison Table */}
        <div className="part2-card overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-xs">
              <thead className="bg-[#0d111a]/90 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Khía cạnh</th>
                  <th className="px-4 py-3 text-sky-300">1 Main (Main-only)</th>
                  <th className="px-4 py-3 text-amber-300">6 Alt (Full Roster)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-200">
                {ROSTER_COMPARE_ROWS.map((row) => (
                  <tr key={row.aspect} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-3 font-semibold text-white">{row.aspect}</td>
                    <td className="px-4 py-3 leading-relaxed text-slate-300">{row.main}</td>
                    <td className="px-4 py-3 leading-relaxed text-slate-300">{row.alt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
  );
}

export function ChecklistQolView() {
  return (
    <section id="checklist-qol" className="part2-section space-y-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
            <Sparkles className="h-3 w-3" />
            Ready for Launch
          </span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            11. Checklist chuẩn bị Global &amp; Kho QoL Part 2
          </h2>
        </div>

        <GlobalChecklistWidget />

        {/* QoL Grid Cards */}
        <div className="space-y-4">
          <h3 className="text-xl font-bold text-white">Tổng hợp QoL lớn trong Part 2</h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {QOL_CARDS.map((card) => {
              const badgeClass =
                card.tone === 'emerald'
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                  : card.tone === 'cyan'
                    ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                    : 'border-amber-400/40 bg-amber-500/15 text-amber-200';

              return (
                <article
                  key={card.id}
                  className="part2-card part2-card-hover flex flex-col rounded-2xl p-4 sm:p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-base font-bold text-white">{card.title}</h4>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeClass}`}>
                      {card.badge}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-[13px]">
                    {card.text}
                  </p>
                </article>
              );
            })}
          </div>
          <Part2MediaCard media={PART2_MEDIA.onboarding} className="max-w-4xl" />
        </div>
      </section>
  );
}

export default function RosterChecklistQolSection() {
  return (
    <>
      <RosterSection />
      <ChecklistQolView />
    </>
  );
}
