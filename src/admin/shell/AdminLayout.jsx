import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronsUpDown,
  ExternalLink,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useOutletContext,
} from 'react-router-dom';
import { toast } from 'sonner';
import BrandLogo from '@/components/BrandLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { lockBodyScroll } from '@/lib/scrollLock';
import { LocalSyncRuntimeProvider } from '../features/local-sync/LocalSyncRuntimeContext';
import { fetchRaidCheckOverview } from '../features/raid-check/api';
import { RAID_CHECK_QUERY_KEY } from '../features/raid-check/queries';
import { fetchSyncHealthOverview } from '../features/sync-health/api';
import { SYNC_HEALTH_QUERY_KEY } from '../features/sync-health/queries';
import { adminFetch } from '../lib/http';
import { useAdminPreferences } from '../lib/preferences';
import { ADMIN_ROUTES } from '../registry';
import AdminCommandPalette from './AdminCommandPalette';
import LocalSyncTopbarIndicator from './LocalSyncTopbarIndicator';
import PersonalRaidDrawer from './PersonalRaidDrawer';
import PersonalRaidWidget from './PersonalRaidWidget';
import { computePersonalRaidSummary, findManagerMember } from './personalRaidSummary';

const SIDEBAR_COLLAPSED_KEY = 'la_admin_sidebar_collapsed_v1';

const SCALE_OPTIONS = [
  { id: 'compact', label: 'Gọn' },
  { id: 'medium', label: 'Vừa' },
  { id: 'large', label: 'Lớn' },
];

const THEME_OPTIONS = [
  { id: 'graphite', label: 'Tối', Icon: Moon },
  { id: 'light', label: 'Sáng', Icon: Sun },
];

function loadSidebarCollapsed() {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

function saveSidebarCollapsed(collapsed) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? '1' : '0');
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

function ManagerAvatar({ manager, className = 'h-7 w-7 text-[11px]' }) {
  if (manager?.avatarUrl) {
    return (
      <img
        src={manager.avatarUrl}
        alt={manager.displayName}
        className={`${className} shrink-0 rounded-full border border-zinc-700 object-cover`}
      />
    );
  }
  return (
    <span
      className={`${className} flex shrink-0 items-center justify-center rounded-full border border-violet-500/40 bg-violet-600/25 font-semibold text-violet-200`}
    >
      {String(manager?.displayName || 'M').slice(0, 1).toUpperCase()}
    </span>
  );
}

