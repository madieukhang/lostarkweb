import { adminError, adminOk } from '../../../lib/adminAuth.js';
import { fetchGuildMembersCached } from '../../../lib/raidCheck/discordGuildCache.js';

export async function onRequestGet({ env, waitUntil }) {
  try {
    const guildResult = await fetchGuildMembersCached(env, waitUntil);
    const members = [];

    for (const [discordId, info] of guildResult.memberMap.entries()) {
      members.push({
        discordId,
        displayName: info.displayName || info.username || discordId,
        username: info.username || '',
        avatarUrl: info.avatarUrl || null,
      });
    }

    members.sort((a, b) =>
      a.displayName.localeCompare(b.displayName, 'vi', { sensitivity: 'base' }),
    );

    return adminOk({
      members,
      hasGuildSource: Boolean(guildResult.guildChecked),
    });
  } catch (err) {
    console.error('[admin/roster/guild-members] failed:', err?.message || err);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể tải danh sách thành viên Discord lúc này.',
      503,
    );
  }
}
