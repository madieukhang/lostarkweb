import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  ChevronDown,
  Plus,
  ScrollText,
  Search,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import BrandLogo from './BrandLogo';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';

const PART2_HUB_ITEMS = [
  {
    to: '/part2',
    label: 'Cẩm nang Part 2 & Gear Converter',
    shortActive: 'Part 2',
    desc: 'Tổng hợp LOA ON Winter 2026, Gear Converter 16 slot & Checklist',
    icon: Sparkles,
    accent: 'gold',
    iconClass: 'text-amber-300',
    activeBg: 'border-amber-400/45 bg-amber-500/15 text-amber-100',
    iconBox: 'bg-amber-500/15 border-amber-400/30',
  },
  {
    to: '/patch-notes',
    label: 'Full Patch Notes (KR 23/12)',
    shortActive: 'Patch Notes',
    desc: '45 mục Việt hóa & bảng lọc Class Balance 30 class (745 dòng)',
    icon: ScrollText,
    accent: 'emerald',
    iconClass: 'text-emerald-300',
    activeBg: 'border-emerald-400/45 bg-emerald-500/15 text-emerald-100',
    iconBox: 'bg-emerald-500/15 border-emerald-400/30',
  },
  {
    to: '/game-guide',
    label: 'Game Guide Part 2 (KR)',
    shortActive: 'Game Guide',
    desc: 'Toàn bộ 71 trang hướng dẫn chính thức Smilegate (9 danh mục)',
    icon: BookOpen,
    accent: 'indigo',
    badge: '71 mục',
    iconClass: 'text-indigo-300',
    activeBg: 'border-indigo-400/45 bg-indigo-500/15 text-indigo-100',
    iconBox: 'bg-indigo-500/15 border-indigo-400/30',
  },
  {
    to: '/transition',
    label: 'Transition (Amazon → Smilegate)',
    shortActive: 'Transition',
    desc: '5 mốc thời gian, checklist trước bảo trì, Opt-Out & 34 FAQ',
    icon: ArrowLeftRight,
    accent: 'cyan',
    iconClass: 'text-sky-300',
    activeBg: 'border-sky-400/45 bg-sky-500/15 text-sky-100',
    iconBox: 'bg-sky-500/15 border-sky-400/30',
  },
];

