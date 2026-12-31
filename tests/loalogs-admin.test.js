import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildConfigUpsertUpdate,
  formatVnDayKey,
  normalizeBlacklistConfig,
  normalizeWhitelistConfig,
  serializeAutoState,
  validateAutoConfigPatch,
  validateClearCooldownBody,
} from '../functions/lib/loalogs/autoList.js';
import {
  applyEditToNotes,
  detectImageType,
  isSafeHttpUrl,
  sanitizeAlts,
  sanitizeEvidenceFilename,
  serializeAdminEntry,
  validateEntryPayload,
} from '../functions/lib/loalogs/listManager.js';
import {
  WORKER_STALE_MS,
  evaluateWorkerHealth,
  serializeServerMonitorStates,
  summarizeEvidenceHealth,
  summarizeScrapeJobs,
} from '../functions/lib/loalogs/systemHealth.js';

// ─── autoList.js ─────────────────────────────────────────────────────────────

test('autoList normalizers return exact bot defaults for missing documents', () => {
  const white = normalizeWhitelistConfig(null);
  assert.equal(white.existsInDb, false);
  assert.equal(white.enabled, false);
  assert.equal(white.nearMissMarginTenths, 10);
  assert.deepEqual(white.thresholds.Bard, {
    brand: 90,
    buffAtk: 90,
    identity: 60,
    identityZ2: 60,
  });
  assert.deepEqual(white.thresholds.Paladin, { brand: 90, buffAtk: 90, identity: 60 });
  assert.deepEqual(white.altBranch, {
    enabled: true,
    brand: 90,
    buffAtk: 90,
    identity: 80,
    identityZ2: 80,
  });

  const black = normalizeBlacklistConfig(null);
  assert.equal(black.existsInDb, false);
  assert.equal(black.enabled, false);
  assert.deepEqual(black.thresholds.Bard, {
    brand: 90,
    buffAtk: 90,
    identity: 50,
    identityZ2: 50,
  });
  assert.equal('altBranch' in black, false);
  assert.equal('nearMissMarginTenths' in black, false);
});

test('validateAutoConfigPatch enforces bounds, class keys, and blacklist isolation', () => {
  assert.equal(
    validateAutoConfigPatch({ target: 'whitelist', thresholds: { Bard: { brand: -1 } } }).ok,
    false,
  );
  assert.equal(
    validateAutoConfigPatch({ target: 'whitelist', thresholds: { Bard: { brand: 101 } } }).ok,
    false,
  );
  assert.equal(
    validateAutoConfigPatch({ target: 'whitelist', thresholds: { Bard: { brand: 90.5 } } }).ok,
    false,
  );
  assert.equal(
    validateAutoConfigPatch({ target: 'whitelist', thresholds: { Paladin: { identityZ2: 50 } } })
      .ok,
    false,
  );
  assert.equal(
    validateAutoConfigPatch({ target: 'whitelist', nearMissMarginTenths: 5 }).ok,
    false,
  );
  assert.equal(
    validateAutoConfigPatch({ target: 'blacklist', nearMissMarginTenths: 0 }).ok,
    false,
  );
  assert.equal(
    validateAutoConfigPatch({ target: 'blacklist', altBranch: { enabled: false } }).ok,
    false,
  );

  const okPatch = validateAutoConfigPatch({
    target: 'whitelist',
    enabled: true,
    nearMissMarginTenths: 15,
    thresholds: { Bard: { identityZ2: 65 } },
    altBranch: { enabled: false, identity: 85 },
  });
  assert.equal(okPatch.ok, true);
  assert.equal(okPatch.changes.thresholds.Bard.identityZ2, 65);
});

