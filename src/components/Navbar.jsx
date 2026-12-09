import { BarChart3, Plus, Search } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import BrandLogo from './BrandLogo';

export default function Navbar({ onOpenAddModal }) {
  const { pathname } = useLocation();
  const isSearchActive = pathname === '/' || pathname.startsWith('/c/');

  const pillLinkClass = (active) =>
    `inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition sm:px-3.5 sm:text-sm ${
      active
        ? 'bg-zinc-800 text-white shadow-sm ring-1 ring-violet-500/30'
        : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'
    }`;

  return (
    <nav
      data-scroll-lock-fixed=""
      style={{ paddingRight: 'var(--scrollbar-comp, 0px)' }}
      className="fixed inset-x-0 top-0 z-20 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur"
    >
      <div className="mx-auto grid h-16 max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 sm:px-6">
        <NavLink
          to="/"
          aria-label="LA General Search"
          className="inline-flex justify-self-start items-center rounded-lg transition hover:opacity-90"
        >
          <BrandLogo />
        </NavLink>

        <div
          role="navigation"
          aria-label="Primary navigation"
          className="inline-flex justify-self-center items-center gap-1 rounded-xl border border-zinc-800/90 bg-zinc-900/90 p-1 shadow-inner shadow-black/30"
        >
          <NavLink to="/" className={() => pillLinkClass(isSearchActive)}>
            <Search
              className={`h-3.5 w-3.5 shrink-0 ${
                isSearchActive ? 'text-violet-400' : 'text-zinc-400'
              }`}
            />
            <span>Search</span>
          </NavLink>
          <NavLink to="/stats" className={({ isActive }) => pillLinkClass(isActive)}>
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
        </div>

        <button
          type="button"
          onClick={() => onOpenAddModal?.()}
          className="inline-flex justify-self-end items-center gap-1.5 rounded-xl bg-violet-600 px-3 py-2 text-xs font-medium text-white shadow-lg shadow-violet-600/20 transition hover:bg-violet-500 sm:px-3.5 sm:text-sm"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">Add to List</span>
          <span className="sm:hidden">Add</span>
        </button>
      </div>
    </nav>
  );
}