export default function Navbar({ onOpenAddModal }) {
  const { pathname } = useLocation();
  const [part2MenuOpen, setPart2MenuOpen] = useState(false);

  // Close dropdown on route change
  useEffect(() => {
    setPart2MenuOpen(false);
  }, [pathname]);

  const isSearchActive = pathname === '/' || pathname.startsWith('/c/');
  const activePart2Hub = PART2_HUB_ITEMS.find(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`),
  );

  const pillLinkClass = (active, accent = 'violet') => {
    const activeTone =
      accent === 'gold'
        ? 'bg-amber-500/20 text-amber-200 shadow-sm ring-1 ring-amber-400/50'
        : accent === 'cyan'
          ? 'bg-sky-500/20 text-sky-200 shadow-sm ring-1 ring-sky-400/50'
          : accent === 'emerald'
            ? 'bg-emerald-500/20 text-emerald-200 shadow-sm ring-1 ring-emerald-400/50'
            : accent === 'indigo'
              ? 'bg-indigo-500/20 text-indigo-200 shadow-sm ring-1 ring-indigo-400/50'
              : 'bg-zinc-800 text-white shadow-sm ring-1 ring-violet-500/40';

    return `inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition sm:px-3.5 sm:text-sm ${
      active ? activeTone : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'
    }`;
  };

  const ActivePart2Icon = activePart2Hub?.icon ?? Sparkles;

  return (
    <nav
      data-scroll-lock-fixed=""
      style={{ paddingRight: 'var(--scrollbar-comp, 0px)' }}
      className="public-glass fixed inset-x-0 top-0 z-20 border-b border-white/10"
    >
      <div className="mx-auto grid h-16 max-w-6xl grid-cols-[auto_1fr_auto] items-center gap-2 px-3 sm:px-6 md:grid-cols-[1fr_auto_1fr]">
        <NavLink
          to="/"
          aria-label="LA General Search"
          className="inline-flex justify-self-start items-center rounded-lg transition hover:opacity-90"
        >
          <span className="md:hidden">
            <BrandLogo showText={false} />
          </span>
          <span className="hidden md:inline-flex">
            <BrandLogo />
          </span>
        </NavLink>

        <div
          role="navigation"
          aria-label="Primary navigation"
          className="inline-flex justify-self-center items-center gap-1 rounded-full border border-white/10 bg-zinc-900/90 p-1 shadow-inner shadow-black/30"
        >
          <NavLink to="/" className={() => pillLinkClass(isSearchActive, 'violet')}>
            <Search
              className={`h-3.5 w-3.5 shrink-0 ${
                isSearchActive ? 'text-violet-400' : 'text-zinc-400'
              }`}
            />
            <span>Search</span>
          </NavLink>

          <NavLink to="/stats" className={({ isActive }) => pillLinkClass(isActive, 'violet')}>
            {({ isActive }) => (
              <>
                <BarChart3
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isActive ? 'text-violet-400' : 'text-zinc-400'
                  }`}
                />
                <span>Stats</span>
              </>
            )}
          </NavLink>

          <Popover open={part2MenuOpen} onOpenChange={setPart2MenuOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-expanded={part2MenuOpen}
                aria-label="Mở menu chuyên mục Part 2"
                className={pillLinkClass(
                  Boolean(activePart2Hub) || part2MenuOpen,
                  activePart2Hub?.accent ?? 'gold',
                )}
              >
                <ActivePart2Icon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    activePart2Hub ? activePart2Hub.iconClass : 'text-amber-400/90'
                  }`}
                />
                <span>{activePart2Hub ? activePart2Hub.shortActive : 'Part 2'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 opacity-80 transition-transform duration-150 ${
                    part2MenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </PopoverTrigger>

            <PopoverContent
              align="center"
              sideOffset={10}
              className="w-[min(92vw,340px)] rounded-2xl border border-white/15 bg-[#0e121b]/95 p-2 shadow-2xl backdrop-blur-xl"
            >
              <div className="mb-1.5 flex items-center justify-between px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                <span>Trung tâm Lost Ark Part 2</span>
                <span className="font-mono text-amber-300/80">4 chuyên mục</span>
              </div>

              <div className="space-y-1">
                {PART2_HUB_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.to || pathname.startsWith(`${item.to}/`);
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setPart2MenuOpen(false)}
                      className={`flex items-start gap-2.5 rounded-xl border p-2.5 transition ${
                        isActive
                          ? item.activeBg
                          : 'border-transparent text-zinc-200 hover:border-white/10 hover:bg-white/[0.05]'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${item.iconBox}`}
                      >
                        <Icon className={`h-4 w-4 ${item.iconClass}`} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-white">
                            {item.label}
                          </span>
                          {item.badge && (
                            <span className="shrink-0 rounded-full border border-indigo-400/40 bg-indigo-500/20 px-1.5 py-0.5 text-[9px] font-bold text-indigo-200">
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug text-zinc-400">
                          {item.desc}
                        </p>
                      </div>
                    </NavLink>
                  );
                })}
              </div>
            </PopoverContent>
          </Popover>
        </div>

        <button
          type="button"
          onClick={() => onOpenAddModal?.()}
          className="inline-flex justify-self-end items-center gap-1.5 rounded-xl bg-violet-600 px-2.5 py-2 text-xs font-medium text-white shadow-lg shadow-violet-600/20 transition hover:bg-violet-500 sm:px-3.5 sm:text-sm"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span className="hidden md:inline">Add to List</span>
          <span className="sr-only">Add to List</span>
        </button>
      </div>
    </nav>
  );
}
