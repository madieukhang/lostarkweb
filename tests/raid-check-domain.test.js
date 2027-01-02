import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ADMIN_SESSION_TTL_SECONDS,
  shouldRefreshAdminSession,
  signAdminSession,
  verifyAdminSession,
} from '../functions/lib/adminAuth.js';
import { ensureAssignedRaids, parseCombatScore, resolveClassInfo } from '../functions/lib/raidCheck/characterViewModel.js';
import {
  ALL_RAID_KEYS,
  RAID_ORDER,
  getRaidRequirementMap,
  hasRaidMode,
  isRetiredRaid,
  isSelectableMode,
} from '../functions/lib/raidCheck/raidCatalog.js';
import { SELECTABLE_RAIDS } from '../src/lib/raids.js';
import {
  DEFAULT_LOST_ARK_ROLE_ID,
  buildDefaultDiscordAvatarUrl,
  filterGuildMembersByRole,
  parseGuildIds,
  parseRoleIds,
} from '../functions/lib/raidCheck/discordGuildCache.js';
import {
  buildRaidCheckOverview,
  toRaidCheckMemberDTO,
} from '../functions/lib/raidCheck/dto.js';
import {
  ensureFreshWeekInMemory,
  getTargetResetKey,
  weeklyResetStartMs,
} from '../functions/lib/raidCheck/weeklyReset.js';

test('DTO allowlist strips sideTasks, sharedTasks, lastLocalSyncToken, and raw assignedRaids', () => {
  const now = new Date('2026-12-16T12:00:00.000Z'); // After Wed 10:00 UTC
  const resetKey = getTargetResetKey(now);

  const rawDoc = {
    discordId: '123456789012345678',
    discordDisplayName: 'Alice',
    discordUsername: 'alice_la',
    weeklyResetKey: resetKey,
    autoManageEnabled: true,
    localSyncEnabled: false,
    lastLocalSyncToken: 'SECRET_TOKEN_DO_NOT_LEAK',
    lastLocalSyncTokenExpAt: 9999999999,
    accounts: [
      {
        accountName: 'MainRoster',
        lastRefreshedAt: now.getTime() - 60_000,
        sharedTasks: [{ taskId: 's1', name: 'PRIVATE_SHARED_TASK' }],
        characters: [
          {
            id: 'char-1',
            name: 'AriaBard',
            class: 'Bard',
            itemLevel: 1735,
            sideTasks: [{ taskId: 't1', name: 'PRIVATE_SIDE_TASK' }],
            assignedRaids: {
              armoche: {
                modeKey: 'hard',
                G1: { difficulty: 'Hard', completedDate: now.getTime() - 1000 },
                G2: { difficulty: 'Hard', completedDate: null },
              },
              kazeros: {
                modeKey: 'hard',
                G1: { difficulty: 'Hard', completedDate: null },
                G2: { difficulty: 'Hard', completedDate: null },
              },
            },
          },
        ],
      },
    ],
  };

  const overview = buildRaidCheckOverview([rawDoc], {
    managerIds: new Set(['123456789012345678']),
    now,
  });

  const serialized = JSON.stringify(overview);
  assert.equal(serialized.includes('SECRET_TOKEN_DO_NOT_LEAK'), false);
  assert.equal(serialized.includes('lastLocalSyncToken'), false);
  assert.equal(serialized.includes('sideTasks'), false);
  assert.equal(serialized.includes('sharedTasks'), false);
  assert.equal(serialized.includes('PRIVATE_SIDE_TASK'), false);
  assert.equal(serialized.includes('PRIVATE_SHARED_TASK'), false);
  assert.equal(serialized.includes('assignedRaids'), false);

  assert.equal(overview.data.members.length, 1);
  const member = overview.data.members[0];
  assert.equal(member.isManagerRoster, true);
  assert.equal(member.syncMode, 'auto');
  assert.equal(member.accounts[0].characters[0].role, 'support');
  assert.equal(member.accounts[0].characters[0].classId, 'bard');
});

