import { useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  Coins,
  Compass,
  ExternalLink,
  HardDrive,
  HeartPulse,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Swords,
  User,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { lockBodyScroll } from '@/lib/scrollLock';
import { AUTO_LIST_QUERY_KEY } from '../features/auto-list/queries';
import { GOLD_OVERVIEW_QUERY_KEY } from '../features/gold/queries';
import { LIST_MANAGER_QUERY_KEY } from '../features/list-manager/queries';
import { LOALOGS_HEALTH_QUERY_KEY } from '../features/loalogs-health/queries';
import { RAID_CHECK_QUERY_KEY } from '../features/raid-check/queries';
import { SYNC_HEALTH_QUERY_KEY } from '../features/sync-health/queries';
import { ADMIN_ROUTES } from '../registry';

const GROUP_ORDER = ['Điều hướng', 'Hành động nhanh', 'Raid', 'Member'];

export default function AdminCommandPalette({ open, onClose }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const previousFocusRef = useRef(null);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const cachedOverview = open ? queryClient.getQueryData(RAID_CHECK_QUERY_KEY) : undefined;
  const members = cachedOverview?.data?.members || [];
  const raidOptions = cachedOverview?.data?.raidOptions || [];

  const allItems = useMemo(() => {
    const items = [];

    for (const route of ADMIN_ROUTES) {
      items.push({
        id: `route-${route.path}`,
        group: 'Điều hướng',
        label: route.label,
        hint: `/admin/${route.path}`,
        keywords: `${route.label} ${route.path}`,
        Icon: route.Icon || Compass,
        run: () => navigate(`/admin/${route.path}`),
      });
    }

    items.push({
      id: 'route-public',
      group: 'Điều hướng',
      label: 'Public Search',
      hint: '/',
      keywords: 'public search trang chu cong dong',
      Icon: ExternalLink,
      run: () => navigate('/'),
    });

    items.push(
      {
        id: 'action-pending',
        group: 'Hành động nhanh',
        label: 'Lọc Raid chưa xong',
        hint: 'Status: pending',
        keywords: 'loc pending chua xong raid',
        Icon: Clock,
        run: () => navigate('/admin/raid-check?status=pending'),
      },
      {
        id: 'action-done',
        group: 'Hành động nhanh',
        label: 'Lọc Raid đã xong',
        hint: 'Status: done',
        keywords: 'loc done da xong raid',
        Icon: CheckCircle2,
        run: () => navigate('/admin/raid-check?status=done'),
      },
      {
        id: 'action-reset',
        group: 'Hành động nhanh',
        label: 'Đặt lại bộ lọc Raid Check',
        hint: 'Reset filters',
        keywords: 'reset dat lai bo loc xoa filter',
        Icon: RotateCcw,
        run: () => navigate('/admin/raid-check'),
      },
      {
        id: 'action-refresh',
        group: 'Hành động nhanh',
        label: 'Làm mới dữ liệu Raid Check',
        hint: 'Invalidate cache',
        keywords: 'refresh lam moi sync reload',
        Icon: RefreshCw,
        run: () => {
          queryClient.invalidateQueries({ queryKey: RAID_CHECK_QUERY_KEY });
          toast.success('Đang làm mới dữ liệu Raid Check...');
        },
      },
      {
        id: 'action-sync-health-critical',
        group: 'Hành động nhanh',
        label: 'Lọc Sync Health lỗi / Public Log tắt',
        hint: 'Filter: critical',
        keywords: 'sync health loi error public log tat private',
        Icon: ShieldAlert,
        run: () => navigate('/admin/sync-health?filter=critical'),
      },
      {
        id: 'action-sync-health-refresh',
        group: 'Hành động nhanh',
        label: 'Làm mới dữ liệu Sync Health',
        hint: 'Invalidate cache',
        keywords: 'refresh lam moi sync health reload',
        Icon: RefreshCw,
        run: () => {
          queryClient.invalidateQueries({ queryKey: SYNC_HEALTH_QUERY_KEY });
          toast.success('Đang làm mới dữ liệu Sync Health...');
        },
      },
      {
        id: 'action-gold-anomalies',
        group: 'Hành động nhanh',
        label: 'Lọc cảnh báo cấu hình Gold',
        hint: 'Gold: anomalies',
        keywords: 'gold canh bao earner slot bound anomaly',
        Icon: Coins,
        run: () => navigate('/admin/gold?filter=anomalies'),
      },
      {
        id: 'action-gold-refresh',
        group: 'Hành động nhanh',
        label: 'Làm mới dữ liệu Gold Overview',
        hint: 'Invalidate cache',
        keywords: 'refresh lam moi gold reload',
        Icon: RefreshCw,
        run: () => {
          queryClient.invalidateQueries({ queryKey: GOLD_OVERVIEW_QUERY_KEY });
          toast.success('Đang làm mới dữ liệu Gold Overview...');
        },
      },
      {
        id: 'action-local-sync',
        group: 'Hành động nhanh',
        label: 'Đọc LOA Logs (Local Sync)',
        hint: '/admin/local-sync',
        keywords: 'loa logs encounters.db local sync party clear watch',
        Icon: HardDrive,
        run: () => navigate('/admin/local-sync'),
      },
      {
        id: 'action-bot-settings',
        group: 'Hành động nhanh',
        label: 'Mở cài đặt Bot & Thông báo',
        hint: '/admin/bot-settings',
        keywords: 'bot settings cau hinh kenh monitor thong bao announce',
        Icon: SlidersHorizontal,
        run: () => navigate('/admin/bot-settings'),
      },
      {
        id: 'action-auto-list',
        group: 'Hành động nhanh',
        label: 'Cấu hình Auto-List Support (/la-autolist)',
        hint: '/admin/auto-list',
        keywords: 'auto list support whitelist blacklist threshold cooldown bard paladin artist valkyrie',
        Icon: Sparkles,
        run: () => navigate('/admin/auto-list'),
      },
      {
        id: 'action-auto-list-refresh',
        group: 'Hành động nhanh',
        label: 'Làm mới dữ liệu Auto-List Support',
        hint: 'Invalidate cache',
        keywords: 'refresh lam moi auto list reload',
        Icon: RefreshCw,
        run: () => {
          queryClient.invalidateQueries({ queryKey: AUTO_LIST_QUERY_KEY });
          toast.success('Đang làm mới dữ liệu Auto-List...');
        },
      },
      {
        id: 'action-loalogs-health',
        group: 'Hành động nhanh',
        label: 'Xem LoaLogs System Health (Worker / Scrape / Monitor)',
        hint: '/admin/loalogs-health',
        keywords: 'health worker heartbeat scrape job monitor reset evidence archive',
        Icon: HeartPulse,
        run: () => navigate('/admin/loalogs-health'),
      },
      {
        id: 'action-loalogs-health-refresh',
        group: 'Hành động nhanh',
        label: 'Làm mới dữ liệu LoaLogs Health',
        hint: 'Invalidate cache',
        keywords: 'refresh lam moi loalogs health reload',
        Icon: RefreshCw,
        run: () => {
          queryClient.invalidateQueries({ queryKey: LOALOGS_HEALTH_QUERY_KEY });
          toast.success('Đang làm mới LoaLogs Health...');
        },
      },
      {
        id: 'action-list-manager',
        group: 'Hành động nhanh',
        label: 'Quản lý Blacklist / Watchlist / Whitelist',
        hint: '/admin/list-manager',
        keywords: 'list manager blacklist watchlist whitelist crud edit delete add',
        Icon: ShieldAlert,
        run: () => navigate('/admin/list-manager'),
      },
      {
        id: 'action-trusted-users',
        group: 'Hành động nhanh',
        label: 'Quản lý Trusted Users',
        hint: 'List Manager',
        keywords: 'trusted users bao ve trust list',
        Icon: ShieldCheck,
        run: () => navigate('/admin/list-manager?type=trusted'),
      },
      {
        id: 'action-list-manager-legacy',
        group: 'Hành động nhanh',
        label: 'Lọc entry ảnh Legacy CDN (24h)',
        hint: 'List Manager',
        keywords: 'legacy url anh bang chung cdn het han',
        Icon: RefreshCw,
        run: () => {
          queryClient.invalidateQueries({ queryKey: LIST_MANAGER_QUERY_KEY });
          navigate('/admin/list-manager?evidence=legacy');
        },
      },
    );

    for (const raid of raidOptions) {
      items.push({
        id: `raid-${raid.raidId}`,
        group: 'Raid',
        label: raid.label,
        hint: raid.retired ? 'Retired' : 'Lọc theo raid',
        keywords: `${raid.label} ${raid.raidId}`,
        Icon: Swords,
        run: () => navigate(`/admin/raid-check?raid=${encodeURIComponent(raid.raidId)}`),
      });
    }

    for (const member of members) {
      items.push({
        id: `member-${member.discordId}`,
        group: 'Member',
        label: member.displayName,
        hint: member.username ? `@${member.username}` : member.discordId,
        keywords: `${member.displayName} ${member.username || ''} ${member.discordId}`,
        Icon: User,
        run: () => navigate(`/admin/raid-check?user=${encodeURIComponent(member.discordId)}`),
      });
    }

    return items;
  }, [members, navigate, queryClient, raidOptions]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 18);
    return allItems
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.keywords.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q),
      )
      .slice(0, 24);
  }, [allItems, query]);

  const groupedItems = useMemo(() => {
    const map = new Map();
    for (const group of GROUP_ORDER) map.set(group, []);
    filteredItems.forEach((item, index) => {
      const list = map.get(item.group) || [];
      list.push({ ...item, flatIndex: index });
      map.set(item.group, list);
    });
    return [...map.entries()].filter(([, list]) => list.length > 0);
  }, [filteredItems]);

  useEffect(() => {
    if (!open) return undefined;
    previousFocusRef.current = document.activeElement;
    setQuery('');
    setSelectedIndex(0);
    const unlock = lockBodyScroll();
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);

    return () => {
      window.clearTimeout(timer);
      unlock();
      const prev = previousFocusRef.current;
      if (prev && typeof prev.focus === 'function') {
        prev.focus();
      }
    };
  }, [open]);

  useEffect(() => {
    if (selectedIndex >= filteredItems.length) {
      setSelectedIndex(0);
    }
  }, [filteredItems.length, selectedIndex]);

  if (!open) return null;

  const executeItem = (item) => {
    if (!item) return;
    onClose();
    item.run();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (!filteredItems.length) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % filteredItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      executeItem(filteredItems[selectedIndex]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-16 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={handleKeyDown}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-700/80 bg-[#111114] text-zinc-100 shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-zinc-800 px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-violet-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Tìm member, raid hoặc lệnh nhanh..."
            className="w-full bg-transparent text-xs text-white placeholder-zinc-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] text-zinc-400 hover:text-white"
          >
            Esc
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-2">
          {filteredItems.length === 0 ? (
            <p className="py-8 text-center text-xs text-zinc-500">
              Không có kết quả khớp &ldquo;{query}&rdquo;.
            </p>
          ) : (
            groupedItems.map(([groupName, groupItems]) => (
              <div key={groupName} className="space-y-1">
                <p className="px-2.5 pt-1 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                  {groupName}
                </p>
                {groupItems.map((item) => {
                  const Icon = item.Icon;
                  const active = item.flatIndex === selectedIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setSelectedIndex(item.flatIndex)}
                      onClick={() => executeItem(item)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                        active
                          ? 'bg-violet-600/25 text-white ring-1 ring-violet-500/40'
                          : 'text-zinc-300 hover:bg-zinc-900'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-violet-300' : 'text-zinc-400'}`} />
                        <span className="truncate font-medium">{item.label}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-zinc-500">
                        {item.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-zinc-800 bg-zinc-950/70 px-3.5 py-2 text-[11px] text-zinc-500">
          <span>↑↓ chọn · Enter mở</span>
          <span className="font-mono">Ctrl+K / ⌘K</span>
        </div>
      </div>
    </div>
  );
}
