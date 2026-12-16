import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ImagePlus,
  LoaderCircle,
  Send,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MAX_ADD_NAMES, submitListAddRequest } from '../lib/api';
import { STATUS_META } from '../lib/classes';
import { SELECTABLE_RAIDS } from '../lib/raids';
import { lockBodyScroll } from '../lib/scrollLock';

const LIST_OPTIONS = [
  {
    key: 'black',
    dotClass: STATUS_META.black.dotClass,
    label: 'Blacklist',
    activeClass: 'border-red-500/60 bg-red-500/15 text-red-200',
  },
  {
    key: 'watch',
    dotClass: STATUS_META.watch.dotClass,
    label: 'Watchlist',
    activeClass: 'border-amber-400/60 bg-amber-400/15 text-amber-200',
  },
  {
    key: 'white',
    dotClass: STATUS_META.white.dotClass,
    label: 'Whitelist',
    activeClass: 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200',
  },
];

const CUSTOM_RAID_VALUE = '__custom__';
const NAME_RE = /^[\p{L}\p{N}]{2,30}$/u;
const MAX_REASON_LENGTH = 1000;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

function parseUniqueNames(input) {
  const seen = new Set();
  const out = [];
  for (const raw of String(input || '').split(/[\r\n,;\t\s]+/)) {
    const normalized = raw.normalize('NFC').trim();
    const key = normalized.toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(normalized);
  }
  return out;
}

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AddToListModal({
  open,
  onClose,
  initialName = '',
  initialType = 'black',
  openKey = 0,
}) {
  const [type, setType] = useState('black');
  const [name, setName] = useState('');
  const [raidChoice, setRaidChoice] = useState(SELECTABLE_RAIDS[0]);
  const [customRaid, setCustomRaid] = useState('');
  const [reason, setReason] = useState('');
  const [logsUrl, setLogsUrl] = useState('');
  const [submittedBy, setSubmittedBy] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [skippedItems, setSkippedItems] = useState([]);
  const [failedItems, setFailedItems] = useState([]);
  const [raidMenuOpen, setRaidMenuOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef(null);
  const raidDropdownRef = useRef(null);
  const dragDepthRef = useRef(0);
  const nameInputRef = useRef(null);
  const errorBoxRef = useRef(null);
  const previousFocusRef = useRef(null);

  const parsedNames = useMemo(() => parseUniqueNames(name), [name]);
  const isMulti = parsedNames.length > 1;
  const overLimit = parsedNames.length > MAX_ADD_NAMES;

  const resetForm = () => {
    setType('black');
    setName('');
    setRaidChoice(SELECTABLE_RAIDS[0]);
    setCustomRaid('');
    setReason('');
    setLogsUrl('');
    setSubmittedBy('');
    setImageFile(null);
    setImagePreviewUrl('');
    setError('');
    setSuccessMsg('');
    setSkippedItems([]);
    setFailedItems([]);
    setRaidMenuOpen(false);
    setIsDragging(false);
    dragDepthRef.current = 0;
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  useEffect(() => {
    if (!open) return;
    resetForm();
    setType(['black', 'watch', 'white'].includes(initialType) ? initialType : 'black');
    setName(initialName || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, openKey]);

  useEffect(() => {
    if (!imagePreviewUrl) return undefined;
    return () => URL.revokeObjectURL(imagePreviewUrl);
  }, [imagePreviewUrl]);

  useEffect(() => {
    if (!open) return undefined;
    previousFocusRef.current = document.activeElement;
    const focusTimer = window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 10);
    const unlock = lockBodyScroll();

    return () => {
      window.clearTimeout(focusTimer);
      unlock();
      const prev = previousFocusRef.current;
      if (prev && typeof prev.focus === 'function') {
        prev.focus();
      }
    };
  }, [open]);

  useEffect(() => {
    if (!error) return;
    errorBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [error]);

  useEffect(() => {
    if (!open) {
      setRaidMenuOpen(false);
      setIsDragging(false);
      dragDepthRef.current = 0;
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (raidMenuOpen) {
          event.preventDefault();
          setRaidMenuOpen(false);
          return;
        }
        if (!submitting) {
          event.preventDefault();
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, submitting, raidMenuOpen, onClose]);

  useEffect(() => {
    if (!raidMenuOpen) return undefined;

    const handleOutsideMouseDown = (event) => {
      if (raidDropdownRef.current && !raidDropdownRef.current.contains(event.target)) {
        setRaidMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideMouseDown);
    return () => document.removeEventListener('mousedown', handleOutsideMouseDown);
  }, [raidMenuOpen]);

  useEffect(() => {
    if (type !== 'watch' && raidChoice === CUSTOM_RAID_VALUE) {
      setRaidChoice(SELECTABLE_RAIDS[0]);
      setCustomRaid('');
    }
  }, [type, raidChoice]);

  const processImageFile = useCallback((file) => {
    if (!file) return false;
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setError('Chỉ hỗ trợ ảnh PNG, JPG, WEBP hoặc GIF.');
      return false;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('Ảnh bằng chứng tối đa 4 MB.');
      return false;
    }
    setError('');
    setImageFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
    return true;
  }, []);

  useEffect(() => {
    if (!open || successMsg || submitting) return undefined;

    const handlePaste = (event) => {
      const clipboardData = event.clipboardData;
      if (!clipboardData) return;

      let pastedImage = null;
      const items = clipboardData.items ? Array.from(clipboardData.items) : [];
      const imageItem = items.find(
        (item) => item.kind === 'file' && item.type.startsWith('image/')
      );
      if (imageItem) {
        pastedImage = imageItem.getAsFile();
      } else if (clipboardData.files?.length) {
        pastedImage = Array.from(clipboardData.files).find((f) =>
          f.type.startsWith('image/')
        );
      }

      if (!pastedImage) return;
      event.preventDefault();
      processImageFile(pastedImage);
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [open, successMsg, submitting, processImageFile]);

  if (!open) return null;

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!processImageFile(file)) {
      event.target.value = '';
    }
  };

  const handleDragEnter = (event) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreviewUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveParsedName = (indexToRemove) => {
    const remaining = parsedNames.filter((_, idx) => idx !== indexToRemove);
    setName(remaining.join(', '));
  };

  const handleListTypeKeyDown = (event) => {
    const idx = LIST_OPTIONS.findIndex((opt) => opt.key === type);
    if (idx < 0) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      setType(LIST_OPTIONS[(idx + 1) % LIST_OPTIONS.length].key);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      setType(LIST_OPTIONS[(idx - 1 + LIST_OPTIONS.length) % LIST_OPTIONS.length].key);
    }
  };

  const handleNamePaste = (event) => {
    const pasted = event.clipboardData?.getData('text') || '';
    if (!/\r|\n/.test(pasted)) return;
    const pastedNames = parseUniqueNames(pasted);
    if (pastedNames.length === 0) return;

    event.preventDefault();
    const inputEl = event.currentTarget;
    const start = inputEl.selectionStart ?? name.length;
    const end = inputEl.selectionEnd ?? name.length;
    const before = name.slice(0, start);
    const after = name.slice(end);
    const merged = parseUniqueNames(`${before} ${pastedNames.join(' ')} ${after}`).join(', ');
    setName(merged);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    const resolvedRaid =
      type === 'watch' && raidChoice === CUSTOM_RAID_VALUE ? customRaid.trim() : raidChoice;

    if (parsedNames.length === 0) {
      setError('Vui lòng nhập tên nhân vật.');
      return;
    }
    if (overLimit) {
      setError(`Chỉ hỗ trợ tối đa ${MAX_ADD_NAMES} tên mỗi lần gửi.`);
      return;
    }
    const invalidNames = parsedNames.filter((n) => !NAME_RE.test(n));
    if (invalidNames.length > 0) {
      setError(
        `Tên nhân vật không hợp lệ (${invalidNames.slice(0, 3).join(', ')}): phải dài 2–30 ký tự, không chứa khoảng trắng hoặc ký tự đặc biệt.`,
      );
      return;
    }
    if (!resolvedRaid) {
      setError('Vui lòng chọn hoặc nhập Raid.');
      return;
    }
    if (!reason.trim()) {
      setError('Vui lòng nhập lý do.');
      return;
    }
    const trimmedLogsUrl = logsUrl.trim();
    if (trimmedLogsUrl && !/^https?:\/\//i.test(trimmedLogsUrl)) {
      setError('Link Logs phải bắt đầu bằng http:// hoặc https://.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitListAddRequest({
        type,
        name: parsedNames[0],
        names: parsedNames,
        raid: resolvedRaid,
        reason: reason.trim(),
        logsUrl: trimmedLogsUrl,
        submittedBy: submittedBy.trim(),
        imageFile,
      });
      setSkippedItems(Array.isArray(result.skipped) ? result.skipped : []);
      setFailedItems(Array.isArray(result.failed) ? result.failed : []);
      setSuccessMsg(result.message || 'Đã gửi yêu cầu duyệt qua DM tới Admin Discord.');
    } catch (err) {
      setError(err.message || 'Không thể gửi yêu cầu duyệt lúc này.');
    } finally {
      setSubmitting(false);
    }
  };

  const raidOptions = [
    ...SELECTABLE_RAIDS.map((raidOption) => ({ value: raidOption, label: raidOption })),
    ...(type === 'watch'
      ? [{ value: CUSTOM_RAID_VALUE, label: 'Khác (tự nhập)...' }]
      : []),
  ];
  const selectedRaidLabel =
    raidChoice === CUSTOM_RAID_VALUE ? 'Khác (tự nhập)...' : raidChoice;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gửi yêu cầu Add to List"
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-[#0d0d10] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-violet-400" />
            <h2 className="text-base font-semibold text-white">Add to List</h2>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-900 hover:text-white disabled:opacity-50"
            title="Đóng (Esc)"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-5 py-4">
          {successMsg ? (
            <div className="space-y-4 py-4 text-center">
              <CheckCircle2 className="mx-auto h-11 w-11 text-emerald-400" />
              <div>
                <h3 className="text-lg font-semibold text-white">Đã gửi yêu cầu duyệt!</h3>
                <p className="mt-1.5 text-sm text-zinc-400">{successMsg}</p>
                <p className="mt-1 text-xs text-zinc-500">
                  Bot Discord sẽ kiểm tra và gửi DM tới Admin phê duyệt trong giây lát.
                </p>
              </div>
              {(skippedItems.length > 0 || failedItems.length > 0) && (
                <div className="mx-auto max-w-md space-y-1.5 rounded-xl border border-zinc-800 bg-zinc-900/70 px-3.5 py-2.5 text-left text-xs">
                  {skippedItems.length > 0 && (
                    <p className="text-amber-300">
                      Bỏ qua ({skippedItems.length}):{' '}
                      <span className="text-zinc-300">
                        {skippedItems.map((item) => `${item.name} (${item.reason})`).join(', ')}
                      </span>
                    </p>
                  )}
                  {failedItems.length > 0 && (
                    <p className="text-red-300">
                      Gửi lỗi ({failedItems.length}):{' '}
                      <span className="text-zinc-300">
                        {failedItems.map((item) => item.name).join(', ')}
                      </span>
                    </p>
                  )}
                </div>
              )}
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-600 hover:text-white"
                >
                  Gửi thêm yêu cầu
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    onClose();
                  }}
                  className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500"
                >
                  Đóng
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-left">
              <div className="rounded-xl border border-violet-500/20 bg-violet-500/10 px-3.5 py-2.5 text-xs text-violet-200">
                Yêu cầu gửi từ web sẽ được chuyển qua DM tới Admin Discord để kiểm duyệt trước khi thêm vào hệ thống.
              </div>

              {error && (
                <div
                  ref={errorBoxRef}
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  <span>{error}</span>
                </div>
              )}

              {/* List type */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Danh sách <span className="text-red-400">*</span>
                </label>
                <div
                  role="radiogroup"
                  aria-label="Chọn loại danh sách"
                  className="grid grid-cols-3 gap-2"
                >
                  {LIST_OPTIONS.map((opt) => {
                    const selected = type === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        tabIndex={selected ? 0 : -1}
                        onClick={() => setType(opt.key)}
                        onKeyDown={handleListTypeKeyDown}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                          selected
                            ? opt.activeClass
                            : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                        }`}
                      >
                        <span className={`h-2 w-2 shrink-0 rounded-full ${opt.dotClass}`} />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Character Name + Raid */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                    <label htmlFor="add-char-name" className="font-medium text-zinc-300">
                      Tên nhân vật <span className="text-red-400">*</span>
                    </label>
                    {isMulti && (
                      <span
                        title={parsedNames.join(', ')}
                        className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium leading-none ${
                          overLimit
                            ? 'bg-red-500/15 text-red-300'
                            : 'bg-violet-500/15 text-violet-300'
                        }`}
                      >
                        {parsedNames.length}/{MAX_ADD_NAMES} tên
                      </span>
                    )}
                  </div>
                  <input
                    ref={nameInputRef}
                    id="add-char-name"
                    type="text"
                    required
                    maxLength={300}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    onPaste={handleNamePaste}
                    placeholder="Vd: Aiidaaaa (hoặc A, B, C)"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-violet-500"
                  />
                  {parsedNames.length > 1 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {parsedNames.map((token, idx) => {
                        const valid = NAME_RE.test(token);
                        return (
                          <span
                            key={`${token.toLowerCase()}-${idx}`}
                            title={
                              valid
                                ? token
                                : 'Tên không hợp lệ (2–30 ký tự, không ký tự đặc biệt)'
                            }
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] ${
                              valid
                                ? 'border-violet-500/30 bg-violet-500/10 text-zinc-100'
                                : 'border-red-500/40 bg-red-500/10 text-red-200'
                            }`}
                          >
                            <span className="font-mono text-[10px] text-zinc-400">
                              {idx + 1}.
                            </span>
                            <span className="max-w-[120px] truncate font-medium">{token}</span>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => handleRemoveParsedName(idx)}
                              aria-label={`Xóa ${token}`}
                              className="rounded-full p-0.5 text-zinc-400 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <X className="h-2.5 w-2.5" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div ref={raidDropdownRef} className="relative">
                  <label htmlFor="add-raid" className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Raid <span className="text-red-400">*</span>
                  </label>
                  <button
                    id="add-raid"
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={raidMenuOpen}
                    onClick={() => setRaidMenuOpen((prev) => !prev)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-left text-sm text-white outline-none transition hover:border-zinc-700 hover:bg-zinc-900 focus:border-violet-500"
                  >
                    <span className="truncate">{selectedRaidLabel}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform ${
                        raidMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {raidMenuOpen && (
                    <ul
                      role="listbox"
                      aria-labelledby="add-raid"
                      className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-zinc-700/80 bg-zinc-900 p-1 shadow-2xl shadow-black/70"
                    >
                      {raidOptions.map((option) => {
                        const selected = raidChoice === option.value;
                        return (
                          <li key={option.value}>
                            <button
                              type="button"
                              role="option"
                              aria-selected={selected}
                              onClick={() => {
                                setRaidChoice(option.value);
                                setRaidMenuOpen(false);
                              }}
                              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition ${
                                selected
                                  ? 'bg-violet-500/15 text-violet-200 hover:bg-violet-500/20'
                                  : 'bg-transparent text-zinc-200 hover:bg-zinc-800 hover:text-white'
                              }`}
                            >
                              <span className="truncate">{option.label}</span>
                              {selected && (
                                <Check className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>

              {type === 'watch' && raidChoice === CUSTOM_RAID_VALUE && (
                <div>
                  <label htmlFor="add-custom-raid" className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Tên Raid tùy chỉnh <span className="text-red-400">*</span>
                  </label>
                  <input
                    id="add-custom-raid"
                    type="text"
                    required
                    maxLength={60}
                    value={customRaid}
                    onChange={(event) => setCustomRaid(event.target.value)}
                    placeholder="Nhập tên raid..."
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-violet-500"
                  />
                </div>
              )}

              {/* Reason */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label htmlFor="add-reason" className="font-medium text-zinc-300">
                    Lý do <span className="text-red-400">*</span>
                  </label>
                  <span className="text-zinc-500">
                    {reason.length}/{MAX_REASON_LENGTH}
                  </span>
                </div>
                <textarea
                  id="add-reason"
                  rows={3}
                  required
                  maxLength={MAX_REASON_LENGTH}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Mô tả rõ lý do / tình huống..."
                  className="w-full resize-none rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-violet-500"
                />
              </div>

              {/* Link Logs (all lists) */}
              <div>
                <label htmlFor="add-logs-url" className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Link Logs (tùy chọn)
                </label>
                <input
                  id="add-logs-url"
                  type="url"
                  maxLength={300}
                  value={logsUrl}
                  onChange={(event) => setLogsUrl(event.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-violet-500"
                />
              </div>

              {/* Submitter (optional, Admin DM only) */}
              <div>
                <label htmlFor="add-submitted-by" className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Tên / Discord người gửi (tùy chọn)
                </label>
                <input
                  id="add-submitted-by"
                  type="text"
                  maxLength={60}
                  value={submittedBy}
                  onChange={(event) => setSubmittedBy(event.target.value)}
                  placeholder="Vd: ten_discord hoặc IGN của bạn"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-violet-500"
                />
                <p className="mt-1 text-[11px] text-zinc-500">
                  Chỉ hiển thị trong DM gửi Admin duyệt để xác minh — không công khai trên web.
                </p>
              </div>

              {/* Evidence Image upload */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Ảnh bằng chứng (tùy chọn, tối đa 4 MB)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div
                  onDragEnter={handleDragEnter}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className="rounded-xl"
                >
                  {!imageFile ? (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className={`flex w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed px-4 py-3.5 text-center transition ${
                        isDragging
                          ? 'border-violet-400 bg-violet-500/15 text-violet-100'
                          : 'border-zinc-700 bg-zinc-900/60 text-zinc-400 hover:border-violet-500/60 hover:text-zinc-200'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 text-xs font-medium">
                        <ImagePlus className="h-4 w-4 text-violet-400" />
                        <span>Chọn hoặc kéo-thả ảnh chụp màn hình</span>
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        Hỗ trợ dán trực tiếp bằng Ctrl+V (PNG, JPG, WEBP, GIF)
                      </span>
                    </button>
                  ) : (
                    <div
                      className={`flex items-center justify-between gap-3 rounded-xl border p-2.5 transition ${
                        isDragging
                          ? 'border-violet-400 bg-violet-500/15'
                          : 'border-zinc-800 bg-zinc-900'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {imagePreviewUrl && (
                          <img
                            src={imagePreviewUrl}
                            alt="Xem trước ảnh bằng chứng"
                            className="h-12 w-12 shrink-0 rounded-lg border border-zinc-800 object-cover"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-zinc-200">
                            {imageFile.name || 'pasted-image.png'}
                          </p>
                          <p className="text-[11px] text-zinc-500">{formatBytes(imageFile.size)}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={clearImage}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-red-300"
                        title="Bỏ ảnh"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Submit footer */}
              <div className="flex items-center justify-end gap-2 border-t border-zinc-800 pt-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="rounded-xl border border-zinc-800 px-4 py-2 text-xs font-medium text-zinc-400 hover:border-zinc-700 hover:text-zinc-200 disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {submitting
                      ? isMulti
                        ? `Đang gửi (${parsedNames.length})...`
                        : 'Đang gửi...'
                      : isMulti
                        ? `Gửi duyệt (${parsedNames.length})`
                        : 'Gửi duyệt'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
