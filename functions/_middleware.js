import { PUBLIC_BLACKLIST_SCOPE, checkCharacters } from './lib/characterLookup.js';
import { withDatabase } from './lib/mongodb.js';
import { resolveStaticPreviewMeta } from './lib/staticOgMeta.js';

const BOT_UA_RE =
  /discordbot|twitterbot|facebookexternalhit|facebot|telegrambot|slackbot|whatsapp|zalo|skypeuripreview|linkedinbot|embedly|vkshare|pinterest|applebot|meta-externalagent/i;

const LOOKUP_TIMEOUT_MS = 4500;
const MAX_LOBBY_NAMES = 8;
const OG_BANNER_PATH = '/og-image.png?v=2';
const HOME_THEME_COLOR = '#7c3aed';

const CLASS_NAMES = {
  berserker: 'Berserker',
  berserker_female: 'Slayer',
  dragon_knight: 'Guardian Knight',
  warlord: 'Gunlancer',
  holyknight: 'Paladin',
  holyknight_female: 'Valkyrie',
  destroyer: 'Destroyer',
  battle_master: 'Wardancer',
  infighter: 'Scrapper',
  soulmaster: 'Soulfist',
  force_master: 'Soulfist',
  lance_master: 'Glaivier',
  infighter_male: 'Breaker',
  battle_master_male: 'Striker',
  devil_hunter: 'Deadeye',
  devil_hunter_female: 'Gunslinger',
  blaster: 'Artillerist',
  hawkeye: 'Sharpshooter',
  hawk_eye: 'Sharpshooter',
  scouter: 'Machinist',
  bard: 'Bard',
  arcana: 'Arcanist',
  summoner: 'Summoner',
  elemental_master: 'Sorceress',
  blade: 'Deathblade',
  demonic: 'Shadow Hunter',
  reaper: 'Reaper',
  soul_eater: 'Souleater',
  yinyangshi: 'Artist',
  weather_artist: 'Aeromancer',
  alchemist: 'Wildsoul',
  dimension_master: 'Dimensionalist',
};

const SUPPORT_CLASS_IDS = new Set([
  'bard',
  'holyknight',
  'yinyangshi',
  'holyknight_female',
]);

const STATUS_META = {
  black: { icon: '⛔', label: 'Blacklist', themeColor: '#ef4444' },
  watch: { icon: '⚠️', label: 'Watchlist', themeColor: '#f59e0b' },
  white: { icon: '✅', label: 'Whitelist', themeColor: '#10b981' },
  trusted: { icon: '🛡️', label: 'Trusted', themeColor: '#8b5cf6' },
  clean: { icon: '❓', label: 'Chưa có trong danh sách', themeColor: '#71717a' },
};

function parsePreviewTarget(url) {
  const pathname = url.pathname || '/';
  if (pathname.startsWith('/api/') || /\.[a-z0-9]{1,8}$/i.test(pathname)) {
    return null;
  }

  const shortMatch = pathname.match(/^\/c\/(.+?)\/?$/);
  if (shortMatch) {
    let decoded = '';
    try {
      decoded = decodeURIComponent(shortMatch[1]).trim();
    } catch {
      return null;
    }
    if (!decoded) return null;
    return { mode: 'single', names: [decoded] };
  }

  if (pathname !== '/' && pathname !== '') {
    return null;
  }

  const lobbyRaw = (url.searchParams.get('lobby') || '').trim();
  if (lobbyRaw) {
    const seen = new Set();
    const names = [];
    for (const part of lobbyRaw.split(/[\r\n,;\t\s]+/)) {
      const clean = part.trim();
      const key = clean.toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      names.push(clean);
      if (names.length >= MAX_LOBBY_NAMES) break;
    }
    if (names.length > 0) {
      return { mode: 'lobby', names };
    }
  }

  const qRaw = (url.searchParams.get('q') || '').trim();
  if (qRaw) {
    return { mode: 'single', names: [qRaw] };
  }

  return { mode: 'home' };
}

