import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AUTO_SYNC_STALE_THRESHOLD_MS,
  ROSTER_REFRESH_STALE_THRESHOLD_MS,
  SYNC_HEALTH_USER_PROJECTION,
  buildSyncHealthOverview,
} from '../functions/lib/raidCheck/syncHealthDto.js';
import { getTargetResetKey } from '../functions/lib/raidCheck/weeklyReset.js';

const NOW = new Date('2026-12-23T10:00:00.000Z');
const NOW_MS = NOW.getTime();
const RESET_KEY = getTargetResetKey(NOW);
const DAY_MS = 24 * 60 * 60 * 1000;

test('SYNC_HEALTH_USER_PROJECTION and DTO strip sensitive fields', () => {
  for (const forbidden of [
    'sideTasks',
    'sharedTasks',
    'lastLocalSyncToken',
    'lastLocalSyncTokenExpAt',
    'autoManageDailyLeaseToken',
    'assignedRaids',
  ]) {
    assert.equal(Object.hasOwn(SYNC_HEALTH_USER_PROJECTION, forbidden), false);
    assert.equal(
      Object.keys(SYNC_HEALTH_USER_PROJECTION).some((k) => k.includes(forbidden)),
      false,
    );
  }

  const rawDoc = {
    discordId: '100',
    discordDisplayName: 'Alice',
    discordUsername: 'alice',
    weeklyResetKey: RESET_KEY,
    autoManageEnabled: true,
    localSyncEnabled: false,
    lastAutoManageSyncAt: NOW_MS - 3600_000,
    lastAutoManageAttemptAt: NOW_MS - 3600_000,
    lastAutoManageDailyOutcome: 'success',
    lastLocalSyncToken: 'SECRET_SYNC_TOKEN',
    lastLocalSyncTokenExpAt: 9999999999,
    autoManageDailyLeaseToken: 'SECRET_LEASE',
    accounts: [
      {
        accountName: 'Main',
        lastRefreshedAt: NOW_MS - 3600_000,
        sharedTasks: [{ name: 'PRIVATE_SHARED' }],
        characters: [
          {
            id: 'c1',
            name: 'Aria',
            class: 'Bard',
            itemLevel: 1730,
            sideTasks: [{ name: 'PRIVATE_SIDE' }],
            assignedRaids: { armoche: { G1: { completedDate: NOW_MS } } },
          },
        ],
      },
    ],
  };

  const overview = buildSyncHealthOverview([rawDoc], { now: NOW });
  const json = JSON.stringify(overview);

  assert.equal(json.includes('SECRET_SYNC_TOKEN'), false);
  assert.equal(json.includes('SECRET_LEASE'), false);
  assert.equal(json.includes('PRIVATE_SHARED'), false);
  assert.equal(json.includes('PRIVATE_SIDE'), false);
  assert.equal(json.includes('assignedRaids'), false);
  assert.equal(overview.data.members.length, 1);
  assert.equal(overview.data.members[0].healthStatus, 'healthy');
});

