import { adminError, adminOk } from '../../../lib/adminAuth.js';
import {
  fetchGuildMembersCached,
  filterGuildMembersByRole,
  parseRoleIds,
} from '../../../lib/raidCheck/discordGuildCache.js';

export async function onRequestGet({ env, waitUntil }) {
  try {
    const guildResult = await fetchGuildMembersCached(env, waitUntil);
    const roleIds = parseRoleIds(env);
    const members = filterGuildMembersByRole(guildResult.memberMap, roleIds);

    return adminOk({
      members,
      hasGuildSource: Boolean(guildResult.guildChecked),
      roleIds,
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
