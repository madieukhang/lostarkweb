import {
  AlertCircle,
  Bell,
  Clock,
  Globe,
  Hash,
  Info,
  Loader2,
  Lock,
  Moon,
  RefreshCw,
  RotateCcw,
  Save,
  Server,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import ChannelPickerPopover from './components/ChannelPickerPopover';
import { useBotSettings, useUpdateBotSettingsMutation } from './queries';

const LANG_OPTIONS = [
  { id: 'vi', label: 'Tiếng Việt' },
  { id: 'en', label: 'English' },
  { id: 'jp', label: '日本語' },
];

const SCHEDULER_FIELDS = [
  { key: 'lastWeeklyAnnouncementKey', label: 'Weekly Reset Notice' },
  { key: 'lastDailyRosterSyncKey', label: 'Daily Roster Sync' },
  { key: 'lastAutoCleanupKey', label: 'Auto Cleanup' },
  { key: 'lastArtistBedtimeKey', label: 'Artist Bedtime (02:00)' },
  { key: 'lastArtistWakeupKey', label: 'Artist Wake-up (09:00)' },
  { key: 'lastMaintenanceEarlyKey', label: 'Maintenance Early' },
  { key: 'lastMaintenanceCountdownKey', label: 'Maintenance Countdown' },
];

function buildDraftFromGuild(guild, announcementMeta) {
  if (!guild) return null;
  const announcements = {};
  for (const meta of announcementMeta || []) {
    const src = guild.announcements?.[meta.subdocKey] || {};
    announcements[meta.subdocKey] = {
      enabled: src.enabled !== false,
      ...(meta.channelOverridable ? { channelId: src.channelId || null } : {}),
    };
  }
  return {
    guildId: guild.guildId,
    language: guild.language || 'vi',
    raidChannelId: guild.raidChannelId || null,
    autoCleanupEnabled: guild.autoCleanupEnabled === true,
    announcements,
  };
}

function buildPatchFromDiff(original, draft, announcementMeta) {
  if (!original || !draft) return null;
  const patch = { guildId: draft.guildId };
  let hasChange = false;

  if (draft.language !== original.language) {
    patch.language = draft.language;
    hasChange = true;
  }
  if ((draft.raidChannelId || null) !== (original.raidChannelId || null)) {
    patch.raidChannelId = draft.raidChannelId || null;
    hasChange = true;
  }
  if (draft.autoCleanupEnabled !== original.autoCleanupEnabled) {
    patch.autoCleanupEnabled = draft.autoCleanupEnabled;
    hasChange = true;
  }

  const annPatch = {};
  for (const meta of announcementMeta || []) {
    const key = meta.subdocKey;
    const origEntry = original.announcements?.[key] || {};
    const draftEntry = draft.announcements?.[key] || {};
    const entryDiff = {};
    if (Boolean(draftEntry.enabled) !== Boolean(origEntry.enabled)) {
      entryDiff.enabled = Boolean(draftEntry.enabled);
    }
    if (
      meta.channelOverridable &&
      (draftEntry.channelId || null) !== (origEntry.channelId || null)
    ) {
      entryDiff.channelId = draftEntry.channelId || null;
    }
    if (Object.keys(entryDiff).length > 0) {
      annPatch[key] = entryDiff;
    }
  }

  if (Object.keys(annPatch).length > 0) {
    patch.announcements = annPatch;
    hasChange = true;
  }

  return hasChange ? patch : null;
}

function ToggleSwitch({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:cursor-not-allowed disabled:opacity-50 ${
        checked
          ? 'border-violet-500/70 bg-violet-600'
          : 'border-zinc-700 bg-zinc-800'
      }`}
    >
      <span
        className={`pointer-events-none block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-4' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

export default function BotSettingsPage() {
  const { data: response, isLoading, isFetching, isError, error, refetch } = useBotSettings();
  const updateMutation = useUpdateBotSettingsMutation();

  const guilds = response?.data?.guilds || [];
  const announcementMeta = response?.data?.announcementMeta || [];

  const [selectedGuildId, setSelectedGuildId] = useState(null);
  const [draft, setDraft] = useState(null);
  const lastSyncedKeyRef = useRef('');

  useEffect(() => {
    if (guilds.length === 0) return;
    if (!selectedGuildId || !guilds.some((g) => g.guildId === selectedGuildId)) {
      setSelectedGuildId(guilds[0].guildId);
    }
  }, [guilds, selectedGuildId]);

  const activeGuild = useMemo(
    () => guilds.find((g) => g.guildId === selectedGuildId) || null,
    [guilds, selectedGuildId],
  );

  const originalDraft = useMemo(
    () => buildDraftFromGuild(activeGuild, announcementMeta),
    [activeGuild, announcementMeta],
  );

  const pendingPatch = useMemo(
    () => buildPatchFromDiff(originalDraft, draft, announcementMeta),
    [originalDraft, draft, announcementMeta],
  );

  const isDirty = Boolean(pendingPatch);

  useEffect(() => {
    if (!activeGuild || !originalDraft) return;
    const syncKey = `${activeGuild.guildId}:${activeGuild.updatedAt || ''}`;
    const guildChanged = !lastSyncedKeyRef.current.startsWith(`${activeGuild.guildId}:`);
    if (guildChanged || (!isDirty && lastSyncedKeyRef.current !== syncKey)) {
      setDraft(originalDraft);
      lastSyncedKeyRef.current = syncKey;
    }
  }, [activeGuild, originalDraft, isDirty]);

  const handleSelectGuild = (nextGuildId) => {
    if (nextGuildId === selectedGuildId) return;
    if (
      isDirty &&
      !window.confirm('Bạn có thay đổi chưa lưu ở server này. Bỏ thay đổi và chuyển server?')
    ) {
      return;
    }
    lastSyncedKeyRef.current = '';
    setSelectedGuildId(nextGuildId);
  };

  const handleSave = async () => {
    if (!pendingPatch || updateMutation.isPending) return;
    try {
      const res = await updateMutation.mutateAsync(pendingPatch);
      const updatedGuild = res?.data?.guild;
      if (updatedGuild) {
        const nextOriginal = buildDraftFromGuild(updatedGuild, announcementMeta);
        setDraft(nextOriginal);
        lastSyncedKeyRef.current = `${updatedGuild.guildId}:${updatedGuild.updatedAt || ''}`;
      }
      toast.success('Đã lưu cấu hình Bot', {
        description:
          'Các scheduler đọc DB sẽ áp dụng ở lượt kế tiếp. Riêng Kênh Monitor, Ngôn ngữ chung và whisper-ack cần restart bot hoặc chạy lệnh Discord để cập nhật RAM cache.',
      });
    } catch (err) {
      toast.error(err?.message || 'Không thể lưu cấu hình Bot.');
    }
  };

  const handleReset = () => {
    setDraft(originalDraft);
    if (activeGuild) {
      lastSyncedKeyRef.current = `${activeGuild.guildId}:${activeGuild.updatedAt || ''}`;
    }
  };

  const updateAnnouncementField = (subdocKey, field, value) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        announcements: {
          ...prev.announcements,
          [subdocKey]: {
            ...prev.announcements[subdocKey],
            [field]: value,
          },
        },
      };
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 rounded-2xl bg-zinc-900" />
        <Skeleton className="h-72 rounded-2xl bg-zinc-900" />
        <Skeleton className="h-40 rounded-2xl bg-zinc-900" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-100">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
          <div className="space-y-3">
            <div>
              <h2 className="font-semibold text-white">Không tải được cấu hình Bot</h2>
              <p className="mt-1 text-xs text-red-200/90">
                {error?.message || 'Đã xảy ra lỗi khi đọc collection guildconfigs từ MongoDB.'}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="gap-1.5 border-red-400/40 bg-red-500/10 text-xs text-red-100 hover:bg-red-500/20"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Thử lại</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!activeGuild || !draft) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-[#111114] px-6 py-12 text-center">
        <Server className="h-8 w-8 text-zinc-600" />
        <p className="mt-3 text-sm font-medium text-zinc-200">
          Chưa có Discord server nào được cấu hình
        </p>
        <p className="mt-1 max-w-md text-xs text-zinc-500">
          Hãy cấu hình biến môi trường <code className="font-mono">RAID_GUILD_ID</code> trên Cloudflare Pages hoặc chạy <code className="font-mono">/raid-channel</code> trong Discord trước.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-16">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-white">
            Bot Settings &amp; Announcements
          </h1>
          <p className="text-xs text-zinc-400">
            Quản lý kênh Monitor, ngôn ngữ broadcast và 10 loại thông báo tự động của Artist Bot (<code className="font-mono text-[11px]">guildconfigs</code>).
          </p>
        </div>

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
      </div>

      {/* Multi-guild selector strip */}
      {guilds.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {guilds.map((guild) => {
            const active = guild.guildId === selectedGuildId;
            return (
              <button
                key={guild.guildId}
                type="button"
                onClick={() => handleSelectGuild(guild.guildId)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  active
                    ? 'border-violet-500/60 bg-violet-600/20 text-white'
                    : 'border-zinc-800 bg-[#111114] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                }`}
              >
                {guild.iconUrl ? (
                  <img
                    src={guild.iconUrl}
                    alt={guild.name}
                    className="h-5 w-5 rounded-full object-cover"
                  />
                ) : (
                  <Server className="h-4 w-4 text-zinc-500" />
                )}
                <span>{guild.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Note about bot-only actions and RAM-cached fields */}
      <div className="flex items-start gap-2 rounded-xl border border-zinc-800/90 bg-zinc-900/40 px-3.5 py-2.5 text-xs text-zinc-400">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400" />
        <div className="space-y-1">
          <p>
            <strong className="text-zinc-200">Tự động dọn kênh</strong> và 9 loại thông báo định kỳ đọc DB ở tick scheduler kế tiếp.
          </p>
          <p className="text-amber-200/90">
            Riêng 3 mục được bot cache trong RAM từ lúc khởi động (<strong>Kênh Monitor</strong>, <strong>Ngôn ngữ thông báo chung</strong>, <strong>whisper-ack</strong>) cần <strong>restart bot</strong> hoặc chạy lệnh Discord (<code className="font-mono text-[11px]">/raid-channel</code> / <code className="font-mono text-[11px]">/raid-announce</code>) để áp dụng ngay.
            Đổi Kênh Monitor từ web không tự gỡ/ghim lại Welcome Board và không tự kiểm tra quyền bot trên kênh mới.
          </p>
        </div>
      </div>

      {/* Section 1: Monitor Channel & General */}
      <section className="rounded-2xl border border-zinc-800/90 bg-[#111114] p-4">
        <div className="mb-3 flex items-center gap-2">
          <Hash className="h-4 w-4 text-violet-400" />
          <h2 className="text-sm font-semibold text-white">Kênh Monitor &amp; Cấu hình chung</h2>
          {!activeGuild.existsInDb && (
            <Badge className="border-amber-400/35 bg-amber-400/12 text-[10px] text-amber-200">
              Chưa khởi tạo trong DB
            </Badge>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {/* Monitor Channel */}
          <div className="space-y-1.5 rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <p className="text-xs font-medium text-zinc-200">Kênh Monitor</p>
              <span className="rounded border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-medium text-amber-200">
                Cần restart bot / lệnh Discord
              </span>
            </div>
            <p className="text-[11px] text-zinc-500">
              Kênh bot đọc tin báo clear và gửi thông báo mặc định.
            </p>
            <div className="pt-1">
              <ChannelPickerPopover
                value={draft.raidChannelId}
                channels={activeGuild.channels}
                channelsLoaded={activeGuild.channelsLoaded}
                emptyLabel="Tắt Monitor channel"
                align="start"
                onChange={(val) => setDraft((prev) => ({ ...prev, raidChannelId: val }))}
              />
            </div>
          </div>

          {/* Auto Cleanup */}
          <div className="flex flex-col justify-between gap-2 rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-zinc-200">Tự động dọn kênh (30p)</p>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  Xóa tin không ghim trong kênh Monitor (tạm nghỉ 02:00–09:00 VN).
                </p>
              </div>
              <ToggleSwitch
                checked={draft.autoCleanupEnabled}
                label="Bật tự động dọn kênh"
                onChange={(val) => setDraft((prev) => ({ ...prev, autoCleanupEnabled: val }))}
              />
            </div>
            <p className="font-mono text-[10px] text-zinc-500">
              Trạng thái:{' '}
              <span className={draft.autoCleanupEnabled ? 'text-emerald-300' : 'text-zinc-400'}>
                {draft.autoCleanupEnabled ? 'Đang bật' : 'Đang tắt'}
              </span>
            </p>
          </div>

          {/* Guild Language */}
          <div className="space-y-1.5 rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <p className="flex items-center gap-1.5 text-xs font-medium text-zinc-200">
                <Globe className="h-3.5 w-3.5 text-violet-400" />
                <span>Ngôn ngữ thông báo chung</span>
              </p>
              <span className="rounded border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-medium text-amber-200">
                Cần restart bot / lệnh Discord
              </span>
            </div>
            <p className="text-[11px] text-zinc-500">
              Áp dụng cho welcome board, reset tuần, bảo trì...
            </p>
            <div className="inline-flex h-8 w-full items-center rounded-lg border border-zinc-800 bg-zinc-900/90 p-0.5 text-xs">
              {LANG_OPTIONS.map((opt) => {
                const active = draft.language === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, language: opt.id }))}
                    className={`flex-1 rounded-md px-2 py-1 font-medium transition ${
                      active
                        ? 'bg-violet-600 text-white shadow-sm'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: 10 Automated Announcements */}
      <section className="rounded-2xl border border-zinc-800/90 bg-[#111114] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-violet-400" />
            <h2 className="text-sm font-semibold text-white">
              10 Loại Thông Báo Tự Động
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950/70 px-2 py-1 text-[10px] text-zinc-400">
            <Moon className="h-3 w-3 text-indigo-300" />
            <span>Giờ yên tĩnh: 02:00–09:00 VN</span>
          </span>
        </div>

        {!draft.raidChannelId && (
          <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-[11px] text-amber-200">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Kênh Monitor đang tắt — 5 thông báo cố định kênh Monitor và các thông báo không override kênh sẽ không được gửi.
            </span>
          </div>
        )}

        <div className="divide-y divide-zinc-800/70">
          {announcementMeta.map((meta) => {
            const entry = draft.announcements?.[meta.subdocKey] || { enabled: true, channelId: null };
            const isRamCached = meta.subdocKey === 'whisperAck';
            return (
              <div
                key={meta.subdocKey}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="pt-0.5">
                    <ToggleSwitch
                      checked={Boolean(entry.enabled)}
                      label={`Bật ${meta.label}`}
                      onChange={(val) => updateAnnouncementField(meta.subdocKey, 'enabled', val)}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`text-xs font-semibold ${
                          entry.enabled ? 'text-white' : 'text-zinc-500 line-through'
                        }`}
                      >
                        {meta.label}
                      </span>
                      <code className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
                        {meta.typeKey}
                      </code>
                      {meta.hasSleepNote && (
                        <span
                          title="Tạm hoãn gửi trong giờ ngủ 02:00–09:00 VN"
                          className="inline-flex items-center gap-0.5 rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] text-indigo-200"
                        >
                          <Moon className="h-2.5 w-2.5" />
                          <span>Quiet-hours</span>
                        </span>
                      )}
                      {isRamCached && (
                        <span className="rounded border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-medium text-amber-200">
                          Cần restart bot / lệnh Discord
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-zinc-400">{meta.description}</p>
                    <p className="mt-0.5 text-[10px] text-zinc-500">
                      Lịch: {meta.triggerLabel} · TTL: {meta.ttlLabel}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  {meta.channelOverridable ? (
                    <ChannelPickerPopover
                      value={entry.channelId || null}
                      channels={activeGuild.channels}
                      channelsLoaded={activeGuild.channelsLoaded}
                      emptyLabel="Mặc định kênh Monitor"
                      disabled={!entry.enabled}
                      onChange={(val) => updateAnnouncementField(meta.subdocKey, 'channelId', val)}
                    />
                  ) : (
                    <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-800/90 bg-zinc-900/60 px-2.5 text-[11px] text-zinc-500">
                      <Lock className="h-3 w-3" />
                      <span>Kênh Monitor</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 3: Read-only Scheduler Audit */}
      <section className="rounded-2xl border border-zinc-800/90 bg-[#111114] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-violet-400" />
            <h2 className="text-sm font-semibold text-white">Trạng thái Scheduler (Read-only)</h2>
          </div>
          {activeGuild.updatedAt && (
            <span className="font-mono text-[10px] text-zinc-500">
              Cập nhật: {new Date(activeGuild.updatedAt).toLocaleString('vi-VN')}
            </span>
          )}
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {SCHEDULER_FIELDS.map(({ key, label }) => {
            const val = activeGuild.scheduler?.[key];
            return (
              <div
                key={key}
                className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-3 py-2"
              >
                <p className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</p>
                <p className={`mt-0.5 font-mono text-xs ${val ? 'text-zinc-200' : 'text-zinc-600'}`}>
                  {val || 'Chưa chạy'}
                </p>
              </div>
            );
          })}
          <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-3 py-2">
            <p className="text-[10px] uppercase tracking-wider text-zinc-500">Welcome Board</p>
            <p
              className={`mt-0.5 truncate font-mono text-xs ${
                activeGuild.welcomeMessageId ? 'text-emerald-300' : 'text-zinc-600'
              }`}
              title={
                activeGuild.welcomeMessageId
                  ? `Message: ${activeGuild.welcomeMessageId} · Channel: ${activeGuild.welcomeChannelId || '—'}`
                  : undefined
              }
            >
              {activeGuild.welcomeMessageId ? 'Đã ghim' : 'Chưa ghim'}
            </p>
          </div>
        </div>
      </section>

      {/* Sticky Save Bar */}
      {isDirty && (
        <div className="admin-glass fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-violet-500/50 bg-[#111114] px-4 py-2.5 shadow-2xl">
          <span className="text-xs font-medium text-violet-100">
            Có thay đổi chưa lưu
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={updateMutation.isPending}
            onClick={handleReset}
            className="h-8 gap-1.5 border-zinc-700 bg-zinc-900 text-xs text-zinc-200 hover:bg-zinc-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Hoàn tác</span>
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={updateMutation.isPending}
            onClick={handleSave}
            className="h-8 gap-1.5 bg-violet-600 text-xs text-white hover:bg-violet-500"
          >
            {updateMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>Lưu thay đổi</span>
          </Button>
        </div>
      )}
    </div>
  );
}
