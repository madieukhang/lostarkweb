import { useId } from 'react';

/**
 * Brand logo for LA General featuring the refined LA ligature + 4-point Ark star
 * squircle mark. Defaults to the compact navbar variant (icon + "General"),
 * matching the Nano Banana 3 brand suite while avoiding redundant "LA" text.
 */
export default function BrandLogo({
  variant = 'navbar',
  showText = true,
  iconClassName = 'h-8 w-8',
}) {
  const uid = useId().replace(/:/g, '');
  const borderId = `${uid}-border`;
  const bottomGlowId = `${uid}-bottom-glow`;
  const topSheenId = `${uid}-top-sheen`;
  const laGradId = `${uid}-la`;
  const starGradId = `${uid}-star`;

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className={`${iconClassName} shrink-0 drop-shadow-[0_0_12px_rgba(139,92,246,0.34)]`}
      >
        <defs>
          <linearGradient id={borderId} x1="6" y1="3" x2="58" y2="61" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ddd6fe" />
            <stop offset="45%" stopColor="#a78bfa" />
            <stop offset="100%" stopColor="#6d28d9" />
          </linearGradient>
          <radialGradient id={bottomGlowId} cx="0.52" cy="0.9" r="0.72">
            <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.5" />
            <stop offset="55%" stopColor="#4c1d95" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#100e17" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={topSheenId} cx="0.18" cy="0.16" r="0.55">
            <stop offset="0%" stopColor="#c4b5fd" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#100e17" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={laGradId} x1="32" y1="16.5" x2="32" y2="47.5" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="42%" stopColor="#f3e8ff" />
            <stop offset="78%" stopColor="#c4b5fd" />
            <stop offset="100%" stopColor="#8b5cf6" />
          </linearGradient>
          <linearGradient id={starGradId} x1="39.5" y1="34" x2="39.5" y2="47.8" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="55%" stopColor="#ddd6fe" />
            <stop offset="100%" stopColor="#a78bfa" />
          </linearGradient>
        </defs>
        <rect x="2.5" y="2.5" width="59" height="59" rx="14.5" fill="#100e17" />
        <rect x="2.5" y="2.5" width="59" height="59" rx="14.5" fill={`url(#${bottomGlowId})`} />
        <rect x="2.5" y="2.5" width="59" height="59" rx="14.5" fill={`url(#${topSheenId})`} />
        <rect x="2.5" y="2.5" width="59" height="59" rx="14.5" stroke={`url(#${borderId})`} strokeWidth="2.8" />
        <path d="M11 16.5 H16.8 V41.8 H28.4 L26.5 47.5 H11 Z" fill={`url(#${laGradId})`} />
        <path
          d="M36.5 16.5 H42.5 L53.5 47.5 H47.3 L39.5 24.4 L34.7 39.4 H28.7 Z"
          fill={`url(#${laGradId})`}
        />
        <path
          d="M39.5 34.4 C40.4 39.0 41.4 40.1 45.2 41.2 C41.4 42.3 40.4 43.4 39.5 47.8 C38.6 43.4 37.6 42.3 33.8 41.2 C37.6 40.1 38.6 39.0 39.5 34.4 Z"
          fill={`url(#${starGradId})`}
        />
      </svg>
      {showText && (
        <span className="text-base font-semibold tracking-tight sm:text-lg">
          {variant === 'full' && <span className="text-white">LA </span>}
          <span className="text-violet-400">General</span>
        </span>
      )}
    </span>
  );
}
