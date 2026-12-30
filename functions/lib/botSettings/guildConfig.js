export const GUILD_CONFIG_COLLECTION = 'guildconfigs';
export const VALID_GUILD_LANGUAGES = ['vi', 'en', 'jp'];
const VALID_LANG_SET = new Set(VALID_GUILD_LANGUAGES);
const SNOWFLAKE_RE = /^\d{17,20}$/;

/**
 * Canonical metadata for the 10 automated announcements matching
 * `lostark-manage-raid-bot/bot/utils/raid/schedule/announcements.js`.
 */
export const ANNOUNCEMENT_META = Object.freeze([
  {
    typeKey: 'daily-roster-sync',
    subdocKey: 'dailyRosterSync',
    channelOverridable: true,
    hasSleepNote: true,
    label: 'Báo cáo Daily Roster Sync',
    description: 'Tổng kết lượt làm mới roster & auto-sync hàng ngày.',
    triggerLabel: 'Gửi sau lượt cleanup kế tiếp (ngoài giờ ngủ 02:00–09:00 VN)',
    ttlLabel: 'Tự xóa theo chu kỳ',
  },
  {
    typeKey: 'weekly-reset',
    subdocKey: 'weeklyReset',
    channelOverridable: true,
    hasSleepNote: true,
    label: 'Thông báo Reset Tuần',
    description: 'Thông báo mở tuần raid mới sau 17:00 VN thứ Tư.',
    triggerLabel: 'Thứ Tư ≥ 17:00 VN (tạm hoãn trong giờ ngủ 02:00–09:00 VN)',
    ttlLabel: '30 phút',
  },
  {
    typeKey: 'stuck-nudge',
    subdocKey: 'stuckPrivateLogNudge',
    channelOverridable: true,
    hasSleepNote: false,
    label: 'Nhắc Public Log bị tắt (legacy)',
    description: 'Giữ cấu hình cũ tương thích; daily auto-sync hiện không còn gửi tin này.',
    triggerLabel: 'Ngừng gửi tự động',
    ttlLabel: '—',
  },
  {
    typeKey: 'set-greeting',
    subdocKey: 'setGreeting',
    channelOverridable: false,
    hasSleepNote: false,
    label: 'Lời chào khi ghi nhận clear',
    description: 'Phản hồi ngắn của Artist khi member báo clear trong kênh Monitor.',
    triggerLabel: 'Khi xử lý tin nhắn kênh Monitor',
    ttlLabel: 'Dọn theo cleanup 30 phút',
  },
  {
    typeKey: 'hourly-cleanup',
    subdocKey: 'hourlyCleanupNotice',
    channelOverridable: false,
    hasSleepNote: false,
    label: 'Thông báo dọn kênh Monitor',
    description: 'Gửi kèm sau mỗi lần tự động xóa tin không ghim trong kênh Monitor.',
    triggerLabel: 'Mỗi 30 phút (trừ giờ ngủ)',
    ttlLabel: 'Tự xóa trước lượt kế tiếp',
  },
  {
    typeKey: 'artist-bedtime',
    subdocKey: 'artistBedtime',
    channelOverridable: false,
    hasSleepNote: false,
    label: 'Lời chúc ngủ ngon (02:00 VN)',
    description: 'Báo kênh Monitor bước vào giờ yên tĩnh (tắt không ảnh hưởng logic dừng cleanup).',
    triggerLabel: '02:00 VN hàng ngày',
    ttlLabel: 'Giữ đến sáng',
  },
  {
    typeKey: 'artist-wakeup',
    subdocKey: 'artistWakeup',
    channelOverridable: false,
    hasSleepNote: false,
    label: 'Lời chào buổi sáng (09:00 VN)',
    description: 'Đánh dấu kết thúc giờ ngủ và chạy lượt dọn bù buổi sáng.',
    triggerLabel: '09:00 VN hàng ngày',
    ttlLabel: 'Dọn theo cleanup 30 phút',
  },
  {
    typeKey: 'whisper-ack',
    subdocKey: 'whisperAck',
    channelOverridable: false,
    hasSleepNote: false,
    label: 'Xác nhận Whisper / phản hồi nhanh',
    description: 'Tin nhắn xác nhận ngắn trong kênh Monitor khi parse tin clear.',
    triggerLabel: 'Khi parse tin nhắn kênh Monitor',
    ttlLabel: 'Dọn theo cleanup 30 phút',
  },
  {
    typeKey: 'maintenance-early',
    subdocKey: 'maintenanceEarly',
    channelOverridable: true,
    hasSleepNote: true,
    label: 'Nhắc bảo trì sớm (T-3h / T-2h / T-1h)',
    description: 'Nhắc trước giờ bảo trì định kỳ ở các mốc 3h, 2h và 1h.',
    triggerLabel: 'T-3h, T-2h, T-1h (tránh giờ ngủ 02:00–09:00 VN)',
    ttlLabel: 'Tự xóa sau bảo trì',
  },
  {
    typeKey: 'maintenance-countdown',
    subdocKey: 'maintenanceCountdown',
    channelOverridable: true,
    hasSleepNote: true,
    label: 'Đếm ngược bảo trì (T-15m → T-1m)',
    description: 'Nhắc gấp 15p, 10p, 5p và 1p trước khi server đóng bảo trì.',
    triggerLabel: 'T-15m, T-10m, T-5m, T-1m (tránh giờ ngủ)',
    ttlLabel: 'Tự xóa sau bảo trì',
  },
]);

