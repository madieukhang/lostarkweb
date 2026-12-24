import { Columns2, Info, Languages, Maximize2 } from 'lucide-react';
import { Fragment, useState } from 'react';
import PatchNotesOverlaySvg from '@/components/patchNotes/PatchNotesOverlaySvg';
import type {
  GameGuideBlock,
  GameGuideListItem,
  GameGuideOverlayMap,
} from '@/data/gameGuideTypes';

interface GameGuideBlockRendererProps {
  blocks: GameGuideBlock[];
  pageTitle: string;
  imageIndexMap: Map<string, number>;
  overlays: GameGuideOverlayMap;
  showOverlaysDefault: boolean;
  onOpenImage: (index: number, initialMode?: 'en' | 'kr' | 'compare') => void;
}

function renderInlineFormatted(text: string) {
  const lines = text.split('\n');
  return lines.map((line, lIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <Fragment key={lIdx}>
        {lIdx > 0 && <br />}
        {parts.map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
              <strong key={pIdx} className="font-semibold text-amber-100">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <Fragment key={pIdx}>{part}</Fragment>;
        })}
      </Fragment>
    );
  });
}

function RenderList({
  items,
  ordered,
  depth = 0,
}: {
  items: GameGuideListItem[];
  ordered: boolean;
  depth?: number;
}) {
  const ListTag = ordered ? 'ol' : 'ul';
  const listClass =
    depth === 0
      ? ordered
        ? 'list-decimal space-y-2 pl-5 text-slate-200'
        : 'list-disc space-y-2 pl-5 text-slate-200 marker:text-indigo-400'
      : 'mt-1.5 list-[circle] space-y-1.5 pl-5 text-[13.5px] text-slate-300 marker:text-slate-500';

  return (
    <ListTag className={listClass}>
      {items.map((item, idx) => (
        <li key={idx} className="leading-relaxed">
          {item.images && item.images.length > 0 && (
            <span className="mr-1.5 inline-flex flex-wrap items-center gap-1 align-middle">
              {item.images.map((imgSrc, iIdx) => (
                <img
                  key={iIdx}
                  src={imgSrc}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="inline-block max-h-6 w-auto rounded align-middle"
                />
              ))}
            </span>
          )}
          {item.text && <span>{renderInlineFormatted(item.text)}</span>}
          {item.subItems && item.subItems.length > 0 && (
            <RenderList items={item.subItems} ordered={false} depth={depth + 1} />
          )}
        </li>
      ))}
    </ListTag>
  );
}