test('Weekly reset clears pre-reset gates, preserves post-reset gates, and applies pendingModeKey', () => {
  const now = new Date('2026-12-16T12:00:00.000Z'); // Wed 12:00 UTC (reset at 10:00 UTC)
  const resetStart = weeklyResetStartMs(now);
  const oldTime = resetStart - 3600_000;
  const freshTime = resetStart + 60_000;

  const doc = {
    discordId: '111111111111111111',
    weeklyResetKey: '2026-W49',
    accounts: [
      {
        accountName: 'Acc1',
        characters: [
          {
            id: 'c1',
            name: 'Zerk',
            class: 'Berserker',
            itemLevel: 1750,
            assignedRaids: {
              armoche: {
                modeKey: 'hard',
                G1: { difficulty: 'Hard', completedDate: oldTime },
              },
              serca: {
                modeKey: 'normal',
                pendingModeKey: 'hard',
                G1: { difficulty: 'Normal', completedDate: oldTime },
                G2: { difficulty: 'Normal', completedDate: oldTime },
              },
              kazeros: {
                modeKey: 'hard',
                G1: { difficulty: 'Hard', completedDate: freshTime },
                G2: { difficulty: 'Hard', completedDate: oldTime },
              },
            },
          },
        ],
      },
    ],
  };

  const changed = ensureFreshWeekInMemory(doc, now);
  assert.equal(changed, true);
  assert.equal(doc.weeklyResetKey, getTargetResetKey(now));

  const char = doc.accounts[0].characters[0];
  // Retired Act 4 entry stays untouched in stored document
  assert.equal(char.assignedRaids.armoche.G1.completedDate, oldTime);
  // Serca had no preserved clears -> pendingModeKey promoted to hard and gates reset
  assert.equal(char.assignedRaids.serca.modeKey, 'hard');
  assert.equal(char.assignedRaids.serca.pendingModeKey, undefined);
  assert.equal(char.assignedRaids.serca.G1.completedDate, null);

  // Kazeros kept G1 (after reset boundary), cleared G2 (before boundary)
  assert.equal(char.assignedRaids.kazeros.G1.completedDate, freshTime);
  assert.equal(char.assignedRaids.kazeros.G2.completedDate, null);
});

test('Visibility filters (<1720, solo, hidden), 3-raid gold cap, and retired Horizon modes match bot rules', () => {
  const now = new Date('2026-12-16T12:00:00.000Z');
  const resetKey = getTargetResetKey(now);
  const doneTs = now.getTime() - 5000;

  const userDoc = {
    discordId: '222222222222222222',
    discordUsername: 'bob',
    weeklyResetKey: resetKey,
    accounts: [
      {
        accountName: 'BobMain',
        characters: [
          {
            id: 'low-ilvl',
            name: 'LowAlt',
            class: 'Bard',
            itemLevel: 1719.99,
            assignedRaids: {},
          },
          {
            id: 'high-char',
            name: 'MainDps',
            class: 'Shadowhunter',
            itemLevel: 1785,
            assignedRaids: {
              // Retired Act 4 excluded by catalog, hidden Kazeros excluded by visibility,
              // Horizon Level 2 retired forced include still visible
              armoche: { modeKey: 'hard' },
              kazeros: { modeKey: 'hard', hidden: true },
              serca: { modeKey: 'nightmare', G1: { difficulty: 'Nightmare', completedDate: doneTs }, G2: { difficulty: 'Nightmare', completedDate: doneTs } },
              horizon: { modeKey: 'hard', goldOverride: 'include', G1: { difficulty: 'Hard', completedDate: doneTs }, G2: { difficulty: 'Hard', completedDate: doneTs } },
              belgardin: { modeKey: 'nightmare' },
            },
          },
          {
            id: 'solo-char',
            name: 'SoloAlt',
            class: 'Artist',
            itemLevel: 1735,
            assignedRaids: {
              kazeros: { modeKey: 'solo' },
              serca: { modeKey: 'hard' },
            },
          },
        ],
      },
    ],
  };

  const dto = toRaidCheckMemberDTO(userDoc, { now: now.getTime() });
  assert.ok(dto);
  const chars = dto.accounts[0].characters;
  assert.equal(chars.length, 2);
  const mainChar = chars.find((c) => c.id === 'high-char');
  const soloChar = chars.find((c) => c.id === 'solo-char');
  assert.ok(mainChar);
  assert.ok(soloChar);
  assert.equal(mainChar.classId, 'demonic');
  assert.equal(mainChar.role, 'dps');

  const raidIds = mainChar.raids.map((r) => r.raidId);
  // Endgame-first order; retired (armoche) & hidden (kazeros) excluded
  assert.deepEqual(raidIds, ['belgardin:nightmare', 'horizon:hard', 'serca:nightmare']);
  const horizonRaid = mainChar.raids.find((r) => r.raidKey === 'horizon');
  assert.equal(horizonRaid.retired, true);
  assert.equal(horizonRaid.status, 'done');

  // Active raid set to solo (kazeros:solo) must still be excluded from Raid Check
  assert.deepEqual(
    soloChar.raids.map((r) => r.raidId),
    ['serca:hard'],
  );
});

