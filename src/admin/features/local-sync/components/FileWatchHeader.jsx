import {
  AlertTriangle,
  Check,
  Copy,
  FolderOpen,
  History,
  Pause,
  Play,
  RefreshCw,
  Trash2,
  Unplug,
  Upload,
  Zap,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const LOA_LOGS_PATH = '%localappdata%\\LOA Logs\\encounters.db';

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n <= 0) return '0 B';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatScanTime(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function FileWatchHeader({
  file,
  fileHandle,
  revision,
  isWatching,
  isScanning,
  autoApplyEnabled = false,
  isAutoApplying = false,
  sessionHistory = [],
  observerActive,
  lastScanAt,
  pendingRestore,
  sourceTable,
  truncated,
  errorText,
  onPickFile,
  onFileSelected,
  onReconnectSaved,
  onToggleWatch,
  onToggleAutoApply,
  onClearHistory,
  onRescan,
  onDisconnect,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);

  const supportsFsa = typeof window !== 'undefined' && typeof window.showOpenFilePicker === 'function';

  const handleCopyPath = async () => {
    try {
      await navigator.clipboard.writeText(LOA_LOGS_PATH);
      setCopiedPath(true);
      window.setTimeout(() => setCopiedPath(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    setDragging(false);
    const item = e.dataTransfer?.items?.[0];
    if (item && typeof item.getAsFileSystemHandle === 'function') {
      try {
        const handle = await item.getAsFileSystemHandle();
        if (handle && handle.kind === 'file') {
          const file = await handle.getFile();
          onFileSelected(file, handle);
          return;
        }
      } catch {
        // Fall back to static File read below
      }
    }
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) onFileSelected(dropped, null);
  };

  const handleInputChange = (e) => {
    const picked = e.target?.files?.[0];
    if (picked) onFileSelected(picked, null);
    e.target.value = '';
  };

  const triggerFallbackPicker = () => {
    inputRef.current?.click();
  };

  const handleChooseClick = () => {
    if (supportsFsa) onPickFile();
    else triggerFallbackPicker();
  };

  const isWalMode = revision?.sqlite && revision?.writeVersion === 2;

  return (
    <div className="space-y-2.5">
      <input
        ref={inputRef}
        type="file"
        accept=".db,.sqlite,.sqlite3"
        onChange={handleInputChange}
        className="hidden"
      />

      {!file ? (
        <div className="space-y-2.5">
          {pendingRestore && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-500/35 bg-violet-500/10 px-4 py-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">
                  Đã nhớ file <span className="font-mono text-violet-200">{pendingRestore.fileName}</span>
                </p>
                <p className="text-[11px] text-zinc-400">
                  Cấp quyền đọc lại bằng 1 click để bật Live Watch ngay lập tức.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={onReconnectSaved}
                className="h-8 gap-1.5 bg-violet-600 text-xs text-white hover:bg-violet-500"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                Kết nối lại
              </Button>
            </div>
          )}

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
              dragging
                ? 'border-violet-400 bg-violet-500/10'
                : 'border-zinc-700/90 bg-zinc-950/60 hover:border-zinc-600'
            }`}
          >
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-500/30 bg-violet-500/15 text-violet-300">
              <Upload className="h-6 w-6" />
            </div>
            <h2 className="text-sm font-semibold text-white">
              Chọn hoặc kéo thả file <span className="font-mono text-violet-200">encounters.db</span>
            </h2>
            <p className="mt-1 max-w-md text-xs text-zinc-400">
              Đọc streaming trực tiếp ngay trên trình duyệt bằng SQLite WASM (chỉ tốn vài MB RAM kể cả file 2–4 GB). Không bao giờ upload file log lên server.
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                onClick={handleChooseClick}
                className="h-9 gap-1.5 bg-violet-600 text-xs text-white hover:bg-violet-500"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                {supportsFsa ? 'Chọn encounters.db (Live Watch)' : 'Chọn encounters.db'}
              </Button>
              <button
                type="button"
                onClick={handleCopyPath}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900/80 px-3 font-mono text-[11px] text-zinc-300 transition hover:border-zinc-700 hover:text-white"
              >
                <span>{LOA_LOGS_PATH}</span>
                {copiedPath ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-zinc-400" />
                )}
              </button>
            </div>

            <div className="mt-6 grid w-full max-w-2xl grid-cols-1 gap-2 border-t border-zinc-800/80 pt-5 text-left sm:grid-cols-3">
              {[
                { step: '1', title: 'Chọn / kéo thả file', desc: 'Tự nhớ đường dẫn cho lần sau trên Chrome / Edge.' },
                { step: '2', title: 'Treo Live Watch', desc: 'Tự động quét lại mỗi khi LOA Logs ghi trận mới.' },
                { step: '3', title: 'Soát & Ghi DB', desc: 'Tự tick clear mới, khóa an toàn các mục lệch độ khó.' },
              ].map((guide) => (
                <div
                  key={guide.step}
                  className="flex items-start gap-2.5 rounded-xl border border-zinc-800/80 bg-zinc-900/40 px-3 py-2.5"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-500/20 font-mono text-[10px] font-bold text-violet-300">
                    {guide.step}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-white">{guide.title}</p>
                    <p className="mt-0.5 text-[10px] leading-relaxed text-zinc-400">{guide.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 admin-glass px-3.5 py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                isScanning
                  ? 'animate-ping bg-violet-400'
                  : fileHandle && isWatching
                    ? 'animate-pulse bg-emerald-400'
                    : 'bg-zinc-500'
              }`}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate font-mono text-xs font-semibold text-white">
                  {file.name}
                </span>
                <span className="rounded border border-zinc-700/90 bg-zinc-900/80 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                  {formatBytes(file.size)}
                </span>
                {fileHandle ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      isWatching
                        ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                        : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {isWatching
                      ? observerActive
                        ? 'Live Watch (FS Observer)'
                        : 'Live Watch'
                      : 'Đã tạm dừng Watch'}
                  </span>
                ) : (
                  <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] font-medium text-zinc-400">
                    File tĩnh (không tự quét)
                  </span>
                )}
                {autoApplyEnabled && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                      fileHandle && !isWatching
                        ? 'border-zinc-700 bg-zinc-800/80 text-zinc-400'
                        : 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                    }`}
                  >
                    <Zap className="h-2.5 w-2.5" />
                    {fileHandle && !isWatching
                      ? 'Tự động ghi (tạm dừng)'
                      : isAutoApplying
                        ? 'Đang tự ghi...'
                        : 'Tự động ghi'}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] text-zinc-400">
                {isScanning
                  ? 'Đang quét encounter tuần này...'
                  : `Lần quét gần nhất: ${formatScanTime(lastScanAt)}`}
                {sourceTable ? (
                  <>
                    {' · '}
                    <span className="font-mono text-zinc-500">{sourceTable}</span>
                  </>
                ) : null}
                {truncated ? ' · Đã giới hạn 600 trận mới nhất' : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {fileHandle && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onToggleWatch}
                aria-label={isWatching ? 'Tạm dừng Live Watch' : 'Tiếp tục Live Watch'}
                className="h-8 gap-1 rounded-lg border-white/10 bg-zinc-900/80 px-2.5 text-xs text-zinc-200 hover:bg-zinc-800"
              >
                {isWatching ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Tạm dừng</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="hidden sm:inline">Tiếp tục</span>
                  </>
                )}
              </Button>
            )}
            {typeof onToggleAutoApply === 'function' && (
              <Button
                type="button"
                role="switch"
                aria-checked={autoApplyEnabled}
                aria-label={autoApplyEnabled ? 'Tắt tự động ghi clear mới' : 'Bật tự động ghi clear mới'}
                variant="outline"
                size="sm"
                onClick={onToggleAutoApply}
                title="Tự động ghi các clear mới đã đủ gate sau 2 giây (chưa đủ gate, lệch mode hoặc char trùng tên sẽ giữ lại để chọn tay)"
                className={`h-8 gap-1 rounded-lg px-2.5 text-xs transition ${
                  autoApplyEnabled
                    ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/20'
                    : 'border-white/10 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                <Zap className={`h-3.5 w-3.5 ${autoApplyEnabled ? 'text-emerald-400' : 'text-zinc-400'}`} />
                <span className="hidden sm:inline">
                  {autoApplyEnabled ? 'Tự động ghi: BẬT' : 'Tự động ghi'}
                </span>
              </Button>
            )}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`Xem lịch sử đồng bộ phiên này (${sessionHistory.length})`}
                  title="Xem lịch sử đồng bộ trong phiên này"
                  className="h-8 gap-1.5 rounded-lg border-white/10 bg-zinc-900/80 px-2.5 text-xs text-zinc-200 hover:bg-zinc-800"
                >
                  <History className="h-3.5 w-3.5 text-zinc-400" />
                  <span className="hidden sm:inline">Lịch sử</span>
                  {sessionHistory.length > 0 && (
                    <span className="rounded bg-violet-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none tabular-nums text-violet-300">
                      {sessionHistory.length}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                sideOffset={8}
                className="w-80 border-zinc-800 bg-[#111114] p-0 text-zinc-100 sm:w-96"
              >
                <div className="flex items-center justify-between border-b border-zinc-800 px-3.5 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-white">Lịch sử đồng bộ phiên này</span>
                    <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-zinc-400">
                      {sessionHistory.length}
                    </span>
                  </div>
                  {sessionHistory.length > 0 && typeof onClearHistory === 'function' && (
                    <button
                      type="button"
                      onClick={onClearHistory}
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-zinc-400 transition hover:bg-zinc-800/80 hover:text-zinc-200"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Xóa</span>
                    </button>
                  )}
                </div>

                {sessionHistory.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-zinc-400">
                    Chưa có lượt ghi DB nào trong phiên này.
                  </div>
                ) : (
                  <ul className="max-h-72 divide-y divide-zinc-800/70 overflow-y-auto">
                    {sessionHistory.map((entry) => (
                      <li key={entry.id} className="space-y-1 px-3.5 py-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0 truncate">
                            <span className="font-semibold text-white">{entry.characterName}</span>
                            {entry.memberName && (
                              <span className="ml-1.5 text-[11px] text-zinc-400">
                                ({entry.memberName})
                              </span>
                            )}
                          </div>
                          <span className="shrink-0 font-mono text-[10px] tabular-nums text-zinc-500">
                            {formatScanTime(entry.appliedAt)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="truncate text-[11px] text-zinc-300">
                            {entry.raidLabel} {entry.modeLabel} · {entry.gate}
                          </span>
                          <div className="flex shrink-0 items-center gap-1">
                            {entry.overwroteMode && (
                              <span className="rounded border border-amber-400/25 bg-amber-400/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-200">
                                Ghi đè
                              </span>
                            )}
                            <span
                              className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                entry.source === 'auto'
                                  ? 'bg-emerald-500/10 text-emerald-300'
                                  : 'bg-violet-500/15 text-violet-300'
                              }`}
                            >
                              {entry.source === 'auto' && <Zap className="h-2.5 w-2.5" />}
                              {entry.source === 'auto' ? 'Auto' : 'Thủ công'}
                            </span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </PopoverContent>
            </Popover>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRescan}
              disabled={isScanning}
              aria-label="Đọc lại file encounters.db"
              className="h-8 gap-1 rounded-lg border-white/10 bg-zinc-900/80 px-2.5 text-xs text-zinc-200 hover:bg-zinc-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isScanning ? 'animate-spin text-violet-400' : ''}`} />
              <span className="hidden sm:inline">Đọc lại</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleChooseClick}
              aria-label="Đổi file encounters.db"
              className="h-8 gap-1 rounded-lg border-white/10 bg-zinc-900/80 px-2.5 text-xs text-zinc-200 hover:bg-zinc-800"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Đổi file</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onDisconnect}
              aria-label="Ngắt kết nối file"
              className="h-8 border-white/10 bg-zinc-900/80 px-2 text-xs text-zinc-400 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
            >
              <Unplug className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}

      {isWalMode && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <p>
            File SQLite đang bật chế độ <strong>WAL</strong>. Một số trận vừa clear có thể còn nằm trong file <span className="font-mono">-wal</span> cho tới khi LOA Logs checkpoint lại vào <span className="font-mono">encounters.db</span>.
          </p>
        </div>
      )}

      {errorText && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2 text-xs text-red-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <p>{errorText}</p>
        </div>
      )}
    </div>
  );
}