test('buildSyncHealthOverview classifies critical, warning, and healthy statuses and sorts properly', () => {
  const docs = [
    // Healthy auto-sync member
    {
      discordId: '1',
      discordDisplayName: 'HealthyMember',
      weeklyResetKey: RESET_KEY,
      autoManageEnabled: true,
      lastAutoManageSyncAt: NOW_MS - 2 * 3600_000,
      lastAutoManageAttemptAt: NOW_MS - 2 * 3600_000,
      lastAutoManageDailyOutcome: 'success',
      accounts: [
        {
          accountName: 'Acc1',
          lastRefreshedAt: NOW_MS - 3600_000,
          characters: [{ id: 'c1', name: 'H1', class: 'Bard', itemLevel: 1735 }],
        },
      ],
    },
    // Warning member: sync_off + stale refresh + rename inside 7d + expired new char outside 7d
    {
      discordId: '2',
      discordDisplayName: 'WarningMember',
      weeklyResetKey: RESET_KEY,
      autoManageEnabled: false,
      localSyncEnabled: false,
      accounts: [
        {
          accountName: 'Acc2',
          lastRefreshedAt: NOW_MS - (ROSTER_REFRESH_STALE_THRESHOLD_MS + 3600_000),
          newRosterChars: [
            { name: 'FreshAlt', seenAt: NOW_MS - 2 * DAY_MS },
            { name: 'OldAlt', seenAt: NOW_MS - 10 * DAY_MS },
          ],
          characters: [
            {
              id: 'c2',
              name: 'NewName',
              renamedFrom: 'OldName',
              renamedAt: NOW_MS - 3 * DAY_MS,
              class: 'Berserker',
              itemLevel: 1720,
            },
            {
              id: 'c3',
              name: 'ExpiredRename',
              renamedFrom: 'VeryOldName',
              renamedAt: NOW_MS - 15 * DAY_MS,
              class: 'Reaper',
              itemLevel: 1680,
            },
          ],
        },
      ],
    },
    // Critical member: 1720+ char with publicLogDisabled + failed latest attempt
    {
      discordId: '3',
      discordDisplayName: 'CriticalMember',
      weeklyResetKey: '2026-W01',
      autoManageEnabled: true,
      lastAutoManageSyncAt: NOW_MS - (AUTO_SYNC_STALE_THRESHOLD_MS + 3600_000),
      lastAutoManageAttemptAt: NOW_MS - 1800_000,
      lastAutoManageDailyOutcome: 'all-private',
      accounts: [
        {
          accountName: 'Acc3',
          lastRefreshedAt: NOW_MS - 3600_000,
          characters: [
            {
              id: 'c4',
              name: 'PrivMain',
              class: 'Paladin',
              itemLevel: 1740,
              publicLogDisabled: true,
              publicLogDisabledAt: NOW_MS - 3600_000,
            },
            {
              id: 'c5',
              name: 'PrivLow',
              class: 'Artist',
              itemLevel: 1660,
              publicLogDisabled: true,
            },
          ],
        },
      ],
    },
    // Empty accounts doc should be skipped
    {
      discordId: '4',
      discordDisplayName: 'EmptyMember',
      accounts: [],
    },
  ];

  const { data } = buildSyncHealthOverview(docs, { now: NOW });
  assert.equal(data.members.length, 3);
  assert.deepEqual(
    data.members.map((m) => m.discordId),
    ['3', '2', '1'],
  );

  const crit = data.members[0];
  assert.equal(crit.healthStatus, 'critical');
  assert.equal(crit.counts.privateLogChars, 2);
  assert.equal(crit.counts.relevantPrivateLogChars, 1);
  assert.equal(crit.counts.characters, 2);
  assert.equal(crit.counts.eligibleCharacters, 1);
  assert.equal(crit.resetLagging, true);
  assert.equal(
    crit.issues.some((i) => i.code === 'daily_sync_error' && i.severity === 'critical'),
    true,
  );
  assert.equal(
    crit.issues.some((i) => i.code === 'sync_attempt_failed' && i.severity === 'critical'),
    true,
  );

  const warn = data.members[1];
  assert.equal(warn.healthStatus, 'warning');
  assert.equal(warn.counts.renamedChars, 1);
  assert.equal(warn.counts.newRosterChars, 1);
  assert.equal(warn.accounts[0].newRosterChars[0].name, 'FreshAlt');
  assert.equal(warn.accounts[0].renamedChars[0].name, 'NewName');

  assert.equal(data.summary.criticalMembers, 1);
  assert.equal(data.summary.warningMembers, 1);
  assert.equal(data.summary.healthyMembers, 1);
  assert.equal(data.summary.privateLogChars, 2);
  assert.equal(data.summary.privateLogMembers, 1);
  assert.equal(data.summary.autoSyncMembers, 2);
  assert.equal(data.summary.offSyncMembers, 1);
  assert.equal(data.summary.renamedChars, 1);
  assert.equal(data.summary.newRosterChars, 1);
});

