import crypto from 'node:crypto';
import { Binary } from 'bson';
import { escapeRegex, serializeMongoError, withDatabase } from '../lib/mongodb.js';

const DISCORD_API_BASE = 'https://discord.com/api/v10';
const DISCORD_TIMEOUT_MS = 10_000;
const SNOWFLAKE_RE = /^\d{15,22}$/;

const VALID_TYPES = new Set(['black', 'watch', 'white']);
const LIST_META = {
  black: { label: 'Blacklist', icon: '⛔', color: 0xed4245 },
  watch: { label: 'Watchlist', icon: '⚠️', color: 0xfee75c },
  white: { label: 'Whitelist', icon: '✅', color: 0x57f287 },
};

const SELECTABLE_RAIDS = [
  'Act4 Hard',
  'Kazeros Hard',
  'Serca Hard',
  'Serca NM',
  'Horizon Lv3',
  'Belgardin Nor',
  'Belgardin Hard',
  'Belgardin NM',
  'Guardian Raid',
  'Other',
];
const CANONICAL_RAID_MAP = new Map(SELECTABLE_RAIDS.map((r) => [r.toLowerCase(), r]));

const NAME_RE = /^[\p{L}\p{N}]{2,30}$/u;
const MAX_BATCH_NAMES = 8;
const MAX_REASON_LENGTH = 1000;
const MAX_RAID_LENGTH = 60;
const MAX_LOGS_URL_LENGTH = 300;
const MAX_SUBMITTER_LENGTH = 60;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function parseRequestNames(rawNames, rawName) {
  let tokens = [];
  if (Array.isArray(rawNames)) {
    tokens = rawNames.flatMap((entry) => String(entry || '').split(/[\r\n,;\t\s]+/));
  } else if (typeof rawNames === 'string' && rawNames.trim()) {
    const trimmed = rawNames.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          tokens = parsed.flatMap((entry) => String(entry || '').split(/[\r\n,;\t\s]+/));
        }
      } catch {
        tokens = trimmed.split(/[\r\n,;\t\s]+/);
      }
    } else {
      tokens = trimmed.split(/[\r\n,;\t\s]+/);
    }
  }

  if (tokens.length === 0) {
    tokens = String(rawName || '').split(/[\r\n,;\t\s]+/);
  }

  const seen = new Set();
  const out = [];
  for (const raw of tokens) {
    const normalized = String(raw || '').normalize('NFC').trim();
    const key = normalized.toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(normalized);
  }
  return out;
}

function parseSnowflakeList(raw) {
  return Array.from(
    new Set(
      String(raw || '')
        .split(/[\s,;]+/)
        .map((id) => id.trim())
        .filter((id) => SNOWFLAKE_RE.test(id)),
    ),
  );
}

