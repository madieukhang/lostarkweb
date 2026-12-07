import crypto from 'node:crypto';
import { Binary } from 'bson';
import { escapeRegex, serializeMongoError, withDatabase } from '../lib/mongodb.js';

const VALID_TYPES = new Set(['black', 'watch', 'white']);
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
const MAX_REASON_LENGTH = 1000;
const MAX_RAID_LENGTH = 60;
const MAX_LOGS_URL_LENGTH = 300;
const MAX_SUBMITTER_LENGTH = 60;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;

function detectImageType(bytes) {
  if (!bytes || bytes.byteLength < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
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
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // GIF: GIF8
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return { mime: 'image/gif', ext: 'gif' };
  }
  // WEBP: RIFF....WEBP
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
      fileEntry && typeof fileEntry === 'object' && typeof fileEntry.arrayBuffer === 'function' && fileEntry.size > 0
        ? fileEntry
        : null;
    return {
      type: form.get('type'),
      name: form.get('name'),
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
    raid: body?.raid,
    reason: body?.reason,
    logsUrl: body?.logsUrl,
    submittedBy: body?.submittedBy,
    imageFile: null,
  };
}

export async function onRequestPost({ request, env, waitUntil }) {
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

  const name = String(raw.name || '').normalize('NFC').trim();
  if (!NAME_RE.test(name)) {
    return jsonResponse({ error: 'Tên nhân vật phải dài 2–30 ký tự, không chứa khoảng trắng hoặc ký tự đặc biệt.' }, 400);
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

  const logsUrl = type === 'watch' ? String(raw.logsUrl || '').trim() : '';
  if (logsUrl) {
    if (logsUrl.length > MAX_LOGS_URL_LENGTH || !/^https?:\/\//i.test(logsUrl)) {
      return jsonResponse({ error: 'Link logs phải bắt đầu bằng http:// hoặc https://.' }, 400);
    }
  }

  const submittedBy = String(raw.submittedBy || '').trim().slice(0, MAX_SUBMITTER_LENGTH);

  let imagePayload = null;
  if (raw.imageFile) {
    if (raw.imageFile.size > MAX_IMAGE_BYTES) {
      return jsonResponse({ error: 'Ảnh bằng chứng vượt quá giới hạn 4 MB.' }, 400);
    }
    const bytes = new Uint8Array(await raw.imageFile.arrayBuffer());
    const detected = detectImageType(bytes);
    if (!detected) {
      return jsonResponse({ error: 'Định dạng ảnh không hợp lệ (chỉ hỗ trợ PNG, JPG, WEBP, GIF).' }, 400);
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

      const exactNameRegex = { $regex: `^${escapeRegex(name)}$`, $options: 'i' };
      const [pendingApprovalHits, queuedHits] = await Promise.all([
        db
          .collection('pending_approvals')
          .find({ action: 'add', type, name: exactNameRegex }, { projection: { _id: 1 } })
          .limit(1)
          .toArray(),
        db
          .collection('web_list_requests')
          .find(
            { status: { $in: ['pending', 'processing'] }, type, name: exactNameRegex },
            { projection: { _id: 1 } },
          )
          .limit(1)
          .toArray(),
      ]);

      if (pendingApprovalHits.length > 0 || queuedHits.length > 0) {
        return { duplicatePending: true };
      }

      if (imagePayload) {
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
                  archiveMessageIds: [],
                  archiveChannelId: '',
                  archiveMessageId: '',
                  createdAt: now,
                  pending: true,
                },
                $set: { lastStoredAt: now },
              },
              upsert: true,
            },
          ],
        });
        if (imgResp.ok !== 1) {
          throw new Error(imgResp.errmsg || 'Failed to store evidence image.');
        }
      }

      const requestId = crypto.randomUUID();
      const insertResp = await db.command({
        insert: 'web_list_requests',
        documents: [
          {
            requestId,
            status: 'pending',
            attempts: 0,
            processingUntil: null,
            type,
            name,
            reason,
            raid,
            logsUrl,
            scope: 'global',
            imageSha256: imagePayload?.sha256 || '',
            submittedBy,
            ipHash,
            approvalRequestId: '',
            error: '',
            deliveredAt: null,
            createdAt: now,
            updatedAt: now,
          },
        ],
      });
      if (insertResp.ok !== 1) {
        throw new Error(insertResp.errmsg || 'Failed to queue list request.');
      }

      return { ok: true, requestId };
    });

    if (outcome.rateLimited) {
      return jsonResponse({ error: 'Bạn đã gửi quá nhiều yêu cầu, vui lòng thử lại sau ít phút.' }, 429);
    }
    if (outcome.duplicatePending) {
      return jsonResponse({ error: 'Nhân vật này đang có yêu cầu chờ duyệt cho danh sách này.' }, 409);
    }

    return jsonResponse(
      {
        ok: true,
        requestId: outcome.requestId,
        message: 'Đã gửi yêu cầu tới Admin Discord để duyệt.',
      },
      201,
    );
  } catch (error) {
    const details = serializeMongoError(error, env);
    console.error('Web list-add queue failed', details);
    return jsonResponse(
      { error: 'Không thể gửi yêu cầu duyệt lúc này.', code: details.code },
      500,
    );
  }
}