const ANNOUNCEMENT_BY_SUBDOC = new Map(
  ANNOUNCEMENT_META.map((entry) => [entry.subdocKey, entry]),
);

/**
 * Strict projection allowlist for `guildconfigs`.
 * Explicitly omits `recentRaidMessageIds`.
 */
export const GUILD_CONFIG_PROJECTION = {
  _id: 0,
  guildId: 1,
  language: 1,
  raidChannelId: 1,
  autoCleanupEnabled: 1,
  welcomeMessageId: 1,
  welcomeChannelId: 1,
  lastAutoCleanupKey: 1,
  lastWeeklyAnnouncementKey: 1,
  lastDailyRosterSyncKey: 1,
  lastArtistBedtimeKey: 1,
  lastArtistWakeupKey: 1,
  lastMaintenanceEarlyKey: 1,
  lastMaintenanceCountdownKey: 1,
  announcements: 1,
  updatedAt: 1,
  createdAt: 1,
};

function cleanStr(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function toIsoOrNull(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isFinite(value.getTime()) ? value.toISOString() : null;
  }
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? d.toISOString() : null;
}

export function normalizeGuildConfigDoc(doc, fallbackGuildId = '') {
  const guildId = cleanStr(doc?.guildId) || cleanStr(fallbackGuildId);
  const rawLang = cleanStr(doc?.language).toLowerCase();
  const language = VALID_LANG_SET.has(rawLang) ? rawLang : 'vi';
  const rawAnnouncements =
    doc?.announcements && typeof doc.announcements === 'object' ? doc.announcements : {};

  const announcements = {};
  for (const entry of ANNOUNCEMENT_META) {
    const raw =
      rawAnnouncements[entry.subdocKey] && typeof rawAnnouncements[entry.subdocKey] === 'object'
        ? rawAnnouncements[entry.subdocKey]
        : {};
    announcements[entry.subdocKey] = {
      enabled: raw.enabled !== false,
      ...(entry.channelOverridable
        ? { channelId: cleanStr(raw.channelId) || null }
        : {}),
    };
  }

  return {
    guildId,
    existsInDb: Boolean(doc && cleanStr(doc.guildId)),
    language,
    raidChannelId: cleanStr(doc?.raidChannelId) || null,
    autoCleanupEnabled: doc?.autoCleanupEnabled === true,
    welcomeMessageId: cleanStr(doc?.welcomeMessageId) || null,
    welcomeChannelId: cleanStr(doc?.welcomeChannelId) || null,
    scheduler: {
      lastAutoCleanupKey: cleanStr(doc?.lastAutoCleanupKey) || null,
      lastWeeklyAnnouncementKey: cleanStr(doc?.lastWeeklyAnnouncementKey) || null,
      lastDailyRosterSyncKey: cleanStr(doc?.lastDailyRosterSyncKey) || null,
      lastArtistBedtimeKey: cleanStr(doc?.lastArtistBedtimeKey) || null,
      lastArtistWakeupKey: cleanStr(doc?.lastArtistWakeupKey) || null,
      lastMaintenanceEarlyKey: cleanStr(doc?.lastMaintenanceEarlyKey) || null,
      lastMaintenanceCountdownKey: cleanStr(doc?.lastMaintenanceCountdownKey) || null,
    },
    announcements,
    updatedAt: toIsoOrNull(doc?.updatedAt),
  };
}

