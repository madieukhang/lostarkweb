import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ANNOUNCEMENT_META,
  normalizeGuildConfigDoc,
  validateGuildConfigPatch,
} from '../functions/lib/botSettings/guildConfig.js';

test('normalizeGuildConfigDoc populates defaults and excludes recentRaidMessageIds', () => {
  const normalized = normalizeGuildConfigDoc(
    {
      guildId: '1185060903515848744',
      language: 'jp',
      raidChannelId: '123456789012345678',
      autoCleanupEnabled: true,
      recentRaidMessageIds: ['secret-msg-1'],
      announcements: {
        weeklyReset: { enabled: false, channelId: '223456789012345678' },
      },
      lastWeeklyAnnouncementKey: '2026-W52',
    },
    '1185060903515848744',
  );

  assert.equal(normalized.language, 'jp');
  assert.equal(normalized.autoCleanupEnabled, true);
  assert.equal(normalized.raidChannelId, '123456789012345678');
  assert.equal(normalized.announcements.weeklyReset.enabled, false);
  assert.equal(normalized.announcements.weeklyReset.channelId, '223456789012345678');
  assert.equal(normalized.announcements.hourlyCleanupNotice.enabled, true);
  assert.equal('channelId' in normalized.announcements.hourlyCleanupNotice, false);
  assert.equal(normalized.scheduler.lastWeeklyAnnouncementKey, '2026-W52');
  assert.equal('recentRaidMessageIds' in normalized, false);
  assert.equal(ANNOUNCEMENT_META.length, 10);
});

test('validateGuildConfigPatch builds dot-notation $set and enforces channelOverridable rules', () => {
  const valid = validateGuildConfigPatch({
    guildId: '1185060903515848744',
    language: 'en',
    raidChannelId: '123456789012345678',
    autoCleanupEnabled: true,
    announcements: {
      weeklyReset: { enabled: false, channelId: '223456789012345678' },
      artistBedtime: { enabled: false },
    },
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.$set.language, 'en');
  assert.equal(valid.$set.raidChannelId, '123456789012345678');
  assert.equal(valid.$set['announcements.weeklyReset.enabled'], false);
  assert.equal(valid.$set['announcements.weeklyReset.channelId'], '223456789012345678');
  assert.equal(valid.$set['announcements.artistBedtime.enabled'], false);

  // Rejects overriding channel on a channel-bound announcement
  const blockedOverride = validateGuildConfigPatch({
    guildId: '1185060903515848744',
    announcements: {
      hourlyCleanupNotice: { channelId: '223456789012345678' },
    },
  });
  assert.equal(blockedOverride.ok, false);
  assert.equal(blockedOverride.code, 'CHANNEL_OVERRIDE_NOT_ALLOWED');

  // Rejects invalid language
  const badLang = validateGuildConfigPatch({
    guildId: '1185060903515848744',
    language: 'fr',
  });
  assert.equal(badLang.ok, false);
  assert.equal(badLang.code, 'INVALID_LANGUAGE');

  // Rejects invalid snowflake
  const badChannel = validateGuildConfigPatch({
    guildId: '1185060903515848744',
    raidChannelId: 'not-a-snowflake',
  });
  assert.equal(badChannel.ok, false);
  assert.equal(badChannel.code, 'INVALID_CHANNEL_ID');
});
