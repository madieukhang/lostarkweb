import { ArrowLeftRight, BarChart3, Plus, ScrollText, Search, Sparkles } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import BrandLogo from './BrandLogo';

export default function Navbar({ onOpenAddModal }) {
  const { pathname } = useLocation();
  const isSearchActive = pathname === '/' || pathname.startsWith('/c/');

  const pillLinkClass = (active, accent = 'violet') => {
    const activeTone =
      accent === 'gold'
        ? 'bg-amber-500/20 text-amber-200 shadow-sm ring-1 ring-amber-400/50'
        : accent === 'cyan'
          ? 'bg-sky-500/20 text-sky-200 shadow-sm ring-1 ring-sky-400/50'
          : accent === 'emerald'
            ? 'bg-emerald-500/20 text-emerald-200 shadow-sm ring-1 ring-emerald-400/50'
            : 'bg-zinc-800 text-white shadow-sm ring-1 ring-violet-500/40';

    return `inline-flex items-center gap-1 rounded-full px-1.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition sm:gap-1.5 sm:px-3 sm:text-sm ${
      active ? activeTone : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'
    }`;
  };

  return (
    <nav
      data-scroll-lock-fixed=""
      style={{ paddingRight: 'var(--scrollbar-comp, 0px)' }}
      className="public-glass fixed inset-x-0 top-0 z-20 border-b border-white/10"
    >
      <div className="mx-auto grid h-16 max-w-6xl grid-cols-[auto_1fr_auto] items-center gap-1.5 px-2.5 sm:gap-2 sm:px-6 md:grid-cols-[1fr_auto_1fr]">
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
          className="inline-flex justify-self-center items-center gap-0.5 rounded-full border border-white/10 bg-zinc-900/90 p-1 shadow-inner shadow-black/30 sm:gap-1"
        >
          <NavLink to="/" className={() => pillLinkClass(isSearchActive, 'violet')}>
            <Search
              className={`hidden h-3.5 w-3.5 shrink-0 sm:block ${
                isSearchActive ? 'text-violet-400' : 'text-zinc-400'
              }`}
            />
            <span>Search</span>
          </NavLink>
          <NavLink to="/stats" className={({ isActive }) => pillLinkClass(isActive, 'violet')}>
            {({ isActive }) => (
              <>
                <BarChart3
                  className={`hidden h-3.5 w-3.5 shrink-0 sm:block ${
                    isActive ? 'text-violet-400' : 'text-zinc-400'
                  }`}
                />
                <span>Stats</span>
              </>
            )}
          </NavLink>
          <NavLink to="/part2" className={({ isActive }) => pillLinkClass(isActive, 'gold')}>
            {({ isActive }) => (
              <>
                <Sparkles
                  className={`hidden h-3.5 w-3.5 shrink-0 sm:block ${
                    isActive ? 'text-amber-300' : 'text-amber-400/80'
                  }`}
                />
                <span>Part 2</span>
              </>
            )}
          </NavLink>
          <NavLink to="/transition" className={({ isActive }) => pillLinkClass(isActive, 'cyan')}>
            {({ isActive }) => (
              <>
                <ArrowLeftRight
                  className={`hidden h-3.5 w-3.5 shrink-0 sm:block ${
                    isActive ? 'text-sky-300' : 'text-sky-400/80'
                  }`}
                />
                <span>Transition</span>
              </>
            )}
          </NavLink>
          <NavLink to="/patch-notes" className={({ isActive }) => pillLinkClass(isActive, 'emerald')}>
            {({ isActive }) => (
              <>
                <ScrollText
                  className={`hidden h-3.5 w-3.5 shrink-0 sm:block ${
                    isActive ? 'text-emerald-300' : 'text-emerald-400/80'
                  }`}
                />
                <span className="sm:hidden">Notes</span>
                <span className="hidden sm:inline">Patch Notes</span>
              </>
            )}
          </NavLink>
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