function truncateText(text, maxLen, { preserveNewlines = false } = {}) {
  const raw = String(text || '');
  const str = preserveNewlines
    ? raw.replace(/[^\S\r\n]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
    : raw.replace(/\s+/g, ' ').trim();
  if (!str || str.length <= maxLen) return str;
  return `${str.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

function formatCount(value) {
  return (Number(value) || 0).toLocaleString('en-US');
}

function formatIlvl(itemLevel) {
  const num = Number(itemLevel);
  return Number.isFinite(num) && num > 0 ? num.toFixed(2) : '';
}

function formatClassLabel(classId) {
  if (!classId) return '';
  const base = CLASS_NAMES[classId] || '';
  if (!base) return '';
  return SUPPORT_CLASS_IDS.has(classId) ? `${base} (SUP)` : base;
}

function buildSinglePreviewMeta({ card, url }) {
  const statusMeta = STATUS_META[card.status] || STATUS_META.clean;
  const classLabel = formatClassLabel(card.classId);
  const ilvlText = formatIlvl(card.itemLevel);

  const titleParts = [`${statusMeta.icon} ${card.name} — ${statusMeta.label}`];
  if (classLabel) titleParts.push(classLabel);
  if (ilvlText) titleParts.push(ilvlText);
  const title = truncateText(titleParts.join(' · '), 120);

  const lines = [];
  if (card.matchedByDiacritic) {
    if (card.viaName && card.matchedFrom) {
      lines.push(`↳ Khớp không dấu với ${card.matchedFrom} · hồ sơ ${card.viaName}`);
    } else if (card.viaName) {
      lines.push(`↳ Khớp không dấu · hồ sơ ${card.viaName}`);
    } else if (card.matchedFrom) {
      lines.push(`↳ Khớp không dấu từ alt ${card.matchedFrom}`);
    }
  } else if (card.viaName) {
    lines.push(`↳ Qua hồ sơ: ${card.viaName}`);
  } else if (card.matchedFrom) {
    lines.push(`↳ Khớp từ alt: ${card.matchedFrom}`);
  }

  const lists = Array.isArray(card.lists) ? card.lists : [];
  if (lists.length > 0) {
    const primary = lists[0];
    const reasonParts = [];
    if (primary.raid) reasonParts.push(`[${primary.raid}]`);
    if (primary.reason) reasonParts.push(truncateText(primary.reason, 120));
    if (reasonParts.length > 0) {
      lines.push(reasonParts.join(' '));
    } else {
      lines.push('Chưa cập nhật lý do.');
    }

    const metaBits = [];
    if (card.isTrusted && card.status !== 'trusted') {
      metaBits.push('🛡️ Trusted');
    }
    if (lists.length > 1) {
      const extraLabels = lists
        .slice(1)
        .map((entry) => {
          const m = STATUS_META[entry.listType];
          return m ? `${m.icon} ${m.label}` : '';
        })
        .filter(Boolean);
      if (extraLabels.length > 0) metaBits.push(`Cũng có ở: ${extraLabels.join(', ')}`);
    }
    if ((primary.noteCount || 0) > 1) metaBits.push(`${primary.noteCount} ghi chú`);
    if (card.hasEvidence) metaBits.push('Có ảnh bằng chứng');
    if (card.world) metaBits.push(card.world);
    if (metaBits.length > 0) lines.push(metaBits.join(' • '));
  } else {
    lines.push('Chưa có ghi nhận Blacklist / Watchlist / Whitelist.');
    const statBits = [];
    if (classLabel) statBits.push(classLabel);
    if (ilvlText) statBits.push(ilvlText);
    if (card.combatScore) {
      const cp = /\sCP$/iu.test(card.combatScore) ? card.combatScore : `${card.combatScore} CP`;
      statBits.push(cp);
    }
    if (card.world) statBits.push(card.world);
    if (statBits.length > 0) lines.push(statBits.join(' · '));
  }

  const alts = Array.isArray(card.alts) ? card.alts : [];
  if (alts.length > 0) {
    const previewAlts = alts.slice(0, 4).map((a) => a.name).join(', ');
    const more = alts.length > 4 ? ` (+${alts.length - 4})` : '';
    lines.push(`Alts: ${previewAlts}${more}`);
  }

  const image =
    card.classId && CLASS_NAMES[card.classId]
      ? `${url.origin}/class-icons/${encodeURIComponent(card.classId)}.png`
      : `${url.origin}/icon-192.png`;

  return {
    title,
    description: truncateText(lines.join('\n'), 300, { preserveNewlines: true }),
    themeColor: statusMeta.themeColor,
    image,
    url: url.toString(),
  };
}

function buildLobbyPreviewMeta({ results, counts, url }) {
  let themeColor = STATUS_META.clean.themeColor;
  if (counts.black > 0) themeColor = STATUS_META.black.themeColor;
  else if (counts.watch > 0) themeColor = STATUS_META.watch.themeColor;
  else if (counts.white > 0) themeColor = STATUS_META.white.themeColor;
  else if (counts.trusted > 0) themeColor = STATUS_META.trusted.themeColor;

  const badgeCounts = [];
  if (counts.black > 0) badgeCounts.push(`⛔ ${counts.black}`);
  if (counts.watch > 0) badgeCounts.push(`⚠️ ${counts.watch}`);
  if (counts.white > 0) badgeCounts.push(`✅ ${counts.white}`);
  if (counts.trusted > 0) badgeCounts.push(`🛡️ ${counts.trusted}`);
  if (counts.clean > 0) badgeCounts.push(`❓ ${counts.clean}`);

  const title = truncateText(
    `🔍 Check Lobby (${results.length} tên): ${badgeCounts.join(' · ') || 'Trống'}`,
    120,
  );

  const lines = [];
  const flagged = results.filter((r) => r.status === 'black' || r.status === 'watch');
  for (const item of flagged.slice(0, 5)) {
    const icon = STATUS_META[item.status]?.icon || '';
    const alias = item.viaName ? ` (→ ${item.viaName})` : '';
    const raid = item.raid ? ` [${item.raid}]` : '';
    const reason = item.reason ? ` — ${truncateText(item.reason, 55)}` : '';
    lines.push(`${icon} ${item.name}${alias}${raid}${reason}`);
  }

  const positives = results.filter((r) => r.status === 'white' || r.status === 'trusted');
  if (positives.length > 0) {
    const labelList = positives
      .map((item) => {
        const icon = STATUS_META[item.status]?.icon || '';
        const supTag = SUPPORT_CLASS_IDS.has(item.classId) ? ' (SUP)' : '';
        return `${icon} ${item.name}${supTag}`;
      })
      .join(', ');
    lines.push(labelList);
  }

  const cleanList = results.filter((r) => r.status === 'clean');
  if (cleanList.length > 0) {
    const shown = cleanList.slice(0, 5).map((r) => r.name).join(', ');
    const more = cleanList.length > 5 ? ` (+${cleanList.length - 5})` : '';
    lines.push(`❓ Chưa có trong list (${cleanList.length}): ${shown}${more}`);
  }

  return {
    title,
    description:
      truncateText(lines.join('\n'), 340, { preserveNewlines: true }) || 'Không tìm thấy kết quả.',
    themeColor,
    image: `${url.origin}/icon-192.png`,
    url: url.toString(),
  };
}

function buildHomePreviewMeta({ counts, url }) {
  const hasCounts = Boolean(counts && counts.total > 0);
  const description = hasCounts
    ? `⛔ ${formatCount(counts.black)} Blacklist · ⚠️ ${formatCount(counts.watch)} Watchlist · ✅ ${formatCount(counts.white)} Whitelist\nTìm nhanh theo tên & alt · Dán ảnh Lobby tự đọc OCR · Roster Snapshot`
    : 'Tìm nhanh theo tên & alt · Dán ảnh Lobby tự đọc OCR (8 người) · Blacklist, Watchlist, Whitelist & Roster Snapshot.';

  return {
    title: 'Tra cứu & Check Lobby Lost Ark',
    siteName: 'LA General',
    description,
    themeColor: HOME_THEME_COLOR,
    image: `${url.origin}${OG_BANNER_PATH}`,
    twitterCard: 'summary_large_image',
    url: `${url.origin}/`,
  };
}

async function fetchCommunityCountsWithTimeout(env, waitUntil) {
  let timerId = null;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => reject(new Error('Preview counts timeout')), LOOKUP_TIMEOUT_MS);
  });

  try {
    return await Promise.race([
      withDatabase(env, waitUntil, async (db) => {
        const [black, watch, white] = await Promise.all([
          db.collection('blacklist').countDocuments(PUBLIC_BLACKLIST_SCOPE),
          db.collection('watchlist').countDocuments({}),
          db.collection('whitelist').countDocuments({}),
        ]);
        return { black, watch, white, total: black + watch + white };
      }),
      timeoutPromise,
    ]);
  } finally {
    if (timerId !== null) clearTimeout(timerId);
  }
}

async function lookupWithTimeout(env, waitUntil, names) {
  let timerId = null;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => reject(new Error('Preview DB lookup timeout')), LOOKUP_TIMEOUT_MS);
  });

  try {
    return await Promise.race([
      withDatabase(env, waitUntil, (db) => checkCharacters(db, names)),
      timeoutPromise,
    ]);
  } finally {
    if (timerId !== null) clearTimeout(timerId);
  }
}

function rewriteHtmlWithMeta(baseResponse, meta, { maxAge = 120 } = {}) {
  const twitterCard = meta.twitterCard || 'summary';
  const siteName = meta.siteName || 'LA General';
  const isOgBanner = /\/og-image\.png(\?|$)/i.test(String(meta.image || ''));

  const rewriter = new HTMLRewriter()
    .on('title', {
      element(el) {
        el.setInnerContent(meta.title);
      },
    })
    .on('meta[name="theme-color"]', {
      element(el) {
        el.setAttribute('content', meta.themeColor);
      },
    })
    .on('meta[name="description"]', {
      element(el) {
        el.setAttribute('content', meta.description);
      },
    })
    .on('meta[property="og:site_name"]', {
      element(el) {
        el.setAttribute('content', siteName);
      },
    })
    .on('meta[property="og:url"]', {
      element(el) {
        el.setAttribute('content', meta.url);
      },
    })
    .on('meta[property="og:title"]', {
      element(el) {
        el.setAttribute('content', meta.title);
      },
    })
    .on('meta[property="og:description"]', {
      element(el) {
        el.setAttribute('content', meta.description);
      },
    })
    .on('meta[property="og:image"]', {
      element(el) {
        el.setAttribute('content', meta.image);
      },
    })
    .on('meta[property="og:image:width"]', {
      element(el) {
        if (!isOgBanner) el.remove();
      },
    })
    .on('meta[property="og:image:height"]', {
      element(el) {
        if (!isOgBanner) el.remove();
      },
    })
    .on('meta[property="og:image:alt"]', {
      element(el) {
        el.setAttribute('content', meta.title);
      },
    })
    .on('meta[name="twitter:card"]', {
      element(el) {
        el.setAttribute('content', twitterCard);
      },
    })
    .on('meta[name="twitter:title"]', {
      element(el) {
        el.setAttribute('content', meta.title);
      },
    })
    .on('meta[name="twitter:description"]', {
      element(el) {
        el.setAttribute('content', meta.description);
      },
    })
    .on('meta[name="twitter:image"]', {
      element(el) {
        el.setAttribute('content', meta.image);
      },
    });

  const headers = new Headers(baseResponse.headers);
  headers.set('Cache-Control', `public, max-age=${maxAge}`);
  headers.set('Vary', 'User-Agent');
  headers.delete('content-length');

  const transformed = rewriter.transform(baseResponse);
  return new Response(transformed.body, {
    status: baseResponse.status,
    statusText: baseResponse.statusText,
    headers,
  });
}

export async function onRequest({ request, env, waitUntil, next }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return next();
  }

  const ua = request.headers.get('user-agent') || '';
  if (!BOT_UA_RE.test(ua)) {
    return next();
  }

  const url = new URL(request.url);

  const staticMeta = resolveStaticPreviewMeta(url);
  if (staticMeta) {
    const baseResponse = await next();
    const contentType = (baseResponse.headers.get('content-type') || '').toLowerCase();
    if (!baseResponse.ok || !contentType.includes('text/html')) {
      return baseResponse;
    }
    return rewriteHtmlWithMeta(baseResponse, staticMeta, { maxAge: 600 });
  }

  const target = parsePreviewTarget(url);
  if (!target) {
    return next();
  }

  const baseResponse = await next();
  const contentType = (baseResponse.headers.get('content-type') || '').toLowerCase();
  if (!baseResponse.ok || !contentType.includes('text/html')) {
    return baseResponse;
  }

  if (target.mode === 'home') {
    let counts = null;
    try {
      counts = await fetchCommunityCountsWithTimeout(env, waitUntil);
    } catch (err) {
      console.warn('OG home counts lookup failed:', err?.message || err);
    }
    const meta = buildHomePreviewMeta({ counts, url });
    return rewriteHtmlWithMeta(baseResponse, meta, { maxAge: 300 });
  }

  let checkData;
  try {
    checkData = await lookupWithTimeout(env, waitUntil, target.names);
  } catch (err) {
    console.warn('OG preview lookup failed:', err?.message || err);
    return baseResponse;
  }

  const results = Array.isArray(checkData?.results) ? checkData.results : [];
  if (results.length === 0) {
    return baseResponse;
  }

  const meta =
    target.mode === 'single'
      ? buildSinglePreviewMeta({ card: results[0], url })
      : buildLobbyPreviewMeta({
          results,
          counts: checkData.counts || { black: 0, watch: 0, white: 0, trusted: 0, clean: 0 },
          url,
        });

  return rewriteHtmlWithMeta(baseResponse, meta, { maxAge: 120 });
}
