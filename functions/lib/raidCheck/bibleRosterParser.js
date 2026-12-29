import { resolveClassInfo } from './characterViewModel.js';

export const BIBLE_ORIGIN = 'https://lostark.bible';
export const BIBLE_REGION = 'NA';
export const BIBLE_REQUEST_TIMEOUT_MS = 15_000;

const ROSTER_PAYLOAD_ENTRY =
  /\{id:(\d+),name:"((?:[^"\\]|\\.)*)",class:"((?:[^"\\]|\\.)*)",ilvl:([\d.]+),combatPower:(?:null|\{id:\d+,score:([\d.]+)\}),combatPowerIsEstimate:(true|false)/g;
const HEADER_BLOCK_MARKER = 'header:{';
const MAX_HEADER_BLOCK_CHARS = 65_536;
const BIBLE_TITLE_NAME_RE = /^(.+?)\s*\([A-Z]{2,3}\)\s*\|\s*lostark\.bible$/i;
const CARD_LINK_RE = /<a\b[^>]*href="\/character\/[A-Z]{2,3}\/[^"]+"[^>]*>([\s\S]*?)<\/a>/gi;
const CARD_HEADER_RE = /<div\b[^>]*class="[^"]*\btext-lg\b[^"]*\bfont-semibold\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i;
const SPAN_RE = /<span\b[^>]*>([\s\S]*?)<\/span>/gi;
const H1_RE = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i;
const TITLE_RE = /<title\b[^>]*>([\s\S]*?)<\/title>/i;

function stripTags(value) {
  return String(value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function decodeHtmlEntities(value) {
  return String(value || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 ? String.fromCodePoint(n) : _;
    });
}

function unescapeJsonLike(value) {
  return String(value || '')
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\(["\\/bfnrt])/g, (_, ch) => {
      switch (ch) {
        case 'b': return '\b';
        case 'f': return '\f';
        case 'n': return '\n';
        case 'r': return '\r';
        case 't': return '\t';
        default: return ch;
      }
    });
}

function roundPayloadNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) ? Number(num.toFixed(2)) : 0;
}

function parseItemLevel(raw) {
  const cleaned = String(raw || '').replace(/[^\d.]/g, '');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function extractLeadingTextNode(htmlFragment) {
  const text = String(htmlFragment || '');
  // Grab text before the first nested tag (matches first non-empty text node)
  const firstTagIdx = text.indexOf('<');
  const lead = decodeHtmlEntities(firstTagIdx >= 0 ? text.slice(0, firstTagIdx) : text).trim();
  if (lead) return lead;
  return decodeHtmlEntities(stripTags(text)).trim();
}

export function extractRosterClassMapFromHtml(html) {
  const rosterClassMap = new Map();
  const regex = /name:\s*"((?:[^"\\]|\\.)*)"\s*,\s*class:\s*"((?:[^"\\]|\\.)*)"/g;
  let match;
  while ((match = regex.exec(String(html || ''))) !== null) {
    const charName = unescapeJsonLike(match[1]).trim();
    const className = unescapeJsonLike(match[2]).trim();
    if (!charName || !className) continue;
    rosterClassMap.set(charName, className);
  }
  return rosterClassMap;
}

function buildCharRecord({ charName, rawClass, itemLevel, combatScore, cid }) {
  const name = String(charName || '').trim();
  const ilvl = roundPayloadNumber(itemLevel);
  if (!name || !(ilvl > 0)) return null;
  const { classId, className, role } = resolveClassInfo(rawClass);
  return {
    charName: name,
    classId,
    className,
    role,
    itemLevel: ilvl,
    combatScore: String(combatScore || '?').trim() || '?',
    ...(Number.isFinite(cid) && cid > 0 ? { cid: Number(cid) } : {}),
  };
}

export function extractRosterPayloadFromHtml(html) {
  const source = String(html || '');
  const start = source.indexOf('roster:[');
  if (start < 0) return [];
  const end = source.indexOf(']', start);
  const payload = source.slice(start, end < 0 ? source.length : end);
  ROSTER_PAYLOAD_ENTRY.lastIndex = 0;

  const out = [];
  let match;
  while ((match = ROSTER_PAYLOAD_ENTRY.exec(payload)) !== null) {
    const [, cidStr, rawName, rawClassId, ilvlStr, scoreStr, estimateFlag] = match;
    const score = scoreStr ? `${estimateFlag === 'true' ? '≈' : ''}${roundPayloadNumber(scoreStr)}` : '?';
    const rec = buildCharRecord({
      charName: unescapeJsonLike(rawName),
      rawClass: unescapeJsonLike(rawClassId),
      itemLevel: ilvlStr,
      combatScore: score,
      cid: Number(cidStr),
    });
    if (rec) out.push(rec);
  }
  return out;
}

function extractHeaderBlock(html) {
  const source = String(html || '');
  const start = source.indexOf(HEADER_BLOCK_MARKER);
  if (start < 0) return '';
  const openBrace = start + HEADER_BLOCK_MARKER.length - 1;
  const limit = Math.min(source.length, openBrace + MAX_HEADER_BLOCK_CHARS);
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = openBrace; i < limit; i += 1) {
    const ch = source[i];
    if (inString) {
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\') {
        escaped = true;
        continue;
      }
      if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === '{') depth += 1;
    if (ch === '}' && (depth -= 1) === 0) return source.slice(openBrace, i + 1);
  }
  return '';
}

