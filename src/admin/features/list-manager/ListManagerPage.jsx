import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Image as ImageIcon,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useDebounce } from '@/hooks/useDebounce';
import { SELECTABLE_RAIDS } from '@/lib/raids';
import EntryDetailDrawer from './components/EntryDetailDrawer';
import EntryFormModal from './components/EntryFormModal';
import { useDeleteEntryMutation, useListEntries } from './queries';

const TABS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'black', label: 'Blacklist' },
  { id: 'watch', label: 'Watchlist' },
  { id: 'white', label: 'Whitelist' },
  { id: 'trusted', label: 'Trusted Users' },
];

const TYPE_BADGE = {
  black: 'border-red-500/40 bg-red-500/15 text-red-200',
  watch: 'border-amber-500/40 bg-amber-500/15 text-amber-200',
  white: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200',
  trusted: 'border-sky-500/40 bg-sky-500/15 text-sky-200',
};

const TYPE_LABEL = {
  black: 'Blacklist',
  watch: 'Watchlist',
  white: 'Whitelist',
  trusted: 'Trusted',
};

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('vi-VN');
}

export default function ListManagerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialType = searchParams.get('type') || 'all';
  const initialEvidence = searchParams.get('evidence') || 'all';
  const initialQ = searchParams.get('q') || '';

  const [type, setType] = useState(
    TABS.some((t) => t.id === initialType) ? initialType : 'all',
  );
  const [scope, setScope] = useState('all');
  const [raid, setRaid] = useState('');
  const [evidence, setEvidence] = useState(initialEvidence);
  const [searchInput, setSearchInput] = useState(initialQ);
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const debouncedQ = useDebounce(searchInput, 250);
  const selfUpdatedParamsRef = useRef(false);

  // Sync inbound URL param changes (e.g. from Command Palette or Health page)
  // without clobbering local search input on tab switches.
  useEffect(() => {
    if (selfUpdatedParamsRef.current) {
      selfUpdatedParamsRef.current = false;
      return;
    }
    const urlType = searchParams.get('type') || 'all';
    const urlEvidence = searchParams.get('evidence') || 'all';
    const urlQ = searchParams.get('q');
    setType(TABS.some((t) => t.id === urlType) ? urlType : 'all');
    setEvidence(['all', 'has', 'archived', 'legacy', 'none'].includes(urlEvidence) ? urlEvidence : 'all');
    if (urlQ !== null) setSearchInput(urlQ);
    setPage(1);
  }, [searchParams]);

  const [detailEntry, setDetailEntry] = useState(null);
  const [formState, setFormState] = useState({ open: false, mode: 'create', entry: null });

  const params = useMemo(
    () => ({
      type,
      q: debouncedQ.trim(),
      scope: type === 'black' || type === 'all' ? scope : 'all',
      raid: type === 'trusted' ? '' : raid,
      evidence: type === 'trusted' ? 'all' : evidence,
      page,
      pageSize,
    }),
    [type, debouncedQ, scope, raid, evidence, page],
  );

  const { data: response, isLoading, isFetching, isError, error, refetch } = useListEntries(params);
  const deleteMutation = useDeleteEntryMutation();

  const items = response?.data?.items || [];
  const counts = response?.data?.counts || { all: 0, black: 0, watch: 0, white: 0, trusted: 0 };
  const total = response?.data?.total || 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const handleSelectType = (nextType) => {
    setType(nextType);
    setPage(1);
    const nextParams = new URLSearchParams(searchParams);
    if (nextType === 'all') nextParams.delete('type');
    else nextParams.set('type', nextType);
    if (nextType === 'trusted') {
      nextParams.delete('evidence');
      setEvidence('all');
      setRaid('');
    }
    if (nextType !== 'black' && nextType !== 'all') {
      setScope('all');
    }
    selfUpdatedParamsRef.current = true;
    setSearchParams(nextParams, { replace: true });
  };

  const handleDelete = async (entry) => {
    if (deleteMutation.isPending) return;
    if (
      !window.confirm(
        `Xóa vĩnh viễn "${entry.name}" khỏi ${TYPE_LABEL[entry.listType] || entry.listType}?`,
      )
    ) {
      return;
    }
    try {
      await deleteMutation.mutateAsync({ id: entry.id, type: entry.listType });
      toast.success(`Đã xóa "${entry.name}".`);
      if (detailEntry?.id === entry.id) setDetailEntry(null);
    } catch (err) {
      toast.error(err?.message || 'Không thể xóa bản ghi.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-white">
            LoaLogs List Manager
          </h1>
          <p className="text-xs text-zinc-400">
            Quản trị đầy đủ Blacklist (bao gồm server-scoped), Watchlist, Whitelist và Trusted Users.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-8 gap-1.5 border-zinc-800 bg-zinc-950/80 text-xs text-zinc-300 hover:bg-zinc-900"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setFormState({ open: true, mode: 'create', entry: null })}
            className="h-8 gap-1.5 bg-violet-600 text-xs text-white hover:bg-violet-500"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm mới</span>
          </Button>
        </div>
      </div>

      {/* Type Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-zinc-800/90 bg-[#111114] p-1.5">
        {TABS.map((t) => {
          const active = type === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelectType(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? 'bg-zinc-800 text-white ring-1 ring-violet-500/40'
                  : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100'
              }`}
            >
              <span>{t.label}</span>
              <span className="rounded-md bg-zinc-950/80 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-zinc-400">
                {counts[t.id] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-zinc-800/90 bg-[#111114] p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm tên, alt, lý do hoặc raid..."
            className="h-8 w-full rounded-lg border border-zinc-800 bg-zinc-950/80 pl-8 pr-3 text-xs text-white placeholder-zinc-500 outline-none focus:border-violet-500"
          />
        </div>

        {(type === 'all' || type === 'black') && (
          <select
            value={scope}
            onChange={(e) => {
              setScope(e.target.value);
              setPage(1);
            }}
            className="h-8 rounded-lg border border-zinc-800 bg-zinc-950/80 px-2.5 text-xs text-zinc-200 outline-none focus:border-violet-500"
          >
            <option value="all">Mọi scope</option>
            <option value="global">Global</option>
            <option value="server">Server-scoped</option>
          </select>
        )}

        {type !== 'trusted' && (
          <>
            <select
              value={raid}
              onChange={(e) => {
                setRaid(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-lg border border-zinc-800 bg-zinc-950/80 px-2.5 text-xs text-zinc-200 outline-none focus:border-violet-500"
            >
              <option value="">Mọi raid</option>
              {SELECTABLE_RAIDS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            <select
              value={evidence}
              onChange={(e) => {
                setEvidence(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-lg border border-zinc-800 bg-zinc-950/80 px-2.5 text-xs text-zinc-200 outline-none focus:border-violet-500"
            >
              <option value="all">Mọi bằng chứng</option>
              <option value="has">Có ảnh</option>
              <option value="archived">Đã lưu vĩnh viễn</option>
              <option value="legacy">Legacy URL (24h)</option>
              <option value="none">Không ảnh</option>
            </select>
          </>
        )}
      </div>

      {/* Table */}
      {isError ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 text-xs text-red-100">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-red-400" />
            <span>{error?.message || 'Không tải được danh sách.'}</span>
          </div>
        </div>
      ) : isLoading ? (
        <Skeleton className="h-72 rounded-2xl bg-zinc-900" />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-zinc-800/90 bg-[#111114]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-800 bg-zinc-950/75 text-[11px] text-zinc-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Nhân vật</th>
                  <th className="px-3 py-2.5 font-medium">Loại / Scope</th>
                  <th className="px-3 py-2.5 font-medium">Lý do &amp; Raid</th>
                  <th className="px-3 py-2.5 font-medium">Alts / Notes</th>
                  <th className="px-3 py-2.5 font-medium">Ảnh</th>
                  <th className="px-3 py-2.5 font-medium">Thêm bởi</th>
                  <th className="px-4 py-2.5 text-right font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-xs text-zinc-500">
                      Không có bản ghi nào khớp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  items.map((item) => (
                    <tr
                      key={`${item.listType}:${item.id}`}
                      className="transition hover:bg-zinc-900/40"
                    >
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => setDetailEntry(item)}
                          className="font-semibold text-white hover:text-violet-300"
                        >
                          {item.name}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-1">
                          <Badge className={`text-[10px] ${TYPE_BADGE[item.listType]}`}>
                            {TYPE_LABEL[item.listType]}
                          </Badge>
                          {item.listType === 'black' && item.scope === 'server' && (
                            <Badge className="border-violet-500/35 bg-violet-500/15 text-[10px] text-violet-200">
                              S:{item.guildName || item.guildId.slice(-4)}
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="max-w-xs px-3 py-2.5">
                        <p className="truncate text-zinc-200" title={item.reason}>
                          {item.reason || '—'}
                        </p>
                        {item.raid && (
                          <p className="mt-0.5 text-[10px] text-zinc-500">{item.raid}</p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-zinc-400">
                        {item.allCharacters?.length || 0} alt
                        {item.notes?.length > 1 ? ` · ${item.notes.length} note` : ''}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        {item.evidenceStatus === 'archived' ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                            <ImageIcon className="h-3 w-3" />
                            <span>OK</span>
                          </span>
                        ) : item.evidenceStatus === 'legacy' ? (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-200">
                            Legacy
                          </span>
                        ) : (
                          <span className="text-zinc-600">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <p className="text-[11px] text-zinc-300">
                          {item.addedByDisplayName || '—'}
                        </p>
                        <p className="font-mono text-[10px] text-zinc-500">
                          {formatDate(item.addedAt)}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="Xem chi tiết"
                            onClick={() => setDetailEntry(item)}
                            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Chỉnh sửa"
                            onClick={() =>
                              setFormState({ open: true, mode: 'edit', entry: item })
                            }
                            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-violet-300"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Xóa"
                            onClick={() => handleDelete(item)}
                            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 bg-zinc-950/60 px-4 py-2.5 text-xs text-zinc-400">
            <span className="font-mono text-[11px]">
              Hiển thị {items.length} / {total} bản ghi · Trang {page}/{totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1 || isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-7 gap-1 border-zinc-800 bg-zinc-900 px-2 text-xs text-zinc-200 hover:bg-zinc-800"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Trước</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages || isFetching}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-7 gap-1 border-zinc-800 bg-zinc-900 px-2 text-xs text-zinc-200 hover:bg-zinc-800"
              >
                <span>Sau</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}

      <EntryDetailDrawer
        entry={detailEntry}
        onClose={() => setDetailEntry(null)}
        onEdit={(entry) => {
          setDetailEntry(null);
          setFormState({ open: true, mode: 'edit', entry });
        }}
        onDelete={handleDelete}
      />

      <EntryFormModal
        open={formState.open}
        mode={formState.mode}
        defaultType={type}
        entry={formState.entry}
        onClose={() => setFormState({ open: false, mode: 'create', entry: null })}
      />
    </div>
  );
}
