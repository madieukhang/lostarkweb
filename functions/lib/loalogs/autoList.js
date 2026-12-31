import { normalizeNameKey } from './listManager.js';

export const AUTO_CONFIG_COLLECTION = 'whitelist_sup_auto_configs';
export const WHITELIST_STATE_COLLECTION = 'whitelist_sup_auto_states';
export const BLACKLIST_STATE_COLLECTION = 'blacklist_sup_auto_states';
export const WHITELIST_BUDGET_COLLECTION = 'whitelist_sup_auto_near_miss_budgets';
export const BLACKLIST_BUDGET_COLLECTION = 'blacklist_sup_auto_budgets';

export const CONFIG_SINGLETON_KEY = 'default';
export const BLACKLIST_CONFIG_KEY = 'blacklist';

export const SUPPORT_CLASSES = Object.freeze(['Bard', 'Paladin', 'Artist', 'Valkyrie']);

export const DEFAULT_SUPPORT_THRESHOLDS = Object.freeze({
  brand: 90,
  buffAtk: 90,
  identity: 60,
});
export const DEFAULT_BARD_IDENTITY_Z2 = 60;

export const DEFAULT_ALT_BRANCH = Object.freeze({
  enabled: true,
  brand: 90,
  buffAtk: 90,
  identity: 80,
  identityZ2: 80,
});

export const DEFAULT_BLACKLIST_THRESHOLDS = Object.freeze({
  brand: 90,
  buffAtk: 90,
  identity: 50,
});

export const ALLOWED_NEAR_MISS_MARGIN_TENTHS = Object.freeze([0, 10, 15]);
export const DEFAULT_NEAR_MISS_MARGIN_TENTHS = 10;