export default function GameGuideBlockRenderer({
  blocks,
  pageTitle,
  imageIndexMap,
  overlays,
  showOverlaysDefault,
  onOpenImage,
}: GameGuideBlockRendererProps) {
  // Per-image override for instant inline KR <-> EN flip
  const [imageOverrides, setImageOverrides] = useState<Record<string, boolean>>({});

  return (
    <div className="space-y-4 text-[14px] leading-relaxed text-slate-200 sm:text-[14.5px]">
      {blocks.map((block, bIdx) => {
        if (block.type === 'heading') {
          const anchorId = block.id || `sec-${bIdx}`;
          if (block.level <= 3) {
            return (
              <h3
                key={bIdx}
                id={anchorId}
                className="scroll-mt-24 border-b border-indigo-500/20 pt-3 pb-2 text-lg font-bold text-indigo-100 sm:text-xl first:pt-0"
              >
                {block.text}
              </h3>
            );
          }
          return (
            <h4
              key={bIdx}
              id={anchorId}
              className="scroll-mt-24 pt-2 text-base font-bold text-amber-200"
            >
              {block.text}
            </h4>
          );
        }

        if (block.type === 'image') {
          const idx = imageIndexMap.get(block.src) ?? 0;
          const overlay = overlays[block.src];
          const hasOverlay = Boolean(overlay && overlay.boxes.length > 0);
          const showEn = hasOverlay
            ? (imageOverrides[block.src] ?? showOverlaysDefault)
            : false;

          return (
            <figure
              key={bIdx}
              className="my-4 overflow-hidden rounded-xl border border-white/10 bg-[#080b12]"
            >
              <button
                type="button"
                onClick={() => onOpenImage(idx, showEn ? 'en' : 'kr')}
                aria-label={`Phóng to hình minh họa ${idx + 1} của ${pageTitle}`}
                className="group relative block w-full overflow-hidden text-left"
              >
                <div className="relative mx-auto w-fit max-w-full">
                  <img
                    src={block.src}
                    alt={`${pageTitle} — hình ${idx + 1}`}
                    width={overlay?.dims[0]}
                    height={overlay?.dims[1]}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="block h-auto max-h-[560px] w-auto max-w-full object-contain"
                  />
                  {hasOverlay && showEn && overlay && (
                    <PatchNotesOverlaySvg dims={overlay.dims} boxes={overlay.boxes} />
                  )}
                </div>

                <span className="pointer-events-none absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-lg border border-white/15 bg-black/75 px-2 py-1 text-[10px] font-semibold text-slate-200 opacity-85 backdrop-blur-sm transition sm:opacity-0 sm:group-hover:opacity-100">
                  <Maximize2 className="h-3 w-3" />
                  <span>Phóng to</span>
                </span>
              </button>

              {hasOverlay && (
                <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#101520] px-3 py-2 text-[11px]">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                        showEn
                          ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                          : 'border-slate-500/40 bg-slate-500/15 text-slate-300'
                      }`}
                    >
                      {showEn ? 'EN Overlay' : 'Ảnh KR gốc'}
                    </span>
                    <span className="hidden text-slate-400 sm:inline">
                      {overlay.boxes.length} nhãn dịch EN
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setImageOverrides((prev) => ({
                          ...prev,
                          [block.src]: !showEn,
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
                    >
                      <Languages className="h-3 w-3" />
                      <span>{showEn ? 'Xem ảnh KR gốc' : 'Xem bản dịch EN'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenImage(idx, 'compare')}
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-400/35 bg-indigo-500/12 px-2.5 py-1 text-[11px] font-semibold text-indigo-200 transition hover:bg-indigo-500/20"
                    >
                      <Columns2 className="h-3 w-3" />
                      <span>So sánh 2 bên</span>
                    </button>
                  </div>
                </figcaption>
              )}
            </figure>
          );
        }

        if (block.type === 'note') {
          return (
            <div
              key={bIdx}
              className="flex items-start gap-2.5 rounded-xl border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-100 sm:text-[13px]"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <div>{renderInlineFormatted(block.text)}</div>
            </div>
          );
        }

        if (block.type === 'list') {
          return <RenderList key={bIdx} items={block.items} ordered={block.ordered} />;
        }

        if (block.type === 'table') {
          const hasExplicitHeaderRow = block.rows[0]?.some((c) => c.isHeader);
          return (
            <div
              key={bIdx}
              className="part2-scrollbar my-3 overflow-x-auto rounded-xl border border-white/10 bg-[#0d111a]/85"
            >
              <table className="w-full min-w-[420px] border-collapse text-left text-xs sm:text-[13px]">
                <tbody className="divide-y divide-white/5">
                  {block.rows.map((row, rIdx) => {
                    const isTopHeader = rIdx === 0 && !hasExplicitHeaderRow && row.length > 1;
                    return (
                      <tr
                        key={rIdx}
                        className={
                          isTopHeader
                            ? 'bg-indigo-500/12 font-semibold text-indigo-100'
                            : 'transition hover:bg-indigo-500/[0.06]'
                        }
                      >
                        {row.map((cell, cIdx) => {
                          const CellTag = cell.isHeader ? 'th' : 'td';
                          return (
                            <CellTag
                              key={cIdx}
                              colSpan={cell.colspan}
                              rowSpan={cell.rowspan}
                              className={`border-r border-white/5 px-3 py-2 align-top last:border-r-0 ${
                                cell.isHeader
                                  ? 'bg-indigo-500/12 font-semibold text-indigo-200'
                                  : cIdx === 0
                                    ? 'font-medium text-white'
                                    : 'text-slate-300'
                              }`}
                            >
                              {cell.images && cell.images.length > 0 && (
                                <div className="mb-1 flex flex-wrap gap-1">
                                  {cell.images.map((imgSrc, iIdx) => (
                                    <img
                                      key={iIdx}
                                      src={imgSrc}
                                      alt=""
                                      loading="lazy"
                                      referrerPolicy="no-referrer"
                                      className="max-h-12 w-auto rounded"
                                    />
                                  ))}
                                </div>
                              )}
                              {cell.text && <div>{renderInlineFormatted(cell.text)}</div>}
                            </CellTag>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        }

        const trimmed = block.text.trim();
        const isStandaloneBoldHeading =
          trimmed.startsWith('**') &&
          trimmed.endsWith('**') &&
          !trimmed.slice(2, -2).includes('**') &&
          trimmed.length <= 90;

        if (isStandaloneBoldHeading) {
          return (
            <h4 key={bIdx} className="pt-2 text-[15px] font-bold text-indigo-200">
              {trimmed.slice(2, -2)}
            </h4>
          );
        }

        return (
          <p key={bIdx} className="leading-relaxed text-slate-200">
            {renderInlineFormatted(block.text)}
          </p>
        );
      })}
    </div>
  );
}