function parseEnvConfig(env) {
  const botToken = String(env.DISCORD_BOT_TOKEN || '').trim().replace(/^Bot\s+/i, '');
  const seniorIds = parseSnowflakeList(env.SENIOR_APPROVER_IDS);
  const officerIds = parseSnowflakeList(env.OFFICER_APPROVER_IDS);

  let approverIds = [...seniorIds];
  if (officerIds.length > 0) {
    const randomOfficerId = officerIds[Math.floor(Math.random() * officerIds.length)];
    if (!approverIds.includes(randomOfficerId)) {
      approverIds.push(randomOfficerId);
    }
  }
  if (approverIds.length === 0) {
    approverIds = parseSnowflakeList(env.APPROVER_IDS);
  }

  const rawChannelId = String(env.EVIDENCE_ARCHIVE_CHANNEL_ID || '').trim();
  const evidenceChannelId = SNOWFLAKE_RE.test(rawChannelId) ? rawChannelId : '';
  return { botToken, approverIds, evidenceChannelId };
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

function normalizeRaid(type, rawRaid) {
  const trimmed = String(rawRaid || '').trim();
  if (!trimmed) return { error: 'Vui lòng chọn hoặc nhập Raid.' };
  if (trimmed.length > MAX_RAID_LENGTH) {
    return { error: `Tên Raid không được vượt quá ${MAX_RAID_LENGTH} ký tự.` };
  }
  const canonical = CANONICAL_RAID_MAP.get(trimmed.toLowerCase());
  if (canonical) return { value: canonical };
  if (type === 'watch') return { value: trimmed };
  return { error: 'Raid không hợp lệ cho danh sách này.' };
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

async function parsePayload(request) {
  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('multipart/form-data')) {
    const form = await request.formData();
    const fileEntry = form.get('image');
    const imageFile =
      fileEntry &&
      typeof fileEntry === 'object' &&
      typeof fileEntry.arrayBuffer === 'function' &&
      fileEntry.size > 0
        ? fileEntry
        : null;
    return {
      type: form.get('type'),
      name: form.get('name'),
      names: form.get('names'),
      raid: form.get('raid'),
      reason: form.get('reason'),
      logsUrl: form.get('logsUrl'),
      submittedBy: form.get('submittedBy'),
      imageFile,
    };
  }
  const body = await request.json().catch(() => ({}));
  return {
    type: body?.type,
    name: body?.name,
    names: body?.names,
    raid: body?.raid,
    reason: body?.reason,
    logsUrl: body?.logsUrl,
    submittedBy: body?.submittedBy,
    imageFile: null,
  };
}

function escapeLinkLabel(text) {
  return String(text || '').replace(/[\[\]\\]/g, '\\$&');
}

function escapeInlineCode(text) {
  return String(text || '').replace(/`/g, "'");
}

function escapeMarkdownUrl(url) {
  return String(url || '').replace(/\(/g, '%28').replace(/\)/g, '%29');
}

async function fetchWithTimeout(url, init, timeoutMs = DISCORD_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function discordRequest(path, { botToken, method = 'POST', json, formData } = {}) {
  const headers = {
    Authorization: `Bot ${botToken}`,
  };
  let body;
  if (formData) {
    body = formData;
  } else if (json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  }

  for (let attempt = 0; attempt <= 2; attempt += 1) {
    const response = await fetchWithTimeout(`${DISCORD_API_BASE}${path}`, {
      method,
      headers,
      body,
    });

    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text };
    }

    if (response.status === 429 && attempt < 2) {
      const headerRetry = Number(response.headers.get('retry-after'));
      const retrySeconds = Number.isFinite(Number(data?.retry_after))
        ? Number(data.retry_after)
        : Number.isFinite(headerRetry)
          ? headerRetry
          : 1;
      const delayMs = Math.min(Math.max(Math.ceil(retrySeconds * 1000), 250), 6000);
      await sleep(delayMs);
      continue;
    }

    if (!response.ok) {
      const detail = data?.message || response.statusText || 'Discord API error';
      throw new Error(`Discord REST ${response.status} (${path}): ${detail}`);
    }
    return data;
  }
  throw new Error(`Discord REST 429 (${path}): Rate limit retries exhausted`);
}

async function uploadEvidenceToArchive({ botToken, channelId, imagePayload, type, name, requestId }) {
  const meta = LIST_META[type];
  const form = new FormData();
  form.append(
    'payload_json',
    JSON.stringify({
      content: `📎 Web Evidence · ${meta.label} · ${name} (\`${requestId.slice(0, 8)}\`)`,
    }),
  );
  form.append(
    'files[0]',
    new Blob([imagePayload.bytes], { type: imagePayload.contentType }),
    imagePayload.filename,
  );

  const msg = await discordRequest(`/channels/${channelId}/messages`, {
    botToken,
    formData: form,
  });

  const attachmentUrl = msg?.attachments?.[0]?.url || '';
  if (!msg?.id || !msg?.channel_id) {
    throw new Error('Discord archive upload returned incomplete message metadata.');
  }

  return {
    imageMessageId: String(msg.id),
    imageChannelId: String(msg.channel_id),
    attachmentUrl,
  };
}