function ManagerMenuContent({
  manager,
  onOpenSearch,
  onLogout,
  loggingOut,
  onClose,
  theme,
  onChangeTheme,
  scale,
  onChangeScale,
}) {
  return (
    <div className="space-y-1">
      {manager && (
        <div className="flex items-center gap-2.5 rounded-lg px-2 py-2">
          <ManagerAvatar manager={manager} className="h-8 w-8 text-xs" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">{manager.displayName}</p>
            {manager.username && (
              <p className="truncate font-mono text-[10px] text-zinc-500">@{manager.username}</p>
            )}
            <span className="mt-1 inline-flex items-center rounded border border-violet-500/30 bg-violet-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-violet-300">
              Raid Manager
            </span>
          </div>
        </div>
      )}

      <div className="h-px bg-zinc-800/90" />

      {/* Display preferences (theme + font scale) for desktop/mobile access */}
      <div className="space-y-2 px-2 py-1.5">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          Hiển thị
        </p>
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-zinc-800 bg-zinc-950/70 p-0.5">
          {THEME_OPTIONS.map(({ id, label, Icon }) => {
            const active = theme === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTheme?.(id)}
                className={`inline-flex h-7 items-center justify-center gap-1.5 rounded-md text-xs font-medium transition ${
                  active
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-lg border border-zinc-800 bg-zinc-950/70 p-0.5">
          {SCALE_OPTIONS.map((opt) => {
            const active = scale === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeScale?.(opt.id)}
                className={`inline-flex h-7 items-center justify-center rounded-md text-xs font-medium transition ${
                  active
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="h-px bg-zinc-800/90" />

      <button
        type="button"
        onClick={() => {
          onClose?.();
          onOpenSearch();
        }}
        className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-300 transition hover:bg-zinc-800/80 hover:text-white"
      >
        <span className="flex items-center gap-2">
          <Search className="h-3.5 w-3.5 text-violet-400" />
          <span>Tìm nhanh</span>
        </span>
        <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1 py-0.5 font-mono text-[9px] text-zinc-400">
          Ctrl+K
        </kbd>
      </button>

      <Link
        to="/"
        onClick={() => onClose?.()}
        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-zinc-300 transition hover:bg-zinc-800/80 hover:text-white"
      >
        <ExternalLink className="h-3.5 w-3.5 text-zinc-400" />
        <span>Public Search</span>
      </Link>

      <div className="h-px bg-zinc-800/90" />

      <button
        type="button"
        onClick={() => {
          onClose?.();
          onLogout();
        }}
        disabled={loggingOut}
        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-red-300 transition hover:bg-red-500/15 hover:text-red-200 disabled:opacity-50"
      >
        <LogOut className="h-3.5 w-3.5" />
        <span>{loggingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}</span>
      </button>
    </div>
  );
}

export default function AdminLayout() {
  const { manager } = useOutletContext() || {};
  const { theme, setTheme, toggleTheme, scale, setScale } = useAdminPreferences();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [loggingOut, setLoggingOut] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [personalDrawerOpen, setPersonalDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => loadSidebarCollapsed());
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [desktopPopoverOpen, setDesktopPopoverOpen] = useState(false);
  const [mobilePopoverOpen, setMobilePopoverOpen] = useState(false);

  // Pre-warm Sync Health summary so the sidebar critical badge is accurate on initial admin load
  const { data: syncHealthCache } = useQuery({
    queryKey: SYNC_HEALTH_QUERY_KEY,
    queryFn: ({ signal }) => fetchSyncHealthOverview(signal),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
  const criticalSyncCount = Number(syncHealthCache?.data?.summary?.criticalMembers) || 0;

  // Share Raid Check overview cache for the global personal raid sidebar widget & drawer
  const {
    data: raidCheckCache,
    isLoading: raidCheckLoading,
    isFetching: raidCheckFetching,
    refetch: refetchRaidCheck,
  } = useQuery({
    queryKey: RAID_CHECK_QUERY_KEY,
    queryFn: ({ signal }) => fetchRaidCheckOverview(signal),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const personalMember = useMemo(
    () => findManagerMember(raidCheckCache?.data?.members, manager),
    [raidCheckCache?.data?.members, manager],
  );
  const personalSummary = useMemo(
    () => computePersonalRaidSummary(personalMember),
    [personalMember],
  );

  const getBadgeCount = (routePath) => (routePath === 'sync-health' ? criticalSyncCount : 0);

  const activeRoute =
    ADMIN_ROUTES.find((route) => location.pathname.startsWith(`/admin/${route.path}`)) ||
    ADMIN_ROUTES[0];
  const ActiveRouteIcon = activeRoute?.Icon;

  const initialTitleRef = useRef(
    typeof document !== 'undefined'
      ? document.title
      : 'LA General — Tra cứu & Check Lobby Lost Ark',
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = activeRoute?.label ? `${activeRoute.label} · LA Admin` : 'LA Admin';
  }, [activeRoute?.label]);

  useEffect(
    () => () => {
      if (typeof document !== 'undefined') {
        document.title = initialTitleRef.current;
      }
    },
    [],
  );

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      saveSidebarCollapsed(next);
      return next;
    });
  };

  useEffect(() => {
    const isEditableTarget = (target) => {
      if (!target || typeof target !== 'object') return false;
      const tag = String(target.tagName || '').toUpperCase();
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target.isContentEditable);
    };
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPersonalDrawerOpen(false);
        setCmdOpen((prev) => !prev);
      } else if (
        e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        e.key.toLowerCase() === 'm' &&
        !isEditableTarget(e.target)
      ) {
        e.preventDefault();
        setCmdOpen(false);
        setMobileNavOpen(false);
        setPersonalDrawerOpen((prev) => !prev);
      } else if (e.key === 'Escape' && mobileNavOpen) {
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileNavOpen]);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    return lockBodyScroll();
  }, [mobileNavOpen]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await adminFetch('/api/auth/discord/logout', { method: 'POST' });
      queryClient.removeQueries({ queryKey: ['admin'] });
      navigate('/admin/login', { replace: true });
    } catch (err) {
      toast.error(err?.message || 'Đăng xuất thất bại.');
      setLoggingOut(false);
    }
  };

  const managerDiscordId = manager?.sub || manager?.discordId || '';

  return (
    <LocalSyncRuntimeProvider managerDiscordId={managerDiscordId}>
      <div className="flex min-h-screen bg-[#09090b] text-zinc-100">
      {/* Desktop Collapsible Sidebar / Icon Rail (NO overflow-hidden on root flex!) */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-white/10 bg-[#0b0b0f]/95 transition-[width] duration-200 ease-out md:flex ${
          sidebarCollapsed ? 'w-[56px]' : 'w-56'
        }`}
      >
        {/* Sidebar Header */}
        <div
          className={`flex h-14 shrink-0 items-center border-b border-white/10 ${
            sidebarCollapsed ? 'justify-center px-1.5' : 'justify-between gap-2 px-3'
          }`}
        >
          {sidebarCollapsed ? (
            <Link
              to="/admin/raid-check"
              title="LA General Admin"
              aria-label="LA General Admin"
              className="flex h-8 w-8 items-center justify-center rounded-lg transition hover:bg-zinc-800/60"
            >
              <BrandLogo showText={false} iconClassName="h-6 w-6" />
            </Link>
          ) : (
            <>
              <div className="flex min-w-0 items-center gap-2">
                <Link
                  to="/admin/raid-check"
                  className="inline-flex min-w-0 items-center gap-2 transition hover:opacity-90"
                >
                  <BrandLogo showText iconClassName="h-6 w-6" />
                </Link>
                <span className="shrink-0 rounded border border-violet-500/30 bg-violet-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-violet-300">
                  Admin
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={toggleSidebar}
                aria-label="Thu gọn sidebar"
                title="Thu gọn sidebar"
                className="h-7 w-7 shrink-0 p-0 text-zinc-400 hover:bg-zinc-800/80 hover:text-white"
              >
                <PanelLeftClose className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="Admin sidebar navigation"
          className={`flex-1 space-y-1 overflow-y-auto py-3 ${sidebarCollapsed ? 'px-1.5' : 'px-2.5'}`}
        >
          {sidebarCollapsed && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={toggleSidebar}
                  aria-label="Mở sidebar"
                  className="mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-800/70 hover:text-white"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Mở sidebar</TooltipContent>
            </Tooltip>
          )}

          {ADMIN_ROUTES.map((route, idx) => {
            const { path, label, Icon, group } = route;
            const prevGroup = idx > 0 ? ADMIN_ROUTES[idx - 1].group : null;
            const showDivider = group && group !== prevGroup;
            const groupTitle = group === 'loalogs' ? 'LoaLogs Bot' : 'Raid Manage';
            const badgeCount = getBadgeCount(path);
            const navElement = (
              <NavLink
                key={path}
                to={`/admin/${path}`}
                aria-label={badgeCount > 0 ? `${label} (${badgeCount} lỗi)` : label}
                className={({ isActive }) =>
                  sidebarCollapsed
                    ? `relative mx-auto flex h-9 w-9 items-center justify-center rounded-lg transition ${
                        isActive
                          ? 'bg-zinc-800/95 text-white ring-1 ring-violet-500/35'
                          : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-100'
                      }`
                    : `flex h-9 items-center justify-between gap-2 rounded-lg px-2.5 text-xs font-medium transition ${
                        isActive
                          ? 'bg-zinc-800/95 text-white ring-1 ring-violet-500/35'
                          : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-100'
                      }`
                }
              >
                {({ isActive }) =>
                  sidebarCollapsed ? (
                    <>
                      {Icon && (
                        <Icon
                          className={`h-4 w-4 ${isActive ? 'text-violet-300' : 'text-zinc-400'}`}
                        />
                      )}
                      {badgeCount > 0 && (
                        <span
                          aria-hidden="true"
                          className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-red-400 ring-2 ring-[#0b0b0f]"
                        />
                      )}
                    </>
                  ) : (
                    <>
                      <span className="flex min-w-0 items-center gap-2.5">
                        {Icon && (
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive ? 'text-violet-400' : 'text-zinc-400'
                            }`}
                          />
                        )}
                        <span className="truncate">{label}</span>
                      </span>
                      {badgeCount > 0 && (
                        <span className="inline-flex min-h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full border border-red-500/35 bg-red-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none tabular-nums text-red-200">
                          {badgeCount > 99 ? '99+' : badgeCount}
                        </span>
                      )}
                    </>
                  )
                }
              </NavLink>
            );

            const divider = showDivider ? (
              sidebarCollapsed ? (
                idx > 0 ? <div className="mx-1.5 my-2 h-px bg-zinc-800/80" /> : null
              ) : (
                <p
                  className={`px-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 ${
                    idx > 0 ? 'mt-3 border-t border-zinc-800/70 pt-3' : 'pb-1'
                  }`}
                >
                  {groupTitle}
                </p>
              )
            ) : null;

            if (!sidebarCollapsed) {
              return (
                <div key={path} className="space-y-1">
                  {divider}
                  {navElement}
                </div>
              );
            }

            return (
              <div key={path}>
                {divider}
                <Tooltip>
                  <TooltipTrigger asChild>{navElement}</TooltipTrigger>
                  <TooltipContent side="right">
                    {badgeCount > 0 ? `${label} · ${badgeCount} lỗi` : label}
                  </TooltipContent>
                </Tooltip>
              </div>
            );
          })}
        </nav>

        {/* Sidebar Personal Raid Mini-Widget (Option C) */}
        <div className={`shrink-0 ${sidebarCollapsed ? 'px-1.5 pb-2' : 'px-2.5 pb-2.5'}`}>
          <PersonalRaidWidget
            summary={personalSummary}
            isLoading={raidCheckLoading && !raidCheckCache}
            collapsed={sidebarCollapsed}
            onOpen={() => setPersonalDrawerOpen(true)}
          />
        </div>

        {/* Sidebar Footer */}
        <div
          className={`shrink-0 space-y-1.5 border-t border-white/10 ${
            sidebarCollapsed ? 'p-1.5' : 'p-2.5'
          }`}
        >
          {sidebarCollapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  to="/"
                  aria-label="Public Search"
                  className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-800/70 hover:text-white"
                >
                  <ExternalLink className="h-4 w-4" />
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right">Public Search</TooltipContent>
            </Tooltip>
          ) : (
            <Link
              to="/"
              className="flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-xs text-zinc-400 transition hover:bg-zinc-800/60 hover:text-zinc-100"
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Public Search</span>
            </Link>
          )}

          {/* Manager Avatar Popover */}
          <Popover open={desktopPopoverOpen} onOpenChange={setDesktopPopoverOpen}>
            <PopoverTrigger asChild>
              {sidebarCollapsed ? (
                <button
                  type="button"
                  aria-label="Tài khoản Manager"
                  title={manager?.displayName || 'Manager'}
                  className="mx-auto flex h-8 w-8 items-center justify-center rounded-full transition hover:ring-2 hover:ring-violet-500/40"
                >
                  <ManagerAvatar manager={manager} className="h-7 w-7 text-[10px]" />
                </button>
              ) : (
                <button
                  type="button"
                  className="flex w-full items-center gap-2.5 rounded-lg border border-zinc-800/90 bg-zinc-900/70 px-2 py-1.5 text-left transition hover:border-zinc-700 hover:bg-zinc-800/70"
                >
                  <ManagerAvatar manager={manager} className="h-7 w-7 text-[11px]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-zinc-100">
                      {manager?.displayName || 'Manager'}
                    </p>
                    <p className="truncate text-[10px] text-zinc-500">Raid Manager</p>
                  </div>
                  <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                </button>
              )}
            </PopoverTrigger>
            <PopoverContent
              side={sidebarCollapsed ? 'right' : 'top'}
              align="end"
              sideOffset={8}
              className="w-56 p-1.5"
            >
              <ManagerMenuContent
                manager={manager}
                onOpenSearch={() => setCmdOpen(true)}
                onLogout={handleLogout}
                loggingOut={loggingOut}
                onClose={() => setDesktopPopoverOpen(false)}
                theme={theme}
                onChangeTheme={setTheme}
                scale={scale}
                onChangeScale={setScale}
              />
            </PopoverContent>
          </Popover>
        </div>
      </aside>

      {/* Right Content Column (NO overflow-hidden so child sticky top-14 works!) */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="admin-glass sticky top-0 z-30 h-14 shrink-0 border-b border-white/10">
          <div className="mx-auto flex h-full max-w-[1760px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Mở menu điều hướng"
                className="h-8 w-8 p-0 text-zinc-300 hover:bg-zinc-800 hover:text-white md:hidden"
              >
                <Menu className="h-4 w-4" />
              </Button>

              <Link to="/admin/raid-check" className="shrink-0 md:hidden">
                <BrandLogo showText={false} iconClassName="h-6 w-6" />
              </Link>

              <div className="flex min-w-0 items-center gap-2">
                {ActiveRouteIcon && (
                  <ActiveRouteIcon className="hidden h-4 w-4 shrink-0 text-violet-400 md:block" />
                )}
                <span className="hidden text-xs text-zinc-500 md:inline">Admin</span>
                <span className="hidden text-xs text-zinc-700 md:inline">/</span>
                <span className="truncate text-sm font-semibold text-white">
                  {activeRoute?.label || 'Dashboard'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <LocalSyncTopbarIndicator />

              {/* Font Scale Segmented Control (Desktop) */}
              <div
                role="radiogroup"
                aria-label="Chọn cỡ chữ"
                className="hidden h-8 items-center rounded-lg border border-zinc-800 bg-zinc-900/90 p-0.5 lg:inline-flex"
              >
                {SCALE_OPTIONS.map((opt) => {
                  const checked = scale === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={checked}
                      onClick={() => setScale(opt.id)}
                      className={`h-full rounded-md px-2 text-xs font-medium transition ${
                        checked
                          ? 'bg-violet-600 text-white shadow-sm'
                          : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* Theme Toggle (Graphite Dark / Clean Light) */}
              <button
                type="button"
                onClick={toggleTheme}
                title={theme === 'light' ? 'Chuyển sang giao diện Tối' : 'Chuyển sang giao diện Sáng'}
                aria-label={theme === 'light' ? 'Chuyển sang giao diện Tối' : 'Chuyển sang giao diện Sáng'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/90 text-zinc-300 transition hover:border-violet-500/40 hover:text-white"
              >
                {theme === 'light' ? (
                  <Moon className="h-3.5 w-3.5 text-violet-400" />
                ) : (
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                aria-label="Mở bảng tìm nhanh (Ctrl+K)"
                className="inline-flex h-8 items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/90 px-2.5 text-xs text-zinc-300 transition hover:border-violet-500/40 hover:text-white"
              >
                <Search className="h-3.5 w-3.5 text-violet-400" />
                <span className="hidden sm:inline">Tìm nhanh</span>
                <kbd className="hidden rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline">
                  Ctrl+K
                </kbd>
              </button>

              {/* Mobile Avatar Popover */}
              <div className="md:hidden">
                <Popover open={mobilePopoverOpen} onOpenChange={setMobilePopoverOpen}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      aria-label="Tài khoản Manager"
                      className="flex h-8 w-8 items-center justify-center rounded-full transition hover:ring-2 hover:ring-violet-500/40"
                    >
                      <ManagerAvatar manager={manager} className="h-7 w-7 text-[10px]" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="end" sideOffset={8} className="w-56 p-1.5">
                    <ManagerMenuContent
                      manager={manager}
                      onOpenSearch={() => setCmdOpen(true)}
                      onLogout={handleLogout}
                      loggingOut={loggingOut}
                      onClose={() => setMobilePopoverOpen(false)}
                      theme={theme}
                      onChangeTheme={setTheme}
                      scale={scale}
                      onChangeScale={setScale}
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1760px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet context={{ manager }} />
        </main>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu quản trị"
        >
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-64 max-w-[82vw] flex-col border-r border-white/10 bg-[#0b0b0f] text-zinc-100 shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
              <div className="flex items-center gap-2">
                <BrandLogo showText iconClassName="h-6 w-6" />
                <Badge className="border-violet-500/30 bg-violet-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-violet-300">
                  Admin
                </Badge>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Đóng menu"
                className="h-7 w-7 p-0 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <nav aria-label="Mobile admin navigation" className="flex-1 space-y-1 overflow-y-auto p-3">
              {ADMIN_ROUTES.map(({ path, label, Icon, group }, idx) => {
                const prevGroup = idx > 0 ? ADMIN_ROUTES[idx - 1].group : null;
                const showDivider = group && group !== prevGroup;
                const groupTitle = group === 'loalogs' ? 'LoaLogs Bot' : 'Raid Manage';
                const badgeCount = getBadgeCount(path);
                return (
                  <div key={path} className="space-y-1">
                    {showDivider && (
                      <p
                        className={`px-3 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 ${
                          idx > 0 ? 'mt-3 border-t border-zinc-800/70 pt-3' : 'pb-1'
                        }`}
                      >
                        {groupTitle}
                      </p>
                    )}
                    <NavLink
                      to={`/admin/${path}`}
                      onClick={() => setMobileNavOpen(false)}
                      className={({ isActive }) =>
                        `flex h-10 items-center justify-between gap-2 rounded-lg px-3 text-sm font-medium transition ${
                          isActive
                            ? 'bg-zinc-800 text-white ring-1 ring-violet-500/35'
                            : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-white'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span className="flex min-w-0 items-center gap-2.5">
                            {Icon && (
                              <Icon
                                className={`h-4 w-4 shrink-0 ${
                                  isActive ? 'text-violet-400' : 'text-zinc-400'
                                }`}
                              />
                            )}
                            <span className="truncate">{label}</span>
                          </span>
                          {badgeCount > 0 && (
                            <span className="inline-flex min-h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full border border-red-500/35 bg-red-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none tabular-nums text-red-200">
                              {badgeCount > 99 ? '99+' : badgeCount}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </div>
                );
              })}
            </nav>

            <div className="space-y-2 border-t border-white/10 p-3">
              <PersonalRaidWidget
                summary={personalSummary}
                isLoading={raidCheckLoading && !raidCheckCache}
                onOpen={() => {
                  setMobileNavOpen(false);
                  setPersonalDrawerOpen(true);
                }}
              />

              <Link
                to="/"
                onClick={() => setMobileNavOpen(false)}
                className="flex h-9 items-center gap-2.5 rounded-lg px-3 text-xs text-zinc-300 transition hover:bg-zinc-800/70 hover:text-white"
              >
                <ExternalLink className="h-3.5 w-3.5 text-zinc-400" />
                <span>Public Search</span>
              </Link>

              {manager && (
                <div className="flex items-center gap-2.5 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-2">
                  <ManagerAvatar manager={manager} className="h-7 w-7 text-[10px]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-white">{manager.displayName}</p>
                    <p className="truncate text-[10px] text-zinc-500">Raid Manager</p>
                  </div>
                </div>
              )}

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setMobileNavOpen(false);
                  handleLogout();
                }}
                disabled={loggingOut}
                className="h-9 w-full justify-start gap-2 px-3 text-xs text-red-300 hover:bg-red-500/15 hover:text-red-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{loggingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}</span>
              </Button>
            </div>
          </aside>
        </div>
      )}

      <AdminCommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
      <PersonalRaidDrawer
        open={personalDrawerOpen}
        member={personalMember}
        summary={personalSummary}
        manager={manager}
        resetKey={raidCheckCache?.meta?.resetKey || ''}
        isLoading={raidCheckLoading && !raidCheckCache}
        isFetching={raidCheckFetching}
        onRefresh={() => refetchRaidCheck()}
        onClose={() => setPersonalDrawerOpen(false)}
      />
      </div>
    </LocalSyncRuntimeProvider>
  );
}
