import { STATUS_META, formatItemLevel } from '../lib/classes';
import ClassIcon from './ClassIcon';

export default function ResultItem({ item, query, active, onClick, id }) {
  const label = String(item?.name ?? '');
  const trimmedQuery = query.trim();
  const escaped = trimmedQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = trimmedQuery ? label.split(new RegExp(`(${escaped})`, 'ig')) : [label];

  const statusKey = item?.status || (item?.reason ? 'black' : 'clean');
  const meta = STATUS_META[statusKey] || STATUS_META.clean;
  const ilvlText = formatItemLevel(item?.itemLevel);
  const altCount = Array.isArray(item?.alts)
    ? item.alts.length
    : Math.max(0, (Array.isArray(item?.allCharacters) ? item.allCharacters.length : 1) - 1);

  return (
    <button
      id={id}
      type="button"
      role="option"
      aria-selected={active}
      onClick={onClick}
      className={`w-full border-b border-zinc-800/70 px-4 py-3 text-left transition last:border-b-0 ${
        active ? 'bg-zinc-800/90' : 'hover:bg-zinc-800/60'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`h-2 w-2 shrink-0 rounded-full ${meta.dotClass}`} title={meta.label} />
          <ClassIcon classId={item?.classId} size="sm" />
          <span className="truncate font-medium text-zinc-100">
            {parts.map((part, index) =>
              trimmedQuery && part.toLowerCase() === trimmedQuery.toLowerCase() ? (
                <strong key={index} className="text-violet-300">
                  {part}
                </strong>
              ) : (
                part
              ),
            )}
          </span>
          {ilvlText && (
            <code className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300">
              {ilvlText}
            </code>
          )}
          {item?.raid && (
            <code className="rounded bg-zinc-950/90 px-1.5 py-0.5 font-mono text-[11px] text-zinc-400">
              {item.raid}
            </code>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 text-[11px]">
          {item?.matchedFrom && (
            <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-violet-300">
              alt: {item.matchedFrom}
            </span>
          )}
          {altCount > 0 && (
            <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-400">+{altCount} alts</span>
          )}
        </div>
      </div>

      {item?.reason && (
        <p className="mt-1 line-clamp-1 pl-4 text-xs text-zinc-400">{item.reason}</p>
      )}
    </button>
  );
}