function buildApprovalDmPayload({
  requestId,
  type,
  name,
  raid,
  reason,
  logsUrl,
  requesterDisplay,
  attachmentUrl,
  hasEvidence,
  now,
}) {
  const meta = LIST_META[type];
  const rosterUrl = `https://lostark.bible/character/NA/${encodeURIComponent(name)}/roster`;

  const fields = [
    { name: '📒 List', value: `${meta.icon} **${meta.label}**`, inline: true },
    { name: '⚔️ Raid', value: `\`${escapeInlineCode(raid)}\``, inline: true },
    { name: '🌐 Source', value: 'Website', inline: true },
    { name: '👤 Người gửi', value: requesterDisplay, inline: true },
    { name: '🆔 Request ID', value: `\`${requestId.slice(0, 8)}\``, inline: true },
    { name: '\u200b', value: '\u200b', inline: true },
    { name: '📝 Lý do', value: reason.slice(0, 1024), inline: false },
  ];

  if (logsUrl) {
    fields.push({
      name: '🔗 Link Logs',
      value: `[Xem Logs](${escapeMarkdownUrl(logsUrl)})`,
      inline: false,
    });
  }

  const embed = {
    color: meta.color,
    title: `${meta.icon} Yêu cầu thêm vào ${meta.label} · ${name}`.slice(0, 256),
    description: `Nhân vật: [**${escapeLinkLabel(name)}**](${rosterUrl})`,
    fields,
    footer: { text: 'Gửi từ LA General Web · Duyệt bằng nút bên dưới' },
    timestamp: now.toISOString(),
  };

  if (attachmentUrl) {
    embed.image = { url: attachmentUrl };
  }

  const buttons = [
    {
      type: 2,
      style: 3,
      label: 'Approve',
      custom_id: `listadd_approve:${requestId}`,
    },
    {
      type: 2,
      style: 4,
      label: 'Reject',
      custom_id: `listadd_reject:${requestId}`,
    },
  ];

  if (hasEvidence) {
    buttons.push({
      type: 2,
      style: 2,
      label: 'View Evidence',
      emoji: { name: '📎' },
      custom_id: `listadd_viewevidence:${requestId}`,
    });
  }

  return {
    embeds: [embed],
    components: [{ type: 1, components: buttons }],
  };
}

async function openDmChannel({ botToken, approverId }) {
  const dmChannel = await discordRequest('/users/@me/channels', {
    botToken,
    json: { recipient_id: approverId },
  });
  if (!dmChannel?.id) {
    throw new Error(`Could not open DM channel for ${approverId}.`);
  }
  return {
    approverId,
    channelId: String(dmChannel.id),
  };
}

async function sendMessageToDmChannel({ botToken, approverId, channelId, messagePayload }) {
  const sentMsg = await discordRequest(`/channels/${channelId}/messages`, {
    botToken,
    json: messagePayload,
  });
  if (!sentMsg?.id) {
    throw new Error(`Failed to send DM message to ${approverId}.`);
  }
  return {
    approverId,
    channelId,
    messageId: String(sentMsg.id),
  };
}