test('localSync and deferred daily outcomes map cleanly', () => {
  const docs = [
    {
      discordId: '10',
      discordDisplayName: 'LocalUser',
      weeklyResetKey: RESET_KEY,
      localSyncEnabled: true,
      autoManageEnabled: false,
      lastLocalSyncAt: NOW_MS - 3600_000,
      accounts: [
        {
          accountName: 'LocalAcc',
          lastRefreshedAt: NOW_MS - 3600_000,
          characters: [{ id: 'l1', name: 'L1', class: 'Blade', itemLevel: 1730 }],
        },
      ],
    },
    {
      discordId: '11',
      discordDisplayName: 'DeferredUser',
      weeklyResetKey: RESET_KEY,
      autoManageEnabled: true,
      lastAutoManageSyncAt: NOW_MS - 3600_000,
      lastAutoManageAttemptAt: NOW_MS - 3600_000,
      lastAutoManageDailyOutcome: 'rate-limited',
      autoManageDailyNextAttemptAt: NOW_MS + 1800_000,
      accounts: [
        {
          accountName: 'DefAcc',
          lastRefreshedAt: NOW_MS - 3600_000,
          characters: [{ id: 'd1', name: 'D1', class: 'Arcana', itemLevel: 1720 }],
        },
      ],
    },
  ];

  const { data } = buildSyncHealthOverview(docs, { now: NOW });
  const local = data.members.find((m) => m.discordId === '10');
  const deferred = data.members.find((m) => m.discordId === '11');

  assert.equal(local.syncMode, 'local');
  assert.equal(local.healthStatus, 'healthy');
  assert.equal(deferred.healthStatus, 'warning');
  assert.equal(deferred.dailyOutcomeLabel, 'Bị giới hạn tốc độ (429)');
  assert.equal(
    deferred.issues.some((i) => i.code === 'daily_sync_deferred' && i.severity === 'warning'),
    true,
  );
});

test('freshly enabled Bible Auto shows pending first sync warning instead of critical never-succeeded error', () => {
  const docs = [
    {
      discordId: '20',
      discordDisplayName: 'FreshBibleAuto',
      weeklyResetKey: RESET_KEY,
      autoManageEnabled: true,
      localSyncEnabled: false,
      lastAutoManageSyncAt: null,
      lastAutoManageAttemptAt: null,
      accounts: [
        {
          accountName: 'FreshAcc',
          lastRefreshedAt: NOW_MS - 3600_000,
          characters: [{ id: 'f1', name: 'F1', class: 'Slayer', itemLevel: 1730 }],
        },
      ],
    },
    {
      discordId: '21',
      discordDisplayName: 'FailedFirstAuto',
      weeklyResetKey: RESET_KEY,
      autoManageEnabled: true,
      localSyncEnabled: false,
      lastAutoManageSyncAt: null,
      lastAutoManageAttemptAt: NOW_MS - 600_000,
      accounts: [
        {
          accountName: 'FailAcc',
          lastRefreshedAt: NOW_MS - 3600_000,
          characters: [{ id: 'f2', name: 'F2', class: 'Slayer', itemLevel: 1730 }],
        },
      ],
    },
  ];

  const { data } = buildSyncHealthOverview(docs, { now: NOW });
  const fresh = data.members.find((m) => m.discordId === '20');
  const failed = data.members.find((m) => m.discordId === '21');

  assert.equal(fresh.healthStatus, 'warning');
  assert.equal(fresh.issues.some((i) => i.code === 'sync_pending_first' && i.severity === 'warning'), true);
  assert.equal(fresh.issues.some((i) => i.code === 'sync_never_succeeded'), false);

  assert.equal(failed.healthStatus, 'critical');
  assert.equal(failed.issues.some((i) => i.code === 'sync_never_succeeded' && i.severity === 'critical'), true);
});