test('resolveClassInfo maps support and dps class variants consistently', () => {
  assert.deepEqual(resolveClassInfo('Paladin'), { classId: 'holyknight', className: 'Paladin', role: 'support' });
  assert.deepEqual(resolveClassInfo('yinyangshi'), { classId: 'yinyangshi', className: 'Artist', role: 'support' });
  assert.deepEqual(resolveClassInfo('Valkyrie'), { classId: 'holyknight_female', className: 'Valkyrie', role: 'support' });
  assert.deepEqual(resolveClassInfo('Shadow Hunter'), { classId: 'demonic', className: 'Shadow Hunter', role: 'dps' });
  assert.deepEqual(resolveClassInfo('Shadowhunter'), { classId: 'demonic', className: 'Shadow Hunter', role: 'dps' });
});

test('Admin session HMAC signs, verifies, and rejects expired or tampered tokens', async () => {
  const secret = '0123456789abcdef0123456789abcdef';
  const nowMs = 1_765_872_000_000;
  const dayMs = 24 * 3600 * 1000;
  const token = await signAdminSession(
    { sub: '123456789012345678', username: 'leader', displayName: 'Leader' },
    secret,
    nowMs,
  );

  assert.equal(ADMIN_SESSION_TTL_SECONDS, 30 * 24 * 3600);

  const valid = await verifyAdminSession(token, secret, nowMs + 29 * dayMs);
  assert.equal(valid?.sub, '123456789012345678');

  assert.equal(shouldRefreshAdminSession(valid, nowMs), false);
  assert.equal(shouldRefreshAdminSession(valid, nowMs + 14 * dayMs), false);
  assert.equal(shouldRefreshAdminSession(valid, nowMs + 16 * dayMs), true);
  assert.equal(
    shouldRefreshAdminSession({ exp: Math.floor(nowMs / 1000) + 12 * 3600 }, nowMs),
    true,
  );
  assert.equal(shouldRefreshAdminSession(valid, nowMs + 31 * dayMs), false);

  const expired = await verifyAdminSession(token, secret, nowMs + 31 * dayMs);
  assert.equal(expired, null);

  const [payloadPart, sigPart] = token.split('.');
  const flippedSig = `${sigPart[0] === 'a' ? 'b' : 'a'}${sigPart.slice(1)}`;
  const invalid = await verifyAdminSession(`${payloadPart}.${flippedSig}`, secret, nowMs + 60_000);
  assert.equal(invalid, null);
});

test('parseGuildIds, buildDefaultDiscordAvatarUrl, and inGuild null/false DTO handling', () => {
  assert.deepEqual(
    parseGuildIds({
      RAID_GUILD_ID: ' 123456789012345678, invalid, 234567890123456789 ; 123456789012345678 ',
    }),
    ['123456789012345678', '234567890123456789'],
  );

  assert.equal(
    buildDefaultDiscordAvatarUrl('123456789012345678', '0'),
    'https://cdn.discordapp.com/embed/avatars/0.png',
  );
  assert.equal(
    buildDefaultDiscordAvatarUrl('123456789012345678', '1234'),
    'https://cdn.discordapp.com/embed/avatars/4.png',
  );
  assert.equal(buildDefaultDiscordAvatarUrl('bad-id', '0'), null);

  const now = new Date('2026-12-16T12:00:00.000Z');
  const resetKey = getTargetResetKey(now);
  const baseDoc = {
    discordId: '123456789012345678',
    weeklyResetKey: resetKey,
    accounts: [
      {
        accountName: 'Main',
        characters: [
          {
            id: 'c1',
            name: 'CharA',
            class: 'Bard',
            itemLevel: 1730,
            assignedRaids: { armoche: { modeKey: 'hard' } },
          },
        ],
      },
    ],
  };

  const mapNullGuild = new Map([
    [
      '123456789012345678',
      {
        displayName: 'GlobalAlice',
        username: 'alice',
        avatarUrl: 'https://cdn.discordapp.com/embed/avatars/4.png',
        inGuild: null,
      },
    ],
  ]);
  const dtoNullGuild = toRaidCheckMemberDTO(baseDoc, {
    guildMemberMap: mapNullGuild,
    now: now.getTime(),
  });
  assert.equal(dtoNullGuild?.inGuild, null);
  assert.equal(dtoNullGuild?.displayName, 'GlobalAlice');

  const mapOutGuild = new Map([
    [
      '123456789012345678',
      {
        displayName: 'GlobalAlice',
        username: 'alice',
        avatarUrl: 'https://cdn.discordapp.com/embed/avatars/4.png',
        inGuild: false,
      },
    ],
  ]);
  const dtoOutGuild = toRaidCheckMemberDTO(baseDoc, {
    guildMemberMap: mapOutGuild,
    now: now.getTime(),
  });
  assert.equal(dtoOutGuild?.inGuild, false);
});

