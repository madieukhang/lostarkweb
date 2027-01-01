// Pure browser HTML5 <canvas> evidence card generator & image helpers.
// Zero external dependencies; draws crisp 2x DPI PNG evidence cards directly
// from same-origin class & support buff icons.

export const MAX_EVIDENCE_IMAGE_BYTES = 4 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

const CARD_WIDTH_STANDARD = 440;
const CARD_WIDTH_BARD = 510;
const CARD_DPI = 2;
const ICON_LOAD_TIMEOUT_MS = 2_500;

const FONT_SANS = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const FONT_MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

const ACCENT_COLORS = {
  white: { bar: '#10b981' },
  watch: { bar: '#f59e0b' },
  black: { bar: '#ef4444' },
};

export function formatByteSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateManualImageFile(file) {
  if (!file || typeof file !== 'object') {
    return { ok: false, message: 'Không tìm thấy file ảnh hợp lệ.' };
  }
  const type = String(file.type || '').toLowerCase();
  if (!ALLOWED_IMAGE_TYPES.has(type)) {
    return { ok: false, message: 'Chỉ hỗ trợ ảnh PNG, JPG, WEBP hoặc GIF.' };
  }
  if (file.size > MAX_EVIDENCE_IMAGE_BYTES) {
    return { ok: false, message: 'Ảnh bằng chứng vượt quá giới hạn 4 MB.' };
  }
  return { ok: true };
}

export function extractClipboardImageFile(clipboardData) {
  const items = clipboardData?.items;
  if (!items || items.length === 0) return null;
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (item && item.kind === 'file' && String(item.type || '').startsWith('image/')) {
      const file = item.getAsFile();
      if (file) return file;
    }
  }
  return null;
}

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src || typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const timer = setTimeout(() => finish(null), ICON_LOAD_TIMEOUT_MS);
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = src;
  });
}

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function metricHexColor(valueTenths, wlBarTenths, blBarTenths) {
  if (typeof valueTenths !== 'number' || !Number.isFinite(valueTenths)) return '#a1a1aa';
  if (typeof wlBarTenths === 'number' && valueTenths >= wlBarTenths) return '#6ee7b7';
  if (typeof blBarTenths === 'number' && valueTenths < blBarTenths) return '#fca5a5';
  return '#fcd34d';
}

function fitTextWithEllipsis(ctx, text, maxWidth) {
  const raw = String(text || '');
  if (maxWidth <= 0 || ctx.measureText(raw).width <= maxWidth) return raw;
  let end = raw.length;
  while (end > 1 && ctx.measureText(`${raw.slice(0, end)}…`).width > maxWidth) {
    end -= 1;
  }
  return `${raw.slice(0, end)}…`;
}

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Không thể xuất ảnh PNG từ canvas.'));
    }, 'image/png');
  });
}

function drawPill(ctx, text, x, y, { bg, bd, tx, font = `600 11px ${FONT_SANS}`, px = 8, h = 22 } = {}) {
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + px * 2;
  roundRectPath(ctx, x, y, w, h, 6);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = bd;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = tx;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + px, y + h / 2 + 0.5);
  return w;
}

/**
 * Render a crisp 2x DPI PNG evidence card directly from a Support PUG group.
 * Returns `{ file: File, sizeBytes: number }`.
 */
