import { ExternalLink, Maximize2 } from 'lucide-react';
import { Fragment } from 'react';
import {
  KR_STOVE_BALANCE_URL,
  PATCH_NOTES_CAPS_VI,
  parseArticleBlocks,
} from '@/data/patchNotesData';
import type { PatchNotesArticle, PatchNotesBalanceData } from '@/data/patchNotesTypes';
import PatchNotesOverlaySvg from './PatchNotesOverlaySvg';

interface PatchNotesArticleCardProps {
  article: PatchNotesArticle;
  groupTitle: string;
  balanceData: PatchNotesBalanceData;
  onOpenImage: (imageIndex: number) => void;
}

function renderBoldText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-amber-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

function ImageGallery({
  indices,
  balanceData,
  onOpenImage,
}: {
  indices: number[];
  balanceData: PatchNotesBalanceData;
  onOpenImage: (imageIndex: number) => void;
}) {
  if (!indices || indices.length === 0) return null;

  return (
    <div
      className={`my-4 grid gap-3 ${
        indices.length === 1
          ? 'grid-cols-1'
          : indices.length === 2
            ? 'grid-cols-1 sm:grid-cols-2'
            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
      }`}
    >
      {indices.map((idx) => {
        const dims = balanceData.dims[idx] ?? [800, 450];
        const [w, h] = dims;
        const boxes = balanceData.ov[idx] ?? [];
        const bannerUrl = balanceData.banners[String(idx)];
        const src = bannerUrl || `/patch-notes/img-${idx}.webp`;
        const caption =
          PATCH_NOTES_CAPS_VI[idx] || balanceData.capsEn[idx] || `Ảnh minh họa #${idx}`;
        const hasEnLayer = boxes.length > 0 || Boolean(bannerUrl);

        return (
          <figure key={idx} className="m-0">
            <button
              type="button"
              onClick={() => onOpenImage(idx)}
              aria-label={`Phóng to: ${caption}`}
              className="group block w-full overflow-hidden rounded-xl border border-white/10 bg-[#0d111a]/90 text-left transition hover:border-emerald-400/50 hover:shadow-lg hover:shadow-emerald-950/40"
            >
              <div className="relative overflow-hidden bg-[#070a10]">
                <img
                  src={src}
                  width={w}
                  height={h}
                  loading="lazy"
                  alt={caption}
                  className="block h-auto w-full object-contain transition duration-200 group-hover:scale-[1.01]"
                />
                {boxes.length > 0 && <PatchNotesOverlaySvg dims={dims} boxes={boxes} />}
                <span className="pointer-events-none absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-black/65 text-slate-200 opacity-0 backdrop-blur-sm transition group-hover:opacity-100">
                  <Maximize2 className="h-3.5 w-3.5" />
                </span>
                {hasEnLayer && (
                  <span className="pointer-events-none absolute bottom-2 left-2 rounded-md border border-emerald-400/35 bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-emerald-200 backdrop-blur-sm">
                    EN Overlay
                  </span>
                )}
              </div>
              <figcaption className="flex items-center justify-between gap-2 px-3 py-2 text-[11px] text-slate-300">
                <span className="truncate">{caption}</span>
                <span className="shrink-0 text-[10px] text-emerald-300/80">Phóng to</span>
              </figcaption>
            </button>
          </figure>
        );
      })}
    </div>
  );
}

export default function PatchNotesArticleCard({
  article,
  groupTitle,
  balanceData,
  onOpenImage,
}: PatchNotesArticleCardProps) {
  const blocks = parseArticleBlocks(article.body);
  const placeSets = balanceData.places[String(article.id)] ?? [article.pics];
  const officialLinks = balanceData.eventLinks[String(article.id)] ?? [];

  return (
    <article
      id={`s${article.id}`}
      className="part2-card scroll-mt-24 rounded-2xl border-emerald-500/15 p-5 sm:p-6"
    >
      <header className="mb-4 border-b border-white/10 pb-3.5">
        <div className="mb-1.5 flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
            {groupTitle}
          </span>
          <span className="font-mono text-[10px] text-slate-500">#{article.id}</span>
        </div>
        <h2 className="text-xl font-bold leading-snug text-white sm:text-2xl">{article.title}</h2>
        {article.titleEn && article.titleEn !== article.title && (
          <p className="mt-0.5 text-xs text-slate-400">{article.titleEn}</p>
        )}
      </header>

      <div className="space-y-3 text-sm leading-relaxed text-slate-200/95">
        {blocks.map((block, bIdx) => {
          const galleryAfter = placeSets[bIdx] ?? [];

          if (block.type === 'paragraph') {
            return (
              <Fragment key={bIdx}>
                <p className="text-[14px] leading-relaxed text-slate-200 sm:text-[14.5px]">
                  {renderBoldText(block.text)}
                </p>
                {galleryAfter.length > 0 && (
                  <ImageGallery
                    indices={galleryAfter}
                    balanceData={balanceData}
                    onOpenImage={onOpenImage}
                  />
                )}
              </Fragment>
            );
          }

          return (
            <Fragment key={bIdx}>
              <div className="part2-scrollbar overflow-x-auto rounded-xl border border-white/10 bg-[#0d111a]/85">
                <table className="w-full min-w-[460px] border-collapse text-left text-xs sm:text-[13px]">
                  <thead>
                    <tr className="border-b border-emerald-500/25 bg-emerald-500/10 text-emerald-200">
                      {block.headers.map((header, hIdx) => (
                        <th
                          key={hIdx}
                          className="whitespace-nowrap px-3 py-2.5 font-semibold tracking-tight"
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {block.rows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className="transition hover:bg-emerald-500/[0.06]"
                      >
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`px-3 py-2 tabular-nums ${
                              cIdx === 0
                                ? 'font-medium text-white'
                                : 'text-slate-300'
                            }`}
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {galleryAfter.length > 0 && (
                <ImageGallery
                  indices={galleryAfter}
                  balanceData={balanceData}
                  onOpenImage={onOpenImage}
                />
              )}
            </Fragment>
          );
        })}

        {/* Any remaining image sets after the last block (mirrors source rendering) */}
        {placeSets.slice(blocks.length).flat().length > 0 && (
          <ImageGallery
            indices={placeSets.slice(blocks.length).flat()}
            balanceData={balanceData}
            onOpenImage={onOpenImage}
          />
        )}
      </div>

      {(officialLinks.length > 0 || article.id === 453) && (
        <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
          {officialLinks.map(([url, label]) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/20"
            >
              <span>{label}</span>
              <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          ))}
          {article.id === 453 && (
            <a
              href={KR_STOVE_BALANCE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/12 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20"
            >
              <span>Thông báo Class Balance gốc (Stove KR)</span>
              <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          )}
        </div>
      )}
    </article>
  );
}
