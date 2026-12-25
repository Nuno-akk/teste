import {StagePropKind} from '../types/stageProps';

interface StagePropGlyphProps {
  kind: StagePropKind;
  sizeClass?: string;
}

/**
 * Crisp illuminated SVG icon preview for every musician, instrument, and stage
 * gear prop inside the Stage Assembly menu.
 */
export function StagePropGlyph({kind, sizeClass = 'h-9 w-9'}: StagePropGlyphProps) {
  const stroke = '#93C5FD';
  const fill = '#1E293B';
  const metal = '#CBD5E1';
  const wood = '#B97E4D';
  const gold = '#FBBF24';

  return (
    <svg
      viewBox="0 0 40 40"
      className={`${sizeClass} shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]`}
      aria-hidden="true"
    >
      {kind === 'vocalist' && (
        <>
          <circle cx="17" cy="9" r="4" fill={fill} stroke={stroke} strokeWidth="1.6" />
          <path d="M11 26 L13 15 Q17 13 21 15 L23 26 Z" fill={fill} stroke={stroke} strokeWidth="1.5" />
          <line x1="14" y1="26" x2="13" y2="36" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" />
          <line x1="20" y1="26" x2="21" y2="36" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" />
          <line x1="28" y1="10" x2="28" y2="36" stroke={metal} strokeWidth="1.6" />
          <line x1="23" y1="36" x2="33" y2="36" stroke={metal} strokeWidth="1.6" />
          <line x1="28" y1="11" x2="21" y2="14" stroke={metal} strokeWidth="1.4" />
          <circle cx="20" cy="14" r="2" fill="#E0F2FE" />
        </>
      )}

      {(kind === 'guitarist' || kind === 'bassist') && (
        <>
          <circle cx="19" cy="8.5" r="3.8" fill={fill} stroke={stroke} strokeWidth="1.5" />
          <path d="M13 25 L15 14 Q19 12.5 23 14 L25 25 Z" fill={fill} stroke={stroke} strokeWidth="1.5" />
          <line x1="16" y1="25" x2="13" y2="36" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" />
          <line x1="22" y1="25" x2="25" y2="36" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" />
          <line x1="10" y1="23" x2="31" y2="12" stroke={wood} strokeWidth="2" />
          <ellipse
            cx="15"
            cy="21"
            rx="5.5"
            ry="3.6"
            transform="rotate(-28 15 21)"
            fill={kind === 'bassist' ? '#991B1B' : '#1D4ED8'}
            stroke="#E0F2FE"
            strokeWidth="1.2"
          />
        </>
      )}

      {kind === 'drummer' && (
        <>
          <circle cx="20" cy="8.5" r="3.5" fill={fill} stroke={stroke} strokeWidth="1.5" />
          <path d="M14 21 L16 13 Q20 12 24 13 L26 21 Z" fill={fill} stroke={stroke} strokeWidth="1.3" />
          <ellipse cx="8" cy="16" rx="5.5" ry="1.8" fill={gold} />
          <ellipse cx="32" cy="17" rx="6" ry="1.8" fill={gold} />
          <line x1="8" y1="16" x2="8" y2="35" stroke={metal} strokeWidth="1.2" />
          <line x1="32" y1="17" x2="32" y2="35" stroke={metal} strokeWidth="1.2" />
          <rect x="13" y="21" width="6" height="5" rx="1" fill="#1E293B" stroke={stroke} strokeWidth="1.1" />
          <rect x="21" y="21" width="6" height="5" rx="1" fill="#1E293B" stroke={stroke} strokeWidth="1.1" />
          <circle cx="20" cy="29.5" r="6.5" fill="#090D16" stroke={metal} strokeWidth="1.8" />
        </>
      )}

      {kind === 'keyboardist' && (
        <>
          <circle cx="20" cy="8.5" r="3.6" fill={fill} stroke={stroke} strokeWidth="1.5" />
          <path d="M14 21 L16 13.5 Q20 12 24 13.5 L26 21 Z" fill={fill} stroke={stroke} strokeWidth="1.4" />
          <line x1="11" y1="35" x2="29" y2="23" stroke={metal} strokeWidth="1.6" />
          <line x1="29" y1="35" x2="11" y2="23" stroke={metal} strokeWidth="1.6" />
          <rect x="6" y="20" width="28" height="5.2" rx="1.2" fill="#0F172A" stroke={stroke} strokeWidth="1.3" />
          <rect x="8.5" y="22.5" width="23" height="2" fill="#F8FAFC" />
        </>
      )}

      {kind === 'concertina_player' && (
        <>
          <circle cx="20" cy="8.5" r="3.8" fill={fill} stroke={stroke} strokeWidth="1.5" />
          <path d="M14 25 L15.5 14 Q20 12.5 24.5 14 L26 25 Z" fill={fill} stroke={stroke} strokeWidth="1.4" />
          <line x1="17" y1="25" x2="16" y2="36" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" />
          <line x1="23" y1="25" x2="24" y2="36" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" />
          <rect x="14.5" y="17.5" width="11" height="7" rx="1" fill="#DC2626" stroke="#FECACA" strokeWidth="1" />
          <line x1="18" y1="17.5" x2="18" y2="24.5" stroke="#FEE2E2" strokeWidth="0.9" />
          <line x1="20" y1="17.5" x2="20" y2="24.5" stroke="#FEE2E2" strokeWidth="0.9" />
          <line x1="22" y1="17.5" x2="22" y2="24.5" stroke="#FEE2E2" strokeWidth="0.9" />
          <rect x="11.5" y="16.5" width="3.5" height="9" rx="1" fill="#78350F" stroke={gold} strokeWidth="1" />
          <rect x="25" y="16.5" width="3.5" height="9" rx="1" fill="#78350F" stroke={gold} strokeWidth="1" />
        </>
      )}

      {(kind === 'guitar_electric' || kind === 'guitar_acoustic' || kind === 'bass') && (
        <>
          <line x1="20" y1="7" x2="20" y2="25" stroke={wood} strokeWidth="2.4" />
          <rect x="17.5" y="4" width="5" height="4.5" rx="1" fill={fill} stroke={stroke} strokeWidth="1" />
          <ellipse
            cx="20"
            cy="28"
            rx={kind === 'guitar_acoustic' ? '8' : '6.5'}
            ry={kind === 'bass' ? '8.5' : '7.5'}
            fill={
              kind === 'guitar_acoustic'
                ? wood
                : kind === 'bass'
                  ? '#991B1B'
                  : '#1D4ED8'
            }
            stroke="#E0F2FE"
            strokeWidth="1.4"
          />
          {kind === 'guitar_acoustic' ? (
            <circle cx="20" cy="26" r="2.4" fill="#090D16" stroke={gold} strokeWidth="0.9" />
          ) : (
            <>
              <rect x="17.5" y="25" width="5" height="1.8" fill="#F8FAFC" />
              <rect x="17.5" y="28.5" width="5" height="1.8" fill="#F8FAFC" />
            </>
          )}
        </>
      )}

      {kind === 'drums' && (
        <>
          <ellipse cx="8" cy="14" rx="5.5" ry="1.8" fill={gold} />
          <ellipse cx="32" cy="15" rx="6" ry="1.8" fill={gold} />
          <line x1="8" y1="14" x2="8" y2="34" stroke={metal} strokeWidth="1.3" />
          <line x1="32" y1="15" x2="32" y2="34" stroke={metal} strokeWidth="1.3" />
          <rect x="12" y="18" width="7" height="6" rx="1.2" fill="#1E293B" stroke={stroke} strokeWidth="1.2" />
          <rect x="21" y="18" width="7" height="6" rx="1.2" fill="#1E293B" stroke={stroke} strokeWidth="1.2" />
          <circle cx="20" cy="28" r="7.5" fill="#090D16" stroke={metal} strokeWidth="2" />
          <circle cx="22.5" cy="29.5" r="1.6" fill="#020408" />
        </>
      )}

      {kind === 'keyboard' && (
        <>
          <line x1="10" y1="34" x2="30" y2="21" stroke={metal} strokeWidth="1.8" />
          <line x1="30" y1="34" x2="10" y2="21" stroke={metal} strokeWidth="1.8" />
          <rect x="5" y="15" width="30" height="7" rx="1.5" fill="#0F172A" stroke={stroke} strokeWidth="1.5" />
          <rect x="8" y="18.2" width="24" height="2.6" fill="#F8FAFC" />
          <rect x="9" y="10" width="22" height="4.2" rx="1" fill="#1E293B" stroke={stroke} strokeWidth="1.1" />
        </>
      )}

      {kind === 'concertina' && (
        <>
          <rect x="11" y="13" width="18" height="14" rx="1.5" fill="#DC2626" stroke="#FECACA" strokeWidth="1.2" />
          {[14.5, 18, 21.5, 25].map((x) => (
            <line key={x} x1={x} y1="13" x2={x} y2="27" stroke="#FEE2E2" strokeWidth="1.2" />
          ))}
          <rect x="5" y="11" width="6.5" height="18" rx="2" fill="#78350F" stroke={gold} strokeWidth="1.4" />
          <rect x="28.5" y="11" width="6.5" height="18" rx="2" fill="#78350F" stroke={gold} strokeWidth="1.4" />
          <circle cx="8.2" cy="16" r="1.2" fill="#F8FAFC" />
          <circle cx="8.2" cy="20" r="1.2" fill="#F8FAFC" />
          <circle cx="8.2" cy="24" r="1.2" fill="#F8FAFC" />
          <circle cx="31.8" cy="16" r="1.2" fill="#F8FAFC" />
          <circle cx="31.8" cy="20" r="1.2" fill="#F8FAFC" />
          <circle cx="31.8" cy="24" r="1.2" fill="#F8FAFC" />
        </>
      )}

      {kind === 'mic_stand' && (
        <>
          <line x1="20" y1="9" x2="20" y2="30" stroke={metal} strokeWidth="2" />
          <line x1="20" y1="30" x2="12" y2="36" stroke={metal} strokeWidth="2" />
          <line x1="20" y1="30" x2="28" y2="36" stroke={metal} strokeWidth="2" />
          <line x1="12" y1="12" x2="27" y2="7" stroke={metal} strokeWidth="1.8" />
          <circle cx="28.5" cy="6.5" r="2.8" fill="#E0F2FE" stroke={stroke} strokeWidth="1.2" />
        </>
      )}

      {kind === 'mic_wireless' && (
        <g transform="rotate(-28 20 20)">
          <rect x="17" y="17" width="6" height="16" rx="2" fill={fill} stroke={stroke} strokeWidth="1.5" />
          <rect x="19" y="23" width="2" height="4" fill="#38BDF8" />
          <circle cx="20" cy="13" r="5" fill={metal} stroke={stroke} strokeWidth="1.4" />
        </g>
      )}

      {kind === 'guitar_stand' && (
        <>
          <line x1="12" y1="35" x2="20" y2="16" stroke={metal} strokeWidth="2.2" />
          <line x1="28" y1="35" x2="20" y2="16" stroke={metal} strokeWidth="2.2" />
          <line x1="15" y1="28" x2="25" y2="28" stroke={metal} strokeWidth="1.8" />
          <line x1="20" y1="16" x2="20" y2="10" stroke={metal} strokeWidth="2" />
          <path d="M16 9 Q20 13 24 9" fill="none" stroke={gold} strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}

      {kind === 'stage_monitor' && (
        <>
          <polygon points="6,31 34,31 29,17 11,17" fill="#0F172A" stroke={stroke} strokeWidth="1.6" />
          <circle cx="16" cy="24" r="4.2" fill="#1E293B" stroke={metal} strokeWidth="1" />
          <circle cx="25" cy="24" r="3" fill="#1E293B" stroke={metal} strokeWidth="1" />
        </>
      )}

      {kind === 'dj_booth' && (
        <>
          <circle cx="20" cy="11" r="3.6" fill={fill} stroke={stroke} strokeWidth="1.4" />
          <rect x="5" y="18" width="30" height="16" rx="2" fill="#0B1220" stroke={stroke} strokeWidth="1.6" />
          <rect x="8.5" y="21.5" width="23" height="9" rx="1" fill="rgba(56,189,248,0.22)" stroke="#38BDF8" strokeWidth="1" />
          <rect x="11" y="15" width="6" height="3" fill={metal} />
          <rect x="23" y="15" width="6" height="3" fill={metal} />
        </>
      )}

      {kind === 'pa_speaker' && (
        <>
          <line x1="20" y1="25" x2="12" y2="36" stroke={metal} strokeWidth="2" />
          <line x1="20" y1="25" x2="28" y2="36" stroke={metal} strokeWidth="2" />
          <line x1="20" y1="25" x2="20" y2="21" stroke={metal} strokeWidth="2.2" />
          <rect x="13" y="6" width="14" height="17" rx="2" fill="#0F172A" stroke={stroke} strokeWidth="1.6" />
          <circle cx="20" cy="17.5" r="4" fill="#1E293B" stroke={metal} strokeWidth="1" />
          <rect x="16" y="8.5" width="8" height="3.2" fill="#1E293B" />
        </>
      )}
    </svg>
  );
}
