export function buildDiscordRaidReminder(member) {
  if (!member) return '';
  const mention = member.username ? `@${member.username}` : member.displayName || 'Member';
  const lines = [];

  for (const account of member.accounts || []) {
    for (const character of account.characters || []) {
      const pendingRaids = [];
      for (const raid of character.raids || []) {
        if (raid.status === 'done') continue;
        const remainingGates = (raid.gates || [])
          .filter((gate) => !gate.done)
          .map((gate) => gate.key);
        const gateText = remainingGates.length > 0 ? ` (${remainingGates.join('/')})` : '';
        pendingRaids.push(`${raid.label}${gateText}`);
      }
      if (pendingRaids.length > 0) {
        const roleTag = character.role === 'support' ? 'SUP' : 'DPS';
        lines.push(`- ${character.name} (${roleTag}): ${pendingRaids.join(', ')}`);
      }
    }
  }

  if (lines.length === 0) {
    return `${mention} đã hoàn thành 100% raid tuần này.`;
  }

  return `${mention} còn các raid tuần này:\n${lines.join('\n')}`;
}

export async function copyTextToClipboard(text) {
  if (!text) return false;

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  if (typeof document === 'undefined') return false;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();

  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}
