import {
  AlertTriangle,
  Check,
  ChevronDown,
  Coins,
  Eye,
  EyeOff,
  Folder,
  Loader2,
  Lock,
  Pin,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import ClassIcon from '@/components/ClassIcon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useCharacterRaidConfigMutation,
  useGoldEarnersMutation,
  useMemberRosterDetail,
  useRemoveAccountMutation,
  useRemoveCharacterMutation,
} from '../queries';
import { formatCombatPower } from '../selectors';
import BibleRosterModal from './BibleRosterModal';

const GOLD_EARNER_CAP = 6;

function formatGold(value) {
  const num = Number(value) || 0;
  return num.toLocaleString('en-US');
}

function ModePickerPopover({ raid, disabled, onPickMode, onCancelPending }) {
  const [open, setOpen] = useState(false);
  const availableModes = Array.isArray(raid?.availableModes) ? raid.availableModes : [];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 text-[11px] font-medium text-zinc-200 transition hover:border-violet-500/50 hover:bg-zinc-800 disabled:opacity-50"
        >
          <span>{raid.modeLabel}</span>
          <ChevronDown className="h-3 w-3 text-zinc-400" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-52 space-y-1 p-1.5">
        {availableModes.map((mode) => {
          const isCurrent = mode.modeKey === raid.modeKey;
          const isPending = mode.modeKey === raid.pendingModeKey;
          return (
            <button
              key={mode.modeKey}
              type="button"
              disabled={!mode.eligible || disabled}
              onClick={() => {
                setOpen(false);
                if (!isCurrent || isPending) onPickMode(mode.modeKey);
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition disabled:cursor-not-allowed disabled:opacity-40 ${
                isCurrent ? 'bg-zinc-800 text-white' : 'text-zinc-300 hover:bg-zinc-900'
              }`}
            >
              <span>
                {mode.label}
                {mode.manualOnly ? ' (manual)' : ''}
                {mode.retired ? ' (retired)' : ''}
              </span>
              <span className="flex items-center gap-1 font-mono text-[10px] text-zinc-500">
                {isCurrent && <Check className="h-3.5 w-3.5 text-violet-400" />}
                {!isCurrent && isPending && <span className="text-amber-300">Chờ</span>}
                {!isCurrent && !isPending && <span>{mode.minItemLevel}</span>}
              </span>
            </button>
          );
        })}

        {raid.pendingModeKey && (
          <div className="border-t border-zinc-800 pt-1">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onCancelPending();
              }}
              className="flex w-full items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-400/15"
            >
              <X className="h-3 w-3" />
              <span>
                {raid.pendingModeAuto ? 'Giữ độ khó này tuần sau' : 'Hủy đổi mode tuần sau'}
              </span>
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

export default function RosterManageTab({ discordId, enabled, onAllAccountsRemoved }) {
  const { data: response, isLoading, isError, error, refetch } = useMemberRosterDetail(discordId, {
    enabled,
  });

  const goldEarnersMutation = useGoldEarnersMutation();
  const raidConfigMutation = useCharacterRaidConfigMutation();
  const removeCharMutation = useRemoveCharacterMutation();
  const removeAccountMutation = useRemoveAccountMutation();

  const [expandedCharIds, setExpandedCharIds] = useState(() => new Set());
  const [confirmCharKey, setConfirmCharKey] = useState(null);
  const [confirmAccountKey, setConfirmAccountKey] = useState(null);
  const [confirmAccountText, setConfirmAccountText] = useState('');
  const [bibleModalState, setBibleModalState] = useState(null);

  const detail = response?.data || null;
  const accounts = detail?.accounts || [];

  const toggleCharExpand = (key) => {
    setExpandedCharIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleToggleGoldEarner = async (account, character) => {
    const chars = account.characters || [];
    const currentEarners = chars.filter((c) => c.isGoldEarner);
    const currentEarnerIds = currentEarners.map((c) => c.id);

    const isCurrentlyEarner = character.isGoldEarner;
    let nextIds;
    let trimmedToTopSix = false;
    if (isCurrentlyEarner) {
      const remaining = currentEarners.filter((c) => c.id !== character.id);
      if (remaining.length > GOLD_EARNER_CAP) {
        nextIds = [...remaining]
          .sort((a, b) => (Number(b.itemLevel) || 0) - (Number(a.itemLevel) || 0))
          .slice(0, GOLD_EARNER_CAP)
          .map((c) => c.id);
        trimmedToTopSix = true;
      } else {
        nextIds = remaining.map((c) => c.id);
      }
    } else {
      if (currentEarnerIds.length >= GOLD_EARNER_CAP) {
        toast.error(`Mỗi roster chỉ được chọn tối đa ${GOLD_EARNER_CAP} Gold Earner.`);
        return;
      }
      nextIds = [...currentEarnerIds, character.id];
    }

    try {
      await goldEarnersMutation.mutateAsync({
        discordId,
        accountKey: account.accountKey,
        accountName: account.accountName,
        characterIds: nextIds,
      });
      toast.success(
        trimmedToTopSix
          ? `Đã bỏ ${character.name} và tự chốt lại 6 Gold Earner cao nhất`
          : isCurrentlyEarner
            ? `Đã bỏ Gold Earner cho ${character.name}`
            : `Đã bật Gold Earner cho ${character.name}`,
      );
    } catch (err) {
      toast.error(err?.message || 'Cập nhật Gold Earner thất bại.');
    }
  };

  const handleClampTopSixGoldEarners = async (account) => {
    const chars = account.characters || [];
    const existingEarners = chars.filter((c) => c.isGoldEarner);
    const pool = existingEarners.length > 0 ? existingEarners : chars;
    const nextIds = [...pool]
      .sort((a, b) => (Number(b.itemLevel) || 0) - (Number(a.itemLevel) || 0))
      .slice(0, GOLD_EARNER_CAP)
      .map((c) => c.id);

    try {
      await goldEarnersMutation.mutateAsync({
        discordId,
        accountKey: account.accountKey,
        accountName: account.accountName,
        characterIds: nextIds,
      });
      toast.success(`Đã chốt Top ${nextIds.length} Gold Earner theo iLvl cho ${account.accountName}`);
    } catch (err) {
      toast.error(err?.message || 'Chốt Top 6 Gold Earner thất bại.');
    }
  };

  const handleUpdateRaidConfig = async (account, character, raid, patch, successMsg) => {
    try {
      const res = await raidConfigMutation.mutateAsync({
        discordId,
        accountKey: account.accountKey,
        accountName: account.accountName,
        characterId: character.id,
        characterName: character.name,
        raidKey: raid.raidKey,
        ...patch,
      });
      const modeOutcome = res?.data?.actionResult?.modeOutcome;
      if (modeOutcome === 'deferred') {
        toast.success(`Đã xếp lịch đổi mode cho ${raid.raidLabel} từ tuần sau.`);
      } else if (modeOutcome === 'cancelled') {
        toast.success(`Đã hủy lịch đổi mode cho ${raid.raidLabel}.`);
      } else {
        toast.success(successMsg);
      }
    } catch (err) {
      toast.error(err?.message || 'Cập nhật cấu hình raid thất bại.');
    }
  };

  const handleRemoveCharacter = async (account, character) => {
    try {
      const res = await removeCharMutation.mutateAsync({
        discordId,
        accountKey: account.accountKey,
        accountName: account.accountName,
        characterId: character.id,
        characterName: character.name,
      });
      setConfirmCharKey(null);
      const reseededTo = res?.data?.actionResult?.reseededTo;
      toast.success(
        reseededTo
          ? `Đã xóa ${character.name}. Tên roster đổi sang ${reseededTo}.`
          : `Đã xóa ${character.name} khỏi ${account.accountName}.`,
      );
    } catch (err) {
      toast.error(err?.message || 'Không thể xóa nhân vật.');
    }
  };

  const handleRemoveAccount = async (account) => {
    if (confirmAccountText.trim() !== account.accountName) return;
    try {
      const res = await removeAccountMutation.mutateAsync({
        discordId,
        accountKey: account.accountKey,
        accountName: account.accountName,
      });
      setConfirmAccountKey(null);
      setConfirmAccountText('');
      toast.success(`Đã xóa roster ${account.accountName}.`);
      if ((res?.data?.actionResult?.remainingAccounts || 0) === 0) {
        onAllAccountsRemoved?.();
      }
    } catch (err) {
      toast.error(err?.message || 'Không thể xóa roster.');
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-28 w-full rounded-xl bg-zinc-900" />
        <Skeleton className="h-28 w-full rounded-xl bg-zinc-900" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-200">
        <p className="font-medium">Không tải được chi tiết roster.</p>
        <p className="mt-1 text-red-200/80">{error?.message}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          className="mt-3 h-7 border-red-400/40 bg-red-500/10 text-xs text-red-100"
        >
          Thử lại
        </Button>
      </div>
    );
  }

  if (accounts.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-800 p-8 text-center text-xs text-zinc-400">
        Member này hiện không còn roster nào trong DB.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex-1 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-[11px] text-amber-200">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              Ghi trực tiếp vào MongoDB (optimistic lock <code className="font-mono">__v</code>). Hiển thị cả char &lt; 1720 và raid ẩn.
            </span>
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => setBibleModalState({ mode: 'add', account: null })}
          className="h-8 shrink-0 gap-1 bg-violet-600 px-2.5 text-xs text-white hover:bg-violet-500"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Thêm Roster</span>
        </Button>
      </div>

      {accounts.map((account) => {
        const confirmingAcc = confirmAccountKey === account.accountKey;
        const canDeleteAcc = confirmAccountText.trim() === account.accountName;
        const isMutatingGold = goldEarnersMutation.isPending;

        return (
          <section
            key={account.accountKey}
            className="space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5"
          >
            {/* Account header */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <Folder className="h-4 w-4 shrink-0 text-violet-400" />
                <h3 className="truncate text-sm font-semibold text-white">
                  {account.accountName}
                </h3>
                <Badge
                  className={`font-mono text-[10px] tabular-nums ${
                    account.goldEarnerCount > GOLD_EARNER_CAP
                      ? 'border-red-500/40 bg-red-500/15 text-red-200'
                      : account.goldEarnerCount === GOLD_EARNER_CAP
                        ? 'border-amber-400/35 bg-amber-400/15 text-amber-200'
                        : 'border-zinc-700 bg-zinc-800 text-zinc-300'
                  }`}
                >
                  <Coins className="mr-1 h-2.5 w-2.5" />
                  {account.goldEarnerCount > GOLD_EARNER_CAP
                    ? `${account.goldEarnerCount}/${GOLD_EARNER_CAP} Gold · Vượt cap`
                    : `${account.goldEarnerCount}/${GOLD_EARNER_CAP} Gold`}
                </Badge>
                {account.goldEarnerCount > GOLD_EARNER_CAP && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={isMutatingGold}
                    onClick={() => handleClampTopSixGoldEarners(account)}
                    className="h-6 bg-amber-500/20 px-2 text-[10px] font-medium text-amber-200 hover:bg-amber-500/30"
                  >
                    Chốt Top 6 iLvl
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span
                  title="Tổng vàng tuần (bao gồm bound gold)"
                  className="font-mono text-[11px] tabular-nums text-amber-300"
                >
                  {formatGold(account.gold.earned)} / {formatGold(account.gold.total)}g
                  {account.gold.totalBound > 0 && (
                    <span className="ml-1 text-zinc-400">
                      (🔒 {formatGold(account.gold.totalBound)})
                    </span>
                  )}
                </span>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setBibleModalState({ mode: 'edit', account })}
                  title={`Đồng bộ roster ${account.accountName} từ lostark.bible`}
                  className="h-7 gap-1 px-2 text-[11px] text-violet-300 hover:bg-violet-500/15 hover:text-violet-200"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span className="hidden sm:inline">Đồng bộ Bible</span>
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (confirmingAcc) {
                      setConfirmAccountKey(null);
                      setConfirmAccountText('');
                    } else {
                      setConfirmAccountKey(account.accountKey);
                      setConfirmAccountText('');
                    }
                  }}
                  title={`Xóa roster ${account.accountName}`}
                  className="h-7 gap-1 px-2 text-[11px] text-red-300 hover:bg-red-500/15 hover:text-red-200"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Xóa Roster</span>
                </Button>
              </div>
            </div>

            {/* 2-step delete account confirmation */}
            {confirmingAcc && (
              <div className="space-y-2 rounded-lg border border-red-500/35 bg-red-500/10 p-3 text-xs">
                <p className="text-red-200">
                  Hành động này xóa vĩnh viễn roster <strong>{account.accountName}</strong> (
                  {account.characters.length} nhân vật) khỏi MongoDB. Nhập chính xác tên roster để
                  xác nhận:
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    value={confirmAccountText}
                    onChange={(e) => setConfirmAccountText(e.target.value)}
                    placeholder={account.accountName}
                    className="h-8 max-w-[220px] border-red-400/40 bg-zinc-950 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={!canDeleteAcc || removeAccountMutation.isPending}
                    onClick={() => handleRemoveAccount(account)}
                    className="h-8 gap-1 bg-red-600 text-xs text-white hover:bg-red-500 disabled:opacity-40"
                  >
                    {removeAccountMutation.isPending && (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    )}
                    <span>Xác nhận xóa vĩnh viễn</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setConfirmAccountKey(null);
                      setConfirmAccountText('');
                    }}
                    className="h-8 border-zinc-700 bg-zinc-900 text-xs text-zinc-200"
                  >
                    Hủy
                  </Button>
                </div>
              </div>
            )}

            {/* Character rows */}
            <div className="space-y-2">
              {account.characters.map((character) => {
                const charKey = `${account.accountKey}:${character.id}`;
                const isExpanded = expandedCharIds.has(charKey);
                const confirmingChar = confirmCharKey === charKey;
                const capReached =
                  !character.isGoldEarner && account.goldEarnerCount >= GOLD_EARNER_CAP;

                return (
                  <div
                    key={character.id}
                    className="overflow-hidden rounded-xl border border-zinc-800 bg-[#111114]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleCharExpand(charKey)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <ChevronDown
                          className={`h-3.5 w-3.5 shrink-0 text-zinc-500 transition-transform ${
                            isExpanded ? 'rotate-180 text-violet-300' : ''
                          }`}
                        />
                        <ClassIcon classId={character.classId} size="sm" />
                        <span className="truncate text-xs font-semibold text-white">
                          {character.name}
                        </span>
                        {(() => {
                          const cpText = formatCombatPower(character);
                          return cpText ? (
                            <span className="font-mono text-[11px] font-semibold tabular-nums text-zinc-200">
                              CP {cpText}
                            </span>
                          ) : null;
                        })()}
                        <span className="font-mono text-[11px] tabular-nums text-zinc-500">
                          {character.itemLevel.toFixed(0)}
                        </span>
                        {!character.raidCheckEligible && (
                          <span className="rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
                            &lt;1720
                          </span>
                        )}
                        {character.publicLogDisabled && (
                          <Lock className="h-3 w-3 shrink-0 text-amber-300" />
                        )}
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isMutatingGold || capReached}
                          onClick={() => handleToggleGoldEarner(account, character)}
                          title={
                            character.isGoldEarner
                              ? 'Bỏ chọn Gold Earner'
                              : capReached
                                ? `Đã đủ ${GOLD_EARNER_CAP}/6 Gold Earner`
                                : 'Chọn làm Gold Earner'
                          }
                          className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                            character.isGoldEarner
                              ? 'border-amber-400/40 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25'
                              : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          <Coins className="h-3 w-3" />
                          <span>{character.isGoldEarner ? 'Gold' : 'No Gold'}</span>
                        </button>

                        {confirmingChar ? (
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              size="sm"
                              disabled={removeCharMutation.isPending}
                              onClick={() => handleRemoveCharacter(account, character)}
                              className="h-7 gap-1 bg-red-600 px-2 text-[11px] text-white hover:bg-red-500"
                            >
                              {removeCharMutation.isPending && (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              )}
                              <span>Xác nhận</span>
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setConfirmCharKey(null)}
                              className="h-7 border-zinc-700 bg-zinc-900 px-2 text-[11px] text-zinc-200"
                            >
                              Hủy
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmCharKey(charKey)}
                            title={`Xóa ${character.name}`}
                            className="h-7 w-7 p-0 text-zinc-500 hover:bg-red-500/15 hover:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Expanded Raid Config rows */}
                    {isExpanded && (
                      <div className="space-y-1.5 border-t border-zinc-800/80 bg-zinc-950/60 p-2.5">
                        {character.raids.length === 0 ? (
                          <p className="py-2 text-center text-[11px] text-zinc-500">
                            Nhân vật chưa đủ iLvl cho raid nào trong catalog.
                          </p>
                        ) : (
                          character.raids.map((raid) => {
                            const isBusy = raidConfigMutation.isPending;
                            const overrideValue = raid.goldOverride || 'auto';
                            return (
                              <div
                                key={raid.raidKey}
                                className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                                  raid.hidden
                                    ? 'border-zinc-800 bg-zinc-900/40 opacity-75'
                                    : 'border-zinc-800/90 bg-zinc-900/70'
                                }`}
                              >
                                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                  <span className="font-medium text-zinc-100">
                                    {raid.raidLabel}
                                  </span>
                                  {raid.hidden && (
                                    <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
                                      Đã ẩn
                                    </span>
                                  )}
                                  {raid.pendingModeLabel && (
                                    <span
                                      title={
                                        raid.pendingModeAuto
                                          ? 'Độ khó tuần này khác cấu hình gốc — sẽ tự trả về độ khó này sau reset thứ Tư (hoặc khi reset hết gate).'
                                          : 'Đã lên lịch chuyển sang độ khó này sau reset thứ Tư.'
                                      }
                                      className="rounded border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[10px] text-amber-200"
                                    >
                                      {raid.pendingModeAuto
                                        ? `Tự hoàn về: ${raid.pendingModeLabel}`
                                        : `Tuần sau: ${raid.pendingModeLabel}`}
                                    </span>
                                  )}
                                  <span className="font-mono text-[10px] text-zinc-500">
                                    {raid.goldReceives
                                      ? `${formatGold(raid.totalGold)}g${raid.goldBound ? ' 🔒' : ''}`
                                      : '0g'}
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                  {/* Difficulty Popover */}
                                  <ModePickerPopover
                                    raid={raid}
                                    disabled={isBusy}
                                    onPickMode={(modeKey) =>
                                      handleUpdateRaidConfig(
                                        account,
                                        character,
                                        raid,
                                        { modeKey },
                                        `Đã đổi ${raid.raidLabel} sang ${modeKey}.`,
                                      )
                                    }
                                    onCancelPending={() =>
                                      handleUpdateRaidConfig(
                                        account,
                                        character,
                                        raid,
                                        { cancelPendingMode: true },
                                        `Đã hủy lịch đổi mode.`,
                                      )
                                    }
                                  />

                                  {/* Gold pin segmented control */}
                                  <div className="inline-flex h-7 items-center rounded-md border border-zinc-700 bg-zinc-950/70 p-0.5 text-[10px]">
                                    {[
                                      { id: 'auto', label: 'Auto' },
                                      { id: 'include', label: 'Ghim', Icon: Pin },
                                      { id: 'exclude', label: 'Bỏ' },
                                    ].map((opt) => {
                                      const active = overrideValue === opt.id;
                                      return (
                                        <button
                                          key={opt.id}
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() =>
                                            handleUpdateRaidConfig(
                                              account,
                                              character,
                                              raid,
                                              { goldOverride: opt.id },
                                              opt.id === 'include'
                                                ? `Đã ghim gold cho ${raid.raidLabel}.`
                                                : opt.id === 'exclude'
                                                  ? `Đã bỏ gold cho ${raid.raidLabel}.`
                                                  : `Đã đặt gold tự động cho ${raid.raidLabel}.`,
                                            )
                                          }
                                          className={`inline-flex h-full items-center gap-0.5 rounded px-1.5 font-medium transition disabled:opacity-50 ${
                                            active
                                              ? 'bg-violet-600 text-white'
                                              : 'text-zinc-400 hover:text-zinc-200'
                                          }`}
                                        >
                                          {opt.Icon && <opt.Icon className="h-2.5 w-2.5" />}
                                          <span>{opt.label}</span>
                                        </button>
                                      );
                                    })}
                                  </div>

                                  {/* Visibility Toggle */}
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      handleUpdateRaidConfig(
                                        account,
                                        character,
                                        raid,
                                        { hidden: !raid.hidden },
                                        !raid.hidden
                                          ? `Đã ẩn ${raid.raidLabel} khỏi Raid Check.`
                                          : `Đã hiện lại ${raid.raidLabel}.`,
                                      )
                                    }
                                    title={raid.hidden ? 'Hiện lại trên Raid Check' : 'Ẩn khỏi Raid Check'}
                                    className={`inline-flex h-7 w-7 items-center justify-center rounded-md border transition disabled:opacity-50 ${
                                      raid.hidden
                                        ? 'border-violet-500/40 bg-violet-500/15 text-violet-300'
                                        : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-100'
                                    }`}
                                  >
                                    {raid.hidden ? (
                                      <EyeOff className="h-3.5 w-3.5" />
                                    ) : (
                                      <Eye className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      <BibleRosterModal
        open={Boolean(bibleModalState)}
        mode={bibleModalState?.mode || 'add'}
        targetMember={
          detail
            ? {
                discordId: detail.discordId,
                displayName: detail.displayName,
                username: detail.username,
                avatarUrl: detail.avatarUrl,
              }
            : { discordId }
        }
        existingAccount={bibleModalState?.account || null}
        onClose={() => setBibleModalState(null)}
      />
    </div>
  );
}
