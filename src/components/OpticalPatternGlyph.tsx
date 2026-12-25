import {GoboGlyphShape, PrismGlyphShape} from '../engine/goboPrismProfiles';

interface GoboPatternGlyphProps {
  shape: GoboGlyphShape;
  active?: boolean;
  sizeClass?: string;
}

/**
 * Illuminated circular projection preview showing the actual gobo drawing
 * a moving head casts on a stage surface.
 */
export function GoboPatternGlyph({
  shape,
  active = false,
  sizeClass = 'h-11 w-11',
}: GoboPatternGlyphProps) {
  const beam = active ? '#E0F2FE' : '#CBD5E1';
  const accent = active ? '#38BDF8' : '#64748B';
  const bg = active ? '#082F49' : '#05070B';
  const ringStroke = active ? '#38BDF8' : 'rgba(255,255,255,0.16)';

  return (
    <svg
      viewBox="0 0 40 40"
      className={`${sizeClass} shrink-0 drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]`}
      aria-hidden="true"
    >
      <circle cx="20" cy="20" r="18.5" fill={bg} stroke={ringStroke} strokeWidth="1.5" />

      {shape === 'open' && <circle cx="20" cy="20" r="12.5" fill={beam} opacity="0.92" />}

      {shape === 'dot_small' && (
        <circle cx="20" cy="20" r="5.2" fill={beam} />
      )}

      {shape === 'ring' && (
        <circle cx="20" cy="20" r="11" fill="none" stroke={beam} strokeWidth="3.2" />
      )}

      {shape === 'double_ring' && (
        <>
          <circle cx="20" cy="20" r="12.2" fill="none" stroke={beam} strokeWidth="2.1" />
          <circle cx="20" cy="20" r="6.4" fill="none" stroke={beam} strokeWidth="2.2" />
          <circle cx="20" cy="20" r="1.8" fill={beam} />
        </>
      )}

      {shape === 'dots_circle' && (
        <>
          {Array.from({length: 8}).map((_, i) => {
            const a = (i * Math.PI * 2) / 8;
            return (
              <circle
                key={i}
                cx={20 + Math.cos(a) * 10.2}
                cy={20 + Math.sin(a) * 10.2}
                r="2.4"
                fill={beam}
              />
            );
          })}
          <circle cx="20" cy="20" r="2.6" fill={beam} />
        </>
      )}

      {shape === 'quad_dots' && (
        <>
          <circle cx="13.5" cy="13.5" r="3.6" fill={beam} />
          <circle cx="26.5" cy="13.5" r="3.6" fill={beam} />
          <circle cx="13.5" cy="26.5" r="3.6" fill={beam} />
          <circle cx="26.5" cy="26.5" r="3.6" fill={beam} />
        </>
      )}

      {shape === 'star' && (
        <polygon
          points="20,6 23.8,14.4 33,15.4 26.1,21.7 28,30.9 20,26.1 12,30.9 13.9,21.7 7,15.4 16.2,14.4"
          fill={beam}
          strokeLinejoin="round"
        />
      )}

      {shape === 'flower' && (
        <>
          {Array.from({length: 6}).map((_, i) => {
            const a = (i * Math.PI * 2) / 6;
            return (
              <ellipse
                key={i}
                cx={20 + Math.cos(a) * 7.4}
                cy={20 + Math.sin(a) * 7.4}
                rx="4.6"
                ry="3"
                transform={`rotate(${(i * 60)} ${20 + Math.cos(a) * 7.4} ${20 + Math.sin(a) * 7.4})`}
                fill={beam}
              />
            );
          })}
          <circle cx="20" cy="20" r="3" fill={bg} />
          <circle cx="20" cy="20" r="1.4" fill={beam} />
        </>
      )}

      {shape === 'triangle' && (
        <>
          <polygon
            points="20,8 31.5,28 8.5,28"
            fill="none"
            stroke={beam}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <polygon
            points="20,14 25.5,24 14.5,24"
            fill={beam}
            opacity="0.7"
          />
        </>
      )}

      {shape === 'spiral' && (
        <path
          d="M20 20c0-2.1 2-3.1 3.6-1.8 2.2 1.8 1.5 5.4-1.3 6.8-4 2.1-8.8-.3-10.2-4.6C10.4 15.2 13.7 9.8 19.3 8.8c5.6-.9 10.7 2.5 11.7 7.8"
          fill="none"
          stroke={beam}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      )}

      {shape === 'turbine' && (
        <>
          {Array.from({length: 5}).map((_, i) => (
            <path
              key={i}
              d="M20 20 L25 9.5 C28 11 29.5 13.5 29 16.5 Z"
              fill={beam}
              transform={`rotate(${i * 72} 20 20)`}
            />
          ))}
          <circle cx="20" cy="20" r="3" fill={bg} />
        </>
      )}

      {shape === 'cross_break' && (
        <>
          <rect x="18" y="6.5" width="4" height="9" rx="1.5" fill={beam} />
          <rect x="18" y="24.5" width="4" height="9" rx="1.5" fill={beam} />
          <rect x="6.5" y="18" width="9" height="4" rx="1.5" fill={beam} />
          <rect x="24.5" y="18" width="9" height="4" rx="1.5" fill={beam} />
          <circle cx="20" cy="20" r="2.2" fill={beam} />
        </>
      )}

      {shape === 'wave_bars' && (
        <>
          <path d="M8.5 14 Q14 9 20 14 T31.5 14" fill="none" stroke={beam} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M8.5 20.5 Q14 15.5 20 20.5 T31.5 20.5" fill="none" stroke={beam} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M8.5 27 Q14 22 20 27 T31.5 27" fill="none" stroke={beam} strokeWidth="2.8" strokeLinecap="round" />
        </>
      )}

      {shape === 'sunburst' && (
        <>
          {Array.from({length: 10}).map((_, i) => {
            const a = (i * Math.PI * 2) / 10;
            return (
              <line
                key={i}
                x1={20 + Math.cos(a) * 5.2}
                y1={20 + Math.sin(a) * 5.2}
                x2={20 + Math.cos(a) * 13.5}
                y2={20 + Math.sin(a) * 13.5}
                stroke={beam}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            );
          })}
          <circle cx="20" cy="20" r="3.5" fill={beam} />
        </>
      )}

      {shape === 'grid' && (
        <>
          <line x1="12" y1="9" x2="12" y2="31" stroke={beam} strokeWidth="2" />
          <line x1="20" y1="7" x2="20" y2="33" stroke={beam} strokeWidth="2" />
          <line x1="28" y1="9" x2="28" y2="31" stroke={beam} strokeWidth="2" />
          <line x1="9" y1="12" x2="31" y2="12" stroke={beam} strokeWidth="2" />
          <line x1="7" y1="20" x2="33" y2="20" stroke={beam} strokeWidth="2" />
          <line x1="9" y1="28" x2="31" y2="28" stroke={beam} strokeWidth="2" />
        </>
      )}

      {(shape === 'spin_slow' || shape === 'spin_fast') && (
        <>
          <circle
            cx="20"
            cy="20"
            r="11.5"
            fill="none"
            stroke={beam}
            strokeWidth="2.2"
            strokeDasharray={shape === 'spin_fast' ? '4 2.5' : '6 4'}
          />
          <path
            d="M20 8.5 A11.5 11.5 0 0 1 31 17"
            fill="none"
            stroke={accent}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <polygon points="31.5,18.5 27.2,15.2 33.4,13.6" fill={accent} />
          <circle cx="20" cy="20" r="3.2" fill={beam} />
        </>
      )}
    </svg>
  );
}

