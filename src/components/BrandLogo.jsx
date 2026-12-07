import { useId } from 'react';

/**
 * Brand logo for LA General featuring the obsidian/violet LA. monogram
 * and optional two-tone "LA General" wordmark.
 */
export default function BrandLogo({ showText = true, iconClassName = 'h-8 w-8' }) {
  const uid = useId().replace(/:/g, '');
  const borderId = `${uid}-border`;
  const glowId = `${uid}-glow`;
  const sparkleId = `${uid}-sparkle`;

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className={`${iconClassName} shrink-0 drop-shadow-[0_0_10px_rgba(139,92,246,0.3)]`}
      >
        <defs>
          <linearGradient id={borderId} x1="4" y1="2" x2="60" y2="62" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#c4b5fd" />
            <stop offset="50%" stopColor="#8b5cf6" />
            <stop offset="100%" stopColor="#6d28d9" />
          </linearGradient>
          <radialGradient id={glowId} cx="0.22" cy="0.2" r="0.85">
            <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#09090b" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={sparkleId} x1="44" y1="42" x2="55" y2="53" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ddd6fe" />
            <stop offset="100%" stopColor="#8b5cf6" />
          </linearGradient>
        </defs>
        <rect x="2.5" y="2.5" width="59" height="59" rx="15" fill="#131318" />
        <rect x="2.5" y="2.5" width="59" height="59" rx="15" fill={`url(#${glowId})`} />
        <rect x="2.5" y="2.5" width="59" height="59" rx="15" stroke={`url(#${borderId})`} strokeWidth="3" />
        <path d="M10 19 H16 V38.5 H22.5 V44 H10 Z" fill="#ffffff" />
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M32 19 H38 L45.5 44 H39.3 L37.7 38.3 H32.3 L30.7 44 H24.5 Z M35 24.8 L32.9 33.3 H37.1 Z"
          fill="#ffffff"
        />
        <path
          d="M50 40.2 C50.9 44.3 52.2 45.6 56.3 46.5 C52.2 47.4 50.9 48.7 50 52.8 C49.1 48.7 47.8 47.4 43.7 46.5 C47.8 45.6 49.1 44.3 50 40.2 Z"
          fill={`url(#${sparkleId})`}
        />
      </svg>
      {showText && (
        <span className="text-base font-semibold tracking-tight text-white sm:text-lg">
          LA <span className="text-violet-400">General</span>
        </span>
      )}
    </span>
  );
}