export async function onRequestPost({ request, env, waitUntil }) {
  const { botToken, approverIds, evidenceChannelId } = parseEnvConfig(env);
  if (!botToken || approverIds.length === 0) {
    return jsonResponse({ error: 'Tính năng gửi duyệt chưa được cấu hình trên máy chủ.' }, 503);
  }

  let raw;
  try {
    raw = await parsePayload(request);
  } catch {
    return jsonResponse({ error: 'Dữ liệu gửi lên không hợp lệ.' }, 400);
  }

  const type = String(raw.type || '').trim().toLowerCase();
  if (!VALID_TYPES.has(type)) {
    return jsonResponse({ error: 'Loại danh sách không hợp lệ.' }, 400);
  }

  const names = parseRequestNames(raw.names, raw.name);
  if (names.length === 0) {
    return jsonResponse({ error: 'Vui lòng nhập tên nhân vật.' }, 400);
  }
  if (names.length > MAX_BATCH_NAMES) {
    return jsonResponse({ error: `Chỉ hỗ trợ tối đa ${MAX_BATCH_NAMES} tên mỗi lần gửi.` }, 400);
  }
  const invalidNames = names.filter((n) => !NAME_RE.test(n));
  if (invalidNames.length > 0) {
    return jsonResponse(
      {
        error: `Tên nhân vật không hợp lệ (${invalidNames.slice(0, 3).join(', ')}): phải dài 2–30 ký tự, không chứa khoảng trắng hoặc ký tự đặc biệt.`,
      },
      400,
    );
  }

  const raidCheck = normalizeRaid(type, raw.raid);
  if (raidCheck.error) {
    return jsonResponse({ error: raidCheck.error }, 400);
  }
  const raid = raidCheck.value;

  const reason = String(raw.reason || '').trim();
  if (!reason) {
    return jsonResponse({ error: 'Vui lòng nhập lý do.' }, 400);
  }
  if (reason.length > MAX_REASON_LENGTH) {
    return jsonResponse({ error: `Lý do không được vượt quá ${MAX_REASON_LENGTH} ký tự.` }, 400);
  }

  const logsUrl = String(raw.logsUrl || '').trim();
  if (logsUrl) {
    if (logsUrl.length > MAX_LOGS_URL_LENGTH || !/^https?:\/\//i.test(logsUrl)) {
      return jsonResponse({ error: 'Link Logs phải bắt đầu bằng http:// hoặc https://.' }, 400);
    }
  }

  const submittedBy = String(raw.submittedBy || '').trim().slice(0, MAX_SUBMITTER_LENGTH);

  let imagePayload = null;
  if (raw.imageFile) {
    if (!evidenceChannelId) {
      return jsonResponse(
        { error: 'Chưa cấu hình kênh lưu ảnh bằng chứng trên máy chủ.' },
        503,
      );
    }
    if (raw.imageFile.size > MAX_IMAGE_BYTES) {
      return jsonResponse({ error: 'Ảnh bằng chứng vượt quá giới hạn 4 MB.' }, 400);
    }
    const bytes = new Uint8Array(await raw.imageFile.arrayBuffer());
    const detected = detectImageType(bytes);
    if (!detected) {
      return jsonResponse(
        { error: 'Định dạng ảnh không hợp lệ (chỉ hỗ trợ PNG, JPG, WEBP, GIF).' },
        400,
      );
    }
    const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
    imagePayload = {
      sha256,
      bytes,
      contentType: detected.mime,
      filename: `evidence.${detected.ext}`,
    };
  }

  const clientIp = request.headers.get('cf-connecting-ip') || 'unknown';
  const ipHash = crypto.createHash('sha256').update(clientIp).digest('hex');

  try {
    const outcome = await withDatabase(env, waitUntil, async (db) => {
      const now = new Date();
      const rateCutoff = new Date(now.getTime() - RATE_LIMIT_WINDOW_MS);

      const recentByIp = await db
        .collection('web_list_requests')
        .find({ ipHash, createdAt: { $gte: rateCutoff } }, { projection: { _id: 1 } })
        .limit(RATE_LIMIT_MAX_REQUESTS)
        .toArray();

      if (recentByIp.length >= RATE_LIMIT_MAX_REQUESTS) {
        return { rateLimited: true };
      }

      const pendingDocs = await db
        .collection('pending_approvals')
        .find(
          {
            action: 'add',
            type,
            $or: names.map((charName) => ({
              name: { $regex: `^${escapeRegex(charName)}$`, $options: 'i' },
            })),
          },
          { projection: { _id: 1, name: 1 } },
        )
        .limit(names.length)
        .toArray();

      const pendingKeySet = new Set(
        pendingDocs.map((doc) => String(doc?.name || '').trim().toLowerCase()),
      );
      const pendingNames = names.filter((charName) => pendingKeySet.has(charName.toLowerCase()));
      const eligibleNames = names.filter((charName) => !pendingKeySet.has(charName.toLowerCase()));

      if (eligibleNames.length === 0) {
        return { duplicatePending: true, totalNames: names.length };
      }

      const dmChannelResults = await Promise.all(
        approverIds.map(async (approverId) => {
          try {
            return await openDmChannel({ botToken, approverId });
          } catch (err) {
            console.warn(`Failed to open approval DM channel for ${approverId}:`, err?.message || err);
            return null;
          }
        }),
      );
      const activeApprovers = dmChannelResults.filter(Boolean);
      if (activeApprovers.length === 0) {
        return { deliveryFailed: true };
      }

      const batchId = crypto.randomUUID();
      const requesterDisplay = submittedBy ? `${submittedBy} (Web)` : 'Website';

      let imageMessageId = '';
      let imageChannelId = '';
      let attachmentUrl = '';

      if (imagePayload) {
        const archiveLabel =
          eligibleNames.length > 1
            ? `${eligibleNames[0]} +${eligibleNames.length - 1}`
            : eligibleNames[0];
        const uploaded = await uploadEvidenceToArchive({
          botToken,
          channelId: evidenceChannelId,
          imagePayload,
          type,
          name: archiveLabel,
          requestId: batchId,
        });
        imageMessageId = uploaded.imageMessageId;
        imageChannelId = uploaded.imageChannelId;
        attachmentUrl = uploaded.attachmentUrl;

        const imgResp = await db.command({
          update: 'evidence_images',
          updates: [
            {
              q: { _id: imagePayload.sha256 },
              u: {
                $setOnInsert: {
                  data: new Binary(imagePayload.bytes),
                  contentType: imagePayload.contentType,
                  size: imagePayload.bytes.byteLength,
                  filename: imagePayload.filename,
                  createdAt: now,
                },
                $set: {
                  archiveChannelId: imageChannelId,
                  archiveMessageId: imageMessageId,
                  lastStoredAt: now,
                },
                $addToSet: {
                  archiveMessageIds: imageMessageId,
                },
                $unset: {
                  pending: '',
                },
              },
              upsert: true,
            },
          ],
        });
        if (imgResp.ok !== 1) {
          throw new Error(imgResp.errmsg || 'Failed to store evidence image metadata.');
        }
      }

      const activeApproverIds = activeApprovers.map((entry) => entry.approverId);
      const sent = [];
      const failedNames = [];

      for (let i = 0; i < eligibleNames.length; i += 1) {
        const charName = eligibleNames[i];
        const requestId = crypto.randomUUID();

        // Insert pending_approvals before sending DMs so an immediate click finds the document.
        const insertPendingResp = await db.command({
          insert: 'pending_approvals',
          documents: [
            {
              requestId,
              guildId: '',
              channelId: '',
              source: '',
              type,
              name: charName,
              reason,
              raid,
              logsUrl,
              imageUrl: '',
              imageMessageId,
              imageChannelId,
              imageSha256: imagePayload?.sha256 || '',
              scope: 'global',
              action: 'add',
              processingAction: '',
              processingToken: '',
              processingUntil: null,
              existingEntryId: '',
              currentType: '',
              additionalNames: [],
              duplicateEntryId: '',
              bulkRows: [],
              requestedByUserId: 'web',
              requestedByTag: requesterDisplay,
              requestedByName: submittedBy || 'Website',
              requestedByDisplayName: requesterDisplay,
              requestMessageId: '',
              approverIds: activeApproverIds,
              approverDmMessages: [],
              createdAt: now,
            },
          ],
        });
        if (insertPendingResp.ok !== 1) {
          throw new Error(insertPendingResp.errmsg || 'Failed to persist pending approval.');
        }

        const dmPayload = buildApprovalDmPayload({
          requestId,
          type,
          name: charName,
          raid,
          reason,
          logsUrl,
          requesterDisplay,
          attachmentUrl,
          hasEvidence: Boolean(imageMessageId),
          now,
        });

        const deliveredApproverIds = [];
        const deliveredDmMessages = [];

        await Promise.all(
          activeApprovers.map(async ({ approverId, channelId }) => {
            try {
              const ref = await sendMessageToDmChannel({
                botToken,
                approverId,
                channelId,
                messagePayload: dmPayload,
              });
              deliveredApproverIds.push(ref.approverId);
              deliveredDmMessages.push(ref);
            } catch (err) {
              console.warn(`Failed to send approval DM to ${approverId} for ${charName}:`, err?.message || err);
            }
          }),
        );

        if (deliveredApproverIds.length === 0) {
          await db
            .command({
              delete: 'pending_approvals',
              deletes: [{ q: { requestId }, limit: 1 }],
            })
            .catch(() => {});
          failedNames.push({ name: charName, reason: 'Không thể gửi DM' });
        } else {
          const updatePendingResp = await db.command({
            update: 'pending_approvals',
            updates: [
              {
                q: { requestId },
                u: {
                  $set: {
                    approverIds: deliveredApproverIds,
                    approverDmMessages: deliveredDmMessages,
                  },
                },
              },
            ],
          });
          if (updatePendingResp.ok !== 1) {
            throw new Error(updatePendingResp.errmsg || 'Failed to update approval DM refs.');
          }
          sent.push({ name: charName, requestId });
        }

        if (eligibleNames.length > 1 && i < eligibleNames.length - 1) {
          await sleep(120);
        }
      }

      if (sent.length === 0) {
        return { deliveryFailed: true };
      }

      await db
        .command({
          insert: 'web_list_requests',
          documents: [
            {
              requestId: batchId,
              requestIds: sent.map((entry) => entry.requestId),
              status: 'delivered',
              type,
              name: sent[0].name,
              names: sent.map((entry) => entry.name),
              skippedNames: pendingNames,
              ipHash,
              submittedBy,
              approvalRequestId: sent[0].requestId,
              deliveredAt: now,
              createdAt: now,
              updatedAt: now,
            },
          ],
        })
        .catch((err) => {
          console.warn('Audit log insert into web_list_requests failed:', err?.message || err);
        });

      return {
        ok: true,
        totalNames: names.length,
        requestId: sent[0].requestId,
        sent,
        skipped: pendingNames.map((charName) => ({ name: charName, reason: 'Đang chờ duyệt' })),
        failed: failedNames,
      };
    });

    if (outcome.rateLimited) {
      return jsonResponse(
        { error: 'Bạn đã gửi quá nhiều yêu cầu, vui lòng thử lại sau ít phút.' },
        429,
      );
    }
    if (outcome.duplicatePending) {
      return jsonResponse(
        {
          error:
            outcome.totalNames > 1
              ? 'Tất cả nhân vật bạn chọn đều đang có yêu cầu chờ duyệt cho danh sách này.'
              : 'Nhân vật này đang có yêu cầu chờ duyệt cho danh sách này.',
        },
        409,
      );
    }
    if (outcome.deliveryFailed) {
      return jsonResponse(
        {
          error:
            'Không thể gửi DM duyệt tới Admin Discord. Vui lòng kiểm tra cấu hình Bot Token / Approver IDs.',
        },
        502,
      );
    }

    let message = 'Đã gửi yêu cầu duyệt qua DM tới Admin Discord.';
    if (outcome.totalNames > 1) {
      message =
        outcome.sent.length === outcome.totalNames
          ? `Đã gửi ${outcome.sent.length} yêu cầu duyệt riêng lẻ qua DM tới Admin Discord.`
          : `Đã gửi ${outcome.sent.length}/${outcome.totalNames} yêu cầu duyệt qua DM tới Admin Discord.`;
    }

    return jsonResponse(
      {
        ok: true,
        requestId: outcome.requestId,
        sent: outcome.sent,
        skipped: outcome.skipped,
        failed: outcome.failed,
        message,
      },
      201,
    );
  } catch (error) {
    const details = serializeMongoError(error, env);
    console.error('Web list-add failed', {
      code: details.code,
      message: error instanceof Error ? error.message : String(error),
    });
    return jsonResponse(
      { error: 'Không thể gửi yêu cầu duyệt lúc này.', code: details.code },
      500,
    );
  }
}
