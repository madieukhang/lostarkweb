import { formatCombatPower, parseCombatPower } from './selectors.js';

export function buildTeamDraftDiscordText({ raidLabel = '', teamSize = 8, entries = [] } = {}) {
  const list = Array.isArray(entries) ? entries : [];
  if (list.length === 0) return '';

  const formatLine = (entry) => {
    const ch = entry?.character || {};
    const member = entry?.member || {};
    const cpText = formatCombatPower(ch);
    const classPart = ch.className || '';
    const details = [classPart, cpText ? `CP ${cpText}` : ''].filter(Boolean).join(' · ');
    const owner = member.username ? `@${member.username}` : member.displayName || 'Member';
    return `- ${ch.name || 'Unknown'}${details ? ` (${details})` : ''} — ${owner}`;
  };

  const supports = list.filter((e) => e?.character?.role === 'support');
  const dps = list.filter((e) => e?.character?.role !== 'support');
  const cpValues = list.map((e) => parseCombatPower(e?.character)).filter((v) => v > 0);
  const avgCp =
    cpValues.length > 0
      ? Math.round(cpValues.reduce((sum, v) => sum + v, 0) / cpValues.length).toLocaleString('en-US')
      : null;

  const targetSup = teamSize === 4 ? 1 : 2;
  const targetDps = teamSize === 4 ? 3 : 6;
  const lines = [
    `**${raidLabel || 'Raid Team'}** (${list.length}/${teamSize}${avgCp ? ` · Avg CP ${avgCp}` : ''})`,
  ];

  lines.push(`__SUP (${supports.length}/${targetSup})__`);
  if (supports.length > 0) lines.push(...supports.map(formatLine));
  else lines.push('- (trống)');

  lines.push(`__DPS (${dps.length}/${targetDps})__`);
  if (dps.length > 0) lines.push(...dps.map(formatLine));
  else lines.push('- (trống)');

  return lines.join('\n');
}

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