function extractPageCharacterNameFromHtml(html) {
  const source = String(html || '');
  const h1Match = H1_RE.exec(source);
  if (h1Match) {
    const h1Name = extractLeadingTextNode(h1Match[1]);
    if (h1Name) return h1Name;
  }
  const titleMatch = TITLE_RE.exec(source);
  if (titleMatch) {
    const titleText = decodeHtmlEntities(stripTags(titleMatch[1])).trim();
    const match = BIBLE_TITLE_NAME_RE.exec(titleText);
    if (match) return match[1].trim();
  }
  return '';
}

export function extractPageHeaderCharacter(html) {
  const charName = extractPageCharacterNameFromHtml(html);
  if (!charName) return null;
  const headerBlock = extractHeaderBlock(html);
  if (!headerBlock) return null;

  const ilvlMatch = headerBlock.match(/\bilvl:([\d.]+)/);
  const itemLevel = ilvlMatch ? roundPayloadNumber(ilvlMatch[1]) : 0;
  if (!(itemLevel > 0)) return null;

  const cidMatch = headerBlock.match(/^\{\s*id:(\d+)/);
  const classMatch = headerBlock.match(/\bclass:"((?:[^"\\]|\\.)*)"/);
  const scoreMatch =
    headerBlock.match(/\bmaxCombatPower:\{id:\d+,score:([\d.]+)\}/) ||
    headerBlock.match(/\bcombatPower:\{id:\d+,score:([\d.]+)\}/);
  const isEstimate = /\bestimatedMaxCombatPower:\{/.test(headerBlock);
  const combatScore = scoreMatch
    ? `${isEstimate ? '≈' : ''}${roundPayloadNumber(scoreMatch[1])}`
    : '?';

  return buildCharRecord({
    charName,
    rawClass: classMatch ? unescapeJsonLike(classMatch[1]) : '',
    itemLevel,
    combatScore,
    cid: cidMatch ? Number(cidMatch[1]) : undefined,
  });
}

function extractRenderedCardsFromHtml(html, rosterClassMap) {
  const source = String(html || '');
  CARD_LINK_RE.lastIndex = 0;
  const cards = [];
  let linkMatch;
  while ((linkMatch = CARD_LINK_RE.exec(source)) !== null) {
    const inner = linkMatch[1];
    const headerMatch = CARD_HEADER_RE.exec(inner);
    if (!headerMatch) continue;
    const headerInner = headerMatch[1];
    const charName = extractLeadingTextNode(headerInner);
    if (!charName) continue;

    SPAN_RE.lastIndex = 0;
    const spans = [];
    let spanMatch;
    while ((spanMatch = SPAN_RE.exec(headerInner)) !== null) {
      spans.push(decodeHtmlEntities(stripTags(spanMatch[1])).trim());
    }
    const itemLevel = parseItemLevel(spans[0] || '0');
    if (!(itemLevel > 0)) continue;
    const combatScore = spans[1] || '?';

    const rec = buildCharRecord({
      charName,
      rawClass: rosterClassMap.get(charName) || '',
      itemLevel,
      combatScore,
    });
    if (rec) cards.push(rec);
  }
  return cards;
}

