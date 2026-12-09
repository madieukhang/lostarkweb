import crypto from 'node:crypto';
import { serializeMongoError, withDatabase } from '../lib/mongodb.js';

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_RETURNED_NAMES = 8;
const MAX_CACHED_NAMES = 24;
const CACHE_TTL_MS = 30 * 60 * 1000;

const GEMINI_TOTAL_DEADLINE_MS = 25_000;
const GEMINI_ATTEMPT_TIMEOUT_MS = 14_000;
const GEMINI_FALLBACK_RESERVE_MS = 8_000;
const DEFAULT_MAX_OUTPUT_TOKENS = 768;

const DEFAULT_DAILY_MODELS = ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite'];
const GEMINI_FAILOVER_HTTP_STATUSES = new Set([404, 429, 500, 502, 503, 504]);
const GEMINI_FAILOVER_BODY_HINTS = [
  'resource_exhausted',
  'quota',
  'rate limit',
  'too many requests',
  'is not found',
];

const DEFAULT_IP_LIMIT_10M = 5;
const DEFAULT_IP_LIMIT_DAY = 25;
const DEFAULT_GLOBAL_LIMIT_MIN = 12;
const DEFAULT_GLOBAL_LIMIT_DAY = 200;

const WINDOW_1M_MS = 60 * 1000;
const WINDOW_10M_MS = 10 * 60 * 1000;
const WINDOW_DAY_MS = 24 * 60 * 60 * 1000;
const USAGE_RETENTION_MS = 48 * 60 * 60 * 1000;

const SERVER_NAMES = new Set([
  'azena', 'avesta', 'galatur', 'karta', 'ladon', 'kharmine',
  'una', 'regulus', 'sasha', 'vykas', 'elgacia', 'thaemine',
  'brelshaza', 'kazeros', 'arcturus', 'enviska', 'valtan', 'mari',
  'akkan', 'vairgrys', 'bergstrom', 'danube', 'mokoko',
]);

const GEMINI_PROMPT = [
  'This is a screenshot of a Lost Ark raid waiting room (party finder lobby).',
  'Extract ALL player character names from the party member list, regardless of color.',
  'Ignore all other text: raid names, class names, item levels, buttons, chat messages, server/world names (e.g. Vairgrys, Brelshaza, Thaemine).',
  'Preserve every character exactly as shown, including special letters and diacritics.',
  'Letter count must match the image exactly. Do NOT double letters that appear once (e.g., a name shown as "Trumfighter" must not be returned as "Trumffighter"). Do NOT collapse a run of repeated letters: count each glyph in the run individually (e.g., a name with three i in a row like "Lpiiiv" must keep all three, not two; "Aaaron" keeps all three a).',
  'Lost Ark character names do not contain spaces; if letters appear as one character name, return them as one continuous string.',
  'Look-alike characters: distinguish lowercase L (l), uppercase i (I), and digit 1 (1) by context. Distinguish digit 0 (0) from uppercase O (O).',
  'Lowercase letter pairs that lobby fonts can blur are NOT interchangeable: a vs e, a vs o, c vs e, u vs v, rn vs m. Pick the letter whose silhouette actually matches the pixel cluster · a has a closed bowl, e has a horizontal crossbar, o is fully round.',
  'Lost Ark names frequently use diacritics: ë, ï, ö, ü, í, é, à, è, ì, á, é, â, î. Pay close attention to dots/marks above letters.',
  'Accent direction matters because different players can have the same base letters: acute rises to the right (á, é, í), grave falls to the right (à, è, ì). Do NOT swap acute and grave. Example: Aürélià is not Aüreliá, Aürélía, or Aürélia.',
  'Keep umlaut letters exactly: ë, ö, ü.',
  'Do NOT convert umlauts to grave-accent letters: ë!=è, ö!=ò, ü!=ù.',
  'If a mark looks like two horizontal dots above a letter, treat it as an umlaut on that letter, not as punctuation.',
  'Return JSON array only, no markdown, no explanation.',
  'Example output: ["name1","name2"].',
  'If no valid names are found, return [].',
].join(' ');