test('parseRoleIds and filterGuildMembersByRole filter to Lost Ark role and exclude bots', () => {
  assert.deepEqual(parseRoleIds({}), [DEFAULT_LOST_ARK_ROLE_ID]);
  assert.equal(DEFAULT_LOST_ARK_ROLE_ID, '1185060903515848744');
  assert.deepEqual(
    parseRoleIds({ RAID_GUILD_ROLE_ID: '111111111111111111, bad, 222222222222222222; 111111111111111111' }),
    ['111111111111111111', '222222222222222222'],
  );

  const memberMap = new Map([
    ['1', { displayName: 'Zoe', username: 'zoe', roles: [DEFAULT_LOST_ARK_ROLE_ID], isBot: false }],
    ['2', { displayName: 'An', username: 'an', roles: [DEFAULT_LOST_ARK_ROLE_ID, '999'], isBot: false }],
    ['3', { displayName: 'NoRole', username: 'norole', roles: ['999'], isBot: false }],
    ['4', { displayName: 'ArtistBot', username: 'artist', roles: [DEFAULT_LOST_ARK_ROLE_ID], isBot: true }],
  ]);

  const filtered = filterGuildMembersByRole(memberMap, parseRoleIds({}));
  assert.deepEqual(
    filtered.map((m) => m.discordId),
    ['2', '1'],
  );
  assert.equal(filtered[0].displayName, 'An');
});

test('parseCombatScore, DTO CP sorting, account sorting, and endgame-first raidOptions', () => {
  assert.equal(parseCombatScore('≈4,375.47'), 4375.47);
  assert.equal(parseCombatScore('3030.69'), 3030.69);
  assert.equal(parseCombatScore('?'), 0);
  assert.equal(parseCombatScore(''), 0);
  assert.equal(parseCombatScore(null), 0);

  const now = new Date('2026-12-16T12:00:00.000Z');
  const resetKey = getTargetResetKey(now);
  const doneTs = now.getTime() - 2000;

  const userDoc = {
    discordId: '333333333333333333',
    discordDisplayName: 'Tester',
    weeklyResetKey: resetKey,
    accounts: [
      {
        accountName: 'ClearedHighCp',
        characters: [
          {
            id: 'done-1',
            name: 'DoneChar',
            class: 'Bard',
            itemLevel: 1780,
            combatScore: '5200',
            assignedRaids: {
              belgardin: { modeKey: 'nightmare', G1: { difficulty: 'Nightmare', completedDate: doneTs }, G2: { difficulty: 'Nightmare', completedDate: doneTs } },
              serca: { modeKey: 'nightmare', G1: { difficulty: 'Nightmare', completedDate: doneTs }, G2: { difficulty: 'Nightmare', completedDate: doneTs } },
              horizon: { modeKey: 'nightmare', G1: { difficulty: 'Nightmare', completedDate: doneTs }, G2: { difficulty: 'Nightmare', completedDate: doneTs } },
              kazeros: { modeKey: 'hard', G1: { difficulty: 'Hard', completedDate: doneTs }, G2: { difficulty: 'Hard', completedDate: doneTs } },
            },
          },
        ],
      },
      {
        accountName: 'PendingRoster',
        characters: [
          {
            id: 'c-low-cp',
            name: 'LowCpHighIlvl',
            class: 'Berserker',
            itemLevel: 1780,
            combatScore: '3100',
            assignedRaids: { armoche: { modeKey: 'hard' }, belgardin: { modeKey: 'hard' } },
          },
          {
            id: 'c-missing-cp-a',
            name: 'NoCpHigh',
            class: 'Artist',
            itemLevel: 1750,
            combatScore: '?',
            assignedRaids: { armoche: { modeKey: 'hard' } },
          },
          {
            id: 'c-high-cp',
            name: 'HighCpLowerIlvl',
            class: 'Sharpshooter',
            itemLevel: 1740,
            combatScore: '≈4,400.5',
            assignedRaids: { armoche: { modeKey: 'hard' }, serca: { modeKey: 'nightmare' } },
          },
        ],
      },
    ],
  };

  const overview = buildRaidCheckOverview([userDoc], { now });
  const member = overview.data.members[0];

  // Accounts preserve MongoDB registration order (earliest/Main first -> latest Alt last)
  assert.deepEqual(
    member.accounts.map((a) => a.accountName),
    ['ClearedHighCp', 'PendingRoster'],
  );

  // Characters inside each roster still sort by CP desc, with missing CP falling back to itemLevel desc
  assert.deepEqual(
    member.accounts[1].characters.map((c) => c.name),
    ['HighCpLowerIlvl', 'LowCpHighIlvl', 'NoCpHigh'],
  );
  assert.equal(member.accounts[1].characters[0].combatPower, 4400.5);
  assert.equal(member.accounts[1].characters[2].combatPower, 0);

  // Raid options ordered newest endgame / hardest mode first (retired Act 4 excluded)
  assert.equal(overview.data.raidOptions[0].raidId, 'belgardin:nightmare');
  assert.equal(
    overview.data.raidOptions.some((r) => r.raidKey === 'armoche'),
    false,
  );
  assert.equal(
    overview.data.raidOptions[overview.data.raidOptions.length - 1].raidId,
    'kazeros:hard',
  );
});

