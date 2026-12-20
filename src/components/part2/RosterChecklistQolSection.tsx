import {
  CheckCircle2,
  ChevronDown,
  Gift,
  MessageSquareQuote,
  ShoppingBag,
  Sparkles,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import {
  DIRECTOR_QA_ITEMS,
  MONETIZATION_AND_EVENTS_DATA,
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
  const [openQaIds, setOpenQaIds] = useState<string[]>([
    'qa-gold-fatigue',
    'qa-ark-grid',
    'qa-balance',
  ]);

  const toggleQa = (id: string) => {
    setOpenQaIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <section id="checklist-qol" className="part2-section space-y-8">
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

        {/* Cash Shop, Arke's Blessing & Ark Pass Revamp */}
        <div id="monetization-events" className="part2-section space-y-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-amber-400" />
            <h3 className="text-xl font-bold text-white">
              Cash Shop (F4 Rework), Arke&apos;s Blessing &amp; Ark Pass mới
            </h3>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <article className="part2-card flex flex-col justify-between gap-4 rounded-2xl p-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h4 className="text-base font-bold text-amber-200">
                    {MONETIZATION_AND_EVENTS_DATA.cashShop.title}
                  </h4>
                  <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                    {MONETIZATION_AND_EVENTS_DATA.cashShop.badge}
                  </span>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-200 sm:text-[13px]">
                  {MONETIZATION_AND_EVENTS_DATA.cashShop.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                      <span className="leading-relaxed">{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Part2MediaCard media={PART2_MEDIA.cashShop} />
            </article>

            <article className="part2-card-cyan flex flex-col justify-between gap-4 rounded-2xl p-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h4 className="text-base font-bold text-sky-200">
                    {MONETIZATION_AND_EVENTS_DATA.arkPass.title}
                  </h4>
                  <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                    {MONETIZATION_AND_EVENTS_DATA.arkPass.badge}
                  </span>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-200 sm:text-[13px]">
                  {MONETIZATION_AND_EVENTS_DATA.arkPass.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                      <span className="leading-relaxed">{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Part2MediaCard media={PART2_MEDIA.arkPassRevamp} />
            </article>
          </div>
        </div>

        {/* Winter Events & New Skins */}
        <div id="events-skins" className="part2-section space-y-4">
          <div className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-emerald-400" />
            <h3 className="text-xl font-bold text-white">
              Winter Events &amp; Legendary Skin &ldquo;Myth&rdquo; / &ldquo;Illusion Myth&rdquo;
            </h3>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <article className="part2-card-emerald flex flex-col justify-between gap-4 rounded-2xl p-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h4 className="text-base font-bold text-emerald-200">
                    {MONETIZATION_AND_EVENTS_DATA.winterEvents.title}
                  </h4>
                  <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                    {MONETIZATION_AND_EVENTS_DATA.winterEvents.badge}
                  </span>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-200 sm:text-[13px]">
                  {MONETIZATION_AND_EVENTS_DATA.winterEvents.items.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                      <span className="leading-relaxed">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Part2MediaCard media={PART2_MEDIA.winterEvents} />
            </article>

            <article className="part2-card flex flex-col justify-between gap-4 rounded-2xl p-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h4 className="text-base font-bold text-amber-200">
                    {MONETIZATION_AND_EVENTS_DATA.skins.title}
                  </h4>
                  <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                    {MONETIZATION_AND_EVENTS_DATA.skins.badge}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-slate-200 sm:text-[13px]">
                  {MONETIZATION_AND_EVENTS_DATA.skins.highlight}
                </p>
                <div className="rounded-xl border border-white/10 bg-[#0d111a]/75 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                    Lịch ra mắt skin
                  </p>
                  <ul className="mt-1.5 space-y-1 text-xs text-slate-300">
                    {MONETIZATION_AND_EVENTS_DATA.skins.schedule.map((s) => (
                      <li key={s}>• {s}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <Part2MediaCard media={PART2_MEDIA.mythSkins} />
            </article>
          </div>
        </div>

        {/* Director Q&A Section */}
        <div id="director-qa" className="part2-section space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-center gap-2">
              <MessageSquareQuote className="h-5 w-5 text-sky-400" />
              <h3 className="text-xl font-bold text-white">
                Tóm tắt Q&amp;A với Director (8 chủ đề trọng tâm)
              </h3>
            </div>
            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => setOpenQaIds(DIRECTOR_QA_ITEMS.map((q) => q.id))}
                className="rounded-lg border border-white/15 bg-[#121722] px-2.5 py-1.5 text-slate-300 hover:border-amber-400/40 hover:text-amber-200"
              >
                Mở tất cả
              </button>
              <button
                type="button"
                onClick={() => setOpenQaIds([])}
                className="rounded-lg border border-white/15 bg-[#121722] px-2.5 py-1.5 text-slate-300 hover:border-white/30 hover:text-white"
              >
                Thu gọn
              </button>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr] lg:items-start">
            <div className="space-y-2.5">
              {DIRECTOR_QA_ITEMS.map((qa) => {
                const isOpen = openQaIds.includes(qa.id);
                const badgeClass =
                  qa.tone === 'crimson'
                    ? 'border-red-400/40 bg-red-500/15 text-red-200'
                    : qa.tone === 'emerald'
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                      : qa.tone === 'cyan'
                        ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                        : 'border-amber-400/40 bg-amber-500/15 text-amber-200';
                return (
                  <div key={qa.id} className="part2-card overflow-hidden rounded-2xl">
                    <button
                      type="button"
                      onClick={() => toggleQa(qa.id)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-white/[0.02]"
                    >
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeClass}`}>
                          {qa.tag}
                        </span>
                        <span className="text-sm font-bold text-white">{qa.title}</span>
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-amber-300 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="border-t border-white/10 px-4 py-3 text-xs leading-relaxed text-slate-300 sm:text-[13px]">
                        {qa.text}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <Part2MediaCard media={PART2_MEDIA.qaSection} />
          </div>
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
