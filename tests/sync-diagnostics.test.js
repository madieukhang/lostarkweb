import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SUPPORT_DAILY_PASS_CAP,
  SUPPORT_MONTHLY_LOOKBACK_CAP,
  buildSyncDiagnosticsDTO,
  getVnDayKey,
  getVnMonthKey,
} from '../functions/lib/raidCheck/diagnosticsDto.js';

test('getVnDayKey and getVnMonthKey shift UTC to Asia/Ho_Chi_Minh (UTC+7)', () => {
  // 2026-12-31 18:00 UTC === 2027-01-01 01:00 VN
  const dt = new Date('2026-12-31T18:00:00.000Z');
  assert.equal(getVnDayKey(dt), '2027-01-01');
  assert.equal(getVnMonthKey(dt), '2027-01');
});

test('buildSyncDiagnosticsDTO aggregates counts, resolves names, and drops sensitive fields', () => {
  const dto = buildSyncDiagnosticsDTO({
    previews: [
      {
        jobId: 'job-1',
        discordId: '111',
        scope: 'full',
        status: 'failed',
        failureReason: 'VERSION_CONFLICT',
        deltas: [{ boss: 'Serca' }, { boss: 'Kazeros' }],
        partyDeltas: [{ boss: 'Serca' }],
        tokenFingerprint: 'SECRET_FINGERPRINT',
        projection: { raw: 'SECRET_PROJECTION' },
        createdAt: new Date('2026-12-30T08:00:00.000Z'),
      },
      {
        jobId: 'job-2',
        discordId: '222',
        scope: 'solo',
        status: 'pending',
        deltas: [{ boss: 'Act 4' }],
        partyDeltas: [],
        createdAt: new Date('2026-12-30T09:00:00.000Z'),
      },
      {
        jobId: 'job-3',
        discordId: '333',
        scope: 'full',
        status: 'applied',
        deltas: [],
        partyDeltas: [],
        appliedAt: new Date('2026-12-30T09:30:00.000Z'),
      },
    ],
    dailyBudgetDoc: { proposedCount: 7 },
    monthlyBudgetDoc: { proposedCount: 1 },
    lookbackCursors: [
      { discordId: '111', lastPublicLookbackWeekKey: '2026-W52' },
      { discordId: '222', lastPublicLookbackWeekKey: '2026-W51' },
    ],
    seenEncounterCount: 412,
    guildMemberMap: new Map([['111', { displayName: 'Alice' }]]),
    userDisplayMap: new Map([['222', { displayName: 'Bob' }]]),
    targetResetKey: '2026-W52',
    now: new Date('2026-12-30T10:00:00.000Z'),
  });

  assert.equal(dto.localSync.failedCount, 1);
  assert.equal(dto.localSync.pendingCount, 1);
  assert.equal(dto.localSync.appliedRecentCount, 1);
  assert.equal(dto.localSync.jobs[0].displayName, 'Alice');
  assert.equal(dto.localSync.jobs[0].deltaCount, 2);
  assert.equal(dto.localSync.jobs[0].partyDeltaCount, 1);
  assert.equal(dto.localSync.jobs[0].failureReason, 'VERSION_CONFLICT');
  assert.equal('tokenFingerprint' in dto.localSync.jobs[0], false);
  assert.equal('projection' in dto.localSync.jobs[0], false);
  assert.equal(dto.localSync.jobs[1].displayName, 'Bob');
  assert.equal(dto.localSync.jobs[2].displayName, '333');

  assert.equal(dto.supportBridge.dailyProposed, 7);
  assert.equal(dto.supportBridge.dailyCap, SUPPORT_DAILY_PASS_CAP);
  assert.equal(dto.supportBridge.monthlyLookbackProposed, 1);
  assert.equal(dto.supportBridge.monthlyLookbackCap, SUPPORT_MONTHLY_LOOKBACK_CAP);
  assert.equal(dto.supportBridge.currentWeekLookbackMembers, 1);
  assert.equal(dto.supportBridge.seenEncounterCount, 412);
});

test('buildSyncDiagnosticsDTO handles empty inputs gracefully', () => {
  const dto = buildSyncDiagnosticsDTO({});
  assert.equal(dto.localSync.totalRecentCount, 0);
  assert.equal(dto.supportBridge.dailyProposed, 0);
  assert.equal(dto.supportBridge.monthlyLookbackProposed, 0);
  assert.equal(dto.supportBridge.seenEncounterCount, 0);
});