test('Act 4 (armoche) is retired from active catalog, pickers, and selectable list raids while preserving legacy DB data', () => {
  assert.equal(isRetiredRaid('armoche'), true);
  assert.equal(isRetiredRaid('kazeros'), false);
  assert.equal(ALL_RAID_KEYS.includes('armoche'), true);
  assert.deepEqual(RAID_ORDER, ['kazeros', 'serca', 'horizon', 'belgardin']);
  assert.equal(hasRaidMode('armoche', 'hard'), false);
  assert.equal(hasRaidMode('kazeros', 'toString'), false);
  assert.equal(hasRaidMode('constructor', 'hard'), false);
  assert.equal(isSelectableMode('armoche', 'hard'), false);
  assert.equal(isSelectableMode('kazeros', 'constructor'), false);

  const reqMap = getRaidRequirementMap();
  assert.equal(Object.hasOwn(reqMap, 'armoche_hard'), false);
  assert.equal(Object.hasOwn(reqMap, 'armoche_normal'), false);

  const legacyAssigned = {
    modeKey: 'hard',
    G1: { difficulty: 'Hard', completedDate: 123456 },
  };
  const ensured = ensureAssignedRaids({
    itemLevel: 1750,
    assignedRaids: { armoche: legacyAssigned },
  });
  assert.deepEqual(ensured.armoche, legacyAssigned);
  assert.equal(SELECTABLE_RAIDS.includes('Act4 Hard'), false);
  assert.equal(SELECTABLE_RAIDS[0], 'Kazeros Hard');
});

test('buildRaidCheckOverview prioritizes leaders ahead of regular members regardless of pending count', () => {
  const now = new Date('2026-12-16T12:00:00.000Z');
  const resetKey = getTargetResetKey(now);
  const doneTs = now.getTime() - 2000;

  const docs = [
    {
      discordId: '100',
      discordDisplayName: 'HeavyPendingMember',
      weeklyResetKey: resetKey,
      accounts: [
        {
          accountName: 'MemberAcc',
          characters: [
            {
              id: 'm1',
              name: 'MemberChar',
              class: 'Berserker',
              itemLevel: 1760,
              assignedRaids: {
                belgardin: { modeKey: 'normal' },
                serca: { modeKey: 'nightmare' },
                kazeros: { modeKey: 'hard' },
              },
            },
          ],
        },
      ],
    },
    {
      discordId: '200',
      discordDisplayName: 'LeaderCleared',
      weeklyResetKey: resetKey,
      accounts: [
        {
          accountName: 'LeaderAcc',
          characters: [
            {
              id: 'l1',
              name: 'LeaderChar',
              class: 'Bard',
              itemLevel: 1750,
              assignedRaids: {
                belgardin: {
                  modeKey: 'normal',
                  G1: { difficulty: 'Normal', completedDate: doneTs },
                  G2: { difficulty: 'Normal', completedDate: doneTs },
                },
              },
            },
          ],
        },
      ],
    },
  ];

  const overview = buildRaidCheckOverview(docs, {
    managerIds: new Set(['200']),
    now,
  });

  assert.deepEqual(
    overview.data.members.map((m) => m.discordId),
    ['200', '100'],
  );
});
