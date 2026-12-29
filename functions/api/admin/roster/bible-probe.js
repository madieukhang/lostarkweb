import { adminError, adminOk } from '../../../lib/adminAuth.js';
import { fetchBibleRoster } from '../../../lib/raidCheck/bibleRosterParser.js';

/**
 * Phase 3.0 technical probe endpoint (Manager-authenticated via _middleware.js).
 * Tests live Cloudflare Workers egress connectivity to lostark.bible and
 * returns parser diagnostics without modifying MongoDB.
 */
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const character = String(url.searchParams.get('character') || '').trim();

  if (!character) {
    return adminError(
      'INVALID_INPUT',
      'Vui lòng truyền tham số ?character=<tên-nhân-vật> (ví dụ: ?character=Clauseduk).',
      400,
    );
  }
  if (character.length > 40) {
    return adminError('INVALID_INPUT', 'Tên nhân vật không hợp lệ (tối đa 40 ký tự).', 400);
  }

  try {
    const result = await fetchBibleRoster(character);
    return adminOk({
      probe: {
        ok: result.ok,
        seedCharacterName: result.seedCharacterName,
        targetUrl: result.targetUrl,
        httpStatus: result.httpStatus,
        elapsedMs: result.elapsedMs,
        cfRay: result.cfRay,
        contentType: result.contentType,
        blockedByChallenge: result.blockedByChallenge,
        challengeReason: result.challengeReason,
        characterCount: result.characters.length,
        sourceCounts: result.sourceCounts,
        characters: result.characters,
      },
    });
  } catch (err) {
    console.error('[admin/roster/bible-probe] failed:', err?.message || err);
    return adminError(
      'UPSTREAM_ERROR',
      err?.message || 'Không thể kết nối tới lostark.bible từ Cloudflare Workers.',
      502,
    );
  }
}