export async function renderSupportEvidenceCardPng(group, targetType = 'white') {
  if (!group || typeof document === 'undefined') {
    throw new Error('Không đủ dữ liệu để tạo ảnh bằng chứng.');
  }

  const gates = Array.isArray(group.gates) ? group.gates : [];
  const isBard = group.className === 'Bard';
  const baseWidth = isBard ? CARD_WIDTH_BARD : CARD_WIDTH_STANDARD;
  const maxCardWidth = 620;
  const accent = ACCENT_COLORS[targetType] || ACCENT_COLORS.white;
  const headerH = 56;
  const tblHeadH = 28;
  const rowH = 29;
  const bottomPad = 4;
  const bodyH = tblHeadH + Math.max(1, gates.length) * rowH + bottomPad;
  const totalH = headerH + bodyH;

  const [classImg, brandImg, atkImg, idImg, z2Img, logoImg] = await Promise.all([
    loadImage(group.classId ? `/class-icons/${group.classId}.png` : ''),
    loadImage('/support-icons/brand.png'),
    loadImage('/support-icons/atk.png'),
    loadImage('/support-icons/identity.png'),
    isBard ? loadImage('/support-icons/identity_z2.png') : Promise.resolve(null),
    loadImage('/icon-192.png'),
  ]);

  const canvas = document.createElement('canvas');
  const measureCtx = canvas.getContext('2d');

  // Measure header text first so long names widen the card cleanly before ellipsis
  const rawName = String(group.supportName || 'Support');
  const specLine = `${group.spec || group.className || 'Support'}${group.className && group.spec ? ` · ${group.className}` : ''}`;
  const raidText = String(group.raidLabel || '').slice(0, 24);
  const brandLabel = 'General';
  const logoSize = 18;
  const brandGap = 6;

  const leftIconOffset = 16 + (classImg ? 36 : 0);
  measureCtx.font = `700 16px ${FONT_SANS}`;
  const rawNameW = measureCtx.measureText(rawName).width;
  measureCtx.font = `400 11px ${FONT_SANS}`;
  const rawSpecW = measureCtx.measureText(specLine).width;
  const leftRightEdge = leftIconOffset + Math.max(rawNameW, rawSpecW);

  measureCtx.font = `600 13px ${FONT_SANS}`;
  const brandLabelW = Math.ceil(measureCtx.measureText(brandLabel).width);
  const centerBrandW = (logoImg ? logoSize + brandGap : 0) + brandLabelW;

  measureCtx.font = `600 10.5px ${FONT_SANS}`;
  const raidW = raidText ? Math.ceil(measureCtx.measureText(raidText).width) + 14 : 0;
  const rightEdgeW = 16 + raidW;

  const neededWidth = Math.ceil(
    Math.max(
      2 * (leftRightEdge + 20) + centerBrandW,
      2 * (rightEdgeW + 20) + centerBrandW,
    ),
  );
  const cardWidth = Math.min(maxCardWidth, Math.max(baseWidth, neededWidth));

  canvas.width = cardWidth * CARD_DPI;
  canvas.height = totalH * CARD_DPI;
  const ctx = canvas.getContext('2d');
  ctx.scale(CARD_DPI, CARD_DPI);

  // Full-bleed opaque background (prevents transparent white corners on light viewers)
  ctx.fillStyle = '#111114';
  ctx.fillRect(0, 0, cardWidth, totalH);

  // Table dark band
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, headerH, cardWidth, bodyH);

  // Left accent bar
  ctx.fillStyle = accent.bar;
  ctx.fillRect(0, 0, 4, totalH);

  // Horizontal dividers
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, headerH + 0.5);
  ctx.lineTo(cardWidth, headerH + 0.5);
  ctx.moveTo(0, headerH + tblHeadH + 0.5);
  ctx.lineTo(cardWidth, headerH + tblHeadH + 0.5);
  ctx.stroke();

  // Header center: [LA] General brand lockup (matching navbar logo)
  const centerStartX = Math.round((cardWidth - centerBrandW) / 2);
  const headerMidY = headerH / 2;
  if (logoImg) {
    ctx.drawImage(logoImg, centerStartX, headerMidY - logoSize / 2, logoSize, logoSize);
  }
  ctx.font = `600 13px ${FONT_SANS}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#a78bfa';
  ctx.fillText(brandLabel, centerStartX + (logoImg ? logoSize + brandGap : 0), headerMidY + 0.5);

  // Header right: Raid pill (vertically centered)
  if (raidText) {
    drawPill(ctx, raidText, cardWidth - 16 - raidW, 17, {
      bg: 'rgba(139,92,246,0.16)',
      bd: 'rgba(139,92,246,0.40)',
      tx: '#ddd6fe',
      font: `600 10.5px ${FONT_SANS}`,
      px: 7,
      h: 22,
    });
  }

  // Header left: class icon + character name + spec (guarded against center brand)
  let cursorX = 16;
  if (classImg) {
    ctx.drawImage(classImg, cursorX, 14, 28, 28);
    cursorX += 36;
  }
  const maxLeftW = Math.max(60, centerStartX - cursorX - 12);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4f4f5';
  ctx.font = `700 16px ${FONT_SANS}`;
  ctx.fillText(fitTextWithEllipsis(ctx, rawName, maxLeftW), cursorX, 25);

  ctx.fillStyle = '#a1a1aa';
  ctx.font = `400 11px ${FONT_SANS}`;
  ctx.fillText(fitTextWithEllipsis(ctx, specLine, maxLeftW), cursorX, 43);

  // Table column positions (distributed proportionally across cardWidth)
  const buffDefs = isBard
    ? [
        { key: 'brand', label: 'Brand', img: brandImg },
        { key: 'atk', label: 'Atk', img: atkImg },
        { key: 'id', label: 'Z1', img: idImg },
        { key: 'z2', label: 'Z2', img: z2Img },
      ]
    : [
        { key: 'brand', label: 'Brand', img: brandImg },
        { key: 'atk', label: 'Atk', img: atkImg },
        { key: 'id', label: 'Identity', img: idImg },
      ];
  const buffAreaStart = 96;
  const buffAreaEnd = cardWidth - 16;
  const slotW = (buffAreaEnd - buffAreaStart) / buffDefs.length;
  const cols = [
    { key: 'gate', x: 20, align: 'left', label: 'GATE' },
    ...buffDefs.map((def, i) => ({
      ...def,
      x: Math.round(buffAreaStart + slotW * (i + 0.5)),
      align: 'center',
    })),
  ];

  // Table header
  const headMidY = headerH + tblHeadH / 2;
  ctx.textBaseline = 'middle';
  for (const col of cols) {
    if (col.img) {
      const iconSize = 15;
      ctx.font = `600 10.5px ${FONT_SANS}`;
      const lblW = ctx.measureText(col.label).width;
      const totalColW = iconSize + 4 + lblW;
      const startX = col.x - totalColW / 2;
      ctx.drawImage(col.img, startX, headMidY - iconSize / 2, iconSize, iconSize);
      ctx.fillStyle = '#a1a1aa';
      ctx.textAlign = 'left';
      ctx.fillText(col.label, startX + iconSize + 4, headMidY + 0.5);
    } else {
      ctx.fillStyle = '#71717a';
      ctx.font = `600 10px ${FONT_SANS}`;
      ctx.textAlign = col.align;
      ctx.fillText(col.label, col.x, headMidY + 0.5);
    }
  }

  // Gate rows
  gates.forEach((g, idx) => {
    const rowTop = headerH + tblHeadH + idx * rowH;
    const midY = rowTop + rowH / 2;
    if (idx > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.beginPath();
      ctx.moveTo(16, rowTop + 0.5);
      ctx.lineTo(cardWidth - 16, rowTop + 0.5);
      ctx.stroke();
    }

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f4f4f5';
    ctx.font = `700 12.5px ${FONT_MONO}`;
    ctx.fillText(String(g.gate || ''), cols[0].x, midY + 0.5);

    ctx.textAlign = 'center';
    ctx.font = `700 13px ${FONT_MONO}`;

    ctx.fillStyle = metricHexColor(
      g.metrics?.brandTenths,
      g.wlThresholdsTenths?.brand,
      g.blThresholdsTenths?.brand,
    );
    ctx.fillText(g.formatted?.brand || '—', cols[1].x, midY + 0.5);

    ctx.fillStyle = metricHexColor(
      g.metrics?.buffAtkTenths,
      g.wlThresholdsTenths?.buffAtk,
      g.blThresholdsTenths?.buffAtk,
    );
    ctx.fillText(g.formatted?.buffAtk || '—', cols[2].x, midY + 0.5);

    ctx.fillStyle = metricHexColor(
      g.metrics?.identityTenths,
      g.wlThresholdsTenths?.identity,
      g.blThresholdsTenths?.identity,
    );
    ctx.fillText(g.formatted?.identity || '—', cols[3].x, midY + 0.5);

    if (isBard) {
      ctx.fillStyle = metricHexColor(
        g.metrics?.identityZ2Tenths,
        g.wlThresholdsTenths?.identityZ2,
        g.blThresholdsTenths?.identityZ2,
      );
      ctx.fillText(g.formatted?.identityZ2 || '—', cols[4].x, midY + 0.5);
    }
  });

  // Outer subtle square border (consumers apply border-radius if desired)
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, cardWidth - 1, totalH - 1);

  const blob = await canvasToBlob(canvas);
  const safeBase = String(group.supportName || 'support')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'support';
  const file = new File([blob], `${safeBase}-${targetType}-evidence.png`, {
    type: 'image/png',
  });
  return { file, sizeBytes: file.size };
}

/**
 * Render a crisp 2x DPI PNG evidence card directly from a DPS PUG group.
 * Mirrors the Support card layout: full-bleed opaque card, centered `[LA] General`
 * brand lockup, right raid pill, and clean `GATE | DPS | nDPS` table.
 * Returns `{ file: File, sizeBytes: number }`.
 */
export async function renderDpsEvidenceCardPng(group, targetType = 'white') {
  if (!group || typeof document === 'undefined') {
    throw new Error('Không đủ dữ liệu để tạo ảnh bằng chứng.');
  }

  const gates = Array.isArray(group.gates) ? group.gates : [];
  const baseWidth = CARD_WIDTH_STANDARD;
  const maxCardWidth = 620;
  const accent = ACCENT_COLORS[targetType] || ACCENT_COLORS.white;
  const headerH = 56;
  const tblHeadH = 28;
  const rowH = 29;
  const bottomPad = 4;
  const bodyH = tblHeadH + Math.max(1, gates.length) * rowH + bottomPad;
  const totalH = headerH + bodyH;

  const [classImg, logoImg] = await Promise.all([
    loadImage(group.classId ? `/class-icons/${group.classId}.png` : ''),
    loadImage('/icon-192.png'),
  ]);

  const canvas = document.createElement('canvas');
  const measureCtx = canvas.getContext('2d');

  const rawName = String(group.playerName || 'DPS');
  const specLine = `${group.spec || group.className || 'DPS'}${group.className && group.spec ? ` · ${group.className}` : ''}`;
  const raidText = String(group.raidLabel || '').slice(0, 24);
  const brandLabel = 'General';
  const logoSize = 18;
  const brandGap = 6;

  const leftIconOffset = 16 + (classImg ? 36 : 0);
  measureCtx.font = `700 16px ${FONT_SANS}`;
  const rawNameW = measureCtx.measureText(rawName).width;
  measureCtx.font = `400 11px ${FONT_SANS}`;
  const rawSpecW = measureCtx.measureText(specLine).width;
  const leftRightEdge = leftIconOffset + Math.max(rawNameW, rawSpecW);

  measureCtx.font = `600 13px ${FONT_SANS}`;
  const brandLabelW = Math.ceil(measureCtx.measureText(brandLabel).width);
  const centerBrandW = (logoImg ? logoSize + brandGap : 0) + brandLabelW;

  measureCtx.font = `600 10.5px ${FONT_SANS}`;
  const raidW = raidText ? Math.ceil(measureCtx.measureText(raidText).width) + 14 : 0;
  const rightEdgeW = 16 + raidW;

  const neededWidth = Math.ceil(
    Math.max(
      2 * (leftRightEdge + 20) + centerBrandW,
      2 * (rightEdgeW + 20) + centerBrandW,
    ),
  );
  const cardWidth = Math.min(maxCardWidth, Math.max(baseWidth, neededWidth));

  canvas.width = cardWidth * CARD_DPI;
  canvas.height = totalH * CARD_DPI;
  const ctx = canvas.getContext('2d');
  ctx.scale(CARD_DPI, CARD_DPI);

  // Full-bleed opaque background
  ctx.fillStyle = '#111114';
  ctx.fillRect(0, 0, cardWidth, totalH);

  // Table dark band
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, headerH, cardWidth, bodyH);

  // Left accent bar
  ctx.fillStyle = accent.bar;
  ctx.fillRect(0, 0, 4, totalH);

  // Horizontal dividers
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, headerH + 0.5);
  ctx.lineTo(cardWidth, headerH + 0.5);
  ctx.moveTo(0, headerH + tblHeadH + 0.5);
  ctx.lineTo(cardWidth, headerH + tblHeadH + 0.5);
  ctx.stroke();

  // Header center: [LA] General brand lockup
  const centerStartX = Math.round((cardWidth - centerBrandW) / 2);
  const headerMidY = headerH / 2;
  if (logoImg) {
    ctx.drawImage(logoImg, centerStartX, headerMidY - logoSize / 2, logoSize, logoSize);
  }
  ctx.font = `600 13px ${FONT_SANS}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#a78bfa';
  ctx.fillText(brandLabel, centerStartX + (logoImg ? logoSize + brandGap : 0), headerMidY + 0.5);

  // Header right: Raid pill
  if (raidText) {
    drawPill(ctx, raidText, cardWidth - 16 - raidW, 17, {
      bg: 'rgba(139,92,246,0.16)',
      bd: 'rgba(139,92,246,0.40)',
      tx: '#ddd6fe',
      font: `600 10.5px ${FONT_SANS}`,
      px: 7,
      h: 22,
    });
  }

  // Header left: class icon + character name + spec
  let cursorX = 16;
  if (classImg) {
    ctx.drawImage(classImg, cursorX, 14, 28, 28);
    cursorX += 36;
  }
  const maxLeftW = Math.max(60, centerStartX - cursorX - 12);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4f4f5';
  ctx.font = `700 16px ${FONT_SANS}`;
  ctx.fillText(fitTextWithEllipsis(ctx, rawName, maxLeftW), cursorX, 25);

  ctx.fillStyle = '#a1a1aa';
  ctx.font = `400 11px ${FONT_SANS}`;
  ctx.fillText(fitTextWithEllipsis(ctx, specLine, maxLeftW), cursorX, 43);

  // Table columns: GATE | DPS | nDPS
  const metricAreaStart = 112;
  const metricAreaEnd = cardWidth - 20;
  const slotW = (metricAreaEnd - metricAreaStart) / 2;
  const cols = [
    { key: 'gate', x: 20, align: 'left', label: 'GATE' },
    { key: 'dps', x: Math.round(metricAreaStart + slotW * 0.5), align: 'center', label: 'DPS' },
    { key: 'ndps', x: Math.round(metricAreaStart + slotW * 1.5), align: 'center', label: 'nDPS' },
  ];

  // Table header
  const headMidY = headerH + tblHeadH / 2;
  ctx.textBaseline = 'middle';
  ctx.font = `600 10px ${FONT_SANS}`;
  for (const col of cols) {
    ctx.fillStyle = col.key === 'ndps' ? '#c4b5fd' : '#71717a';
    ctx.textAlign = col.align;
    ctx.fillText(col.label, col.x, headMidY + 0.5);
  }

  // Gate rows
  const ndpsHex =
    targetType === 'black' ? '#fca5a5' : targetType === 'watch' ? '#fcd34d' : '#ddd6fe';

  gates.forEach((g, idx) => {
    const rowTop = headerH + tblHeadH + idx * rowH;
    const midY = rowTop + rowH / 2;
    if (idx > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.beginPath();
      ctx.moveTo(16, rowTop + 0.5);
      ctx.lineTo(cardWidth - 16, rowTop + 0.5);
      ctx.stroke();
    }

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f4f4f5';
    ctx.font = `700 12.5px ${FONT_MONO}`;
    ctx.fillText(String(g.gate || ''), cols[0].x, midY + 0.5);

    ctx.textAlign = 'center';
    ctx.font = `700 13px ${FONT_MONO}`;

    ctx.fillStyle = '#e4e4e7';
    ctx.fillText(g.formatted?.dps || '—', cols[1].x, midY + 0.5);

    ctx.fillStyle = g.ndps ? ndpsHex : '#a1a1aa';
    ctx.fillText(g.formatted?.ndps || '—', cols[2].x, midY + 0.5);
  });

  // Outer subtle square border
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, cardWidth - 1, totalH - 1);

  const blob = await canvasToBlob(canvas);
  const safeBase = String(group.playerName || 'dps')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'dps';
  const file = new File([blob], `${safeBase}-${targetType}-evidence.png`, {
    type: 'image/png',
  });
  return { file, sizeBytes: file.size };
}
