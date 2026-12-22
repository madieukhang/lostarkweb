import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  HelpCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Part2MediaCard from '@/components/part2/Part2MediaCard';
import {
  AGS_HELP_URL,
  AGS_REFUND_POLICY_URL,
  BEFORE_TRANSITION_BLOCKS,
  OPTOUT_PLATFORM_DATA,
  SMILEGATE_TEASER_URL,
  TRANSFER_MATRIX_DATA,
  TRANSITION_FAQ_CATEGORIES,
  TRANSITION_FAQ_ITEMS,
  TRANSITION_HERO_BADGES,
  TRANSITION_HERO_MEDIA,
  TRANSITION_TIMELINE,
  type TransitionFaqCategory,
  type TransitionViewId,
} from '@/data/transitionData';
import TransitionChecklistWidget from './TransitionChecklistWidget';

export function TransitionOverviewView({
  onSelectView,
}: {
  onSelectView: (viewId: TransitionViewId) => void;
}) {
  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="part2-card relative overflow-hidden rounded-3xl border-sky-400/25">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-sky-500/14 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-amber-500/10 blur-3xl" />

        <div className="relative grid gap-6 p-5 sm:p-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {TRANSITION_HERO_BADGES.map((badge) => (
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
                  <ArrowLeftRight className="h-3 w-3" />
                  {badge.label}
                </span>
              ))}
            </div>

            <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
              Lost Ark Transition:{' '}
              <span className="part2-gold-text">Key Dates &amp; What to Expect</span>
              <span className="mt-1 block text-lg font-semibold text-sky-200/90 sm:text-xl">
                Chuyển giao phát hành từ Amazon Games sang Smilegate
              </span>
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-[15px]">
              Bản dịch &amp; tổng hợp đầy đủ từ thông báo chính thức — bao gồm lịch bảo trì <strong>17/01 PT (18/01 UTC)</strong>, mục tiêu mở lại <strong>20/01/2027</strong>, quy tắc Royal Crystals / Product Inventory, dữ liệu giữ &amp; mất, hủy Opt-Out, nền tảng <strong>STOVE</strong> và toàn bộ <strong>34 câu FAQ</strong>.
            </p>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onSelectView('before-transition')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:from-sky-400 hover:to-cyan-400 sm:text-sm"
              >
                <span>Mở Checklist 7 bước</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <Link
                to="/part2"
                className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/12 px-4 py-2.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20 sm:text-sm"
              >
                <Sparkles className="h-4 w-4" />
                <span>Xem Part 2 Hub (áp dụng cùng ngày)</span>
              </Link>
            </div>
          </div>

          <Part2MediaCard media={TRANSITION_HERO_MEDIA} className="shadow-2xl" />
        </div>
      </section>

      {/* Quick Takeaway Strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="part2-card-emerald rounded-2xl p-4 text-xs">
          <p className="font-bold text-emerald-300">Không cần đăng ký gì cả</p>
          <p className="mt-1 leading-relaxed text-slate-200">
            Sau bảo trì, chỉ cần mở Steam như bình thường → nhấn đồng ý Smilegate Terms of Service trên popup in-game. Migrate mất vài giây đến vài phút.
          </p>
        </div>
        <div className="part2-card rounded-2xl border-amber-400/35 p-4 text-xs">
          <p className="font-bold text-amber-300">Áp dụng Part 2 ngay khi chuyển giao</p>
          <p className="mt-1 leading-relaxed text-slate-200">
            Trang bị, nguyên liệu và một số vật phẩm sẽ thay đổi theo hệ thống Part 2 ngay trong đợt bảo trì 17–20/01/2027.
          </p>
        </div>
        <div className="part2-card-crimson rounded-2xl p-4 text-xs">
          <p className="font-bold text-red-300">3 mốc bắt buộc phải nhớ</p>
          <p className="mt-1 leading-relaxed text-slate-200">
            <strong>30/12</strong> tắt mua RC • <strong>11/01 PT</strong> hạn chót hủy Opt-Out • <strong>17/01 PT</strong> hạn nhận mail &amp; quà free Product Inventory.
          </p>
        </div>
      </div>

      {/* Vertical Timeline */}
      <section className="space-y-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
            <CalendarDays className="h-3 w-3" />
            Key Dates Timeline
          </span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            1. 5 Mốc thời gian quan trọng (PT / UTC / Giờ VN)
          </h2>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Tháng 1/2027 múi giờ PT là PST (UTC-8), chênh lệch với giờ Việt Nam (GMT+7) là <strong>+15 tiếng</strong>.
          </p>
        </div>

        <ol className="relative space-y-4 border-l-2 border-sky-500/25 pl-5 sm:pl-6">
          {TRANSITION_TIMELINE.map((item) => {
            const dotClass =
              item.tone === 'crimson'
                ? 'bg-red-500 ring-red-500/30'
                : item.tone === 'emerald'
                  ? 'bg-emerald-400 ring-emerald-400/30'
                  : item.tone === 'purple'
                    ? 'bg-purple-400 ring-purple-400/30'
                    : item.tone === 'cyan'
                      ? 'bg-sky-400 ring-sky-400/30'
                      : 'bg-amber-400 ring-amber-400/30';

            const badgeClass =
              item.tone === 'crimson'
                ? 'border-red-400/45 bg-red-500/15 text-red-200'
                : item.tone === 'emerald'
                  ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                  : item.tone === 'purple'
                    ? 'border-purple-400/45 bg-purple-500/15 text-purple-200'
                    : item.tone === 'cyan'
                      ? 'border-sky-400/45 bg-sky-500/15 text-sky-200'
                      : 'border-amber-400/45 bg-amber-500/15 text-amber-200';

            return (
              <li key={item.title} className="relative">
                <span
                  className={`absolute -left-[27px] top-5 h-3.5 w-3.5 rounded-full ring-4 sm:-left-[31px] ${dotClass}`}
                />
                <article className="part2-card part2-card-hover rounded-2xl p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-amber-300">{item.datePt}</span>
                      <span className="inline-flex items-center gap-1 rounded-md border border-sky-400/25 bg-sky-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-200">
                        <Clock className="h-2.5 w-2.5" />
                        VN: {item.dateVn}
                      </span>
                    </div>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wider ${badgeClass}`}>
                      {item.badge}
                    </span>
                  </div>

                  <h3 className="mt-2 text-base font-bold text-white sm:text-lg">{item.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300 sm:text-sm">
                    {item.summary}
                  </p>
                  <ul className="mt-3 space-y-1.5 text-xs text-slate-300">
                    {item.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400/80" />
                        <span className="leading-relaxed">{b}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

export function TransitionBeforeView() {
  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
          What&apos;s Happening Before Transition
        </span>
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          2. Những việc xảy ra trước chuyển giao &amp; Checklist
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Mọi tiến độ, nhân vật, vật phẩm, tiền tệ và dữ liệu tài khoản đều chuyển sang Smilegate. Các bước dưới đây giúp quá trình migrate diễn ra sạch sẽ, không mất quà.
        </p>
      </div>

      <div className="space-y-4">
        {BEFORE_TRANSITION_BLOCKS.map((block) => {
          const cardClass =
            block.tone === 'crimson'
              ? 'part2-card-crimson'
              : block.tone === 'cyan'
                ? 'part2-card-cyan'
                : 'part2-card border-amber-400/35';
          const badgeClass =
            block.tone === 'crimson'
              ? 'border-red-400/50 bg-red-500/20 text-red-100'
              : block.tone === 'cyan'
                ? 'border-sky-400/45 bg-sky-500/20 text-sky-200'
                : 'border-amber-400/45 bg-amber-500/20 text-amber-200';

          return (
            <article key={block.id} id={block.id} className={`${cardClass} part2-section rounded-2xl p-5`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="flex items-center gap-2 text-base font-bold text-white sm:text-lg">
                  {block.tone === 'crimson' && (
                    <AlertTriangle className="h-5 w-5 shrink-0 text-red-400" />
                  )}
                  <span>{block.title}</span>
                </h3>
                <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeClass}`}>
                  {block.badge}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-200 sm:text-sm">
                {block.summary}
              </p>
              <ul className="mt-3 space-y-2 text-xs text-slate-200 sm:text-[13px]">
                {block.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2">
                    <span
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                        block.tone === 'crimson'
                          ? 'bg-red-400'
                          : block.tone === 'cyan'
                            ? 'bg-sky-400'
                            : 'bg-amber-400'
                      }`}
                    />
                    <span className="leading-relaxed">{pt}</span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>

      <TransitionChecklistWidget />
    </div>
  );
}

export function TransitionMatrixView() {
  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
          What Changes • What Stays • What Won&apos;t Transfer
        </span>
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          3. Gì thay đổi, gì giữ nguyên &amp; gì KHÔNG được chuyển?
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Ngoại lệ duy nhất là người chơi chọn <strong>opt-out</strong> hoặc các hạng mục nằm trong danh sách <strong>What Won&apos;t Transfer</strong> bên dưới.
        </p>
      </div>

      {/* Changes vs Stays Same */}
      <div className="grid gap-4 md:grid-cols-2">
        <article className="part2-card rounded-2xl border-amber-400/35 p-5">
          <h3 className="flex items-center gap-2 text-base font-bold text-amber-200 sm:text-lg">
            <ArrowLeftRight className="h-5 w-5 text-amber-400" />
            <span>Những gì THAY ĐỔI</span>
          </h3>
          <ul className="mt-3 space-y-2 text-xs text-slate-200 sm:text-[13px]">
            {TRANSFER_MATRIX_DATA.whatChanges.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </article>

        <article className="part2-card-emerald rounded-2xl p-5">
          <h3 className="flex items-center gap-2 text-base font-bold text-emerald-200 sm:text-lg">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <span>Những gì GIỮ NGUYÊN</span>
          </h3>
          <ul className="mt-3 space-y-2 text-xs text-slate-200 sm:text-[13px]">
            {TRANSFER_MATRIX_DATA.whatStaysSame.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </article>
      </div>

      {/* Won't Transfer */}
      <article id="wont-transfer" className="part2-card-crimson part2-section rounded-2xl p-5">
        <h3 className="flex items-center gap-2 text-base font-bold text-red-200 sm:text-lg">
          <XCircle className="h-5 w-5 text-red-400" />
          <span>Danh sách KHÔNG được chuyển (What Won&apos;t Transfer)</span>
        </h3>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 text-xs text-red-50/95 sm:text-[13px]">
          {TRANSFER_MATRIX_DATA.wontTransfer.map((item) => (
            <li
              key={item}
              className="flex items-start gap-2 rounded-xl border border-red-400/20 bg-black/25 p-3"
            >
              <X className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span className="leading-relaxed">{item}</span>
            </li>
          ))}
        </ul>
      </article>

      {/* Will Transfer Details */}
      <article className="part2-card-cyan rounded-2xl p-5">
        <h3 className="flex items-center gap-2 text-base font-bold text-sky-200 sm:text-lg">
          <CheckCircle2 className="h-5 w-5 text-sky-400" />
          <span>Chi tiết dữ liệu phụ ĐƯỢC GIỮ LẠI</span>
        </h3>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 text-xs text-slate-200 sm:text-[13px]">
          {TRANSFER_MATRIX_DATA.willTransferDetails.map((item) => (
            <li
              key={item}
              className="flex items-start gap-2 rounded-xl border border-sky-400/20 bg-black/25 p-3"
            >
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
              <span className="leading-relaxed">{item}</span>
            </li>
          ))}
        </ul>
      </article>
    </div>
  );
}

export function TransitionOptOutPlatformView() {
  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-red-400/35 bg-red-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-red-300">
          Opt-Out • ToS • Steam &amp; STOVE
        </span>
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          4. Nhắc nhở Opt-Out, Hạn chấp nhận ToS &amp; Nền tảng STOVE
        </h2>
      </div>

      {/* Opt-Out Reminder + Reversal */}
      <div id="optout-guide" className="part2-section grid gap-4 lg:grid-cols-2">
        <article className="part2-card-crimson rounded-2xl p-5 space-y-3">
          <h3 className="flex items-center gap-2 text-base font-bold text-red-200 sm:text-lg">
            <ShieldAlert className="h-5 w-5 text-red-400" />
            <span>Hậu quả nếu bạn đã chọn Opt-Out</span>
          </h3>
          <ul className="space-y-2 text-xs text-red-50/95 sm:text-[13px]">
            {OPTOUT_PLATFORM_DATA.optOutConsequences.map((c) => (
              <li key={c} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-400" />
                <span className="leading-relaxed">{c}</span>
              </li>
            ))}
          </ul>
        </article>

        <article className="part2-card rounded-2xl border-amber-400/35 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h3 className="text-base font-bold text-amber-200 sm:text-lg">
              Cách hủy yêu cầu Opt-Out (trước 11/01/2027)
            </h3>
            <ol className="space-y-2.5 text-xs text-slate-200 sm:text-[13px]">
              {OPTOUT_PLATFORM_DATA.reversalSteps.map((step, idx) => (
                <li key={step} className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-amber-400/50 bg-amber-500/20 font-mono text-[11px] font-bold text-amber-200">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={AGS_HELP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400"
            >
              <span>Mở help.playlostark.com</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href={AGS_REFUND_POLICY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#121722] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-amber-400/40 hover:text-amber-200"
            >
              <span>Chính sách hoàn tiền Amazon</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </article>
      </div>

      {/* 12 + 12 = 24 Months ToS Acceptance Window */}
      <article className="part2-card rounded-2xl p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-white sm:text-lg">
            Thời hạn chấp nhận Smilegate Terms of Service (tối đa 24 tháng)
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Bạn không bắt buộc phải đăng nhập và nhấn đồng ý ngay trong ngày đầu tiên sau bảo trì.
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {OPTOUT_PLATFORM_DATA.tosTimeline.map((stage) => {
            const cls =
              stage.tone === 'emerald'
                ? 'border-emerald-400/40 bg-emerald-500/12'
                : stage.tone === 'crimson'
                  ? 'border-red-400/45 bg-red-500/12'
                  : 'border-amber-400/40 bg-amber-500/12';
            const textCls =
              stage.tone === 'emerald'
                ? 'text-emerald-300'
                : stage.tone === 'crimson'
                  ? 'text-red-300'
                  : 'text-amber-300';
            return (
              <div key={stage.phase} className={`rounded-2xl border p-4 ${cls}`}>
                <p className={`font-mono text-xs font-bold ${textCls}`}>{stage.phase}</p>
                <h4 className="mt-1 text-sm font-bold text-white">{stage.title}</h4>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{stage.desc}</p>
              </div>
            );
          })}
        </div>
      </article>

      {/* Steam vs STOVE */}
      <div id="steam-stove" className="part2-section grid gap-4 md:grid-cols-2">
        {OPTOUT_PLATFORM_DATA.platforms.map((plat) => (
          <article
            key={plat.title}
            className={`${plat.tone === 'cyan' ? 'part2-card-cyan' : 'part2-card border-amber-400/35'} rounded-2xl p-5`}
          >
            <h3 className={`text-base font-bold sm:text-lg ${plat.tone === 'cyan' ? 'text-sky-200' : 'text-amber-200'}`}>
              {plat.title}
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-slate-200 sm:text-[13px]">
              {plat.points.map((pt) => (
                <li key={pt} className="flex items-start gap-2">
                  <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${plat.tone === 'cyan' ? 'bg-sky-400' : 'bg-amber-400'}`} />
                  <span className="leading-relaxed">{pt}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      {/* What's Next */}
      <article className="part2-card rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-white sm:text-lg">
            Bước tiếp theo &amp; Bàn giao kênh chính thức (What&apos;s Next)
          </h3>
          <a
            href={SMILEGATE_TEASER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25"
          >
            <span>Website Teaser Smilegate</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
        <ul className="space-y-2 text-xs text-slate-300 sm:text-[13px]">
          {OPTOUT_PLATFORM_DATA.whatsNext.map((line) => (
            <li key={line} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
              <span className="leading-relaxed">{line}</span>
            </li>
          ))}
        </ul>
      </article>
    </div>
  );
}

export function TransitionFaqView() {
  const [category, setCategory] = useState<TransitionFaqCategory>('all');
  const [faqQuery, setFaqQuery] = useState<string>('');
  const [openIds, setOpenIds] = useState<string[]>(['faq-3', 'faq-4', 'faq-7', 'faq-13', 'faq-17']);

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    return TRANSITION_FAQ_ITEMS.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      const hay = `${item.question} ${item.answer} ${(item.bullets || []).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [category, faqQuery]);

  const toggleFaq = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
          <HelpCircle className="h-3 w-3" />
          Official FAQ • 34 Questions
        </span>
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          5. Toàn bộ FAQ chính thức (34 câu hỏi đáp)
        </h2>
      </div>

      {/* Filter & Search Bar */}
      <div className="part2-card space-y-3 rounded-2xl p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={faqQuery}
              onChange={(e) => setFaqQuery(e.target.value)}
              placeholder="Lọc câu hỏi: Auction House, refund, STOVE, ban, mail..."
              className="w-full rounded-xl border border-sky-500/25 bg-[#0d111a] py-2 pl-9 pr-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400/60 focus:outline-none sm:text-sm"
            />
            {faqQuery && (
              <button
                type="button"
                onClick={() => setFaqQuery('')}
                aria-label="Xóa từ khóa lọc FAQ"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="flex shrink-0 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setOpenIds(filteredFaqs.map((f) => f.id))}
              className="rounded-lg border border-white/15 bg-[#121722] px-2.5 py-2 text-slate-300 hover:border-sky-400/40 hover:text-sky-200"
            >
              Mở tất cả
            </button>
            <button
              type="button"
              onClick={() => setOpenIds([])}
              className="rounded-lg border border-white/15 bg-[#121722] px-2.5 py-2 text-slate-300 hover:border-white/30 hover:text-white"
            >
              Thu gọn
            </button>
          </div>
        </div>

        <div className="part2-no-scrollbar flex gap-1.5 overflow-x-auto">
          {TRANSITION_FAQ_CATEGORIES.map((cat) => {
            const active = cat.id === category;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                    : 'border-white/10 bg-[#121722] text-slate-300 hover:border-sky-400/35 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results */}
      <div className="space-y-2.5">
        {filteredFaqs.length === 0 ? (
          <div className="part2-card rounded-2xl p-6 text-center text-sm text-slate-400">
            Không có câu hỏi nào khớp với &ldquo;{faqQuery}&rdquo;.
          </div>
        ) : (
          filteredFaqs.map((item) => {
            const isOpen = openIds.includes(item.id);
            const num = item.id.replace('faq-', '');
            return (
              <div key={item.id} className="part2-card overflow-hidden rounded-2xl">
                <button
                  type="button"
                  onClick={() => toggleFaq(item.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-white/[0.02]"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="mt-0.5 shrink-0 font-mono text-xs font-bold text-sky-400">
                      Q{num}
                    </span>
                    <span className="text-sm font-bold text-white">{item.question}</span>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-sky-300 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-white/10 px-4 py-3.5 text-xs leading-relaxed text-slate-300 sm:text-[13px]">
                    <p>{item.answer}</p>
                    {item.bullets && item.bullets.length > 0 && (
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-200">
                        {item.bullets.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
