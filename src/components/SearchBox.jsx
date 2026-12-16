import { AlertCircle, ImagePlus, LoaderCircle, Search, Users, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useDebounce } from '../hooks/useDebounce';
import { MAX_CHECK_NAMES, MAX_OCR_RAW_BYTES, parseNameList, searchItems } from '../lib/api';
import ResultItem from './ResultItem';

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function extractImageFromClipboard(clipboardData) {
  const items = clipboardData?.items;
  if (items && items.length > 0) {
    for (const item of items) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) return file;
      }
    }
  }
  const files = clipboardData?.files;
  if (files && files.length > 0) {
    for (const file of files) {
      if (file.type.startsWith('image/')) return file;
    }
  }
  return null;
}

export default function SearchBox({
  mode,
  onModeChange,
  onSelect,
  onBatchCheck,
  onImageCheck,
  batchLoading = false,
  ocrLoading = false,
  batchError = '',
  ocrNotice = '',
  onClearBatchError,
  syncedBatchText = '',
  syncedBatchKey = 0,
  recentItems = [],
  onClearRecent,
}) {
  const [query, setQuery] = useState('');
  const debounced = useDebounce(query);
  const [results, setResults] = useState([]);
  const [elapsedMs, setElapsedMs] = useState(null);
  const [status, setStatus] = useState('idle');
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);

  const [batchInput, setBatchInput] = useState('');
  const [lobbyImage, setLobbyImage] = useState(null);
  const [imageError, setImageError] = useState('');
  const [isDraggingImage, setIsDraggingImage] = useState(false);

  const controller = useRef(null);
  const container = useRef(null);
  const singleInputRef = useRef(null);
  const imageInputRef = useRef(null);
  const lobbyImageUrlRef = useRef('');

  const parsedBatchNames = useMemo(() => parseNameList(batchInput), [batchInput]);
  const busy = batchLoading || ocrLoading;
  const hasPendingImage = Boolean(lobbyImage && !lobbyImage.ocrDone);
  const activeError = imageError || batchError;

  useEffect(() => {
    if (syncedBatchKey > 0) {
      setBatchInput(syncedBatchText);
    }
  }, [syncedBatchKey, syncedBatchText]);

  useEffect(() => {
    lobbyImageUrlRef.current = lobbyImage?.previewUrl || '';
  }, [lobbyImage]);

  useEffect(() => {
    return () => {
      if (lobbyImageUrlRef.current) {
        URL.revokeObjectURL(lobbyImageUrlRef.current);
      }
    };
  }, []);

  const attachLobbyImage = (file) => {
    if (!file) return;
    const isImage =
      file.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif)$/i.test(file.name || '');
    if (!isImage) {
      setImageError('Định dạng ảnh không hợp lệ (chỉ hỗ trợ PNG, JPG, WEBP, GIF).');
      return;
    }
    if (file.size > MAX_OCR_RAW_BYTES) {
      setImageError('Ảnh quá lớn (tối đa 10 MB).');
      return;
    }

    setImageError('');
    onClearBatchError?.();

    const previewUrl = URL.createObjectURL(file);
    setLobbyImage((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return {
        id: `${Date.now()}-${Math.random()}`,
        file,
        previewUrl,
        name: file.name || 'lobby-screenshot.png',
        size: file.size,
        ocrDone: false,
      };
    });
  };

  const clearLobbyImage = () => {
    setLobbyImage((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
    setImageError('');
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  const handleBatchSubmit = () => {
    if (busy) return;
    if (hasPendingImage && onImageCheck) {
      const currentId = lobbyImage.id;
      setImageError('');
      onImageCheck(lobbyImage.file, {
        onExtracted: (names) => {
          setBatchInput(names.join('\n'));
          setLobbyImage((cur) =>
            cur && cur.id === currentId ? { ...cur, ocrDone: true } : cur,
          );
        },
      });
      return;
    }
    if (parsedBatchNames.length > 0) {
      onBatchCheck(parsedBatchNames);
    }
  };

  const runSearch = () => {
    if (mode !== 'single') return;
    controller.current?.abort();
    const trimmed = debounced.trim();
    if (trimmed.length < 1) {
      setResults([]);
      setElapsedMs(null);
      setStatus('idle');
      return;
    }

    const next = new AbortController();
    controller.current = next;
    setStatus('loading');
    setOpen(true);
    setActive(-1);

    searchItems(trimmed, next.signal)
      .then((payload) => {
        if (!next.signal.aborted) {
          setResults(payload.results);
          setElapsedMs(payload.elapsedMs);
          setStatus('success');
        }
      })
      .catch((error) => {
        if (error.name !== 'AbortError' && !next.signal.aborted) {
          setStatus('error');
        }
      });
  };

  useEffect(runSearch, [debounced, mode]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (!container.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const handleSlashShortcut = (event) => {
      if (event.key !== '/') return;
      const tag = event.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || event.target?.isContentEditable) return;
      event.preventDefault();
      if (mode !== 'single') onModeChange('single');
      window.setTimeout(() => singleInputRef.current?.focus(), 0);
    };
    document.addEventListener('keydown', handleSlashShortcut);
    return () => document.removeEventListener('keydown', handleSlashShortcut);
  }, [mode, onModeChange]);

  const attachLobbyImageRef = useRef(attachLobbyImage);
  attachLobbyImageRef.current = attachLobbyImage;
  const batchSubmitRef = useRef(handleBatchSubmit);
  batchSubmitRef.current = handleBatchSubmit;

  useEffect(() => {
    if (mode !== 'batch') return undefined;
    const handleWindowPaste = (event) => {
      if (document.querySelector('[role="dialog"]')) return;
      const file = extractImageFromClipboard(event.clipboardData);
      if (!file) return;
      event.preventDefault();
      attachLobbyImageRef.current(file);
    };
    const handleWindowKeyDown = (event) => {
      if (document.querySelector('[role="dialog"]')) return;
      if (!(event.ctrlKey || event.metaKey) || event.key !== 'Enter') return;
      const tag = event.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || event.target?.isContentEditable) return;
      if (!hasPendingImage || busy) return;
      event.preventDefault();
      batchSubmitRef.current();
    };
    window.addEventListener('paste', handleWindowPaste);
    window.addEventListener('keydown', handleWindowKeyDown);
    return () => {
      window.removeEventListener('paste', handleWindowPaste);
      window.removeEventListener('keydown', handleWindowKeyDown);
    };
  }, [mode, hasPendingImage, busy]);

  const items = query.trim() ? results : recentItems;

  const select = (item) => {
    setQuery('');
    setOpen(false);
    onSelect(item, query.trim() ? elapsedMs : null);
  };

  const handleSinglePaste = (event) => {
    const imageFile = extractImageFromClipboard(event.clipboardData);
    if (imageFile) {
      event.preventDefault();
      setOpen(false);
      setQuery('');
      onModeChange('batch');
      attachLobbyImage(imageFile);
      return;
    }

    const text = event.clipboardData?.getData('text') || '';
    const parsed = parseNameList(text);
    if (parsed.length >= 2) {
      event.preventDefault();
      setOpen(false);
      setQuery('');
      setBatchInput(parsed.join('\n'));
      onModeChange('batch');
      onBatchCheck(parsed);
    }
  };

  const onSingleKeyDown = (event) => {
    if (event.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (!open || !items.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((value) => (value + 1) % items.length);
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((value) => (value - 1 + items.length) % items.length);
    }
    if (event.key === 'Enter' && active >= 0) {
      event.preventDefault();
      select(items[active]);
    }
  };

  const onBatchKeyDown = (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      handleBatchSubmit();
    }
  };

  const handleModeKeyDown = (event) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const nextMode = mode === 'single' ? 'batch' : 'single';
      if (nextMode === 'batch') setOpen(false);
      onModeChange(nextMode);
    }
  };

  const handleRemoveToken = (indexToRemove) => {
    const remaining = parsedBatchNames.filter((_, idx) => idx !== indexToRemove);
    setBatchInput(remaining.join('\n'));
  };

  return (
    <div ref={container} className="relative w-full max-w-2xl">
      {/* Mode switcher (Segmented Control) */}
      <div
        role="radiogroup"
        aria-label="Chế độ tra cứu"
        className="mb-3 inline-flex rounded-full border border-white/10 bg-zinc-900/90 p-1"
      >
        <button
          type="button"
          role="radio"
          aria-checked={mode === 'single'}
          tabIndex={mode === 'single' ? 0 : -1}
          onClick={() => onModeChange('single')}
          onKeyDown={handleModeKeyDown}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition ${
            mode === 'single' ? 'bg-violet-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Search className="h-3.5 w-3.5" />
          <span>Tìm nhanh</span>
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={mode === 'batch'}
          tabIndex={mode === 'batch' ? 0 : -1}
          onClick={() => {
            setOpen(false);
            onModeChange('batch');
          }}
          onKeyDown={handleModeKeyDown}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition ${
            mode === 'batch' ? 'bg-violet-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>Check nhiều tên (Lobby)</span>
        </button>
      </div>

      {mode === 'single' ? (
        <>
          <div className="relative">
            <div className="flex items-center rounded-2xl border border-zinc-700/90 bg-zinc-900/95 px-4 shadow-2xl shadow-violet-950/20 transition focus-within:border-violet-500 focus-within:ring-2 focus-within:ring-violet-500/20 sm:px-5">
              <Search className="mr-3 h-5 w-5 shrink-0 text-zinc-500 sm:h-6 sm:w-6" />
              <input
                ref={singleInputRef}
                autoFocus
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                onPaste={handleSinglePaste}
                onKeyDown={onSingleKeyDown}
                role="combobox"
                aria-expanded={open}
                aria-controls="search-results"
                aria-activedescendant={active >= 0 ? `result-${active}` : undefined}
                className="h-14 min-w-0 flex-1 bg-transparent text-base text-white outline-none placeholder:text-zinc-500 sm:h-16 sm:text-lg"
                placeholder="Tìm tên nhân vật hoặc alt..."
              />
              {status === 'loading' && <LoaderCircle className="mr-2 h-5 w-5 animate-spin text-violet-400" />}
              {!query && status !== 'loading' && (
                <kbd className="hidden rounded-md border border-zinc-700 bg-zinc-950 px-2 py-0.5 font-mono text-xs text-zinc-400 sm:inline">
                  /
                </kbd>
              )}
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setResults([]);
                    setStatus('idle');
                    singleInputRef.current?.focus();
                  }}
                  aria-label="Xóa từ khóa"
                  className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {open && (query.trim() || recentItems.length > 0) && (
              <div
                id="search-results"
                role="listbox"
                className="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-20 max-h-[28rem] overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl shadow-black/50"
              >
                {!query.trim() && (
                  <div className="flex items-center justify-between border-b border-zinc-800/80 px-4 py-2 text-xs font-medium uppercase tracking-wide text-zinc-500">
                    <span>Tìm gần đây</span>
                    {onClearRecent && (
                      <button
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                          onClearRecent();
                          setOpen(false);
                        }}
                        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-normal normal-case tracking-normal text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-200"
                        title="Xóa lịch sử tìm gần đây"
                      >
                        <X className="h-3 w-3" />
                        <span>Xóa</span>
                      </button>
                    )}
                  </div>
                )}
                {status === 'error' && (
                  <div className="flex items-center gap-2 p-4 text-sm text-red-300">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>Lỗi tìm kiếm.</span>
                    <button type="button" className="underline" onClick={runSearch}>
                      Thử lại
                    </button>
                  </div>
                )}
                {status === 'success' && !results.length && query.trim() && (
                  <div className="p-4 text-sm text-zinc-400">Không tìm thấy kết quả.</div>
                )}
                {items.map((item, index) => (
                  <ResultItem
                    key={item.id}
                    id={`result-${index}`}
                    item={item}
                    query={query}
                    active={active === index}
                    onClick={() => select(item)}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-zinc-500">
            <span>
              Phím{' '}
              <kbd className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300">
                /
              </kbd>{' '}
              tìm nhanh
            </span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onModeChange('batch');
              }}
              className="text-zinc-400 underline decoration-zinc-700 underline-offset-2 transition hover:text-violet-300"
            >
              Dán nhiều tên check Lobby
            </button>
            <span aria-hidden="true">·</span>
            <span>
              <kbd className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300">
                Ctrl+V
              </kbd>{' '}
              dán ảnh OCR
            </span>
          </div>
        </>
      ) : (
        <div
          onDragOver={(event) => {
            if (Array.from(event.dataTransfer?.types || []).includes('Files')) {
              event.preventDefault();
              setIsDraggingImage(true);
            }
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setIsDraggingImage(false);
            }
          }}
          onDrop={(event) => {
            event.preventDefault();
            setIsDraggingImage(false);
            const file = event.dataTransfer?.files?.[0];
            if (file) attachLobbyImage(file);
          }}
          className={`relative rounded-2xl border bg-zinc-900 p-4 text-left shadow-2xl shadow-black/20 transition focus-within:border-violet-500 ${
            isDraggingImage ? 'border-dashed border-violet-400 bg-violet-950/20' : 'border-zinc-700'
          }`}
        >
          {isDraggingImage && (
            <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-violet-400 bg-zinc-950/85 p-4 text-center backdrop-blur-sm">
              <p className="text-sm font-semibold text-violet-200">
                Thả ảnh Lobby vào đây để tự động đọc tên (OCR)
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Hỗ trợ PNG, JPG, WEBP, GIF · Tối đa {MAX_CHECK_NAMES} nhân vật
              </p>
            </div>
          )}
          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) attachLobbyImage(file);
              event.target.value = '';
            }}
          />
          <textarea
            rows={3}
            value={batchInput}
            onChange={(event) => setBatchInput(event.target.value)}
            onKeyDown={onBatchKeyDown}
            placeholder="Dán tối đa 8 tên nhân vật hoặc nhấn Ctrl + V để dán ảnh Lobby..."
            className="w-full resize-none bg-transparent text-sm text-white outline-none placeholder:text-zinc-500"
          />

          {lobbyImage && (
            <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-950/70 px-3 py-2">
              <img
                src={lobbyImage.previewUrl}
                alt="Lobby screenshot preview"
                className="h-11 w-16 shrink-0 rounded-lg border border-zinc-700 object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-zinc-200">
                  {lobbyImage.ocrDone
                    ? 'Đã lọc tên từ ảnh · Có thể sửa text ở trên'
                    : 'Ảnh Lobby sẵn sàng · Ctrl+V để đổi ảnh'}
                </p>
                <p className="truncate text-[11px] text-zinc-500">
                  {lobbyImage.name} · {formatFileSize(lobbyImage.size)}
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={clearLobbyImage}
                aria-label="Gỡ ảnh Lobby"
                title="Gỡ ảnh (giữ nguyên tên đã lọc)"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {parsedBatchNames.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-zinc-800/80 pt-2.5">
              {parsedBatchNames.map((name, idx) => (
                <span
                  key={`${name.toLowerCase()}-${idx}`}
                  className="inline-flex items-center gap-1 rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-0.5 text-xs text-zinc-100"
                >
                  <span className="font-mono text-[11px] text-zinc-400">{idx + 1}.</span>
                  <span className="font-medium">{name}</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRemoveToken(idx)}
                    aria-label={`Xóa ${name}`}
                    className="rounded-full p-0.5 text-zinc-400 transition hover:bg-violet-500/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {activeError && (
            <div className="mt-2 flex items-center gap-1.5 text-xs text-red-300">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{activeError}</span>
            </div>
          )}

          {!activeError && ocrNotice && (
            <div className="mt-2 flex items-center gap-1.5 text-xs text-amber-300/90">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{ocrNotice}</span>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-3">
            <span className="text-xs text-zinc-400">
              {ocrLoading ? (
                'Đang lọc tên từ ảnh...'
              ) : hasPendingImage ? (
                'Đã gắn ảnh · Nhấn Check ngay để lọc tên'
              ) : (
                <>
                  Đã nhận diện <strong className="text-zinc-200">{parsedBatchNames.length}</strong>/{MAX_CHECK_NAMES} tên
                  <span className="ml-2 hidden text-zinc-500 sm:inline">(Ctrl + Enter)</span>
                </>
              )}
            </span>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => imageInputRef.current?.click()}
                title="Chọn ảnh Lobby hoặc bấm Ctrl + V"
                className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-zinc-800 px-2.5 text-xs text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800/70 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Ảnh</span>
              </button>
              <button
                type="button"
                disabled={busy || (!batchInput && !lobbyImage)}
                tabIndex={batchInput || lobbyImage ? 0 : -1}
                aria-hidden={!batchInput && !lobbyImage}
                onClick={() => {
                  setBatchInput('');
                  clearLobbyImage();
                  onClearBatchError?.();
                }}
                className={`inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-zinc-800 px-3 text-xs text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-50 ${
                  batchInput || lobbyImage ? 'opacity-100' : 'invisible pointer-events-none opacity-0'
                }`}
              >
                Xóa
              </button>
              <button
                type="button"
                disabled={busy || (!hasPendingImage && parsedBatchNames.length === 0)}
                onClick={handleBatchSubmit}
                className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-4 text-xs font-medium text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
                <span>
                  {ocrLoading ? 'Đang đọc ảnh...' : batchLoading ? 'Đang check...' : 'Check ngay'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
