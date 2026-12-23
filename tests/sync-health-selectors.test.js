import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSyncHealthReminder,
  computeSyncHealthSummary,
  filterSyncHealthMembers,
} from '../src/admin/features/sync-health/selectors.js';

const MEMBERS = [
  {
    discordId: '1',
    displayName: 'Alice',
    username: 'alice_la',
    syncMode: 'auto',
    healthStatus: 'critical',
    issues: [
      { code: 'public_log_disabled', severity: 'critical', label: '1 char tắt Public Log' },
      { code: 'sync_attempt_failed', severity: 'critical', label: 'Lần sync gần nhất thất bại' },
    ],
    counts: {
      accounts: 1,
      characters: 2,
      privateLogChars: 1,
      renamedChars: 0,
      newRosterChars: 1,
      staleRosters: 0,
    },
    accounts: [
      {
        accountName: 'AliceMain',
        privateLogChars: [{ name: 'AriaBard', itemLevel: 1735 }],
        renamedChars: [],
        newRosterChars: [{ name: 'NewAria', seenAt: Date.now() }],
      },
    ],
  },
  {
    discordId: '2',
    displayName: 'Bob',
    username: 'bob_la',
    syncMode: 'off',
    healthStatus: 'warning',
    issues: [{ code: 'sync_off', severity: 'warning', label: 'Chưa bật Auto/Local Sync' }],
    counts: {
      accounts: 1,
      characters: 1,
      privateLogChars: 0,
      renamedChars: 1,
      newRosterChars: 0,
      staleRosters: 1,
    },
    accounts: [
      {
        accountName: 'BobAcc',
        privateLogChars: [],
        renamedChars: [{ name: 'BobNew', renamedFrom: 'BobOld', renamedAt: Date.now() }],
        newRosterChars: [],
      },
    ],
  },
  {
    discordId: '3',
    displayName: 'Charlie',
    username: 'charlie',
    syncMode: 'local',
    healthStatus: 'healthy',
    issues: [],
    counts: {
      accounts: 1,
      characters: 1,
      privateLogChars: 0,
      renamedChars: 0,
      newRosterChars: 0,
      staleRosters: 0,
    },
    accounts: [
      {
        accountName: 'CharlieAcc',
        privateLogChars: [],
        renamedChars: [],
        newRosterChars: [],
      },
    ],
  },
];

test('filterSyncHealthMembers filters by healthFilter, syncMode, and search text', () => {
  assert.equal(filterSyncHealthMembers(MEMBERS, { healthFilter: 'critical' }).length, 1);
  assert.equal(filterSyncHealthMembers(MEMBERS, { healthFilter: 'attention' }).length, 2);
  assert.equal(filterSyncHealthMembers(MEMBERS, { healthFilter: 'private_log' }).length, 1);
  assert.equal(filterSyncHealthMembers(MEMBERS, { healthFilter: 'sync_issue' }).length, 1);
  assert.equal(filterSyncHealthMembers(MEMBERS, { healthFilter: 'roster_changes' }).length, 2);
  assert.equal(filterSyncHealthMembers(MEMBERS, { healthFilter: 'healthy' }).length, 1);
  assert.equal(filterSyncHealthMembers(MEMBERS, { syncMode: 'local' })[0].discordId, '3');
  assert.equal(filterSyncHealthMembers(MEMBERS, { search: 'BobOld' })[0].discordId, '2');
  assert.equal(filterSyncHealthMembers(MEMBERS, { search: 'NewAria' })[0].discordId, '1');
});

test('computeSyncHealthSummary aggregates active members accurately', () => {
  const summary = computeSyncHealthSummary(MEMBERS);
  assert.equal(summary.totalMembers, 3);
  assert.equal(summary.criticalMembers, 1);
  assert.equal(summary.warningMembers, 1);
  assert.equal(summary.healthyMembers, 1);
  assert.equal(summary.autoSyncMembers, 1);
  assert.equal(summary.offSyncMembers, 1);
  assert.equal(summary.localSyncMembers, 1);
  assert.equal(summary.privateLogChars, 1);
  assert.equal(summary.rosterChangeMembers, 2);
});

test('buildSyncHealthReminder produces actionable Discord message', () => {
  const msg = buildSyncHealthReminder(MEMBERS[0]);
  assert.match(msg, /@alice_la/);
  assert.match(msg, /AriaBard \(1735\)/);
  assert.match(msg, /\/raid-auto-manage action:sync/);
  assert.match(msg, /NewAria \[AliceMain\]/);
  assert.match(msg, /\/raid-edit-roster/);

  const healthyMsg = buildSyncHealthReminder(MEMBERS[2]);
  assert.match(healthyMsg, /@charlie/);
  assert.match(healthyMsg, /ổn định/);
});
