import {useId} from 'react';

interface LightVianaLogoProps {
  /** Size of the emblem icon in pixels */
  size?: number;
  /** Render icon only or icon + refined LightViana wordmark */
  variant?: 'mark' | 'lockup';
  /** Optional extra className on outer wrapper */
  className?: string;
}

export function LightVianaLogo({
  size = 28,
  variant = 'lockup',
  className = '',
}: LightVianaLogoProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `lv-bg-${uid}`;
  const rimId = `lv-rim-${uid}`;
  const beamCyanId = `lv-beam-c-${uid}`;
  const beamAmberId = `lv-beam-a-${uid}`;
  const corePrismId = `lv-prism-${uid}`;
  const strokeLId = `lv-l-${uid}`;
  const strokeVId = `lv-v-${uid}`;
  const glowId = `lv-glow-${uid}`;

  const mark = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0 drop-shadow-[0_2px_10px_rgba(0,180,255,0.28)]"
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#141C2E" />
          <stop offset="52%" stopColor="#0B101B" />
          <stop offset="100%" stopColor="#070A10" />
        </linearGradient>

        <linearGradient id={rimId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.65" />
          <stop offset="50%" stopColor="#94A3B8" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.52" />
        </linearGradient>

        <radialGradient id={glowId} cx="50%" cy="48%" r="48%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
          <stop offset="60%" stopColor="#0284C7" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#090C12" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={beamCyanId} x1="18" y1="12" x2="36" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.55" />
          <stop offset="65%" stopColor="#0EA5E9" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
        </linearGradient>

        <linearGradient id={beamAmberId} x1="46" y1="12" x2="28" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.48" />
          <stop offset="65%" stopColor="#F59E0B" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </linearGradient>

        <linearGradient id={corePrismId} x1="32" y1="22" x2="32" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.42" />
          <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#FBBF24" stopOpacity="0.06" />
        </linearGradient>

        <linearGradient id={strokeLId} x1="17" y1="17" x2="31" y2="45" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#7AD8FF" />
        </linearGradient>

        <linearGradient id={strokeVId} x1="27" y1="18" x2="48" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="52%" stopColor="#7AD8FF" />
          <stop offset="100%" stopColor="#FBBF24" />
        </linearGradient>
      </defs>

      {/* Architectural Obsidian Housing */}
      <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${bgId})`} />
      <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${glowId})`} />
      <rect
        x="2.75"
        y="2.75"
        width="58.5"
        height="58.5"
        rx="14.25"
        stroke={`url(#${rimId})`}
        strokeWidth="1.5"
      />

      {/* Optical Moving-Head Lens Ring */}
      <circle
        cx="32"
        cy="32"
        r="21.5"
        stroke="#94A3B8"
        strokeOpacity="0.14"
        strokeWidth="1"
        strokeDasharray="6 3.5"
      />

      {/* Crossed Volumetric DMX Stage Light Beams */}
      <polygon points="18,13 10,54 38,54" fill={`url(#${beamCyanId})`} />
      <polygon points="46,13 26,54 54,54" fill={`url(#${beamAmberId})`} />

      {/* Central Interference Prism */}
      <polygon points="32,23 40,36 32,48 24,36" fill={`url(#${corePrismId})`} />

      {/* Sculpted Geometric L */}
      <path
        d="M18.5 18.5 V44.5 H29.5"
        stroke={`url(#${strokeLId})`}
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Interlocking Dual-Tone Prism V */}
      <path
        d="M28.5 18.5 L37.5 44.5 L46.5 18.5"
        stroke={`url(#${strokeVId})`}
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Dual Stage Fixture Emitter Nodes */}
      <circle cx="18.5" cy="13" r="2.1" fill="#38BDF8" />
      <circle cx="18.5" cy="13" r="0.9" fill="#FFFFFF" />
      <circle cx="46.5" cy="13" r="2.1" fill="#FBBF24" />
      <circle cx="46.5" cy="13" r="0.9" fill="#FFFBEB" />

      {/* Precision Stage Horizon Hairline */}
      <line
        x1="15"
        y1="50.5"
        x2="49"
        y2="50.5"
        stroke={`url(#${rimId})`}
        strokeWidth="1.25"
        strokeLinecap="round"
      />
    </svg>
  );

  if (variant === 'mark') {
    return <span className={`inline-flex items-center justify-center ${className}`}>{mark}</span>;
  }

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap ${className}`}>
      {mark}
      <span className="font-display text-[17px] font-bold tracking-[-0.025em] leading-none sm:text-[18px]">
        <span className="text-slate-50">Light</span>
        <span className="bg-gradient-to-r from-[#7AD8FF] via-[#38BDF8] to-[#FBBF24] bg-clip-text text-transparent">
          Viana
        </span>
      </span>
    </span>
  );
}
