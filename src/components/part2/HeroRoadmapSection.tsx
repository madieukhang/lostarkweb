import { ArrowRight, BookOpen, CalendarDays, Compass, ScrollText, ShieldCheck, Sparkles, TrendingUp, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  FIVE_PILLARS,
  HERO_BADGES,
  KIC_CARDS,
  PART2_MEDIA,
  POST_WINTER_TEASERS,
  ROADMAP_ITEMS,
} from '@/data/part2Data';
import Part2MediaCard from './Part2MediaCard';

interface HeroRoadmapSectionProps {
  onJumpToSection: (sectionId: string) => void;
}

export default function HeroRoadmapSection({ onJumpToSection }: HeroRoadmapSectionProps) {
  return (
    <>
      {/* SECTION 1: HERO & ĐỊNH HƯỚNG */}
      <section id="overview" className="part2-section space-y-6">
        {/* Hero Banner */}
        <div className="part2-card relative overflow-hidden rounded-3xl border-amber-400/25">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-amber-500/12 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-sky-500/10 blur-3xl" />

          <div className="relative grid gap-6 p-5 sm:p-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {HERO_BADGES.map((badge) => (
                  <span
                    key={badge.label}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                      badge.tone === 'gold'
                        ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                        : badge.tone === 'crimson'
                          ? 'border-red-400/45 bg-red-500/15 text-red-200'
                          : 'border-sky-400/45 bg-sky-500/15 text-sky-200'
                    }`}
                  >
                    <Sparkles className="h-3 w-3" />
                    {badge.label}
                  </span>
                ))}
              </div>

              <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl lg:text-[2.6rem]">
                Lost Ark Part 2:{' '}
                <span className="part2-gold-text">&ldquo;The Gods Collide&rdquo;</span>
                <span className="mt-1 block text-lg font-semibold text-slate-300 sm:text-xl">
                  Tổng hợp LOA ON Winter 2026 &amp; Lộ trình 2027
                </span>
              </h1>

              <p className="max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-[15px]">
                Cẩm nang tương tác toàn diện bằng tiếng Việt — từ đại tu <strong>16 Slots Progression</strong>, class mới <strong>Tracer (Sagitta)</strong>, <strong>AI Companion</strong> tới <strong>Gear Converter</strong> &amp; <strong>Checklist Global</strong>.
              </p>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onJumpToSection('transition')}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:from-amber-400 hover:to-amber-500 sm:text-sm"
                >
                  <span>Mở Gear Converter</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onJumpToSection('checklist-qol')}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-4 py-2.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20 sm:text-sm"
                >
                  <span>Checklist 10 mục Global</span>
                </button>
                <Link
                  to="/patch-notes"
                  className="inline-flex items-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/12 px-4 py-2.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/20 sm:text-sm"
                >
                  <ScrollText className="h-4 w-4" />
                  <span>Full Patch Notes KR 23/12</span>
                </Link>
                <Link
                  to="/game-guide"
                  className="inline-flex items-center gap-2 rounded-xl border border-indigo-400/35 bg-indigo-500/12 px-4 py-2.5 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-500/20 sm:text-sm"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Game Guide KR (71 trang)</span>
                </Link>
              </div>
            </div>

            <Part2MediaCard media={PART2_MEDIA.heroBanner} className="shadow-2xl" />
          </div>
        </div>

        {/* Keep - Improve - Change (3 cards) */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-bold text-white sm:text-2xl">
              1. Định hướng Keep – Improve – Change
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {KIC_CARDS.map((card) => {
              const Icon =
                card.key === 'Keep'
                  ? ShieldCheck
                  : card.key === 'Improve'
                    ? TrendingUp
                    : Zap;
              const styleClass =
                card.tone === 'emerald'
                  ? 'part2-card-emerald'
                  : card.tone === 'cyan'
                    ? 'part2-card-cyan'
                    : 'part2-card border-amber-400/35';
              const accentText =
                card.tone === 'emerald'
                  ? 'text-emerald-300'
                  : card.tone === 'cyan'
                    ? 'text-sky-300'
                    : 'text-amber-300';

              return (
                <article
                  key={card.key}
                  className={`${styleClass} part2-card-hover rounded-2xl p-5`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className={`flex h-9 w-9 items-center justify-center rounded-xl bg-black/30 ${accentText}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className={`text-lg font-extrabold ${accentText}`}>{card.key}</h3>
                      <p className="text-[11px] text-slate-400">{card.subtitle}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-200">{card.body}</p>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {card.tags.map((t) => (
                      <span
                        key={t}
                        className="rounded-md border border-white/10 bg-black/25 px-2 py-0.5 text-[10px] font-medium text-slate-300"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* 5 Trụ cột chính + Media */}
        <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
          <div className="part2-card rounded-2xl p-5">
            <h3 className="flex items-center gap-2 text-lg font-bold text-amber-200">
              <Compass className="h-5 w-5 text-amber-400" />
              <span>5 Trụ cột chính của Part 2</span>
            </h3>
            <div className="mt-4 space-y-2.5">
              {FIVE_PILLARS.map((pillar) => (
                <div
                  key={pillar.num}
                  className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#0d111a]/75 p-3"
                >
                  <span className="font-mono text-sm font-extrabold text-amber-400">
                    {pillar.num}
                  </span>
                  <div>
                    <h4 className="text-sm font-bold text-white">{pillar.title}</h4>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-300">{pillar.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <Part2MediaCard media={PART2_MEDIA.keepImproveChange} />
            <Part2MediaCard media={PART2_MEDIA.pillars} />
          </div>
        </div>
      </section>

      {/* SECTION 2: ROADMAP 2026-2027 */}
      <section id="roadmap" className="part2-section space-y-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
            <CalendarDays className="h-3 w-3" />
            Roadmap 2026 – 2027
          </span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            2. Lộ trình 2026–2027 (Vertical Timeline)
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Từ ngày mở màn 23/12/2026 (KR) đến giải đua toàn cầu The First: World — Krater (Hè 2027) và các teaser hậu Hè.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
          {/* Vertical Timeline */}
          <ol className="relative space-y-4 border-l-2 border-amber-500/25 pl-5 sm:pl-6">
            {ROADMAP_ITEMS.map((item) => {
              const dotClass =
                item.tone === 'crimson'
                  ? 'bg-red-500 ring-red-500/30'
                  : item.tone === 'cyan'
                    ? 'bg-sky-400 ring-sky-400/30'
                    : item.tone === 'emerald'
                      ? 'bg-emerald-400 ring-emerald-400/30'
                      : item.tone === 'purple'
                        ? 'bg-purple-400 ring-purple-400/30'
                        : 'bg-amber-400 ring-amber-400/30';

              const badgeClass =
                item.tone === 'crimson'
                  ? 'border-red-400/40 bg-red-500/15 text-red-200'
                  : item.tone === 'cyan'
                    ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                    : item.tone === 'emerald'
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                      : item.tone === 'purple'
                        ? 'border-purple-400/40 bg-purple-500/15 text-purple-200'
                        : 'border-amber-400/40 bg-amber-500/15 text-amber-200';

              return (
                <li key={item.date} className="relative">
                  <span
                    className={`absolute -left-[27px] top-4 h-3.5 w-3.5 rounded-full ring-4 sm:-left-[31px] ${dotClass}`}
                  />
                  <div className="part2-card part2-card-hover rounded-2xl p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-amber-300">
                        {item.date}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wider ${badgeClass}`}
                      >
                        {item.badge}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-base font-bold text-white sm:text-lg">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300 sm:text-sm">
                      {item.summary}
                    </p>
                    <ul className="mt-3 space-y-1.5 text-xs text-slate-300">
                      {item.highlights.map((hl) => (
                        <li key={hl} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400/80" />
                          <span className="leading-relaxed">{hl}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="space-y-4 lg:sticky lg:top-20">
            <Part2MediaCard media={PART2_MEDIA.updateTrailer} />
            <Part2MediaCard media={PART2_MEDIA.part2Overview} />
          </div>
        </div>

        {/* Post-Winter & Summer 2027 Teaser Gallery */}
        <div id="post-winter" className="part2-section space-y-4 pt-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
              Post-Winter &amp; Summer 2027
            </span>
            <h3 className="mt-2 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              Nội dung Hậu Mùa Đông &amp; Teaser Mùa Hè 2027
            </h3>
            <p className="mt-1 text-xs text-slate-400 sm:text-sm">
              Hình ảnh chính thức từ showcase LOA ON Winter 2026 về các vùng đất, chế độ và hệ thống tiến hóa class sắp tới.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {POST_WINTER_TEASERS.map((teaser) => {
              const cardClass =
                teaser.tone === 'crimson'
                  ? 'part2-card-crimson'
                  : teaser.tone === 'emerald'
                    ? 'part2-card-emerald'
                    : teaser.tone === 'cyan'
                      ? 'part2-card-cyan'
                      : 'part2-card border-amber-400/35';
              const badgeClass =
                teaser.tone === 'crimson'
                  ? 'border-red-400/45 bg-red-500/20 text-red-200'
                  : teaser.tone === 'emerald'
                    ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200'
                    : teaser.tone === 'cyan'
                      ? 'border-sky-400/45 bg-sky-500/20 text-sky-200'
                      : 'border-amber-400/45 bg-amber-500/20 text-amber-200';
              return (
                <article
                  key={teaser.id}
                  className={`${cardClass} flex flex-col justify-between gap-3 rounded-2xl p-4 sm:p-5`}
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h4 className="text-base font-bold text-white sm:text-lg">{teaser.title}</h4>
                      <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeClass}`}>
                        {teaser.tag}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-200 sm:text-[13px]">
                      {teaser.desc}
                    </p>
                  </div>
                  <Part2MediaCard media={PART2_MEDIA[teaser.mediaKey]} />
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
