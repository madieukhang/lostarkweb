interface PatchNotesOverlaySvgProps {
  dims: [number, number];
  boxes: [number, number, number, number, string][];
}

const HIGHLIGHT_RE = /Slot|Stage|Ancient|Level|Grade|Phase/;

/**
 * Renders the translated English text labels overlaid on KR patch note screenshots.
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
        const fontSize = Math.min(19, Math.max(10, bh * 0.86));
        const estimatedWidth = text.length * fontSize * 0.56;
        const needsFit = estimatedWidth > bw - 1;
        const fill = HIGHLIGHT_RE.test(text) ? '#ffdc99' : '#f1f5fb';

        return (
          <g key={idx}>
            <rect x={x} y={y} width={bw} height={bh} fill="#11151d" rx={1} />
            <text
              x={x + bw / 2}
              y={y + bh / 2 + 0.34 * fontSize}
              textAnchor="middle"
              fill={fill}
              fontSize={fontSize}
              fontFamily="Arial, Helvetica, sans-serif"
              textLength={needsFit ? Math.max(1, bw - 1) : undefined}
              lengthAdjust={needsFit ? 'spacingAndGlyphs' : undefined}
            >
              {text}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