export const DEFAULT_NEAR_MISS_DAILY_CAP = 5;
export const DEFAULT_BLACKLIST_DAILY_CAP = 5;

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export function formatVnDayKey(now = new Date()) {
  const date = now instanceof Date ? now : new Date(now);
  return new Date(date.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

export function isValidThresholdValue(value) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100;
}

export function buildDefaultSupportThresholds() {
  return Object.fromEntries(
    SUPPORT_CLASSES.map((className) => [
      className,
      className === 'Bard'
        ? { ...DEFAULT_SUPPORT_THRESHOLDS, identityZ2: DEFAULT_BARD_IDENTITY_Z2 }
        : { ...DEFAULT_SUPPORT_THRESHOLDS },
    ]),
  );
}

export function buildDefaultBlacklistThresholds() {
  return Object.fromEntries(
    SUPPORT_CLASSES.map((className) => [
      className,
      className === 'Bard'
        ? { ...DEFAULT_BLACKLIST_THRESHOLDS, identityZ2: DEFAULT_BLACKLIST_THRESHOLDS.identity }
        : { ...DEFAULT_BLACKLIST_THRESHOLDS },
    ]),
  );
}

function toIsoString(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function normalizeThresholds(stored, defaults) {
  return Object.fromEntries(
    Object.entries(defaults).map(([className, row]) => [
      className,
      Object.fromEntries(
        Object.entries(row).map(([key, fallback]) => {
          const val = stored?.[className]?.[key];
          return [key, isValidThresholdValue(val) ? val : fallback];
        }),
      ),
    ]),
  );
}

function normalizeAltBranch(branch) {
  return {
    enabled: branch?.enabled === undefined ? DEFAULT_ALT_BRANCH.enabled : branch.enabled === true,
    brand: isValidThresholdValue(branch?.brand) ? branch.brand : DEFAULT_ALT_BRANCH.brand,
    buffAtk: isValidThresholdValue(branch?.buffAtk) ? branch.buffAtk : DEFAULT_ALT_BRANCH.buffAtk,
    identity: isValidThresholdValue(branch?.identity) ? branch.identity : DEFAULT_ALT_BRANCH.identity,
    identityZ2: isValidThresholdValue(branch?.identityZ2)
      ? branch.identityZ2
      : DEFAULT_ALT_BRANCH.identityZ2,
  };
}

function normalizeNearMissMarginTenths(value) {
  return typeof value === 'number' && ALLOWED_NEAR_MISS_MARGIN_TENTHS.includes(value)
    ? value
    : DEFAULT_NEAR_MISS_MARGIN_TENTHS;
}

function normalizeAudit(doc) {
  return {
    updatedByUserId: String(doc?.updatedByUserId || ''),
    updatedByTag: String(doc?.updatedByTag || ''),
    updatedAt: toIsoString(doc?.updatedAt),
  };
}

export function normalizeWhitelistConfig(doc) {
  return {
    existsInDb: Boolean(doc),
    key: CONFIG_SINGLETON_KEY,
    enabled: doc?.enabled === true,
    nearMissMarginTenths: normalizeNearMissMarginTenths(doc?.nearMissMarginTenths),
    thresholds: normalizeThresholds(doc?.thresholds, buildDefaultSupportThresholds()),
    altBranch: normalizeAltBranch(doc?.altBranch),
    ...normalizeAudit(doc),
  };
}

export function normalizeBlacklistConfig(doc) {
  return {
    existsInDb: Boolean(doc),
    key: BLACKLIST_CONFIG_KEY,
    enabled: doc?.enabled === true,
    thresholds: normalizeThresholds(doc?.thresholds, buildDefaultBlacklistThresholds()),
    ...normalizeAudit(doc),
  };
}

function validateThresholdRow(rawRow, { allowZ2, label }) {
  if (!rawRow || typeof rawRow !== 'object' || Array.isArray(rawRow)) {
    return { ok: false, code: 'INVALID_THRESHOLDS', message: `Ngưỡng ${label} không hợp lệ.` };
  }
  const allowedKeys = allowZ2 ? ['brand', 'buffAtk', 'identity', 'identityZ2'] : ['brand', 'buffAtk', 'identity'];
  for (const key of Object.keys(rawRow)) {
    if (!allowedKeys.includes(key)) {
      return {
        ok: false,
        code: 'INVALID_THRESHOLD_KEY',
        message: `Trường "${key}" không hợp lệ cho ${label}.`,
      };
    }
  }
  const parsed = {};
  for (const key of allowedKeys) {
    if (rawRow[key] === undefined) continue;
    if (!isValidThresholdValue(rawRow[key])) {
      return {
        ok: false,
        code: 'INVALID_THRESHOLD_VALUE',
        message: `Giá trị ${label}.${key} phải là số nguyên từ 0 đến 100.`,
      };
    }
    parsed[key] = rawRow[key];
  }
  if (Object.keys(parsed).length === 0) {
    return { ok: false, code: 'EMPTY_THRESHOLDS', message: `Không có giá trị ngưỡng cho ${label}.` };
  }
  return { ok: true, values: parsed };
}

export function validateAutoConfigPatch(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, code: 'INVALID_BODY', message: 'Dữ liệu cấu hình không hợp lệ.' };
  }

  const target = body.target;
  if (target !== 'whitelist' && target !== 'blacklist') {
    return {
      ok: false,
      code: 'INVALID_TARGET',
      message: 'target phải là "whitelist" hoặc "blacklist".',
    };
  }

  const action = body.action === undefined ? 'patch' : body.action;
  if (action !== 'patch' && action !== 'reset') {
    return {
      ok: false,
      code: 'INVALID_ACTION',
      message: 'action phải là "patch" hoặc "reset".',
    };
  }

  if (action === 'reset') {
    return { ok: true, target, action: 'reset', changes: {} };
  }

  const changes = {};
  let hasChange = false;

  if (body.enabled !== undefined) {
    if (typeof body.enabled !== 'boolean') {
      return { ok: false, code: 'INVALID_ENABLED', message: 'enabled phải là boolean.' };
    }
    changes.enabled = body.enabled;
    hasChange = true;
  }

  if (body.thresholds !== undefined) {
    if (!body.thresholds || typeof body.thresholds !== 'object' || Array.isArray(body.thresholds)) {
      return { ok: false, code: 'INVALID_THRESHOLDS', message: 'thresholds không hợp lệ.' };
    }
    const parsedThresholds = {};
    for (const [className, rawRow] of Object.entries(body.thresholds)) {
      if (!SUPPORT_CLASSES.includes(className)) {
        return {
          ok: false,
          code: 'INVALID_SUPPORT_CLASS',
          message: `Class "${className}" không được hỗ trợ.`,
        };
      }
      const checked = validateThresholdRow(rawRow, {
        allowZ2: className === 'Bard',
        label: className,
      });
      if (!checked.ok) return checked;
      parsedThresholds[className] = checked.values;
    }
    if (Object.keys(parsedThresholds).length > 0) {
      changes.thresholds = parsedThresholds;
      hasChange = true;
    }
  }

  if (target === 'whitelist') {
    if (body.nearMissMarginTenths !== undefined) {
      if (
        typeof body.nearMissMarginTenths !== 'number' ||
        !ALLOWED_NEAR_MISS_MARGIN_TENTHS.includes(body.nearMissMarginTenths)
      ) {
        return {
          ok: false,
          code: 'INVALID_NEAR_MISS_MARGIN',
          message: `nearMissMarginTenths phải là một trong ${ALLOWED_NEAR_MISS_MARGIN_TENTHS.join(', ')}.`,
        };
      }
      changes.nearMissMarginTenths = body.nearMissMarginTenths;
      hasChange = true;
    }

    if (body.altBranch !== undefined) {
      if (!body.altBranch || typeof body.altBranch !== 'object' || Array.isArray(body.altBranch)) {
        return { ok: false, code: 'INVALID_ALT_BRANCH', message: 'altBranch không hợp lệ.' };
      }
      const allowedAltKeys = ['enabled', 'brand', 'buffAtk', 'identity', 'identityZ2'];
      for (const key of Object.keys(body.altBranch)) {
        if (!allowedAltKeys.includes(key)) {
          return {
            ok: false,
            code: 'INVALID_ALT_BRANCH_KEY',
            message: `Trường "${key}" không hợp lệ cho altBranch.`,
          };
        }
      }
      const parsedAlt = {};
      if (body.altBranch.enabled !== undefined) {
        if (typeof body.altBranch.enabled !== 'boolean') {
          return {
            ok: false,
            code: 'INVALID_ALT_BRANCH_ENABLED',
            message: 'altBranch.enabled phải là boolean.',
          };
        }
        parsedAlt.enabled = body.altBranch.enabled;
      }
      for (const key of ['brand', 'buffAtk', 'identity', 'identityZ2']) {
        if (body.altBranch[key] === undefined) continue;
        if (!isValidThresholdValue(body.altBranch[key])) {
          return {
            ok: false,
            code: 'INVALID_THRESHOLD_VALUE',
            message: `Giá trị altBranch.${key} phải là số nguyên từ 0 đến 100.`,
          };
        }
        parsedAlt[key] = body.altBranch[key];
      }
      if (Object.keys(parsedAlt).length > 0) {
        changes.altBranch = parsedAlt;
        hasChange = true;
      }
    }
  } else if (body.altBranch !== undefined || body.nearMissMarginTenths !== undefined) {
    return {
      ok: false,
      code: 'UNSUPPORTED_BLACKLIST_FIELD',
      message: 'Auto-Blacklist không hỗ trợ altBranch hoặc nearMissMarginTenths.',
    };
  }

  if (!hasChange) {
    return { ok: false, code: 'NO_CHANGES', message: 'Không có thay đổi nào để lưu.' };
  }

  return { ok: true, target, action: 'patch', changes };
}

