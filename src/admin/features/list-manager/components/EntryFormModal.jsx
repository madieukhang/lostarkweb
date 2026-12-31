import { ImagePlus, Loader2, Save, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { SELECTABLE_RAIDS } from '@/lib/raids';
import { lockBodyScroll } from '@/lib/scrollLock';
import {
  extractClipboardImageFile,
  formatByteSize,
  validateManualImageFile,
} from '../../local-sync/supportEvidenceCanvas';
import { useCreateEntryMutation, useUpdateEntryMutation } from '../queries';

const LIST_TYPES = [
  { id: 'black', label: 'Blacklist' },
  { id: 'watch', label: 'Watchlist' },
  { id: 'white', label: 'Whitelist' },
  { id: 'trusted', label: 'Trusted User' },
];

const MOVABLE_TYPES = LIST_TYPES.filter((t) => t.id !== 'trusted');

export default function EntryFormModal({ open, mode = 'create', defaultType = 'black', entry = null, onClose }) {
  const [targetType, setTargetType] = useState(defaultType);
  const [name, setName] = useState('');
  const [reason, setReason] = useState('');
  const [raid, setRaid] = useState('Other');
  const [customRaid, setCustomRaid] = useState('');
  const [logsUrl, setLogsUrl] = useState('');
  const [scope, setScope] = useState('global');
  const [guildId, setGuildId] = useState('');
  const [altsText, setAltsText] = useState('');
  const [noteMode, setNoteMode] = useState('overwrite');
  const [formError, setFormError] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState('');
  const fileInputRef = useRef(null);
  const imagePreviewUrlRef = useRef('');

  const createMutation = useCreateEntryMutation();
  const updateMutation = useUpdateEntryMutation();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;
  const isTrusted = targetType === 'trusted';

  const replaceImage = useCallback((file) => {
    if (imagePreviewUrlRef.current) {
      URL.revokeObjectURL(imagePreviewUrlRef.current);
      imagePreviewUrlRef.current = '';
    }
    if (!file) {
      setImageFile(null);
      setImagePreviewUrl('');
      return;
    }
    const nextUrl = URL.createObjectURL(file);
    imagePreviewUrlRef.current = nextUrl;
    setImageFile(file);
    setImagePreviewUrl(nextUrl);
  }, []);

  const handleAttachFile = useCallback(
    (file) => {
      const check = validateManualImageFile(file);
      if (!check.ok) {
        setFormError(check.message);
        return;
      }
      setFormError('');
      replaceImage(file);
    },
    [replaceImage],
  );

  useEffect(
    () => () => {
      if (imagePreviewUrlRef.current) {
        URL.revokeObjectURL(imagePreviewUrlRef.current);
        imagePreviewUrlRef.current = '';
      }
    },
    [],
  );

  useEffect(() => {
    if (!open || mode !== 'create' || isTrusted) return undefined;
    const handlePaste = (e) => {
      const pasted = extractClipboardImageFile(e.clipboardData);
      if (!pasted) return;
      e.preventDefault();
      handleAttachFile(pasted);
      toast.info('Đã dán ảnh bằng chứng từ clipboard.');
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [open, mode, isTrusted, handleAttachFile]);

  useEffect(() => {
    if (isTrusted && imageFile) {
      replaceImage(null);
    }
  }, [isTrusted, imageFile, replaceImage]);

  useEffect(() => {
    if (!open) return undefined;
    const unlock = lockBodyScroll();
    const handleKey = (e) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      unlock();
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose, isSubmitting]);

  useEffect(() => {
    if (!open) {
      replaceImage(null);
      return;
    }
    setFormError('');
    setNoteMode('overwrite');
    replaceImage(null);

    if (mode === 'edit' && entry) {
      setTargetType(entry.listType);
      setName(entry.name || '');
      setReason(entry.reason || '');
      const entryRaid = entry.raid || '';
      if (!entryRaid) {
        setRaid('');
        setCustomRaid('');
      } else if (SELECTABLE_RAIDS.includes(entryRaid)) {
        setRaid(entryRaid);
        setCustomRaid('');
      } else {
        setRaid('__custom__');
        setCustomRaid(entryRaid);
      }
      setLogsUrl(entry.logsUrl || '');
      setScope(entry.scope === 'server' ? 'server' : 'global');
      setGuildId(entry.guildId || '');
      setAltsText((entry.allCharacters || []).join(', '));
    } else {
      setTargetType(defaultType === 'all' ? 'black' : defaultType);
      setName('');
      setReason('');
      setRaid(SELECTABLE_RAIDS[0] || 'Other');
      setCustomRaid('');
      setLogsUrl('');
      setScope('global');
      setGuildId('');
      setAltsText('');
    }
  }, [open, mode, entry, defaultType]);

  if (!open) return null;

  const effectiveTypeOptions =
    mode === 'edit'
      ? entry?.listType === 'trusted'
        ? LIST_TYPES.filter((t) => t.id === 'trusted')
        : MOVABLE_TYPES
      : LIST_TYPES;

  const resolvedRaid = raid === '__custom__' ? customRaid.trim() : raid;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError('');

    const cleanName = name.trim();
    const cleanReason = reason.trim();
    if (cleanName.length < 2 || cleanName.length > 32) {
      setFormError('Tên nhân vật phải từ 2 đến 32 ký tự.');
      return;
    }
    if (!isTrusted && !cleanReason) {
      setFormError('Vui lòng nhập lý do.');
      return;
    }
    if (cleanReason.length > 1000) {
      setFormError('Lý do tối đa 1000 ký tự.');
      return;
    }
    if (targetType === 'black' && scope === 'server' && !/^\d{17,20}$/.test(guildId.trim())) {
      setFormError('Guild ID phải là Discord snowflake (17–20 chữ số).');
      return;
    }

    const payload = {
      name: cleanName,
      reason: cleanReason,
      allCharacters: altsText,
      ...(mode === 'create' ? { type: targetType } : { currentType: entry.listType, targetType }),
      ...(!isTrusted
        ? {
            raid: resolvedRaid,
            logsUrl: logsUrl.trim(),
            ...(mode === 'edit' ? { noteMode } : {}),
          }
        : {}),
      ...(targetType === 'black'
        ? {
            scope,
            guildId: scope === 'server' ? guildId.trim() : '',
          }
        : {}),
      ...(mode === 'create' && !isTrusted && imageFile ? { imageFile } : {}),
    };

    try {
      if (mode === 'create') {
        await createMutation.mutateAsync(payload);
        toast.success(`Đã thêm "${cleanName}" vào ${targetType}.`);
      } else {
        const res = await updateMutation.mutateAsync({ id: entry.id, payload });
        const moved = res?.data?.movedFrom;
        toast.success(
          moved
            ? `Đã chuyển "${cleanName}" từ ${moved} sang ${targetType}.`
            : `Đã cập nhật "${cleanName}".`,
        );
      }
      onClose();
    } catch (err) {
      setFormError(err?.message || 'Thao tác thất bại.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'create' ? 'Thêm entry mới' : `Chỉnh sửa ${entry?.name || ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-[#111114] text-zinc-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-white">
            {mode === 'create' ? 'Thêm nhân vật mới' : `Chỉnh sửa · ${entry?.name}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Đóng"
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 overflow-y-auto px-5 py-4 text-xs">
          {/* List type */}
          <div className="space-y-1">
            <label className="font-medium text-zinc-300">
              {mode === 'edit' ? 'Danh sách (có thể chuyển giữa Black / Watch / White)' : 'Danh sách'}
            </label>
            <select
              value={targetType}
              onChange={(e) => setTargetType(e.target.value)}
              disabled={effectiveTypeOptions.length <= 1}
              className="h-9 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs text-white outline-none focus:border-violet-500 disabled:opacity-60"
            >
              {effectiveTypeOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Character name */}
          <div className="space-y-1">
            <label className="font-medium text-zinc-300">Tên nhân vật *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={32}
              placeholder="Ví dụ: Lazy"
              className="h-9 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs text-white placeholder-zinc-500 outline-none focus:border-violet-500"
            />
          </div>

          {/* Blacklist scope */}
          {targetType === 'black' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="font-medium text-zinc-300">Phạm vi (Scope)</label>
                <select
                  value={scope}
                  onChange={(e) => setScope(e.target.value)}
                  className="h-9 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs text-white outline-none focus:border-violet-500"
                >
                  <option value="global">Global (hiển thị public)</option>
                  <option value="server">Server-scoped ([S])</option>
                </select>
              </div>
              {scope === 'server' && (
                <div className="space-y-1">
                  <label className="font-medium text-zinc-300">Discord Guild ID *</label>
                  <input
                    type="text"
                    value={guildId}
                    onChange={(e) => setGuildId(e.target.value)}
                    placeholder="1185060903515848744"
                    className="h-9 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 font-mono text-xs text-white placeholder-zinc-500 outline-none focus:border-violet-500"
                  />
                </div>
              )}
            </div>
          )}

          {/* Raid & Logs URL */}
          {!isTrusted && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="font-medium text-zinc-300">Raid</label>
                <select
                  value={raid}
                  onChange={(e) => setRaid(e.target.value)}
                  className="h-9 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs text-white outline-none focus:border-violet-500"
                >
                  <option value="">(Trống)</option>
                  {SELECTABLE_RAIDS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                  <option value="__custom__">Khác (tự nhập)...</option>
                </select>
              </div>
              {raid === '__custom__' && (
                <div className="space-y-1">
                  <label className="font-medium text-zinc-300">Tên Raid tùy chỉnh</label>
                  <input
                    type="text"
                    value={customRaid}
                    onChange={(e) => setCustomRaid(e.target.value)}
                    maxLength={80}
                    placeholder="Ví dụ: Brelshaza Hard"
                    className="h-9 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs text-white placeholder-zinc-500 outline-none focus:border-violet-500"
                  />
                </div>
              )}
              <div className={raid === '__custom__' ? 'space-y-1 sm:col-span-2' : 'space-y-1'}>
                <label className="font-medium text-zinc-300">Logs URL (tùy chọn)</label>
                <input
                  type="url"
                  value={logsUrl}
                  onChange={(e) => setLogsUrl(e.target.value)}
                  placeholder="https://lostark.bible/..."
                  className="h-9 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs text-white placeholder-zinc-500 outline-none focus:border-violet-500"
                />
              </div>
            </div>
          )}

          {/* Reason */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="font-medium text-zinc-300">
                Lý do {!isTrusted && '*'}
              </label>
              <span className="font-mono text-[10px] text-zinc-500">{reason.length}/1000</span>
            </div>
            <textarea
              rows={3}
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={isTrusted ? 'Ghi chú tin cậy (tùy chọn)...' : 'Mô tả chi tiết lý do...'}
              className="w-full resize-none rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-violet-500"
            />
          </div>

          {/* Note mode on edit */}
          {mode === 'edit' && !isTrusted && (
            <div className="space-y-1">
              <label className="font-medium text-zinc-300">Cách cập nhật lịch sử notes</label>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 p-1">
                <button
                  type="button"
                  onClick={() => setNoteMode('overwrite')}
                  className={`rounded-md py-1.5 text-[11px] font-medium transition ${
                    noteMode === 'overwrite'
                      ? 'bg-violet-600 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Ghi đè note mới nhất
                </button>
                <button
                  type="button"
                  onClick={() => setNoteMode('append')}
                  className={`rounded-md py-1.5 text-[11px] font-medium transition ${
                    noteMode === 'append'
                      ? 'bg-violet-600 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Thêm vào lịch sử notes
                </button>
              </div>
            </div>
          )}

          {/* Evidence Image (create mode, non-trusted) */}
          {mode === 'create' && !isTrusted && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="font-medium text-zinc-300">Ảnh bằng chứng (tùy chọn)</label>
                <span className="text-[10px] text-zinc-500">PNG/JPG/WEBP/GIF ≤ 4 MB</span>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) handleAttachFile(file);
                }}
              />
              {imagePreviewUrl && imageFile ? (
                <div className="flex items-center justify-between gap-2.5 rounded-lg border border-zinc-800 bg-zinc-950 p-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <a
                      href={imagePreviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Mở ảnh kích thước đầy đủ"
                      className="block h-12 w-20 shrink-0 overflow-hidden rounded border border-zinc-800 bg-zinc-900"
                    >
                      <img
                        src={imagePreviewUrl}
                        alt="Xem trước bằng chứng"
                        className="h-full w-full object-cover"
                      />
                    </a>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-zinc-200">{imageFile.name}</p>
                      <p className="font-mono text-[10px] text-zinc-500">
                        {formatByteSize(imageFile.size)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-zinc-700 bg-zinc-900 px-2 text-[11px] font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
                    >
                      Đổi ảnh
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      aria-label="Gỡ ảnh bằng chứng"
                      onClick={() => replaceImage(null)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-700 bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const dropped = e.dataTransfer?.files?.[0];
                    if (dropped) handleAttachFile(dropped);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-700 bg-zinc-950 px-3 py-3 text-xs text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200 disabled:opacity-50"
                >
                  <ImagePlus className="h-4 w-4" />
                  <span>Chọn ảnh, kéo thả, hoặc Ctrl+V dán screenshot</span>
                </button>
              )}
            </div>
          )}

          {/* Alts */}
          <div className="space-y-1">
            <label className="font-medium text-zinc-300">
              Tracked Alts (phân tách bằng dấu phẩy hoặc xuống dòng)
            </label>
            <textarea
              rows={2}
              value={altsText}
              onChange={(e) => setAltsText(e.target.value)}
              placeholder="AltOne, AltTwo, ..."
              className="w-full resize-none rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-violet-500"
            />
            <p className="text-[10px] text-zinc-500">
              Tên chính sẽ luôn được giữ trong danh sách. Tối đa 60 nhân vật.
            </p>
          </div>

          {formError && (
            <p className="rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-zinc-800 pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubmitting}
              onClick={onClose}
              className="h-8 border-zinc-700 bg-zinc-900 text-xs text-zinc-200 hover:bg-zinc-800"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting}
              className="h-8 gap-1.5 bg-violet-600 text-xs text-white hover:bg-violet-500"
            >
              {isSubmitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{mode === 'create' ? 'Thêm mới' : 'Lưu thay đổi'}</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
