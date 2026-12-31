import { adminError, adminOk } from '../../../../lib/adminAuth.js';
import { CI_COLLATION, normalizeNameKey } from '../../../../lib/characterLookup.js';
import {
  LIST_COLLECTIONS,
  applyEditToNotes,
  sanitizeAlts,
  serializeAdminEntry,
  validateEntryPayload,
} from '../../../../lib/loalogs/listManager.js';
import { ObjectId, serializeMongoError, withLoaDatabase } from '../../../../lib/mongodb.js';

function parseEntryObjectId(rawId) {
  const text = String(rawId || '').trim();
  if (!ObjectId.isValid(text) || !/^[a-f0-9]{24}$/i.test(text)) return null;
  return new ObjectId(text);
}

async function resolveEvidenceIdMap(db, doc) {
  const map = new Map();
  const msgId = String(doc?.imageMessageId || '').trim();
  if (!doc?.imageSha256 && msgId) {
    const ev = await db
      .collection('evidence_images')
      .findOne({ archiveMessageIds: msgId }, { projection: { _id: 1 } });
    if (ev?._id) {
      map.set(msgId, String(ev._id).trim().toLowerCase());
    }
  }
  return map;
}

export async function onRequestPatch({ params, request, env, waitUntil, data }) {
  const oid = parseEntryObjectId(params?.id);
  if (!oid) {
    return adminError('INVALID_ID', 'ID bản ghi không hợp lệ.', 400);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return adminError('INVALID_JSON', 'Body JSON không hợp lệ.', 400);
  }

  const currentType = String(body?.currentType || '').trim();
  const validated = validateEntryPayload(body, { mode: 'edit', currentType });
  if (!validated.ok) {
    return adminError(validated.code, validated.message, 400);
  }

  const sourceMeta = LIST_COLLECTIONS[currentType];
  const targetType = validated.data.listType;
  const targetMeta = LIST_COLLECTIONS[targetType];
  const isMoving = targetType !== currentType;
  const session = data?.adminSession || {};
  const now = new Date();

  try {
    const updated = await withLoaDatabase(env, waitUntil, async (db) => {
      const sourceCol = db.collection(sourceMeta.collection);
      const existing = await sourceCol.findOne({ _id: oid });
      if (!existing) {
        return { notFound: true };
      }

      const nextName = validated.data.name ?? String(existing.name || '').trim();
      const nextReason =
        validated.data.reason !== undefined
          ? validated.data.reason
          : String(existing.reason || '').trim();
      const nextRaid =
        validated.data.raid !== undefined
          ? validated.data.raid
          : String(existing.raid || '').trim();
      const nextLogsUrl =
        validated.data.logsUrl !== undefined
          ? validated.data.logsUrl
          : String(existing.logsUrl || '').trim();
      const nextAlts =
        validated.data.rawAlts !== undefined
          ? sanitizeAlts(validated.data.rawAlts, nextName)
          : sanitizeAlts(existing.allCharacters || [], nextName);

      // Enforce trusted user protection when editing/moving non-trusted lists
      if (targetType !== 'trusted') {
        const trustedHit = await db
          .collection('trustedusers')
          .findOne(
            {
              $or: [{ name: { $in: nextAlts } }, { allCharacters: { $in: nextAlts } }],
            },
            { collation: CI_COLLATION, projection: { _id: 1, name: 1 } },
          );
        if (trustedHit) {
          const err = new Error(
            `"${trustedHit.name}" nằm trong Trusted Users nên không thể đưa vào danh sách này.`,
          );
          err.code = 'TRUSTED_PROTECTED';
          throw err;
        }
      }

      if (!isMoving) {
        const $set = {
          name: nextName,
          reason: nextReason,
          allCharacters: nextAlts,
        };
        if (targetMeta.hasNameKey) {
          $set.nameKey = normalizeNameKey(nextName);
        }
        if (targetType !== 'trusted') {
          $set.raid = nextRaid;
          $set.logsUrl = nextLogsUrl;
          $set.notes = applyEditToNotes(existing, {
            reason: nextReason,
            raid: nextRaid,
            noteMode: validated.data.noteMode || 'overwrite',
            audit: session,
            now,
          });
        }
        if (targetMeta.scoped) {
          if (validated.data.scope !== undefined) {
            $set.scope = validated.data.scope;
            $set.guildId = validated.data.scope === 'server' ? validated.data.guildId : '';
          }
          // When body omits scope/guildId on edit, preserve existing scope & guildId untouched!
        }

        await sourceCol.updateOne({ _id: oid }, { $set });
        const reloaded = await sourceCol.findOne({ _id: oid });
        const evidenceIdMap = await resolveEvidenceIdMap(db, reloaded);
        return { entry: serializeAdminEntry(reloaded, targetType, { evidenceIdMap }) };
      }

      // Move between black / watch / white while preserving _id & evidence
      const targetCol = db.collection(targetMeta.collection);
      const nextNotes = applyEditToNotes(existing, {
        reason: nextReason,
        raid: nextRaid,
        noteMode: validated.data.noteMode || 'overwrite',
        audit: session,
        now,
      });

      const movedDoc = {
        _id: existing._id,
        name: nextName,
        nameKey: normalizeNameKey(nextName),
        reason: nextReason,
        raid: nextRaid,
        logsUrl: nextLogsUrl,
        notes: nextNotes,
        imageUrl: String(existing.imageUrl || '').trim(),
        imageMessageId: String(existing.imageMessageId || '').trim(),
        imageChannelId: String(existing.imageChannelId || '').trim(),
        imageSha256: String(existing.imageSha256 || '').trim(),
        allCharacters: nextAlts,
        enrichmentSource: existing.enrichmentSource ?? null,
        enrichedAt: existing.enrichedAt ?? null,
        addedByUserId: String(existing.addedByUserId || '').trim(),
        addedByTag: String(existing.addedByTag || '').trim(),
        addedByName: String(existing.addedByName || '').trim(),
        addedByDisplayName: String(existing.addedByDisplayName || '').trim(),
        addedAt: existing.addedAt || now,
        ...(targetMeta.scoped
          ? {
              scope: validated.data.scope || 'global',
              guildId: validated.data.scope === 'server' ? validated.data.guildId : '',
            }
          : {}),
      };

      await targetCol.insertOne(movedDoc);

      try {
        const delRes = await sourceCol.deleteOne({ _id: oid });
        if (delRes.deletedCount !== 1) {
          throw new Error('Source document missing after insert');
        }
      } catch (deleteErr) {
        // Compensate by removing destination copy so no duplicate persists
        await targetCol.deleteOne({ _id: oid }).catch(() => {});
        throw deleteErr;
      }

      const reloaded = await targetCol.findOne({ _id: oid });
      const evidenceIdMap = await resolveEvidenceIdMap(db, reloaded);
      return {
        entry: serializeAdminEntry(reloaded, targetType, { evidenceIdMap }),
        movedFrom: currentType,
      };
    });

    if (updated.notFound) {
      return adminError('NOT_FOUND', 'Không tìm thấy bản ghi cần chỉnh sửa.', 404);
    }

    return adminOk(updated, { updatedAt: now.getTime() });
  } catch (err) {
    if (err?.code === 'TRUSTED_PROTECTED') {
      return adminError('TRUSTED_PROTECTED', err.message, 409);
    }
    if (err?.code === 11000) {
      return adminError(
        'DUPLICATE_ENTRY',
        'Đã tồn tại bản ghi trùng tên (và scope) ở danh sách đích.',
        409,
      );
    }
    if (err?.code === 'CONFIG_ERROR') {
      return adminError('CONFIG_ERROR', err.message, 503);
    }
    const mongoErr = serializeMongoError(err, {
      MONGODB_URI: env.MONGODB_URI,
      MONGODB_DB: env.MONGODB_DB,
      MONGODB_COLLECTION: sourceMeta.collection,
    });
    console.error('[admin/loalogs/entries/[id]] PATCH failed:', mongoErr);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể cập nhật bản ghi trong MongoDB lúc này.',
      503,
      { reason: mongoErr.code },
    );
  }
}

