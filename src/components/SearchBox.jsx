import { AlertCircle, LoaderCircle, Search, Users, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useDebounce } from '../hooks/useDebounce';
import { MAX_CHECK_NAMES, parseNameList, searchItems } from '../lib/api';
import ResultItem from './ResultItem';

export default function SearchBox({
  mode,
  onModeChange,
  onSelect,
  onBatchCheck,
  batchLoading = false,
  batchError = '',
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

  const controller = useRef(null);
  const container = useRef(null);
  const singleInputRef = useRef(null);

  const parsedBatchNames = useMemo(() => parseNameList(batchInput), [batchInput]);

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

  const items = query.trim() ? results : recentItems;

  const select = (item) => {
    setQuery('');
    setOpen(false);
    onSelect(item, query.trim() ? elapsedMs : null);
  };

  const handleSinglePaste = (event) => {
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
      if (parsedBatchNames.length > 0 && !batchLoading) {
        onBatchCheck(parsedBatchNames);
      }
    }
  };

  return (
    <div ref={container} className="relative w-full max-w-2xl">
      {/* Mode switcher */}
      <div className="mb-3 inline-flex rounded-xl border border-zinc-800 bg-zinc-900/90 p-1">
        <button
          type="button"
          onClick={() => onModeChange('single')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
            mode === 'single' ? 'bg-violet-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Search className="h-3.5 w-3.5" />
          <span>Tìm nhanh</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            onModeChange('batch');
          }}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
            mode === 'batch' ? 'bg-violet-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>Check nhiều tên (Lobby)</span>
        </button>
      </div>

      {mode === 'single' ? (
        <>
          <div className="flex items-center rounded-2xl border border-zinc-700 bg-zinc-900 px-4 shadow-2xl shadow-black/20 focus-within:border-violet-500 sm:px-5">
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
              placeholder="Tìm tên nhân vật hoặc alt... (phím /)"
            />
            {status === 'loading' && <LoaderCircle className="mr-2 h-5 w-5 animate-spin text-violet-400" />}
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
              className="absolute left-0 right-0 top-[6.6rem] z-20 max-h-[28rem] overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl shadow-black/50 sm:top-[7.1rem]"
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
        </>
      ) : (
        <div className="rounded-2xl border border-zinc-700 bg-zinc-900 p-4 text-left shadow-2xl shadow-black/20 focus-within:border-violet-500">
          <textarea
            rows={3}
            value={batchInput}
            onChange={(event) => setBatchInput(event.target.value)}
            onKeyDown={onBatchKeyDown}
            placeholder="Dán danh sách tối đa 8 tên nhân vật (cách nhau bằng dấu cách, dấu phẩy hoặc xuống dòng)..."
            className="w-full resize-none bg-transparent text-sm text-white outline-none placeholder:text-zinc-500"
          />
          {batchError && (
            <div className="mt-2 flex items-center gap-1.5 text-xs text-red-300">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{batchError}</span>
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-3">
            <span className="text-xs text-zinc-400">
              Đã nhận diện <strong className="text-zinc-200">{parsedBatchNames.length}</strong>/{MAX_CHECK_NAMES} tên
              <span className="ml-2 hidden text-zinc-500 sm:inline">(Ctrl + Enter)</span>
            </span>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                disabled={!batchInput}
                tabIndex={batchInput ? 0 : -1}
                aria-hidden={!batchInput}
                onClick={() => setBatchInput('')}
                className={`inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-zinc-800 px-3 text-xs text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200 ${
                  batchInput ? 'opacity-100' : 'invisible pointer-events-none opacity-0'
                }`}
              >
                Xóa
              </button>
              <button
                type="button"
                disabled={parsedBatchNames.length === 0 || batchLoading}
                onClick={() => onBatchCheck(parsedBatchNames)}
                className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-4 text-xs font-medium text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {batchLoading && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
                <span>Check ngay</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
