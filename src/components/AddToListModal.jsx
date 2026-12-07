import { AlertCircle, CheckCircle2, ImagePlus, LoaderCircle, Send, ShieldAlert, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { submitListAddRequest } from '../lib/api';
import { SELECTABLE_RAIDS } from '../lib/raids';

const LIST_OPTIONS = [
  {
    key: 'black',
    icon: '⛔',
    label: 'Blacklist',
    activeClass: 'border-red-500/60 bg-red-500/15 text-red-200',
  },
  {
    key: 'watch',
    icon: '⚠️',
    label: 'Watchlist',
    activeClass: 'border-amber-400/60 bg-amber-400/15 text-amber-200',
  },
  {
    key: 'white',
    icon: '✅',
    label: 'Whitelist',
    activeClass: 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200',
  },
];

const CUSTOM_RAID_VALUE = '__custom__';
const MAX_REASON_LENGTH = 1000;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AddToListModal({ open, onClose }) {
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

  const fileInputRef = useRef(null);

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
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  useEffect(() => {
    if (!imagePreviewUrl) return undefined;
    return () => URL.revokeObjectURL(imagePreviewUrl);
  }, [imagePreviewUrl]);

  useEffect(() => {
    if (!open) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !submitting) {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, submitting, onClose]);

  useEffect(() => {
    if (type !== 'watch' && raidChoice === CUSTOM_RAID_VALUE) {
      setRaidChoice(SELECTABLE_RAIDS[0]);
      setCustomRaid('');
    }
  }, [type, raidChoice]);

  if (!open) return null;

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setError('Chỉ hỗ trợ ảnh PNG, JPG, WEBP hoặc GIF.');
      event.target.value = '';
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('Ảnh bằng chứng tối đa 4 MB.');
      event.target.value = '';
      return;
    }
    setError('');
    setImageFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreviewUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    const resolvedRaid =
      type === 'watch' && raidChoice === CUSTOM_RAID_VALUE ? customRaid.trim() : raidChoice;

    if (!name.trim()) {
      setError('Vui lòng nhập tên nhân vật.');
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

    setSubmitting(true);
    try {
      const result = await submitListAddRequest({
        type,
        name: name.trim(),
        raid: resolvedRaid,
        reason: reason.trim(),
        logsUrl: type === 'watch' ? logsUrl.trim() : '',
        submittedBy: submittedBy.trim(),
        imageFile,
      });
      setSuccessMsg(result.message || 'Đã gửi yêu cầu tới Admin Discord để duyệt.');
    } catch (err) {
      setError(err.message || 'Không thể gửi yêu cầu duyệt lúc này.');
    } finally {
      setSubmitting(false);
    }
  };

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
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl">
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
                <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  <span>{error}</span>
                </div>
              )}

              {/* List type */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Danh sách <span className="text-red-400">*</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {LIST_OPTIONS.map((opt) => {
                    const selected = type === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setType(opt.key)}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                          selected
                            ? opt.activeClass
                            : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                        }`}
                      >
                        <span>{opt.icon}</span>
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Character Name + Raid */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="add-char-name" className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Tên nhân vật <span className="text-red-400">*</span>
                  </label>
                  <input
                    id="add-char-name"
                    type="text"
                    required
                    maxLength={30}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Vd: Aiidaaaa"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-violet-500"
                  />
                </div>

                <div>
                  <label htmlFor="add-raid" className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Raid <span className="text-red-400">*</span>
                  </label>
                  <select
                    id="add-raid"
                    value={raidChoice}
                    onChange={(event) => setRaidChoice(event.target.value)}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-violet-500"
                  >
                    {SELECTABLE_RAIDS.map((raidOption) => (
                      <option key={raidOption} value={raidOption}>
                        {raidOption}
                      </option>
                    ))}
                    {type === 'watch' && (
                      <option value={CUSTOM_RAID_VALUE}>Khác (tự nhập)...</option>
                    )}
                  </select>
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
                  className="w-full resize-y rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-violet-500"
                />
              </div>

              {/* Logs URL (Watchlist only) */}
              {type === 'watch' && (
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
              )}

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

                {!imageFile ? (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-700 bg-zinc-900/60 px-4 py-3 text-xs text-zinc-400 transition hover:border-violet-500/60 hover:text-zinc-200"
                  >
                    <ImagePlus className="h-4 w-4 text-violet-400" />
                    <span>Chọn ảnh chụp màn hình (PNG, JPG, WEBP, GIF)</span>
                  </button>
                ) : (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      {imagePreviewUrl && (
                        <img
                          src={imagePreviewUrl}
                          alt="Xem trước ảnh bằng chứng"
                          className="h-12 w-12 shrink-0 rounded-lg border border-zinc-800 object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-zinc-200">{imageFile.name}</p>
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
                  <span>{submitting ? 'Đang gửi...' : 'Gửi duyệt'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