export async function onRequestDelete({ params, request, env, waitUntil }) {
  const oid = parseEntryObjectId(params?.id);
  if (!oid) {
    return adminError('INVALID_ID', 'ID bản ghi không hợp lệ.', 400);
  }

  const listType = (new URL(request.url).searchParams.get('type') || '').trim();
  const meta = LIST_COLLECTIONS[listType];
  if (!meta) {
    return adminError('INVALID_TYPE', 'Thiếu hoặc sai tham số type.', 400);
  }

  try {
    const result = await withLoaDatabase(env, waitUntil, (db) =>
      db.collection(meta.collection).deleteOne({ _id: oid }),
    );
    if (!result || result.deletedCount === 0) {
      return adminError('NOT_FOUND', 'Không tìm thấy bản ghi để xóa.', 404);
    }
    return adminOk({ deleted: true, id: String(oid), type: listType });
  } catch (err) {
    if (err?.code === 'CONFIG_ERROR') {
      return adminError('CONFIG_ERROR', err.message, 503);
    }
    const mongoErr = serializeMongoError(err, {
      MONGODB_URI: env.MONGODB_URI,
      MONGODB_DB: env.MONGODB_DB,
      MONGODB_COLLECTION: meta.collection,
    });
    console.error('[admin/loalogs/entries/[id]] DELETE failed:', mongoErr);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể xóa bản ghi trong MongoDB lúc này.',
      503,
      { reason: mongoErr.code },
    );
  }
}