interface PrismPatternGlyphProps {
  shape: PrismGlyphShape;
  active?: boolean;
  sizeClass?: string;
}

/**
 * Illuminated multi-beam projection preview showing the facet split and rotation
 * created by a moving head's prism.
 */
export function PrismPatternGlyph({
  shape,
  active = false,
  sizeClass = 'h-11 w-11',
}: PrismPatternGlyphProps) {
  const dot = active ? '#E0F2FE' : '#CBD5E1';
  const accent = active ? '#38BDF8' : '#64748B';
  const bg = active ? '#082F49' : '#05070B';
  const ringStroke = active ? '#38BDF8' : 'rgba(255,255,255,0.16)';

  const renderRingDots = (count: number, radius: number, r: number, phase = -Math.PI / 2) =>
    Array.from({length: count}).map((_, i) => {
      const a = phase + (i * Math.PI * 2) / count;
      return (
        <circle
          key={`${count}-${i}`}
          cx={20 + Math.cos(a) * radius}
          cy={20 + Math.sin(a) * radius}
          r={r}
          fill={dot}
        />
      );
    });

  return (
    <svg
      viewBox="0 0 40 40"
      className={`${sizeClass} shrink-0 drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]`}
      aria-hidden="true"
    >
      <circle cx="20" cy="20" r="18.5" fill={bg} stroke={ringStroke} strokeWidth="1.5" />

      {shape === 'off' && <circle cx="20" cy="20" r="5" fill={dot} opacity="0.85" />}

      {(shape === 'prism_3' || shape === 'prism_3_spin') && (
        <>
          {renderRingDots(3, 8.8, 3.6)}
          <polygon
            points="20,11.2 27.6,24.4 12.4,24.4"
            fill="none"
            stroke={accent}
            strokeWidth="1"
            opacity="0.55"
          />
          {shape === 'prism_3_spin' && (
            <>
              <path d="M12 7 A15 15 0 0 1 29 7.5" fill="none" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
              <polygon points="30.5,8.8 25.8,8 28.8,4.6" fill={accent} />
            </>
          )}
        </>
      )}

      {shape === 'prism_6' && (
        <>
          {renderRingDots(6, 9.6, 2.5)}
          <circle cx="20" cy="20" r="2.2" fill={accent} opacity="0.8" />
        </>
      )}

      {(shape === 'prism_6_12' || shape === 'prism_6_12_spin') && (
        <>
          {renderRingDots(12, 12.2, 1.55)}
          {renderRingDots(6, 6.2, 1.65, -Math.PI / 6)}
          <circle cx="20" cy="20" r="1.4" fill={dot} opacity="0.9" />
          {shape === 'prism_6_12_spin' && (
            <>
              <circle
                cx="20"
                cy="20"
                r="15.4"
                fill="none"
                stroke={accent}
                strokeWidth="1.3"
                strokeDasharray="4 4"
                opacity="0.85"
              />
              <polygon points="35.6,18.2 32.8,14.4 37.2,13.8" fill={accent} />
            </>
          )}
        </>
      )}

      {(shape === 'prism_8' || shape === 'prism_8_spin') && (
        <>
          {renderRingDots(8, 10.6, 2.2)}
          <circle cx="20" cy="20" r="2" fill={dot} opacity="0.7" />
          {shape === 'prism_8_spin' && (
            <>
              <circle
                cx="20"
                cy="20"
                r="14.5"
                fill="none"
                stroke={accent}
                strokeWidth="1.4"
                strokeDasharray="4 4"
                opacity="0.8"
              />
              <polygon points="34.5,18 31.8,14 36.2,13.5" fill={accent} />
            </>
          )}
        </>
      )}

      {shape === 'prism_16' && (
        <>
          {renderRingDots(10, 11.8, 1.8)}
          {renderRingDots(6, 6.4, 1.7, 0)}
          <circle cx="20" cy="20" r="1.5" fill={dot} />
        </>
      )}

      {shape === 'prism_rev' && (
        <>
          {renderRingDots(8, 10.4, 2.1)}
          <path d="M29 7 A15 15 0 0 0 11 7.5" fill="none" stroke={accent} strokeWidth="1.9" strokeLinecap="round" />
          <polygon points="9.5,8.8 14.2,8 11.2,4.6" fill={accent} />
          <path d="M11 33 A15 15 0 0 0 29 32.5" fill="none" stroke={accent} strokeWidth="1.9" strokeLinecap="round" />
          <polygon points="30.5,31.2 25.8,32 28.8,35.4" fill={accent} />
        </>
      )}
    </svg>
  );
}