function parseNullableSnowflake(value, fieldName) {
  if (value === null || value === '') {
    return { ok: true, value: null };
  }
  const str = String(value).trim();
  if (!SNOWFLAKE_RE.test(str)) {
    return {
      ok: false,
      code: 'INVALID_CHANNEL_ID',
      message: `${fieldName} không phải Discord Channel ID hợp lệ (17–20 chữ số).`,
    };
  }
  return { ok: true, value: str };
}

/**
 * Validate a PATCH body for `/api/admin/bot-settings` and produce a safe
 * dot-notation MongoDB `$set` + `$setOnInsert` update pair so unrelated
 * fields and scheduler dedup keys are never overwritten.
 */
export function validateGuildConfigPatch(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_INPUT',
      message: 'Payload cấu hình phải là JSON object.',
    };
  }

  const guildId = cleanStr(body.guildId);
  if (!SNOWFLAKE_RE.test(guildId)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_GUILD_ID',
      message: 'Thiếu hoặc sai định dạng guildId Discord.',
    };
  }

  const $set = {};

  if (body.language !== undefined) {
    const lang = cleanStr(body.language).toLowerCase();
    if (!VALID_LANG_SET.has(lang)) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_LANGUAGE',
        message: 'Ngôn ngữ không hợp lệ (chỉ hỗ trợ vi, en, jp).',
      };
    }
    $set.language = lang;
  }

  if (body.raidChannelId !== undefined) {
    const parsed = parseNullableSnowflake(body.raidChannelId, 'raidChannelId');
    if (!parsed.ok) {
      return { ok: false, status: 400, code: parsed.code, message: parsed.message };
    }
    $set.raidChannelId = parsed.value;
  }

  if (body.autoCleanupEnabled !== undefined) {
    if (typeof body.autoCleanupEnabled !== 'boolean') {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_INPUT',
        message: 'autoCleanupEnabled phải là kiểu boolean.',
      };
    }
    $set.autoCleanupEnabled = body.autoCleanupEnabled;
  }

  if (body.announcements !== undefined) {
    if (!body.announcements || typeof body.announcements !== 'object' || Array.isArray(body.announcements)) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_INPUT',
        message: 'announcements phải là object.',
      };
    }

    for (const [subdocKey, patch] of Object.entries(body.announcements)) {
      const meta = ANNOUNCEMENT_BY_SUBDOC.get(subdocKey);
      if (!meta) {
        return {
          ok: false,
          status: 400,
          code: 'UNKNOWN_ANNOUNCEMENT',
          message: `Loại thông báo "${subdocKey}" không hợp lệ.`,
        };
      }
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
        return {
          ok: false,
          status: 400,
          code: 'INVALID_INPUT',
          message: `Cấu hình của "${subdocKey}" không hợp lệ.`,
        };
      }

      if (patch.enabled !== undefined) {
        if (typeof patch.enabled !== 'boolean') {
          return {
            ok: false,
            status: 400,
            code: 'INVALID_INPUT',
            message: `Trường enabled của "${subdocKey}" phải là boolean.`,
          };
        }
        $set[`announcements.${subdocKey}.enabled`] = patch.enabled;
      }

      if (patch.channelId !== undefined) {
        if (!meta.channelOverridable) {
          return {
            ok: false,
            status: 400,
            code: 'CHANNEL_OVERRIDE_NOT_ALLOWED',
            message: `Thông báo "${meta.label}" luôn gửi vào kênh Monitor, không thể override kênh riêng.`,
          };
        }
        const parsed = parseNullableSnowflake(patch.channelId, `${subdocKey}.channelId`);
        if (!parsed.ok) {
          return { ok: false, status: 400, code: parsed.code, message: parsed.message };
        }
        $set[`announcements.${subdocKey}.channelId`] = parsed.value;
      }
    }
  }

  if (Object.keys($set).length === 0) {
    return {
      ok: false,
      status: 400,
      code: 'EMPTY_PATCH',
      message: 'Không có thay đổi nào để lưu.',
    };
  }

  const now = new Date();
  $set.updatedAt = now;

  const $setOnInsert = {
    guildId,
    createdAt: now,
  };
  if ($set.language === undefined) $setOnInsert.language = 'vi';
  if ($set.raidChannelId === undefined) $setOnInsert.raidChannelId = null;
  if ($set.autoCleanupEnabled === undefined) $setOnInsert.autoCleanupEnabled = false;

  return {
    ok: true,
    guildId,
    $set,
    $setOnInsert,
  };
}