function mergeThresholds(base, patch) {
  const out = {};
  for (const className of SUPPORT_CLASSES) {
    out[className] = {
      ...base[className],
      ...(patch?.[className] || {}),
    };
  }
  return out;
}

export function buildConfigUpsertUpdate(existingDoc, validated, audit = {}, now = new Date()) {
  const isWhitelist = validated.target === 'whitelist';
  const key = isWhitelist ? CONFIG_SINGLETON_KEY : BLACKLIST_CONFIG_KEY;
  const userId = String(audit?.discordId || audit?.userId || '').trim();
  const userTag = String(audit?.username || audit?.displayName || audit?.userTag || '').trim();

  if (isWhitelist) {
    const current = normalizeWhitelistConfig(existingDoc);
    const nextEnabled =
      validated.action === 'reset'
        ? current.enabled
        : validated.changes.enabled !== undefined
          ? validated.changes.enabled
          : current.enabled;
    const nextThresholds =
      validated.action === 'reset'
        ? buildDefaultSupportThresholds()
        : mergeThresholds(current.thresholds, validated.changes.thresholds);
    const nextAltBranch =
      validated.action === 'reset'
        ? { ...DEFAULT_ALT_BRANCH, enabled: current.altBranch.enabled }
        : { ...current.altBranch, ...(validated.changes.altBranch || {}) };
    const nextNearMiss =
      validated.action === 'reset'
        ? current.nearMissMarginTenths
        : validated.changes.nearMissMarginTenths !== undefined
          ? validated.changes.nearMissMarginTenths
          : current.nearMissMarginTenths;

    return {
      filter: { key },
      update: {
        $set: {
          enabled: nextEnabled,
          thresholds: nextThresholds,
          altBranch: nextAltBranch,
          nearMissMarginTenths: nextNearMiss,
          updatedByUserId: userId,
          updatedByTag: userTag,
          updatedAt: now,
        },
        $setOnInsert: {
          key,
          createdAt: now,
        },
      },
    };
  }

  const current = normalizeBlacklistConfig(existingDoc);
  const nextEnabled =
    validated.action === 'reset'
      ? current.enabled
      : validated.changes.enabled !== undefined
        ? validated.changes.enabled
        : current.enabled;
  const nextThresholds =
    validated.action === 'reset'
      ? buildDefaultBlacklistThresholds()
      : mergeThresholds(current.thresholds, validated.changes.thresholds);

  return {
    filter: { key },
    update: {
      $set: {
        enabled: nextEnabled,
        thresholds: nextThresholds,
        updatedByUserId: userId,
        updatedByTag: userTag,
        updatedAt: now,
      },
      $setOnInsert: {
        key,
        createdAt: now,
      },
    },
  };
}