test('buildConfigUpsertUpdate keeps $set and $setOnInsert disjoint and preserves switches on reset', () => {
  const existingWhite = {
    key: 'default',
    enabled: true,
    nearMissMarginTenths: 15,
    thresholds: { Bard: { brand: 95, buffAtk: 95, identity: 70, identityZ2: 70 } },
    altBranch: { enabled: false, brand: 92, buffAtk: 92, identity: 85, identityZ2: 85 },
  };
  const resetWhite = validateAutoConfigPatch({ target: 'whitelist', action: 'reset' });
  const { filter, update } = buildConfigUpsertUpdate(existingWhite, resetWhite, {
    discordId: '123',
    username: 'tester',
  });
  assert.deepEqual(filter, { key: 'default' });
  assert.equal(update.$set.enabled, true);
  assert.equal(update.$set.altBranch.enabled, false);
  assert.equal(update.$set.thresholds.Bard.brand, 90);
  assert.equal(update.$set.altBranch.identity, 80);
  assert.equal(update.$set.nearMissMarginTenths, 15);

  const overlap = Object.keys(update.$set).filter((k) => k in update.$setOnInsert);
  assert.deepEqual(overlap, []);

  // Blacklist document must never receive altBranch or nearMissMarginTenths
  const resetBlack = validateAutoConfigPatch({ target: 'blacklist', action: 'reset' });
  const blackRes = buildConfigUpsertUpdate({ enabled: true }, resetBlack, { discordId: '123' });
  assert.equal(blackRes.update.$set.enabled, true);
  assert.equal('altBranch' in blackRes.update.$set, false);
  assert.equal('nearMissMarginTenths' in blackRes.update.$set, false);
});

test('autoList helpers format VN day key, serialize states, and validate cooldown clearing', () => {
  // 2026-12-31T20:00:00Z is 2027-01-01 03:00 UTC+7
  assert.equal(formatVnDayKey(new Date('2026-12-31T20:00:00Z')), '2027-01-01');

  const nowMs = Date.parse('2026-12-31T10:00:00Z');
  const serialized = serializeAutoState(
    {
      nameKey: 'bardmain',
      name: 'BardMain',
      className: 'Bard',
      rejectedUntil: '2027-01-02T00:00:00Z',
      nearMissRejectedUntil: '2026-12-30T00:00:00Z',
      gateProgress: [
        {
          gate: 'G1',
          raid: 'Kazeros Hard',
          brandTenths: 912,
          buffAtkTenths: 905,
          identityTenths: 640,
          identityZ2Tenths: 615,
          shortfallHundredths: 75,
        },
      ],
    },
    'whitelist',
    nowMs,
  );
  assert.equal(serialized.rejectedActive, true);
  assert.equal(serialized.nearMissRejectedActive, false);
  assert.equal(serialized.gateProgress[0].brandPct, 91.2);
  assert.equal(serialized.gateProgress[0].identityZ2Pct, 61.5);
  assert.equal(serialized.gateProgress[0].shortfallPct, 0.75);

  assert.equal(
    validateClearCooldownBody({ listKind: 'blacklist', nameKey: 'abc', scope: 'nearMiss' }).ok,
    false,
  );
  assert.equal(
    validateClearCooldownBody({ listKind: 'whitelist', nameKey: 'Abc', scope: 'nearMiss' }).nameKey,
    'abc',
  );
});

// ─── systemHealth.js ─────────────────────────────────────────────────────────

test('evaluateWorkerHealth distinguishes online, stale, and missing workers', () => {
  const now = 100_000;
  assert.equal(evaluateWorkerHealth([], now).status, 'missing');

  const online = evaluateWorkerHealth(
    [{ workerId: 'default', lastSeenAt: new Date(now - WORKER_STALE_MS), startedAt: new Date(now - 5000), pid: 42 }],
    now,
  );
  assert.equal(online.online, true);
  assert.equal(online.status, 'online');
  assert.equal(online.primaryWorker.pid, 42);

  const stale = evaluateWorkerHealth(
    [{ workerId: 'default', lastSeenAt: new Date(now - WORKER_STALE_MS - 1) }],
    now,
  );
  assert.equal(stale.online, false);
  assert.equal(stale.status, 'stale');
});