export function detectBibleChallenge(html, status, headers) {
  const cfMitigated = headers?.get?.('cf-mitigated') || '';
  if (cfMitigated.toLowerCase().includes('challenge')) {
    return { blockedByChallenge: true, reason: 'cf_mitigated_challenge' };
  }
  if (status === 429) {
    return { blockedByChallenge: true, reason: 'http_429_rate_limited' };
  }
  const source = String(html || '');
  const hasCfChallengeMarker =
    /cdn-cgi\/challenge-platform/i.test(source) ||
    /<title[^>]*>\s*Just a moment\.\.\.\s*<\/title>/i.test(source);
  if (hasCfChallengeMarker) {
    return { blockedByChallenge: true, reason: 'cloudflare_challenge_page' };
  }
  if (status === 403 || status === 503) {
    return { blockedByChallenge: true, reason: `http_${status}` };
  }
  return { blockedByChallenge: false, reason: null };
}

/**
 * Pure-JS parser for `lostark.bible/character/<region>/<name>/roster` HTML.
 * Compatible with Cloudflare Workers (zero jsdom dependency).
 */
export function parseBibleRosterHtml(html) {
  const source = String(html || '');
  const rosterClassMap = extractRosterClassMapFromHtml(source);
  const cards = extractRenderedCardsFromHtml(source, rosterClassMap);
  const payload = extractRosterPayloadFromHtml(source);
  const headerCharacter = extractPageHeaderCharacter(source);

  const cidByName = new Map(
    payload.filter((r) => Number.isFinite(r.cid)).map((r) => [r.charName.toLowerCase(), r.cid]),
  );

  const characters = [];
  const listedNames = new Set();
  const listedCids = new Set();

  const tryAdd = (record) => {
    if (!record) return;
    const key = record.charName.toLowerCase();
    if (!key || listedNames.has(key)) return;
    if (record.cid != null && listedCids.has(record.cid)) return;
    listedNames.add(key);
    if (record.cid != null) listedCids.add(record.cid);
    characters.push(record);
  };

  for (const card of cards) {
    const key = card.charName.toLowerCase();
    if (card.cid == null && cidByName.has(key)) {
      card.cid = cidByName.get(key);
    }
    tryAdd(card);
  }
  for (const rec of payload) {
    tryAdd(rec);
  }
  if (headerCharacter) {
    tryAdd(headerCharacter);
  }

  characters.sort((a, b) => b.itemLevel - a.itemLevel);

  return {
    characters,
    sourceCounts: {
      cards: cards.length,
      payload: payload.length,
      header: headerCharacter ? 1 : 0,
    },
  };
}

/**
 * Fetch and parse a Lost Ark roster page from lostark.bible.
 * Returns structured diagnostics even when blocked by 403/429/challenge.
 */
export async function fetchBibleRoster(
  seedCharacterName,
  { fetchImpl = fetch, region = BIBLE_REGION, timeoutMs = BIBLE_REQUEST_TIMEOUT_MS } = {},
) {
  const seed = String(seedCharacterName || '').trim();
  const targetUrl = `${BIBLE_ORIGIN}/character/${region}/${encodeURIComponent(seed)}/roster`;
  const startedAt = Date.now();

  const response = await fetchImpl(targetUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: typeof AbortSignal?.timeout === 'function' ? AbortSignal.timeout(timeoutMs) : undefined,
  });

  const elapsedMs = Date.now() - startedAt;
  const cfRay = response.headers?.get?.('cf-ray') || null;
  const contentType = response.headers?.get?.('content-type') || null;
  const html = await response.text().catch(() => '');
  const challenge = detectBibleChallenge(html, response.status, response.headers);

  if (!response.ok || challenge.blockedByChallenge) {
    return {
      ok: false,
      seedCharacterName: seed,
      targetUrl,
      httpStatus: response.status,
      elapsedMs,
      cfRay,
      contentType,
      blockedByChallenge: challenge.blockedByChallenge,
      challengeReason: challenge.reason,
      characters: [],
      sourceCounts: { cards: 0, payload: 0, header: 0 },
    };
  }

  const parsed = parseBibleRosterHtml(html);
  return {
    ok: true,
    seedCharacterName: seed,
    targetUrl,
    httpStatus: response.status,
    elapsedMs,
    cfRay,
    contentType,
    blockedByChallenge: false,
    challengeReason: null,
    characters: parsed.characters,
    sourceCounts: parsed.sourceCounts,
  };
}
