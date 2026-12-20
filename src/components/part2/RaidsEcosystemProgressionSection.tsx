import {
  AlertTriangle,
  Bot,
  ChevronDown,
  Crown,
  Flame,
  Layers,
  Skull,
} from 'lucide-react';
import { useState } from 'react';
import {
  CHARNIER_ENTRY,
  ECOSYSTEM_CARDS,
  PART2_MEDIA,
  PROGRESSION_ITEMS,
  RAID_DIFFICULTIES,
  REWARD_CRITERIA_AND_SUMMARY,
} from '@/data/part2Data';
import Part2MediaCard from './Part2MediaCard';

export function RaidsEcosystemView() {
  const [openEcoIds, setOpenEcoIds] = useState<string[]>([
    'ai-companion',
    'guardian-frontier',
    'adventurers-request',
  ]);

  const toggleEco = (id: string) => {
    setOpenEcoIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div className="space-y-12">
      {/* SECTION 6: RAIDS MỚI & CƠ CẤU ĐỘ KHÓ */}
      <section id="raids" className="part2-section space-y-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-red-400/35 bg-red-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-red-300">
            <Skull className="h-3 w-3" />
            Endgame Raids
          </span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            6. Raids mới &amp; Cơ cấu Độ khó
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Lưu ý: đi raid với AI Companion (tối đa tới Master) chủ yếu rơi nguyên liệu <strong className="text-amber-200">bound</strong>.
          </p>
        </div>

        {/* Difficulty Hierarchy Strip */}
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {RAID_DIFFICULTIES.map((diff, idx) => {
            const cls =
              diff.tone === 'emerald'
                ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200'
                : diff.tone === 'cyan'
                  ? 'border-sky-400/40 bg-sky-500/12 text-sky-200'
                  : diff.tone === 'gold'
                    ? 'border-amber-400/40 bg-amber-500/12 text-amber-200'
                    : diff.tone === 'crimson'
                      ? 'border-red-400/45 bg-red-500/15 text-red-200'
                      : 'border-purple-400/45 bg-purple-500/15 text-purple-200';
            return (
              <div key={diff.name} className={`rounded-2xl border p-3.5 ${cls}`}>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] opacity-75">TIER {idx + 1}</span>
                  <span className="text-sm font-extrabold">{diff.name}</span>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-white">{diff.mode}</p>
                <p className="mt-0.5 text-[11px] opacity-85">{diff.reward}</p>
              </div>
            );
          })}
        </div>

        <Part2MediaCard media={PART2_MEDIA.raidDifficulties} className="max-w-4xl" />

        {/* Charnier Card */}
        <div className="part2-card-crimson overflow-hidden rounded-3xl p-5 sm:p-6">
          <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-red-400/50 bg-red-500/20 px-2.5 py-0.5 text-[11px] font-bold text-red-200">
                  4-MAN SHADOW RAID • 20/01/2027
                </span>
                <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                  Rơi Tier 5 Accessories &amp; Scripture
                </span>
              </div>

              <h3 className="text-xl font-extrabold text-white sm:text-2xl">
                Charnier, the Grafting Puppeteer
              </h3>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {CHARNIER_ENTRY.map((entry) => (
                  <div
                    key={entry.diff}
                    className="rounded-xl border border-white/15 bg-black/35 p-2.5 text-xs"
                  >
                    <p className="font-bold text-white">{entry.diff}</p>
                    <p className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-amber-300">
                      {entry.ilvl}
                    </p>
                    <p className="text-[10px] text-slate-300">{entry.mode}</p>
                  </div>
                ))}
              </div>

              <p className="text-xs text-red-100/90">
                * Ngoài mốc Item Level, Charnier còn áp dụng điều kiện <strong>Combat Power</strong> tương ứng.
              </p>

              <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <p className="font-bold text-amber-200">Gate 1 — Vũ hội rối</p>
                  <p className="mt-1 text-slate-300">
                    Gimmick đặc trưng: <strong>Thread Cutting</strong> (cắt dây rối đúng nhịp).
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <p className="font-bold text-red-200">Gate 2 — Rượt đuổi Puppeteer</p>
                  <p className="mt-1 text-slate-300">
                    Gimmick đặc trưng: <strong>Wire Judgment / Wire Intercept</strong>.
                  </p>
                </div>
              </div>
            </div>

            <Part2MediaCard media={PART2_MEDIA.charnierTrailer} />
          </div>
        </div>

        {/* Nitakavera + Krater */}
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="part2-card overflow-hidden rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="rounded-full border border-purple-400/40 bg-purple-500/15 px-2.5 py-0.5 text-[10px] font-bold text-purple-200">
                  SPECIAL RAID • THÁNG 4/2027
                </span>
                <h3 className="mt-2 text-lg font-bold text-white">Nitakavera</h3>
              </div>
              <Flame className="h-5 w-5 text-purple-400" />
            </div>
            <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
              Mid-rank event raid mang phong cách <strong>đèn neon, laser, beat nhạc EDM</strong>, tách biệt khỏi main story — sân chơi để đội ngũ dev thử nghiệm những cơ chế mới lạ.
            </p>
            <Part2MediaCard media={PART2_MEDIA.nitakavera} />
          </div>

          <div className="part2-card flex flex-col justify-between rounded-2xl border-amber-400/35 p-5 space-y-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded-full border border-amber-400/45 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-200">
                    GOD RAID • MÙA HÈ 2027
                  </span>
                  <h3 className="mt-2 text-lg font-bold text-white">
                    God Raid: Krater / Sceptrum (God of Wisdom) &amp; The First: World
                  </h3>
                </div>
                <Crown className="h-5 w-5 shrink-0 text-amber-400" />
              </div>
              <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
                Đối đầu vị thần đầu tiên của kỷ nguyên Part 2 (<em>Sceptrum, God of Wisdom</em>). Tất cả khu vực (<strong>NA/EU, CN, RU và KR</strong>) dự kiến đồng bộ ngang KR quanh mốc <strong>Tháng 2/2027</strong> để bước vào giải đua <strong>The First: World</strong> công bằng — <strong>cấm tuyệt đối pilot / account sharing / cày thuê</strong>.
              </p>
              <Part2MediaCard media={PART2_MEDIA.godRaid} />
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl border border-amber-500/25 bg-[#0d111a]/80 p-3">
                <p className="text-[10px] uppercase text-slate-400">Đồng bộ khu vực</p>
                <p className="mt-0.5 font-bold text-amber-200">~Tháng 2/2027 (Global)</p>
              </div>
              <div className="rounded-xl border border-red-500/25 bg-[#0d111a]/80 p-3">
                <p className="text-[10px] uppercase text-slate-400">Fair Play</p>
                <p className="mt-0.5 font-bold text-red-300">Chống Pilot / Share acc</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 7: AI COMPANION & DAILY/WEEKLY LOOP */}
      <section id="ecosystem" className="part2-section space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
              <Bot className="h-3 w-3" />
              AI Ecosystem &amp; Loop
            </span>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              7. Hệ sinh thái AI Companion &amp; Vòng lặp Daily/Weekly mới
            </h2>
          </div>

          <div className="flex gap-2 text-xs">
            <button
              type="button"
              onClick={() => setOpenEcoIds(ECOSYSTEM_CARDS.map((c) => c.id))}
              className="rounded-lg border border-white/15 bg-[#121722] px-2.5 py-1.5 text-slate-300 hover:border-amber-400/40 hover:text-amber-200"
            >
              Mở tất cả
            </button>
            <button
              type="button"
              onClick={() => setOpenEcoIds([])}
              className="rounded-lg border border-white/15 bg-[#121722] px-2.5 py-1.5 text-slate-300 hover:border-white/30 hover:text-white"
            >
              Thu gọn
            </button>
          </div>
        </div>

        {/* Collapsible Accordions for Ecosystem */}
        <div className="grid gap-3 md:grid-cols-2">
          {ECOSYSTEM_CARDS.map((card) => {
            const isOpen = openEcoIds.includes(card.id);
            const badgeTone =
              card.tone === 'crimson'
                ? 'border-red-400/40 bg-red-500/15 text-red-200'
                : card.tone === 'emerald'
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                  : card.tone === 'cyan'
                    ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                    : 'border-amber-400/40 bg-amber-500/15 text-amber-200';
            const media = card.mediaKey ? PART2_MEDIA[card.mediaKey] : undefined;

            return (
              <div
                key={card.id}
                className="part2-card overflow-hidden rounded-2xl transition"
              >
                <button
                  type="button"
                  onClick={() => toggleEco(card.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-start justify-between gap-3 p-4 text-left hover:bg-white/[0.02]"
                >
                  <div className="min-w-0">
                    <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeTone}`}>
                      {card.cadence}
                    </span>
                    <h3 className="mt-1.5 text-base font-bold text-white">{card.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-400">{card.summary}</p>
                  </div>
                  <ChevronDown
                    className={`mt-1 h-4 w-4 shrink-0 text-amber-300 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="space-y-3 border-t border-white/10 px-4 pb-4 pt-3">
                    <ul className="space-y-1.5 text-xs text-slate-200">
                      {card.bullets.map((b) => (
                        <li key={b} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                          <span className="leading-relaxed">{b}</span>
                        </li>
                      ))}
                    </ul>
                    {media && <Part2MediaCard media={media} />}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Reward Criteria, Content Summary & Toype Recap */}
        <div className="grid gap-4 lg:grid-cols-3">
          <article className="part2-card flex flex-col justify-between gap-3 rounded-2xl p-4">
            <div className="space-y-2">
              <span className="inline-block rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                {REWARD_CRITERIA_AND_SUMMARY.rewardCriteria.badge}
              </span>
              <h3 className="text-sm font-bold text-white">
                {REWARD_CRITERIA_AND_SUMMARY.rewardCriteria.title}
              </h3>
              <p className="text-xs leading-relaxed text-slate-300">
                {REWARD_CRITERIA_AND_SUMMARY.rewardCriteria.text}
              </p>
            </div>
            <Part2MediaCard media={PART2_MEDIA.rewardCriteria} />
          </article>

          <article className="part2-card flex flex-col justify-between gap-3 rounded-2xl p-4">
            <div className="space-y-2">
              <span className="inline-block rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                {REWARD_CRITERIA_AND_SUMMARY.contentSummary.badge}
              </span>
              <h3 className="text-sm font-bold text-white">
                {REWARD_CRITERIA_AND_SUMMARY.contentSummary.title}
              </h3>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-2">
                  <p className="font-semibold text-emerald-300">Daily</p>
                  <ul className="mt-1 space-y-0.5 text-slate-300">
                    {REWARD_CRITERIA_AND_SUMMARY.contentSummary.daily.map((d) => (
                      <li key={d}>• {d}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg border border-sky-500/20 bg-sky-500/5 p-2">
                  <p className="font-semibold text-sky-300">Weekly</p>
                  <ul className="mt-1 space-y-0.5 text-slate-300">
                    {REWARD_CRITERIA_AND_SUMMARY.contentSummary.weekly.map((w) => (
                      <li key={w}>• {w}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <p className="text-[11px] italic text-amber-200/85">
                {REWARD_CRITERIA_AND_SUMMARY.contentSummary.note}
              </p>
            </div>
            <Part2MediaCard media={PART2_MEDIA.contentSummary} />
          </article>

          <article className="part2-card flex flex-col justify-between gap-3 rounded-2xl p-4">
            <div className="space-y-2">
              <span className="inline-block rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                {REWARD_CRITERIA_AND_SUMMARY.toype.badge}
              </span>
              <h3 className="text-sm font-bold text-white">
                {REWARD_CRITERIA_AND_SUMMARY.toype.title}
              </h3>
              <p className="text-xs leading-relaxed text-slate-300">
                {REWARD_CRITERIA_AND_SUMMARY.toype.text}
              </p>
            </div>
            <Part2MediaCard media={PART2_MEDIA.toype} />
          </article>
        </div>

        {/* Highlight Visual Gallery */}
        <div className="grid gap-4 md:grid-cols-3">
          <Part2MediaCard media={PART2_MEDIA.ninevehSkin} />
          <Part2MediaCard media={PART2_MEDIA.companionRaids} />
          <Part2MediaCard media={PART2_MEDIA.toypia} />
        </div>
      </section>
    </div>
  );
}

export function ProgressionSection() {
  return (
    <section id="progression" className="part2-section space-y-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
            <Layers className="h-3 w-3" />
            16 Slots • All-in-One UI
          </span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            8. Đại tu Progression (16 Slots — All-in-One UI)
          </h2>
        </div>

        <Part2MediaCard media={PART2_MEDIA.progression} className="max-w-4xl" />

        <div className="grid gap-4 md:grid-cols-2">
          {PROGRESSION_ITEMS.map((item) => {
            const isDanger = item.tone === 'crimson';
            const cardClass = isDanger
              ? 'part2-card-crimson'
              : item.tone === 'cyan'
                ? 'part2-card-cyan'
                : item.tone === 'emerald'
                  ? 'part2-card-emerald'
                  : 'part2-card border-amber-400/30';
            const badgeClass = isDanger
              ? 'border-red-400/50 bg-red-500/25 text-red-100'
              : item.tone === 'cyan'
                ? 'border-sky-400/45 bg-sky-500/20 text-sky-200'
                : item.tone === 'emerald'
                  ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200'
                  : 'border-amber-400/45 bg-amber-500/20 text-amber-200';

            return (
              <article
                key={item.title}
                className={`${cardClass} part2-card-hover rounded-2xl p-5`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-base font-bold text-white">
                    {isDanger && <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />}
                    <span>{item.title}</span>
                  </h3>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeClass}`}>
                    {item.badge}
                  </span>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-200 sm:text-[13px]">
                  {item.desc}
                </p>
                <p className="mt-2 rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-xs leading-relaxed text-slate-300">
                  {item.detail}
                </p>
              </article>
            );
          })}
        </div>
      </section>
  );
}

export default function RaidsEcosystemProgressionSection() {
  return (
    <>
      <RaidsEcosystemView />
      <ProgressionSection />
    </>
  );
}
