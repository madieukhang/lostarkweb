import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronDown,
  Loader2,
  RefreshCw,
  Search,
  User,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import ClassIcon from '@/components/ClassIcon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { lockBodyScroll } from '@/lib/scrollLock';
import { parseCombatPower } from '../selectors';
import {
  useGuildMembers,
  usePreviewBibleRosterMutation,
  useSaveBibleRosterMutation,
} from '../queries';

const MAX_CHARS = 20;
const SNOWFLAKE_RE = /^\d{17,20}$/;

const STATUS_BADGE = {
  existing: {
    label: 'Đã có',
    className: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  },
  renamed: {
    label: 'Đổi tên',
    className: 'border-amber-400/35 bg-amber-400/15 text-amber-200',
  },
  new: {
    label: 'Mới',
    className: 'border-violet-500/35 bg-violet-500/15 text-violet-200',
  },
  missing: {
    label: 'Không thấy trên Bible',
    className: 'border-zinc-700 bg-zinc-800/80 text-zinc-400',
  },
};

export default function BibleRosterModal({
  open,
  mode = 'add',
  targetMember = null,
  existingAccount = null,
  onClose,
  onSaved,
}) {
  const isEdit = mode === 'edit';
  const lockedMember = Boolean(targetMember?.discordId);

  const [discordId, setDiscordId] = useState('');
  const [selectedMemberInfo, setSelectedMemberInfo] = useState(null);
  const [memberOpen, setMemberOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [seedName, setSeedName] = useState('');
  const [customAccountName, setCustomAccountName] = useState('');

  const [previewChars, setPreviewChars] = useState([]);
  const [fetchedCids, setFetchedCids] = useState([]);
  const [selectedKeys, setSelectedKeys] = useState(() => new Set());
  const [elapsedMs, setElapsedMs] = useState(null);
  const [lookupError, setLookupError] = useState('');
  const [hasLoadedPreview, setHasLoadedPreview] = useState(false);

  const autoFetchedRef = useRef(false);

  const { data: guildRes, isLoading: guildLoading } = useGuildMembers({
    enabled: open && !isEdit && !lockedMember,
  });
  const previewMutation = usePreviewBibleRosterMutation();
  const saveMutation = useSaveBibleRosterMutation();

  const guildMembers = guildRes?.data?.members || [];
  const filteredGuildMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return guildMembers.slice(0, 60);
    return guildMembers
      .filter(
        (m) =>
          m.displayName.toLowerCase().includes(q) ||
          m.username.toLowerCase().includes(q) ||
          m.discordId.includes(q),
      )
      .slice(0, 60);
  }, [guildMembers, memberSearch]);

  const runPreview = async (overrideSeed) => {
    const seed = String(overrideSeed ?? seedName).trim();
    if (!seed) {
      setLookupError('Vui lòng nhập tên 1 nhân vật bất kỳ trên lostark.bible.');
      return;
    }
    setLookupError('');
    try {
      const res = await previewMutation.mutateAsync({
        seedCharacterName: seed,
        mode,
        discordId: isEdit ? targetMember?.discordId || discordId : '',
        accountKey: isEdit ? existingAccount?.accountKey || '' : '',
        accountName: isEdit ? existingAccount?.accountName || '' : '',
      });
      const chars = res?.data?.characters || [];
      const cids = res?.data?.fetchedCids || [];
      const defaults = new Set();
      for (const ch of chars) {
        if (ch.defaultSelected && defaults.size < MAX_CHARS) {
          defaults.add(ch.key);
        }
      }
      setPreviewChars(chars);
      setFetchedCids(cids);
      setSelectedKeys(defaults);
      setElapsedMs(res?.data?.elapsedMs ?? null);
      setHasLoadedPreview(true);
      if (!isEdit && !customAccountName.trim()) {
        setCustomAccountName(seed);
      }
    } catch (err) {
      setLookupError(err?.message || 'Không thể lấy dữ liệu roster từ lostark.bible.');
      setPreviewChars([]);
      setFetchedCids([]);
      setSelectedKeys(new Set());
      setHasLoadedPreview(false);
    }
  };

  useEffect(() => {
    if (!open) return undefined;
    const unlock = lockBodyScroll();

    const initialDiscordId = targetMember?.discordId || '';
    const initialSeed = isEdit
      ? existingAccount?.characters?.[0]?.name || existingAccount?.accountName || ''
      : '';

    setDiscordId(initialDiscordId);
    setSelectedMemberInfo(targetMember || null);
    setMemberSearch('');
    setMemberOpen(false);
    setSeedName(initialSeed);
    setCustomAccountName(isEdit ? existingAccount?.accountName || '' : '');
    setPreviewChars([]);
    setFetchedCids([]);
    setSelectedKeys(new Set());
    setElapsedMs(null);
    setLookupError('');
    setHasLoadedPreview(false);
    autoFetchedRef.current = false;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      unlock();
    };
  }, [open, mode, targetMember, existingAccount, isEdit, onClose]);

  useEffect(() => {
    if (!open || !isEdit || autoFetchedRef.current) return;
    const initialSeed =
      existingAccount?.characters?.[0]?.name || existingAccount?.accountName || '';
    if (initialSeed) {
      autoFetchedRef.current = true;
      runPreview(initialSeed);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isEdit, existingAccount]);

  if (!open) return null;

  const toggleCharKey = (key) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        if (next.size >= MAX_CHARS) {
          toast.error(`Mỗi roster chỉ lưu tối đa ${MAX_CHARS} nhân vật.`);
          return prev;
        }
        next.add(key);
      }
      return next;
    });
  };

  const select1720Plus = () => {
    const next = new Set();
    for (const ch of previewChars) {
      if (ch.itemLevel >= 1720 && next.size < MAX_CHARS) next.add(ch.key);
    }
    setSelectedKeys(next);
  };

  const selectTop6 = () => {
    const next = new Set(
      [...previewChars]
        .sort((a, b) => {
          const cpDiff = parseCombatPower(b) - parseCombatPower(a);
          if (cpDiff !== 0) return cpDiff;
          return b.itemLevel - a.itemLevel;
        })
        .slice(0, 6)
        .map((c) => c.key),
    );
    setSelectedKeys(next);
  };

  const selectAllOnBible = () => {
    const next = new Set();
    for (const ch of previewChars) {
      if (ch.status !== 'missing' && next.size < MAX_CHARS) next.add(ch.key);
    }
    setSelectedKeys(next);
  };

  const handleSave = async () => {
    const cleanDiscordId = discordId.trim();
    if (!SNOWFLAKE_RE.test(cleanDiscordId)) {
      toast.error('Vui lòng chọn thành viên Discord hoặc nhập Discord ID hợp lệ (17–20 chữ số).');
      return;
    }

    const chosen = previewChars.filter((c) => selectedKeys.has(c.key));
    if (chosen.length === 0) {
      toast.error('Vui lòng chọn ít nhất 1 nhân vật.');
      return;
    }

    try {
      const res = await saveMutation.mutateAsync({
        mode,
        discordId: cleanDiscordId,
        accountKey: isEdit ? existingAccount?.accountKey || '' : '',
        accountName: isEdit
          ? existingAccount?.accountName || ''
          : customAccountName.trim() || seedName.trim() || chosen[0].charName,
        seedCharacterName: seedName.trim() || chosen[0].charName,
        selectedCharacters: chosen.map((c) => ({
          charName: c.charName,
          className: c.className,
          classId: c.classId,
          itemLevel: c.itemLevel,
          combatScore: c.combatScore,
          cid: c.cid,
          savedId: c.savedId,
        })),
        fetchedCids,
      });

      const r = res?.data?.actionResult;
      if (isEdit && r) {
        const parts = [`+${r.addedCount} mới`, `giữ ${r.keptCount}`];
        if (r.renamedCount > 0) parts.push(`${r.renamedCount} đổi tên`);
        if (r.removedCount > 0) parts.push(`-${r.removedCount} xóa`);
        toast.success(`Đã cập nhật roster ${r.accountName} (${parts.join(', ')})`);
      } else if (r) {
        toast.success(`Đã thêm roster ${r.accountName} (${r.totalCharacters} nhân vật)`);
      }

      onSaved?.(res?.data);
      onClose();
    } catch (err) {
      toast.error(err?.message || 'Không thể lưu roster.');
    }
  };

  const canSave =
    hasLoadedPreview &&
    selectedKeys.size > 0 &&
    SNOWFLAKE_RE.test(discordId.trim()) &&
    !saveMutation.isPending;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? 'Đồng bộ Roster từ lostark.bible' : 'Thêm Roster từ lostark.bible'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-[#111114] text-zinc-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-white">
              {isEdit
                ? `Đồng bộ Roster: ${existingAccount?.accountName || ''}`
                : 'Thêm Roster mới từ lostark.bible'}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              {isEdit
                ? 'So sánh danh sách nhân vật mới nhất trên lostark.bible (giữ nguyên tiến độ raid của nhân vật giữ lại / đổi tên).'
                : 'Chọn member Discord và nhập tên 1 nhân vật bất kỳ (region NA) để tải toàn bộ roster.'}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Đóng"
            className="h-8 w-8 p-0 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Discord Member selector (Add mode only) */}
          {!isEdit && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">Thành viên Discord</label>
              {lockedMember ? (
                <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-xs text-zinc-200">
                  {targetMember.avatarUrl ? (
                    <img
                      src={targetMember.avatarUrl}
                      alt={targetMember.displayName}
                      className="h-5 w-5 rounded-full object-cover"
                    />
                  ) : (
                    <User className="h-4 w-4 text-violet-400" />
                  )}
                  <span className="font-medium">{targetMember.displayName}</span>
                  {targetMember.username && (
                    <span className="font-mono text-[11px] text-zinc-500">
                      @{targetMember.username}
                    </span>
                  )}
                </div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  <Popover open={memberOpen} onOpenChange={setMemberOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-9 w-full justify-between gap-2 border-zinc-700 bg-zinc-900/80 px-3 text-xs font-normal text-zinc-200"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <User className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                          <span className="truncate">
                            {selectedMemberInfo
                              ? selectedMemberInfo.displayName
                              : guildLoading
                                ? 'Đang tải danh sách Discord...'
                                : 'Chọn member (role Lost Ark)'}
                          </span>
                        </span>
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-80 p-2">
                      <div className="relative mb-2">
                        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500" />
                        <Input
                          value={memberSearch}
                          onChange={(e) => setMemberSearch(e.target.value)}
                          placeholder="Tìm tên member..."
                          className="h-8 pl-8 text-xs"
                        />
                      </div>
                      <div className="max-h-56 space-y-0.5 overflow-y-auto pr-1">
                        {filteredGuildMembers.length === 0 ? (
                          <p className="py-4 text-center text-xs text-zinc-500">
                            Không tìm thấy thành viên.
                          </p>
                        ) : (
                          filteredGuildMembers.map((m) => {
                            const active = discordId === m.discordId;
                            return (
                              <button
                                key={m.discordId}
                                type="button"
                                onClick={() => {
                                  setDiscordId(m.discordId);
                                  setSelectedMemberInfo(m);
                                  setMemberOpen(false);
                                }}
                                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                                  active ? 'bg-zinc-800 text-white' : 'text-zinc-300 hover:bg-zinc-900'
                                }`}
                              >
                                <span className="flex min-w-0 items-center gap-2">
                                  {m.avatarUrl ? (
                                    <img
                                      src={m.avatarUrl}
                                      alt={m.displayName}
                                      className="h-5 w-5 shrink-0 rounded-full object-cover"
                                    />
                                  ) : (
                                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-[10px] font-semibold">
                                      {String(m.displayName || '?').slice(0, 1).toUpperCase()}
                                    </span>
                                  )}
                                  <span className="truncate font-medium">{m.displayName}</span>
                                </span>
                                {active && <Check className="h-3.5 w-3.5 shrink-0 text-violet-400" />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </PopoverContent>
                  </Popover>

                  <Input
                    value={discordId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDiscordId(val);
                      if (selectedMemberInfo && selectedMemberInfo.discordId !== val) {
                        setSelectedMemberInfo(null);
                      }
                    }}
                    placeholder="Hoặc dán Discord User ID..."
                    className="h-9 border-zinc-700 bg-zinc-900/80 font-mono text-xs"
                  />
                </div>
              )}
            </div>
          )}

          {/* Seed character search row */}
          <div className="grid gap-2.5 sm:grid-cols-12">
            <div className={isEdit ? 'space-y-1.5 sm:col-span-9' : 'space-y-1.5 sm:col-span-6'}>
              <label className="text-xs font-medium text-zinc-300">
                Tên nhân vật trên lostark.bible
              </label>
              <Input
                value={seedName}
                onChange={(e) => setSeedName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    runPreview();
                  }
                }}
                placeholder="VD: Crabbyarcher"
                className="h-9 border-zinc-700 bg-zinc-900/80 text-xs"
              />
            </div>

            {!isEdit && (
              <div className="space-y-1.5 sm:col-span-3">
                <label className="text-xs font-medium text-zinc-300">Tên Roster (tùy chọn)</label>
                <Input
                  value={customAccountName}
                  onChange={(e) => setCustomAccountName(e.target.value)}
                  placeholder="Mặc định = tên char"
                  className="h-9 border-zinc-700 bg-zinc-900/80 text-xs"
                />
              </div>
            )}

            <div className="flex items-end sm:col-span-3">
              <Button
                type="button"
                disabled={previewMutation.isPending || !seedName.trim()}
                onClick={() => runPreview()}
                className="h-9 w-full gap-1.5 bg-violet-600 text-xs text-white hover:bg-violet-500 disabled:opacity-50"
              >
                {previewMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                <span>{hasLoadedPreview ? 'Quét lại' : 'Tìm trên Bible'}</span>
              </Button>
            </div>
          </div>

          {/* Lookup Error */}
          {lookupError && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{lookupError}</span>
            </div>
          )}

          {/* Loading state */}
          {previewMutation.isPending && (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/60 py-10 text-xs text-zinc-400">
              <Loader2 className="h-4 w-4 animate-spin text-violet-400" />
              <span>Đang lấy roster từ lostark.bible...</span>
            </div>
          )}

          {/* Character Picker */}
          {!previewMutation.isPending && hasLoadedPreview && previewChars.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge className="border-violet-500/35 bg-violet-500/15 font-mono text-[11px] tabular-nums text-violet-200">
                    Đã chọn {selectedKeys.size} / {MAX_CHARS}
                  </Badge>
                  {elapsedMs !== null && (
                    <span className="font-mono text-[10px] text-zinc-500">
                      {previewChars.length} char · {elapsedMs}ms
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={select1720Plus}
                    className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
                  >
                    1720+
                  </button>
                  <button
                    type="button"
                    onClick={selectTop6}
                    className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
                  >
                    Top 6
                  </button>
                  {isEdit && (
                    <button
                      type="button"
                      onClick={selectAllOnBible}
                      className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
                    >
                      Chọn hết Bible
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedKeys(new Set())}
                    className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
                  >
                    Bỏ chọn
                  </button>
                </div>
              </div>

              <div className="grid max-h-[340px] gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
                {previewChars.map((ch) => {
                  const checked = selectedKeys.has(ch.key);
                  const badge = STATUS_BADGE[ch.status] || STATUS_BADGE.new;
                  return (
                    <button
                      key={ch.key}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => toggleCharKey(ch.key)}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                        checked
                          ? 'border-violet-500/50 bg-violet-500/12 text-white'
                          : 'border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                            checked
                              ? 'border-violet-400 bg-violet-600 text-white'
                              : 'border-zinc-700 bg-zinc-900'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        <ClassIcon classId={ch.classId} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            {ch.status === 'renamed' && ch.savedName && (
                              <>
                                <span className="truncate text-[11px] text-zinc-500 line-through">
                                  {ch.savedName}
                                </span>
                                <ArrowRight className="h-2.5 w-2.5 shrink-0 text-amber-400" />
                              </>
                            )}
                            <span className="truncate text-xs font-semibold">{ch.charName}</span>
                          </div>
                          <div className="flex items-center gap-1.5 font-mono text-[10px] text-zinc-400">
                            <span>{ch.itemLevel.toFixed(0)}</span>
                            <span>·</span>
                            <span
                              className={
                                ch.role === 'support' ? 'font-semibold text-emerald-300' : ''
                              }
                            >
                              {ch.role === 'support' ? 'SUP' : 'DPS'}
                            </span>
                            {ch.combatScore && ch.combatScore !== '?' && (
                              <>
                                <span>·</span>
                                <span className="truncate">{ch.combatScore}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {isEdit && (
                        <Badge className={`shrink-0 text-[9px] ${badge.className}`}>
                          {badge.label}
                        </Badge>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-zinc-800 bg-zinc-950/80 px-5 py-3">
          <span className="text-[11px] text-zinc-500">
            {isEdit
              ? 'Nhân vật bỏ chọn sẽ bị xóa khỏi roster khi lưu.'
              : 'User mới sẽ mặc định bật Local Sync (khớp bot).'}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="h-8 border-zinc-700 bg-zinc-900 text-xs text-zinc-200 hover:bg-zinc-800"
            >
              Hủy
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!canSave}
              onClick={handleSave}
              className="h-8 gap-1.5 bg-violet-600 text-xs text-white hover:bg-violet-500 disabled:opacity-45"
            >
              {saveMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{isEdit ? 'Cập nhật Roster' : 'Lưu Roster'}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