const CHARACTER_NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M}\p{N}]{1,19}$/u;

function repairOcrUmlautSplits(value) {
  return value
    .replace(/i(?:\u00F9|u\u0300)/g, '\u00FC')
    .replace(/(?:\u00EC|i\u0300)u/g, '\u00FC')
    .replace(/I(?:\u00D9|U\u0300)/g, '\u00DC')
    .replace(/(?:\u00CC|I\u0300)U/g, '\u00DC');
}

function normalizeNameGlyphs(raw) {
  const value = String(raw ?? '')
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/(\p{L})\s*\u00A8/gu, '$1\u0308');
  return repairOcrUmlautSplits(value)
    .replace(/(\p{L})\s+([\u0300-\u036f])/gu, '$1$2')
    .replace(/\s+/g, '')
    .replace(/b\u00E1nhcanhc(?:\u00F9|u\u0300)a/giu, 'b\u00E1nhcanhc\u00FCa')
    .replace(/b\u00E1nhcanh(?:\u00F9|u\u0300)a/giu, 'b\u00E1nhcanhc\u00FCa')
    .trim()
    .normalize('NFC');
}

function capitalizeName(value) {
  if (!value) return '';
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function normalizeOcrCharacterName(raw) {
  return capitalizeName(normalizeNameGlyphs(raw));
}

function normalizeNameKey(value) {
  return String(value || '').trim().normalize('NFC').toLowerCase();
}

function isValidCharacterName(value) {
  return CHARACTER_NAME_RE.test(String(value || '').normalize('NFC'));
}

function filterAndDeduplicateNames(parsed) {
  const seen = new Set();
  const unique = [];
  for (const item of parsed || []) {
    if (typeof item !== 'string') continue;
    const name = normalizeOcrCharacterName(item);
    const key = normalizeNameKey(name);
    if (!key || SERVER_NAMES.has(key)) continue;
    if (!isValidCharacterName(name) || seen.has(key)) continue;
    seen.add(key);
    unique.push(name);
    if (unique.length >= MAX_CACHED_NAMES) break;
  }
  return unique;
}

function isGemini3Model(model) {
  return /^gemini-3(?:[.-]|$)/i.test(String(model || '').trim());
}

function parsePositiveInt(raw, fallback, min = 1, max = Number.MAX_SAFE_INTEGER) {
  const num = Number.parseInt(String(raw ?? ''), 10);
  if (!Number.isFinite(num) || num < min) return fallback;
  return Math.min(num, max);
}

function parseGeminiModels(env) {
  const rawModels = String(env.GEMINI_DAILY_MODELS || env.GEMINI_MODELS || '').trim();
  const requested = rawModels
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);

  const selected = [];
  const seen = new Set();
  for (const model of requested) {
    if (!isGemini3Model(model)) continue;
    const key = model.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    selected.push(model);
  }

  let models = selected.length > 0 ? selected : [...DEFAULT_DAILY_MODELS];

  const waitlistKeys = new Set(
    String(env.GEMINI_MODEL_WAITLIST || '')
      .split(',')
      .map((m) => m.trim().toLowerCase())
      .filter((m) => m && m !== 'none' && m !== 'off' && isGemini3Model(m)),
  );
  if (waitlistKeys.size > 0) {
    models = models.filter((model) => !waitlistKeys.has(model.toLowerCase()));
  }

  return models.length > 0 ? models : [...DEFAULT_DAILY_MODELS];
}

