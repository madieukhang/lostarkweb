interface PatchNotesOverlaySvgProps {
  dims: [number, number];
  boxes: [number, number, number, number, string][];
}

const HIGHLIGHT_RE = /Slot|Stage|Ancient|Level|Grade|Phase/;

interface TextLayout {
  fontSize: number;
  lines: string[];
  lineHeight: number;
}

/**
 * Computes a readable single- or multi-line layout for an overlay label inside (bw, bh).
 * Avoids crushing multi-line tooltip descriptions onto one horizontally-squished line.
 */
function layoutOverlayText(text: string, bw: number, bh: number): TextLayout {
  const usableW = Math.max(8, bw - 3);
  const usableH = Math.max(8, bh - 2);
  const words = text.trim().split(/\s+/);

  // Measure helper (Arial average glyph width ~0.55 * fontSize)
  const measure = (s: string, fs: number) => s.length * fs * 0.55;

  // Single-word or short box: stay single line with adaptive font size
  const baseSingleFs = Math.min(18, Math.max(9.5, bh * 0.78));
  if (words.length <= 1 || bh < 22 || measure(text, baseSingleFs) <= usableW * 1.15) {
    // Shrink font gently if text slightly exceeds width before falling back to SVG textLength
    const idealFs = Math.min(baseSingleFs, (usableW / Math.max(1, text.length * 0.55)) * 1.18);
    const fs = Math.max(8.5, Math.min(baseSingleFs, idealFs));
    return { fontSize: fs, lines: [text], lineHeight: fs * 1.12 };
  }

  // Multi-line word-wrap for taller boxes (tooltips, multi-word callouts)
  const maxLines = Math.min(6, Math.max(2, Math.floor(usableH / 9.5)));
  for (let fs = Math.min(15, Math.max(10, bh * 0.42)); fs >= 7.5; fs -= 0.75) {
    const lineHeight = fs * 1.16;
    const allowedLines = Math.min(maxLines, Math.max(1, Math.floor(usableH / lineHeight)));
    const wrapped: string[] = [];
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (!current || measure(candidate, fs) <= usableW * 1.06) {
        current = candidate;
      } else {
        wrapped.push(current);
        current = word;
      }
    }
    if (current) wrapped.push(current);

    if (wrapped.length <= allowedLines) {
      return { fontSize: fs, lines: wrapped, lineHeight };
    }
  }

  // Fallback: fit into maxLines at compact 7.5px font
  const fs = 7.5;
  const lineHeight = fs * 1.14;
  const targetLines = Math.max(1, Math.min(maxLines, Math.floor(usableH / lineHeight)));
  const charsPerLine = Math.max(8, Math.ceil(text.length / targetLines));
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const cand = cur ? `${cur} ${w}` : w;
    if (cur && cand.length > charsPerLine && lines.length < targetLines - 1) {
      lines.push(cur);
      cur = w;
    } else {
      cur = cand;
    }
  }
  if (cur) lines.push(cur);
  return { fontSize: fs, lines, lineHeight };
}

/**
 * Renders translated English text labels overlaid on KR screenshots.
 * Matches the source coordinate space (`viewBox="0 0 w h"`).
 */
export default function PatchNotesOverlaySvg({ dims, boxes }: PatchNotesOverlaySvgProps) {
  if (!boxes || boxes.length === 0) return null;
  const [w, h] = dims;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      {boxes.map(([x, y, bw, bh, text], idx) => {
        const fill = HIGHLIGHT_RE.test(text) ? '#ffdc99' : '#f1f5fb';
        const { fontSize, lines, lineHeight } = layoutOverlayText(text, bw, bh);
        const totalTextH = lines.length * lineHeight;
        const startY = y + (bh - totalTextH) / 2 + fontSize * 0.86;
        const maxLineW = Math.max(4, bw - 3);

        return (
          <g key={idx}>
            <rect x={x} y={y} width={bw} height={bh} fill="#11151d" fillOpacity={0.94} rx={1.5} />
            {lines.map((line, lIdx) => {
              const estW = line.length * fontSize * 0.55;
              const needsFit = estW > maxLineW;
              return (
                <text
                  key={lIdx}
                  x={x + bw / 2}
                  y={startY + lIdx * lineHeight}
                  textAnchor="middle"
                  fill={fill}
                  fontSize={fontSize}
                  fontFamily="Arial, Helvetica, sans-serif"
                  textLength={needsFit ? maxLineW : undefined}
                  lengthAdjust={needsFit ? 'spacingAndGlyphs' : undefined}
                >
                  {line}
                </text>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
