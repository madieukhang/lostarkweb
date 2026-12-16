import { useQueryClient } from '@tanstack/react-query';
import { ExternalLink, LogOut, Search, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useOutletContext } from 'react-router-dom';
import { toast } from 'sonner';
import BrandLogo from '@/components/BrandLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { adminFetch } from '../lib/http';
import { ADMIN_ROUTES } from '../registry';
import AdminCommandPalette from './AdminCommandPalette';

export default function AdminLayout() {
  const { manager } = useOutletContext() || {};
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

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

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      <header className="admin-glass sticky top-0 z-30 border-b border-white/10">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link to="/admin/raid-check" className="inline-flex items-center gap-2 transition hover:opacity-90">
              <BrandLogo iconClassName="h-7 w-7" />
            </Link>
            <Badge className="border-violet-500/30 bg-violet-500/15 text-violet-300">
              <ShieldCheck className="h-3 w-3" />
              <span>Admin</span>
            </Badge>

            <nav aria-label="Admin navigation" className="ml-2 hidden items-center gap-1 sm:flex">
              {ADMIN_ROUTES.map(({ path, label, Icon }) => (
                <NavLink
                  key={path}
                  to={`/admin/${path}`}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      isActive
                        ? 'bg-zinc-800 text-white ring-1 ring-violet-500/30'
                        : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'
                    }`
                  }
                >
                  {Icon && <Icon className="h-3.5 w-3.5 text-violet-400" />}
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Mở bảng tìm nhanh (Ctrl+K)"
              className="inline-flex h-8 items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/90 px-2.5 text-xs text-zinc-300 transition hover:border-violet-500/40 hover:text-white"
            >
              <Search className="h-3.5 w-3.5 text-violet-400" />
              <span className="hidden md:inline">Tìm nhanh</span>
              <kbd className="hidden rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 md:inline">
                Ctrl+K
              </kbd>
            </button>

            <Link
              to="/"
              aria-label="Public Search"
              title="Public Search"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/90 px-2.5 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-white"
            >
              <span className="hidden md:inline">Public Search</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>

            {manager && (
              <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/90 px-2.5 py-1 text-xs">
                {manager.avatarUrl ? (
                  <img
                    src={manager.avatarUrl}
                    alt={manager.displayName}
                    className="h-5 w-5 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-violet-600/30 text-[10px] font-semibold text-violet-200">
                    {String(manager.displayName || 'M').slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="max-w-[120px] truncate font-medium text-zinc-200">
                  {manager.displayName}
                </span>
              </div>
            )}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              disabled={loggingOut}
              className="h-8 gap-1.5 text-xs text-zinc-400 hover:text-white"
              title="Đăng xuất"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <Outlet />
      </main>

      <AdminCommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