function parseEnvConfig(env) {
  return {
    apiKey: String(env.GEMINI_API_KEY || '').trim(),
    models: parseGeminiModels(env),
    maxOutputTokens: parsePositiveInt(env.GEMINI_MAX_OUTPUT_TOKENS, DEFAULT_MAX_OUTPUT_TOKENS, 128, 2048),
    ipLimit10m: parsePositiveInt(env.OCR_IP_LIMIT_10M, DEFAULT_IP_LIMIT_10M, 1, 500),
    ipLimitDay: parsePositiveInt(env.OCR_IP_LIMIT_DAY, DEFAULT_IP_LIMIT_DAY, 1, 5000),
    globalLimitMin: parsePositiveInt(env.OCR_GLOBAL_LIMIT_MIN, DEFAULT_GLOBAL_LIMIT_MIN, 1, 500),
    globalLimitDay: parsePositiveInt(env.OCR_GLOBAL_LIMIT_DAY, DEFAULT_GLOBAL_LIMIT_DAY, 1, 10000),
  };
}

function detectImageType(bytes) {
  if (!bytes || bytes.byteLength < 12) return null;
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return { mime: 'image/gif', ext: 'gif' };
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

function computeRetryAfterSec(docs, windowMs, nowMs) {
  const oldestMs = docs?.[0]?.createdAt instanceof Date
    ? docs[0].createdAt.getTime()
    : docs?.[0]?.createdAt
      ? new Date(docs[0].createdAt).getTime()
      : nowMs;
  if (!Number.isFinite(oldestMs)) return 60;
  return Math.max(1, Math.ceil((oldestMs + windowMs - nowMs) / 1000));
}

function resolveAttemptTimeoutMs({ remainingMs, hasFallback }) {
  const remaining = Math.max(1, Math.floor(remainingMs));
  const modelCap = Math.min(GEMINI_ATTEMPT_TIMEOUT_MS, remaining);
  const availableBeforeReserve = remaining - GEMINI_FALLBACK_RESERVE_MS;
  const canPreserveFallback = hasFallback && availableBeforeReserve >= 1000;
  return Math.min(modelCap, canPreserveFallback ? availableBeforeReserve : remaining);
}

function shouldFailoverGeminiModel(status, bodyText) {
  if (GEMINI_FAILOVER_HTTP_STATUSES.has(status)) return true;
  const lower = String(bodyText || '').toLowerCase();
  return GEMINI_FAILOVER_BODY_HINTS.some((hint) => lower.includes(hint));
}

function extractGeminiResponse(payload) {
  const candidate = payload?.candidates?.[0];
  const text = (candidate?.content?.parts || [])
    .filter((part) => !part?.thought)
    .map((part) => part?.text ?? '')
    .join('')
    .trim();

  return {
    finishReason: candidate?.finishReason,
    text,
  };
}

async function fetchWithDeadline(url, init, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function runGeminiOcrWithFallback({ apiKey, models, maxOutputTokens, imageBase64, mimeType }) {
  const deadline = Date.now() + GEMINI_TOTAL_DEADLINE_MS;
  const failures = [];
  let sawQuotaLimit = false;
  let protectNextFallback = true;

  for (let i = 0; i < models.length; i += 1) {
    const model = models[i];
    const hasFallback = i < models.length - 1;
    const remainingMs = Math.max(0, deadline - Date.now());
    if (remainingMs <= 0) break;

    const shouldProtectFallback = protectNextFallback && hasFallback;
    const attemptTimeoutMs = resolveAttemptTimeoutMs({
      remainingMs,
      hasFallback: shouldProtectFallback,
    });

    const generationConfig = {
      maxOutputTokens,
      responseMimeType: 'application/json',
      ...(isGemini3Model(model) ? { thinkingConfig: { thinkingLevel: 'low' } } : {}),
    };

    const requestBody = JSON.stringify({
      contents: [
        {
          parts: [
            { text: GEMINI_PROMPT },
            { inlineData: { mimeType, data: imageBase64 } },
          ],
        },
      ],
      generationConfig,
    });

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    let aiRes;
    try {
      aiRes = await fetchWithDeadline(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: requestBody,
        },
        attemptTimeoutMs,
      );
    } catch (error) {
      failures.push(`${model}: ${error?.name || error?.message || 'network'}`);
      if (error?.name === 'AbortError') {
        protectNextFallback = false;
      } else {
        protectNextFallback = true;
      }
      if (hasFallback) continue;
      break;
    }

    if (!aiRes.ok) {
      const bodyText = await aiRes.text().catch(() => '');
      failures.push(`${model}: HTTP ${aiRes.status}`);
      if (aiRes.status === 429 || bodyText.toLowerCase().includes('resource_exhausted') || bodyText.toLowerCase().includes('quota')) {
        sawQuotaLimit = true;
      }
      if (shouldFailoverGeminiModel(aiRes.status, bodyText) && hasFallback) {
        protectNextFallback = true;
        continue;
      }
      break;
    }

    let payload;
    try {
      payload = await aiRes.json();
    } catch {
      failures.push(`${model}: response read error`);
      if (hasFallback) {
        protectNextFallback = true;
        continue;
      }
      break;
    }

    const { finishReason, text } = extractGeminiResponse(payload);
    if (finishReason === 'MAX_TOKENS') {
      failures.push(`${model}: MAX_TOKENS`);
      if (hasFallback) {
        protectNextFallback = true;
        continue;
      }
      break;
    }

    if (!text) {
      failures.push(`${model}: empty response`);
      if (hasFallback) {
        protectNextFallback = true;
        continue;
      }
      break;
    }

    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      failures.push(`${model}: non-JSON response`);
      if (hasFallback) {
        protectNextFallback = true;
        continue;
      }
      break;
    }

    try {
      const parsed = JSON.parse(jsonMatch[0]);
      if (!Array.isArray(parsed)) {
        failures.push(`${model}: non-array JSON`);
        if (hasFallback) {
          protectNextFallback = true;
          continue;
        }
        break;
      }
      return { ok: true, model, parsed };
    } catch {
      failures.push(`${model}: invalid JSON`);
      if (hasFallback) {
        protectNextFallback = true;
        continue;
      }
      break;
    }
  }

  return { ok: false, sawQuotaLimit, failures };
}

