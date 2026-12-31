import {
  AlertTriangle,
  ExternalLink,
  Image as ImageIcon,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { lockBodyScroll } from '@/lib/scrollLock';

const TYPE_STYLE = {
  black: {
    label: 'Blacklist',
    cls: 'border-red-500/40 bg-red-500/15 text-red-200',
  },
  watch: {
    label: 'Watchlist',
    cls: 'border-amber-500/40 bg-amber-500/15 text-amber-200',
  },
  white: {
    label: 'Whitelist',
    cls: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200',
  },
  trusted: {
    label: 'Trusted',
    cls: 'border-sky-500/40 bg-sky-500/15 text-sky-200',
  },
};

function formatTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('vi-VN');
}

function isSafeHttpUrl(raw) {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function EntryDetailDrawer({ entry, onClose, onEdit, onDelete }) {
  useEffect(() => {
    if (!entry) return undefined;
    const unlock = lockBodyScroll();
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      unlock();
      window.removeEventListener('keydown', handleKey);
    };
  }, [entry, onClose]);

  if (!entry) return null;

  const badge = TYPE_STYLE[entry.listType] || TYPE_STYLE.black;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Chi tiết ${entry.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-40 flex justify-end bg-black/65 backdrop-blur-sm"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-zinc-800 bg-[#0d0d10] text-zinc-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 px-5 py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-base font-semibold text-white">{entry.name}</h2>
              <Badge className={`text-[10px] ${badge.cls}`}>{badge.label}</Badge>
              {entry.listType === 'black' && entry.scope === 'server' && (
                <Badge className="border-violet-500/40 bg-violet-500/15 text-[10px] text-violet-200">
                  [S: {entry.guildName || entry.guildId}]
                </Badge>
              )}
            </div>
            <p className="font-mono text-[11px] text-zinc-500">
              ID: {entry.id}
              {entry.nameKey ? ` · nameKey: ${entry.nameKey}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs">
          {/* Internal Metadata */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">Người thêm (Internal)</p>
              <p className="mt-0.5 font-medium text-zinc-200">
                {entry.addedByDisplayName || 'Không rõ'}
              </p>
              {entry.addedByUserId && (
                <p className="font-mono text-[10px] text-zinc-500">{entry.addedByUserId}</p>
              )}
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">Thời gian thêm</p>
              <p className="mt-0.5 font-mono text-zinc-200">{formatTime(entry.addedAt)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">Nguồn Enrich</p>
              <p className="mt-0.5 font-mono text-zinc-300">{entry.enrichmentSource || '—'}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">Enrich gần nhất</p>
              <p className="mt-0.5 font-mono text-zinc-300">{formatTime(entry.enrichedAt)}</p>
            </div>
          </div>

          {/* Reason / Raid / Logs */}
          <div className="space-y-2 rounded-xl border border-zinc-800/80 bg-[#111114] p-3.5">
            {entry.raid && (
              <p className="text-zinc-400">
                Raid: <span className="font-medium text-white">{entry.raid}</span>
              </p>
            )}
            <p className="whitespace-pre-wrap text-zinc-200">{entry.reason || '(Không có lý do)'}</p>
            {entry.logsUrl && isSafeHttpUrl(entry.logsUrl) && (
              <a
                href={entry.logsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-violet-300 hover:underline"
              >
                <span>Mở Logs URL</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          {/* Tracked Alts */}
          <div className="space-y-1.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Tracked Alts ({entry.allCharacters?.length || 0})
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {(entry.allCharacters || []).length === 0 ? (
                <span className="text-zinc-500">Chưa có alt nào</span>
              ) : (
                entry.allCharacters.map((alt) => (
                  <span
                    key={alt}
                    className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[11px] text-zinc-200"
                  >
                    {alt}
                  </span>
                ))
              )}
            </div>
          </div>

          {/* Evidence Preview */}
          {entry.listType !== 'trusted' && (
            <div className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                <ImageIcon className="h-3.5 w-3.5" />
                <span>Ảnh bằng chứng</span>
              </h3>
              {entry.evidenceUrl ? (
                <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
                  <img
                    src={entry.evidenceUrl}
                    alt={`Bằng chứng của ${entry.name}`}
                    className="max-h-72 w-full object-contain"
                  />
                </div>
              ) : entry.evidenceStatus === 'legacy' ? (
                <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-amber-200">
                  <div className="flex items-center gap-1.5 font-medium">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>Ảnh Legacy Discord CDN (có thể đã hết hạn 24h)</span>
                  </div>
                  {entry.imageUrl && isSafeHttpUrl(entry.imageUrl) && (
                    <a
                      href={entry.imageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] underline"
                    >
                      <span>Mở liên kết ảnh gốc</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ) : entry.evidenceStatus === 'archived' ? (
                <p className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 text-zinc-400">
                  Đã archive trên Discord (messageId: <code className="font-mono">{entry.imageMessageId}</code>),
                  nhưng chưa có bản sao bytes trong <code className="font-mono">evidence_images</code>.
                </p>
              ) : (
                <p className="text-zinc-500">Không có ảnh bằng chứng.</p>
              )}
            </div>
          )}

          {/* Notes Timeline */}
          {entry.notes?.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Lịch sử Notes ({entry.notes.length})
              </h3>
              <div className="space-y-2">
                {entry.notes.map((n, idx) => (
                  <div
                    key={`${n.at || idx}-${idx}`}
                    className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3"
                  >
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-1 text-[11px] text-zinc-500">
                      <span>
                        #{idx + 1} · {n.byName || 'Không rõ'}{' '}
                        {n.raid ? `· ${n.raid}` : ''}
                      </span>
                      <span className="font-mono">{formatTime(n.at)}</span>
                    </div>
                    <p className="whitespace-pre-wrap text-zinc-200">{n.reason || '—'}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-2 border-t border-zinc-800 bg-zinc-950/80 px-5 py-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onDelete(entry)}
            className="h-8 gap-1.5 border-red-500/40 bg-red-500/10 text-xs text-red-200 hover:bg-red-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Xóa</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => onEdit(entry)}
            className="h-8 gap-1.5 bg-violet-600 text-xs text-white hover:bg-violet-500"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Chỉnh sửa</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