test('summarizeScrapeJobs computes counts, CF blocks, and strips body/headers', () => {
  const summary = summarizeScrapeJobs([
    {
      _id: '1',
      url: 'https://lostark.bible/character/NA/Test?foo=1',
      status: 'done',
      result: { status: 200, body: '<html>secret</html>', headers: { 'x-test': '1' } },
      startedAt: '2026-12-31T00:00:00Z',
      completedAt: '2026-12-31T00:00:02Z',
    },
    {
      _id: '2',
      url: 'https://lostark.bible/character/NA/Blocked',
      status: 'failed',
      result: { status: 403, body: 'cf challenge' },
      error: 'Cloudflare 403',
      startedAt: '2026-12-31T00:00:00Z',
      completedAt: '2026-12-31T00:00:04Z',
    },
  ]);

  assert.equal(summary.total, 2);
  assert.equal(summary.counts.done, 1);
  assert.equal(summary.counts.failed, 1);
  assert.equal(summary.cfBlockedCount, 1);
  assert.equal(summary.successRatePct, 50);
  assert.equal(summary.avgDurationMs, 3000);
  assert.equal('body' in summary.recentJobs[0], false);
  assert.equal('result' in summary.recentJobs[0], false);
});

test('serializeServerMonitorStates and summarizeEvidenceHealth aggregate cleanly', () => {
  const nowMs = Date.parse('2026-12-31T10:00:00Z');
  const monitors = serializeServerMonitorStates(
    [
      {
        serverName: 'Thaemine',
        lastStatus: 'online',
        lastCheckTime: '2026-12-31T09:59:00Z',
        recoveryPending: false,
        alertClaimUntil: '2026-12-31T10:05:00Z',
      },
    ],
    nowMs,
  );
  assert.equal(monitors[0].alertClaimActive, true);
  assert.equal(monitors[0].lastCheckAgeMs, 60_000);

  const evidence = summarizeEvidenceHealth({
    listStats: [
      { listType: 'black', total: 10, permanent: 6, legacyOnly: 2 },
      { listType: 'watch', total: 5, permanent: 2, legacyOnly: 0 },
    ],
    imageSummary: { count: 8, totalBytes: 2048, pendingCount: 1 },
    legacySamples: [{ _id: 'a', listType: 'black', name: 'OldGuy' }],
  });
  assert.equal(evidence.totalEntries, 15);
  assert.equal(evidence.permanentCount, 8);
  assert.equal(evidence.legacyUrlOnlyCount, 2);
  assert.equal(evidence.noEvidenceCount, 5);
  assert.equal(evidence.permanentPct, 80);
  assert.equal(evidence.storedImagesCount, 8);
});

// ─── listManager.js ──────────────────────────────────────────────────────────

test('sanitizeAlts deduplicates case-insensitively and preserves canonical name first', () => {
  const alts = sanitizeAlts('alt1, ALT1\nAlt2; mainchar,  Alt3  ', 'MainChar');
  assert.deepEqual(alts, ['MainChar', 'alt1', 'Alt2', 'Alt3']);
});

test('validateEntryPayload enforces URL safety, reason limit, scope rules, and trusted move guard', () => {
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('https://lostark.bible/x'), true);

  assert.equal(
    validateEntryPayload(
      { type: 'black', name: 'Bad', reason: 'test', logsUrl: 'javascript:alert(1)' },
      { mode: 'create' },
    ).ok,
    false,
  );

  assert.equal(
    validateEntryPayload(
      { type: 'black', name: 'Bad', reason: 'x'.repeat(1001) },
      { mode: 'create' },
    ).ok,
    false,
  );

  assert.equal(
    validateEntryPayload(
      { type: 'black', name: 'Srv', reason: 'test', scope: 'server', guildId: 'bad' },
      { mode: 'create' },
    ).ok,
    false,
  );

  const globalBlack = validateEntryPayload(
    { type: 'black', name: 'Glob', reason: 'test', scope: 'global', guildId: '1185060903515848744' },
    { mode: 'create' },
  );
  assert.equal(globalBlack.ok, true);
  assert.equal(globalBlack.data.guildId, '');

  const trustedMove = validateEntryPayload(
    { targetType: 'black', name: 'SafeGuy' },
    { mode: 'edit', currentType: 'trusted' },
  );
  assert.equal(trustedMove.ok, false);
  assert.equal(trustedMove.code, 'INVALID_MOVE');

  // Editing only reason on a server-scoped blacklist entry must NOT overwrite scope to global
  const reasonOnlyEdit = validateEntryPayload(
    { targetType: 'black', reason: 'updated reason' },
    { mode: 'edit', currentType: 'black' },
  );
  assert.equal(reasonOnlyEdit.ok, true);
  assert.equal('scope' in reasonOnlyEdit.data, false);
  assert.equal('guildId' in reasonOnlyEdit.data, false);
});

