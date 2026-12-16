import { Check, ChevronDown, ChevronUp, Clock, Copy, ExternalLink, FileText, Flag, Image as ImageIcon, Link2, ShieldCheck, Users } from 'lucide-react';
import { useState } from 'react';
import {
  STATUS_META,
  formatCombatScore,
  formatItemLevel,
  formatShortDate,
  getClassName,
  getRosterUrl,
  isSupportClass,
} from '../lib/classes';
import ClassIcon from './ClassIcon';
import EvidenceModal from './EvidenceModal';

const ALT_PREVIEW_LIMIT = 3;

export default function CharacterCard({
  item,
  elapsedMs = null,
  onReport = null,
  defaultNotesOpen = false,
}) {
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [altsExpanded, setAltsExpanded] = useState(false);
  const [openNotesKey, setOpenNotesKey] = useState(() => {
    if (!defaultNotesOpen || !Array.isArray(item?.lists)) return null;
    const firstMulti = item.lists.find((entry) => (entry?.noteCount || 0) > 1);
    return firstMulti ? `${firstMulti.listType}:${firstMulti.name}` : null;
  });
  const [activeEvidence, setActiveEvidence] = useState(null);

  const meta = STATUS_META[item.status] || STATUS_META.clean;
  const ilvlText = formatItemLevel(item.itemLevel);
  const cpText = formatCombatScore(item.combatScore);
  const classLabel = getClassName(item.classId);
  const support = isSupportClass(item.classId);
  const alts = Array.isArray(item.alts) ? item.alts : [];
  const visibleAlts = alts.slice(0, ALT_PREVIEW_LIMIT);
  const remainingAltsCount = Math.max(0, alts.length - visibleAlts.length);
  const lists = Array.isArray(item.lists) ? item.lists : [];
  const addedDateText = formatShortDate(item.addedAt);
  const updatedDateText = formatShortDate(item.updatedAt);
  const showUpdatedDate = Boolean(updatedDateText && updatedDateText !== addedDateText);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(item.name);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard permission may be unavailable
    }
  };

  const handleCopyLink = async () => {
    try {
      const url = `${window.location.origin}/c/${encodeURIComponent(item.name)}`;
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 1500);
    } catch {
      // clipboard permission may be unavailable
    }
  };

  const metaParts = [];
  if (ilvlText) metaParts.push({ key: 'ilvl', content: `${ilvlText} iLvl`, className: 'font-semibold text-zinc-200' });
  if (cpText) metaParts.push({ key: 'cp', content: cpText, className: 'text-zinc-300' });
  if (support) metaParts.push({ key: 'sup', content: 'SUP', className: 'font-semibold text-emerald-300' });
  if (item.world) metaParts.push({ key: 'world', content: item.world, className: 'text-zinc-400' });
  if (item.isTrusted && item.status !== 'trusted') {
    metaParts.push({
      key: 'trusted',
      content: (
        <span className="inline-flex items-center gap-1 text-violet-300" title="Cũng có trong Trusted Users">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Trusted</span>
        </span>
      ),
      className: '',
    });
  }

  return (
    <article
      className={`w-full rounded-2xl border border-zinc-800 border-l-4 ${meta.borderClass} bg-[#111114] p-5 text-left shadow-xl shadow-black/30`}
    >
      {/* Tier 1: Identity + Status pill + Action cluster */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <ClassIcon classId={item.classId} size="md" />

          <a
            href={getRosterUrl(item.name)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-lg font-semibold tracking-tight text-sky-400 hover:text-sky-300 hover:underline"
            title={classLabel ? `${item.name} · ${classLabel}` : item.name}
          >
            <span>{item.name}</span>
            <ExternalLink className="h-3.5 w-3.5 opacity-60" />
          </a>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
          >
            <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
            <span>{meta.label}</span>
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950/70 px-2.5 py-1 text-xs text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200"
            title="Sao chép tên nhân vật"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Đã chép' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950/70 px-2.5 py-1 text-xs text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200"
            title="Sao chép liên kết chia sẻ"
          >
            {linkCopied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Link2 className="h-3.5 w-3.5" />}
            <span>{linkCopied ? 'Đã chép' : 'Link'}</span>
          </button>
          {onReport && (
            <button
              type="button"
              onClick={() => onReport(item.name, item.status === 'watch' ? 'watch' : 'black')}
              className="inline-flex items-center gap-1 rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-xs font-medium text-violet-300 transition hover:border-violet-400/50 hover:bg-violet-500/20"
              title="Gửi yêu cầu thêm / cập nhật danh sách"
            >
              <Flag className="h-3.5 w-3.5" />
              <span>Report</span>
            </button>
          )}
        </div>
      </div>

      {/* Tier 2: Clean Swiss metadata strip */}
      {metaParts.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs tabular-nums text-zinc-400">
          {metaParts.map((part, idx) => (
            <span key={part.key} className="inline-flex items-center gap-2">
              {idx > 0 && <span aria-hidden="true" className="text-zinc-700">·</span>}
              <span className={part.className}>{part.content}</span>
            </span>
          ))}
        </div>
      )}

      {/* Matched via main/alt context */}
      {(item.viaName || item.matchedFrom) && (
        <div className="mt-2 flex items-center gap-1.5 pl-1 text-xs text-zinc-400">
          <span className="text-zinc-500">↳</span>
          {item.matchedByDiacritic ? (
            item.viaName && item.matchedFrom ? (
              <span>
                khớp không dấu với <strong className="font-medium text-zinc-200">{item.matchedFrom}</strong> · qua hồ sơ{' '}
                <a
                  href={getRosterUrl(item.viaName)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-sky-400 hover:underline"
                >
                  {item.viaName}
                </a>
              </span>
            ) : item.viaName ? (
              <span>
                khớp không dấu qua hồ sơ{' '}
                <a
                  href={getRosterUrl(item.viaName)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-sky-400 hover:underline"
                >
                  {item.viaName}
                </a>
              </span>
            ) : (
              <span>
                khớp không dấu từ alt <strong className="font-medium text-zinc-200">{item.matchedFrom}</strong>
              </span>
            )
          ) : item.viaName ? (
            <span>
              qua hồ sơ{' '}
              <a
                href={getRosterUrl(item.viaName)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-sky-400 hover:underline"
              >
                {item.viaName}
              </a>
            </span>
          ) : (
            <span>
              khớp từ alt <strong className="font-medium text-zinc-200">{item.matchedFrom}</strong>
            </span>
          )}
        </div>
      )}

      {/* Report branches (reason + raid + logs + notes history) */}
      {lists.length > 0 && (
        <div className="mt-3 space-y-2">
          {lists.map((entry) => {
            const entryMeta = STATUS_META[entry.listType] || meta;
            const noteKey = `${entry.listType}:${entry.name}`;
            const notesOpen = openNotesKey === noteKey;
            const entryNotes = Array.isArray(entry.notes) ? entry.notes : [];

            return (
              <div key={noteKey} className={`rounded-xl border px-3.5 py-2.5 ${entryMeta.reasonBoxClass}`}>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-zinc-500">↳</span>
                  {lists.length > 1 && (
                    <span className={`inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-xs ${entryMeta.badgeClass}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${entryMeta.dotClass}`} />
                      <span>{entryMeta.label}</span>
                    </span>
                  )}

                  <span className="italic text-zinc-100">{entry.reason || 'Chưa cập nhật lý do'}</span>

                  {entry.raid && (
                    <code className="rounded-md border border-zinc-700 bg-zinc-900/90 px-2 py-0.5 font-mono text-xs text-zinc-200">
                      {entry.raid}
                    </code>
                  )}

                  {entry.logsUrl && (
                    <a
                      href={entry.logsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-xs text-sky-300 hover:bg-sky-500/20"
                    >
                      <span>Logs</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}

                  {entry.evidenceUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setActiveEvidence({
                          url: entry.evidenceUrl,
                          name: item.name,
                          status: entry.listType,
                          raid: entry.raid,
                          reason: entry.reason,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-xs text-violet-300 transition hover:bg-violet-500/20"
                    >
                      <ImageIcon className="h-3 w-3" />
                      <span>Xem ảnh</span>
                    </button>
                  )}

                  {entry.noteCount > 1 && (
                    <button
                      type="button"
                      onClick={() => setOpenNotesKey(notesOpen ? null : noteKey)}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900/90 px-2 py-0.5 text-xs text-zinc-300 hover:border-zinc-600 hover:text-white"
                    >
                      <FileText className="h-3 w-3 text-amber-300" />
                      <span>{entry.noteCount} ghi chú</span>
                      {notesOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                  )}
                </div>

                {notesOpen && entryNotes.length > 0 && (
                  <div className="mt-2.5 space-y-1.5 border-t border-zinc-800/80 pt-2 text-xs text-zinc-300">
                    {entryNotes.map((note, idx) => (
                      <div key={idx} className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg bg-zinc-950/60 px-2.5 py-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-zinc-500">#{idx + 1}</span>
                          <span>{note.reason || '—'}</span>
                          {note.raid && (
                            <code className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300">
                              {note.raid}
                            </code>
                          )}
                        </div>
                        <span className="text-[11px] text-zinc-500">
                          {formatShortDate(note.at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Alts branch: Discord-style compact preview + expandable full roster */}
      {alts.length > 0 && (
        <div className="mt-3 pl-1">
          {!altsExpanded ? (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm text-zinc-300">
              <span className="text-zinc-500">↳ alts:</span>
              {visibleAlts.map((alt, index) => (
                <span key={alt.name} className="inline-flex items-center gap-1">
                  <ClassIcon classId={alt.classId} size="sm" />
                  <a
                    href={getRosterUrl(alt.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sky-400 hover:text-sky-300 hover:underline"
                    title={
                      [getClassName(alt.classId), formatItemLevel(alt.itemLevel), formatCombatScore(alt.combatScore)]
                        .filter(Boolean)
                        .join(' · ') || alt.name
                    }
                  >
                    {alt.name}
                  </a>
                  {index < visibleAlts.length - 1 && <span className="text-zinc-600">,</span>}
                </span>
              ))}
              {remainingAltsCount > 0 && (
                <button
                  type="button"
                  onClick={() => setAltsExpanded(true)}
                  className="rounded-md border border-zinc-700/80 bg-zinc-800/80 px-2 py-0.5 text-xs italic text-zinc-300 transition hover:border-violet-500/50 hover:text-white"
                >
                  +{remainingAltsCount} tên khác
                </button>
              )}
              {remainingAltsCount === 0 && alts.some((a) => a.itemLevel > 0 || a.classId) && (
                <button
                  type="button"
                  onClick={() => setAltsExpanded(true)}
                  className="rounded-md px-1.5 py-0.5 text-xs text-zinc-500 transition hover:text-zinc-300"
                >
                  Xem chỉ số
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
              <div className="mb-2 flex items-center justify-between text-xs text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-violet-400" />
                  <span>Roster liên quan ({alts.length} alts)</span>
                </span>
                <button
                  type="button"
                  onClick={() => setAltsExpanded(false)}
                  className="inline-flex items-center gap-1 text-zinc-400 hover:text-white"
                >
                  <span>Thu gọn</span>
                  <ChevronUp className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {alts.map((alt, idx) => {
                  const altIlvl = formatItemLevel(alt.itemLevel);
                  const altCp = formatCombatScore(alt.combatScore);
                  const altClass = getClassName(alt.classId);
                  const altSup = isSupportClass(alt.classId);

                  return (
                    <div
                      key={alt.name}
                      className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800/80 bg-zinc-900/70 px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="w-5 shrink-0 font-mono text-zinc-500">{idx + 1}.</span>
                        <ClassIcon classId={alt.classId} size="sm" />
                        <a
                          href={getRosterUrl(alt.name)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="truncate font-medium text-sky-400 hover:underline"
                          title={altClass ? `${alt.name} · ${altClass}` : alt.name}
                        >
                          {alt.name}
                        </a>
                        {altSup && (
                          <span className="rounded bg-emerald-500/15 px-1 py-0.5 text-[10px] font-semibold text-emerald-300">
                            SUP
                          </span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11px]">
                        {altIlvl && <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-200">{altIlvl}</span>}
                        {altCp && <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-400">{altCp}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Footer metadata */}
      {(addedDateText || updatedDateText || elapsedMs != null) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-2.5 text-xs text-zinc-500">
          <div>
            {addedDateText ? (
              <span>
                Added {addedDateText}
                {showUpdatedDate ? ` · Updated ${updatedDateText}` : ''}
              </span>
            ) : updatedDateText ? (
              <span>Updated {updatedDateText}</span>
            ) : (
              <span>Dữ liệu từ Roster Snapshot</span>
            )}
          </div>
          {elapsedMs != null && elapsedMs > 0 && (
            <span className="inline-flex items-center gap-1 font-mono tabular-nums text-zinc-400">
              <Clock className="h-3 w-3" />
              <span>{(elapsedMs / 1000).toFixed(2)}s</span>
            </span>
          )}
        </div>
      )}
      <EvidenceModal evidence={activeEvidence} onClose={() => setActiveEvidence(null)} />
    </article>
  );
}