async function persistOcrCacheAndCleanup(env, waitUntil, { sha256, names, model }) {
  try {
    await withDatabase(env, waitUntil, async (db) => {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + CACHE_TTL_MS);

      await db
        .command({
          update: 'web_ocr_cache',
          updates: [
            {
              q: { _id: sha256 },
              u: {
                $set: {
                  names,
                  model,
                  createdAt: now,
                  expiresAt,
                },
              },
              upsert: true,
            },
          ],
        })
        .catch((err) => {
          console.warn('OCR cache write failed:', err?.message || err);
        });

      if (Math.random() < 0.05) {
        const usageCutoff = new Date(now.getTime() - USAGE_RETENTION_MS);
        await Promise.allSettled([
          db.command({
            delete: 'web_ocr_cache',
            deletes: [{ q: { expiresAt: { $lt: now } }, limit: 0 }],
          }),
          db.command({
            delete: 'web_ocr_usage',
            deletes: [{ q: { createdAt: { $lt: usageCutoff } }, limit: 0 }],
          }),
        ]);
      }
    });
  } catch (error) {
    console.warn('OCR background cache/cleanup failed:', error?.message || error);
  }
}

export async function onRequestPost({ request, env, waitUntil }) {
  const startedAt = Date.now();
  const cfg = parseEnvConfig(env);

  if (!cfg.apiKey) {
    return jsonResponse(
      { error: 'Tính năng đọc ảnh chưa được cấu hình (thiếu GEMINI_API_KEY).' },
      503,
    );
  }

  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('multipart/form-data')) {
    return jsonResponse({ error: 'Yêu cầu phải gửi kèm file ảnh (multipart/form-data).' }, 400);
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return jsonResponse({ error: 'Không thể đọc dữ liệu ảnh tải lên.' }, 400);
  }

  const fileEntry = form.get('image');
  if (
    !fileEntry ||
    typeof fileEntry !== 'object' ||
    typeof fileEntry.arrayBuffer !== 'function' ||
    fileEntry.size <= 0
  ) {
    return jsonResponse({ error: 'Vui lòng chọn hoặc dán một ảnh Lobby hợp lệ.' }, 400);
  }

  if (fileEntry.size > MAX_IMAGE_BYTES) {
    return jsonResponse({ error: 'Ảnh vượt quá giới hạn 4 MB.' }, 400);
  }

  const bytes = new Uint8Array(await fileEntry.arrayBuffer());
  const detected = detectImageType(bytes);
  if (!detected) {
    return jsonResponse(
      { error: 'Định dạng ảnh không hợp lệ (chỉ hỗ trợ PNG, JPG, WEBP, GIF).' },
      400,
    );
  }

  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  const clientIp = request.headers.get('cf-connecting-ip') || 'unknown';
  const ipHash = crypto.createHash('sha256').update(clientIp).digest('hex');

  let phase1;
  try {
    phase1 = await withDatabase(env, waitUntil, async (db) => {
      const now = new Date();
      const nowMs = now.getTime();

      const cachedDocs = await db
        .collection('web_ocr_cache')
        .find(
          { _id: sha256, expiresAt: { $gt: now } },
          { projection: { _id: 1, names: 1, model: 1 } },
        )
        .limit(1)
        .toArray();

      if (cachedDocs.length > 0 && Array.isArray(cachedDocs[0]?.names)) {
        return {
          cacheHit: true,
          names: cachedDocs[0].names,
          model: cachedDocs[0].model || '',
        };
      }

      const usageCol = db.collection('web_ocr_usage');
      const [ipRecent10m, ipRecentDay, globalRecentMin, globalRecentDay] = await Promise.all([
        usageCol
          .find(
            { ipHash, createdAt: { $gte: new Date(nowMs - WINDOW_10M_MS) } },
            { projection: { _id: 0, createdAt: 1 }, sort: { createdAt: 1 } },
          )
          .limit(cfg.ipLimit10m)
          .toArray(),
        usageCol
          .find(
            { ipHash, createdAt: { $gte: new Date(nowMs - WINDOW_DAY_MS) } },
            { projection: { _id: 0, createdAt: 1 }, sort: { createdAt: 1 } },
          )
          .limit(cfg.ipLimitDay)
          .toArray(),
        usageCol
          .find(
            { createdAt: { $gte: new Date(nowMs - WINDOW_1M_MS) } },
            { projection: { _id: 0, createdAt: 1 }, sort: { createdAt: 1 } },
          )
          .limit(cfg.globalLimitMin)
          .toArray(),
        usageCol
          .find(
            { createdAt: { $gte: new Date(nowMs - WINDOW_DAY_MS) } },
            { projection: { _id: 0, createdAt: 1 }, sort: { createdAt: 1 } },
          )
          .limit(cfg.globalLimitDay)
          .toArray(),
      ]);

      if (ipRecent10m.length >= cfg.ipLimit10m) {
        const retryAfterSec = computeRetryAfterSec(ipRecent10m, WINDOW_10M_MS, nowMs);
        const retryMins = Math.max(1, Math.ceil(retryAfterSec / 60));
        return {
          rateLimited: true,
          retryAfterSec,
          message: `Bạn đã quét ảnh quá nhanh (tối đa ${cfg.ipLimit10m} ảnh / 10 phút). Vui lòng đợi ${retryMins} phút hoặc dán tên dạng chữ.`,
        };
      }

      if (ipRecentDay.length >= cfg.ipLimitDay) {
        const retryAfterSec = computeRetryAfterSec(ipRecentDay, WINDOW_DAY_MS, nowMs);
        return {
          rateLimited: true,
          retryAfterSec,
          message: `Bạn đã đạt giới hạn ${cfg.ipLimitDay} ảnh/ngày. Vui lòng thử lại vào ngày mai hoặc dán tên dạng chữ.`,
        };
      }

      if (globalRecentMin.length >= cfg.globalLimitMin) {
        const retryAfterSec = computeRetryAfterSec(globalRecentMin, WINDOW_1M_MS, nowMs);
        return {
          rateLimited: true,
          retryAfterSec,
          message: 'Hệ thống đọc ảnh đang bận, vui lòng thử lại sau ít giây.',
        };
      }

      if (globalRecentDay.length >= cfg.globalLimitDay) {
        const retryAfterSec = computeRetryAfterSec(globalRecentDay, WINDOW_DAY_MS, nowMs);
        return {
          rateLimited: true,
          retryAfterSec,
          message: 'Hạn mức đọc ảnh miễn phí hôm nay đã đạt giới hạn. Vui lòng dán danh sách tên dạng chữ.',
        };
      }

      const insertResp = await db.command({
        insert: 'web_ocr_usage',
        documents: [
          {
            _id: crypto.randomUUID(),
            ipHash,
            imageSha256: sha256,
            createdAt: now,
          },
        ],
      });
      if (insertResp.ok !== 1) {
        throw new Error(insertResp.errmsg || 'Failed to record OCR quota usage.');
      }

      return { cacheHit: false };
    });
  } catch (error) {
    const details = serializeMongoError(error, env);
    console.error('MongoDB OCR phase1 failed', details);
    return jsonResponse(
      { error: 'Không thể khởi tạo phiên đọc ảnh lúc này.', code: details.code },
      500,
    );
  }

  if (phase1.cacheHit) {
    const allNames = phase1.names;
    const names = allNames.slice(0, MAX_RETURNED_NAMES);
    return jsonResponse({
      names,
      totalDetected: allNames.length,
      truncated: allNames.length > MAX_RETURNED_NAMES,
      cached: true,
      model: phase1.model,
      elapsedMs: Date.now() - startedAt,
    });
  }

  if (phase1.rateLimited) {
    return jsonResponse(
      { error: phase1.message },
      429,
      { 'Retry-After': String(phase1.retryAfterSec || 60) },
    );
  }

  const imageBase64 = Buffer.from(bytes).toString('base64');
  const geminiResult = await runGeminiOcrWithFallback({
    apiKey: cfg.apiKey,
    models: cfg.models,
    maxOutputTokens: cfg.maxOutputTokens,
    imageBase64,
    mimeType: detected.mime,
  });

  if (!geminiResult.ok) {
    console.warn('Gemini OCR failed:', geminiResult.failures.join(' | '));
    if (geminiResult.sawQuotaLimit) {
      return jsonResponse(
        {
          error:
            'Dịch vụ đọc ảnh AI đang quá tải hoặc hết hạn mức tạm thời. Vui lòng thử lại sau hoặc dán tên dạng chữ.',
        },
        429,
      );
    }
    return jsonResponse(
      { error: 'Không thể đọc ảnh lúc này. Vui lòng thử lại hoặc nhập tên trực tiếp.' },
      502,
    );
  }

  const uniqueNames = filterAndDeduplicateNames(geminiResult.parsed);
  const names = uniqueNames.slice(0, MAX_RETURNED_NAMES);

  const cacheTask = persistOcrCacheAndCleanup(env, waitUntil, {
    sha256,
    names: uniqueNames,
    model: geminiResult.model,
  });

  if (typeof waitUntil === 'function') {
    waitUntil(cacheTask);
  } else {
    await cacheTask;
  }

  return jsonResponse({
    names,
    totalDetected: uniqueNames.length,
    truncated: uniqueNames.length > MAX_RETURNED_NAMES,
    cached: false,
    model: geminiResult.model,
    elapsedMs: Date.now() - startedAt,
  });
}