function tenthsToPct(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.round(value) / 10;
}

function hundredthsToPct(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.round(value) / 100;
}

function serializeGate(gate) {
  if (!gate || typeof gate !== 'object') return null;
  return {
    gate: String(gate.gate || ''),
    raid: String(gate.raid || ''),
    weekKey: String(gate.weekKey || ''),
    source: String(gate.source || ''),
    tier: String(gate.tier || ''),
    branch: String(gate.branch || ''),
    brandPct: tenthsToPct(gate.brandTenths),
    buffAtkPct: tenthsToPct(gate.buffAtkTenths),
    identityPct: tenthsToPct(gate.identityTenths),
    identityZ2Pct: tenthsToPct(gate.identityZ2Tenths),
    shortfallPct: hundredthsToPct(gate.shortfallHundredths),
    deaths: typeof gate.deaths === 'number' ? gate.deaths : null,
    logsUrl: String(gate.logsUrl || ''),
    clearedAt: toIsoString(gate.clearedAt),
    seenAt: toIsoString(gate.seenAt),
  };
}

export function serializeAutoState(doc, listKind, nowMs = Date.now()) {
  if (!doc) return null;
  const rejectedUntil = toIsoString(doc.rejectedUntil);
  const nearMissRejectedUntil = toIsoString(doc.nearMissRejectedUntil);
  const rejectedActive = Boolean(rejectedUntil && Date.parse(rejectedUntil) > nowMs);
  const nearMissRejectedActive = Boolean(
    nearMissRejectedUntil && Date.parse(nearMissRejectedUntil) > nowMs,
  );

  const unanswered = doc.unanswered
    ? {
        weekKey: String(doc.unanswered.weekKey || ''),
        raid: String(doc.unanswered.raid || ''),
        tier: String(doc.unanswered.tier || ''),
        source: String(doc.unanswered.source || ''),
        sentCount: Number(doc.unanswered.sentCount) || 1,
        firstSentAt: toIsoString(doc.unanswered.firstSentAt),
        nextSendAt: toIsoString(doc.unanswered.nextSendAt),
        autoGates: Array.isArray(doc.unanswered.autoGates)
          ? doc.unanswered.autoGates.map(serializeGate).filter(Boolean)
          : [],
      }
    : null;

  return {
    id: String(doc._id || doc.nameKey || ''),
    nameKey: String(doc.nameKey || ''),
    name: String(doc.name || ''),
    className: String(doc.className || ''),
    listKind,
    gateProgress: Array.isArray(doc.gateProgress)
      ? doc.gateProgress.map(serializeGate).filter(Boolean)
      : [],
    unanswered,
    rejectedUntil,
    nearMissRejectedUntil,
    rejectedActive,
    nearMissRejectedActive,
    lastProposalAt: toIsoString(doc.lastProposalAt),
    updatedAt: toIsoString(doc.updatedAt),
  };
}

export function validateClearCooldownBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, code: 'INVALID_BODY', message: 'Body không hợp lệ.' };
  }
  const listKind = body.listKind;
  if (listKind !== 'whitelist' && listKind !== 'blacklist') {
    return {
      ok: false,
      code: 'INVALID_LIST_KIND',
      message: 'listKind phải là "whitelist" hoặc "blacklist".',
    };
  }
  const nameKey = normalizeNameKey(body.nameKey);
  if (!nameKey || nameKey.length > 64) {
    return { ok: false, code: 'INVALID_NAME_KEY', message: 'nameKey không hợp lệ.' };
  }
  const scope = body.scope;
  const allowedScopes =
    listKind === 'whitelist'
      ? ['rejected', 'nearMiss', 'unanswered', 'all']
      : ['rejected', 'unanswered', 'all'];
  if (!allowedScopes.includes(scope)) {
    return {
      ok: false,
      code: 'INVALID_SCOPE',
      message: `scope không hợp lệ cho ${listKind}.`,
    };
  }
  return { ok: true, listKind, nameKey, scope };
}