test('applyEditToNotes handles overwrite and append modes and serializes admin entries safely', () => {
  const baseEntry = {
    _id: '507f1f77bcf86cd799439011',
    name: 'Lazy',
    reason: 'old reason',
    raid: 'Act4 Hard',
    addedAt: new Date('2026-12-01T00:00:00Z'),
    addedByUserId: '111',
    addedByDisplayName: 'Officer A',
    notes: [
      {
        at: new Date('2026-12-01T00:00:00Z'),
        reason: 'old reason',
        raid: 'Act4 Hard',
        byUserId: '111',
        byName: 'Officer A',
      },
    ],
  };

  const overwritten = applyEditToNotes(baseEntry, {
    reason: 'edited',
    raid: 'Kazeros Hard',
    noteMode: 'overwrite',
    audit: { discordId: '222', displayName: 'Senior B' },
  });
  assert.equal(overwritten.length, 1);
  assert.equal(overwritten[0].reason, 'edited');
  assert.equal(overwritten[0].raid, 'Kazeros Hard');

  const appended = applyEditToNotes(baseEntry, {
    reason: 'second offense',
    raid: 'Serca Hard',
    noteMode: 'append',
    audit: { discordId: '222', displayName: 'Senior B' },
    now: new Date('2026-12-31T00:00:00Z'),
  });
  assert.equal(appended.length, 2);
  assert.equal(appended[0].reason, 'old reason');
  assert.equal(appended[1].reason, 'second offense');
  assert.equal(appended[1].byName, 'Senior B');

  const serialized = serializeAdminEntry(
    {
      ...baseEntry,
      scope: 'global',
      imageMessageId: 'msg123',
      imageUrl: 'javascript:evil()',
      logsUrl: 'javascript:evil()',
    },
    'black',
    { evidenceIdMap: new Map([['msg123', 'a'.repeat(64)]]) },
  );
  assert.equal(serialized.logsUrl, '');
  assert.equal(serialized.imageUrl, '');
  assert.equal(serialized.evidenceStatus, 'archived');
  assert.equal(serialized.evidenceUrl, `/api/admin/loalogs/evidence?id=${'a'.repeat(64)}`);
});

test('detectImageType validates magic bytes and sanitizeEvidenceFilename normalizes names', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  assert.deepEqual(detectImageType(png), { mime: 'image/png', ext: 'png' });

  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(detectImageType(jpg), { mime: 'image/jpeg', ext: 'jpg' });

  const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(detectImageType(gif), { mime: 'image/gif', ext: 'gif' });

  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  assert.deepEqual(detectImageType(webp), { mime: 'image/webp', ext: 'webp' });

  assert.equal(detectImageType(new Uint8Array([0x3c, 0x73, 0x76, 0x67, 0, 0, 0, 0, 0, 0, 0, 0])), null);
  assert.equal(detectImageType(new Uint8Array([0x89, 0x50])), null);

  assert.equal(sanitizeEvidenceFilename('My Shot (1).PNG', 'png'), 'My-Shot-1.png');
  assert.equal(sanitizeEvidenceFilename('***', 'webp'), 'evidence.webp');
  assert.equal(sanitizeEvidenceFilename('', 'jpg'), 'evidence.jpg');
});
