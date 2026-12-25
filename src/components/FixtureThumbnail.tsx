import {Fixture, FixtureType} from '../types/dmx';

export type FixtureIconKind =
  | 'moving_head'
  | 'led_par'
  | 'cls_bar'
  | 'wash_wall'
  | 'pixel_bar'
  | 'strobe'
  | 'blinder'
  | 'fogger'
  | 'laser'
  | 'scanner'
  | 'uv_bar'
  | 'generic';

export interface FixtureIconRule {
  kind: FixtureIconKind;
  types?: FixtureType[];
  keywords: RegExp;
  labelPt: string;
  labelEn: string;
}

/**
 * Extensible, automatic icon classification registry.
 * Any existing or future DMX fixture added to the library is automatically matched
 * by its explicit type, model, manufacturer, group, or name keywords.
 */
export const FIXTURE_ICON_RULES: FixtureIconRule[] = [
  {
    kind: 'fogger',
    types: ['fogger'],
    keywords: /\b(smoke|haze|hazer|fog|fogger|fumo|neblina|co2|jet)\b/i,
    labelPt: 'Máquina de Fumo / Haze',
    labelEn: 'Smoke / Haze Machine',
  },
  {
    kind: 'cls_bar',
    keywords: /\b(cls[\s_-]*4|kls|t[\s_-]*bar|compact[\s_-]*par[\s_-]*bar|4[\s_-]*par)\b/i,
    labelPt: 'Barra CLS-4 / Tripé',
    labelEn: 'CLS-4 / T-Bar',
  },
  {
    kind: 'laser',
    keywords: /\b(laser|ilda|rgb[\s_-]*laser|scan[\s_-]*laser)\b/i,
    labelPt: 'Laser DMX',
    labelEn: 'DMX Laser',
  },
  {
    kind: 'scanner',
    keywords: /\b(scanner|scan[\s_-]*mirror|mirror[\s_-]*head)\b/i,
    labelPt: 'Scanner DMX',
    labelEn: 'DMX Scanner',
  },
  {
    kind: 'uv_bar',
    keywords: /\b(uv[\s_-]*bar|black[\s_-]*light|ultraviolet|luz[\s_-]*negra)\b/i,
    labelPt: 'Barra UV / Luz Negra',
    labelEn: 'UV / Blacklight Bar',
  },
  {
    kind: 'strobe',
    keywords: /\b(strobe|estrobo|atomic|flash|xenon|blinder[\s_-]*strobe)\b/i,
    labelPt: 'Strobe / Flash',
    labelEn: 'Strobe / Flash',
  },
  {
    kind: 'blinder',
    types: ['blinder'],
    keywords: /\b(blinder|molefay|dwe|audience|4[\s_-]*lite|2[\s_-]*lite)\b/i,
    labelPt: 'Blinder',
    labelEn: 'Audience Blinder',
  },
  {
    kind: 'wash_wall',
    keywords: /\b(wash[\s_-]*wall|wall[\s_-]*wash|18x18|18[\s_-]*x[\s_-]*18|linear[\s_-]*wash)\b/i,
    labelPt: 'Wash Wall Bar',
    labelEn: 'Wash Wall Bar',
  },
  {
    kind: 'pixel_bar',
    types: ['pixel_bar'],
    keywords: /\b(pixel[\s_-]*bar|pixel|batten|strip|bar|barra|led[\s_-]*bar)\b/i,
    labelPt: 'Barra LED / Pixel',
    labelEn: 'LED / Pixel Bar',
  },
  {
    kind: 'moving_head',
    types: ['moving_head'],
    keywords: /\b(moving|robot|cabe[cç]a[\s_-]*m[oó]vel|mh[\s_-]*\d*|beam|spot|sharpy|hybrid|profile|intimidator|vizi|roto|fiaso)\b/i,
    labelPt: 'Robot / Moving Head',
    labelEn: 'Moving Head / Robot',
  },
  {
    kind: 'led_par',
    types: ['led_par'],
    keywords: /\b(par|flat[\s_-]*par|led[\s_-]*par|can|uplight|wash|foco|spot[\s_-]*led|cob)\b/i,
    labelPt: 'PAR LED / Wash',
    labelEn: 'LED PAR / Wash',
  },
];

export function resolveFixtureIconKind(
  input: {
    type?: FixtureType;
    model?: string;
    name?: string;
    group?: string;
    manufacturer?: string;
  },
): FixtureIconKind {
  const hint = `${input.manufacturer || ''} ${input.model || ''} ${input.name || ''}`.trim();

  // 1. Specific keyword check first (distinguishes CLS-4, Wash Wall, Laser, Scanner, UV, Strobe, etc.)
  for (const rule of FIXTURE_ICON_RULES) {
    if (rule.keywords.test(hint)) {
      return rule.kind;
    }
  }

  // 2. Canonical DMX fixture type fallback
  if (input.type) {
    const byType = FIXTURE_ICON_RULES.find((rule) => rule.types?.includes(input.type!));
    if (byType) return byType.kind;
  }

  // 3. Group hint fallback
  if (input.group === 'beam') return 'moving_head';
  if (input.group === 'smoke') return 'fogger';
  if (input.group === 'wash') return 'led_par';

  // 4. Universal fallback logo for any unknown future fixture
  return 'generic';
}

interface FixtureThumbnailProps {
  fixture?: Pick<Fixture, 'type' | 'group' | 'model' | 'name' | 'manufacturer'>;
  type?: FixtureType;
  model?: string;
  name?: string;
  manufacturer?: string;
  color?: string;
  active?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'h-[20px] w-[20px]',
  sm: 'h-7 w-7',
  md: 'h-9 w-9',
  lg: 'h-11 w-11',
};

export function FixtureThumbnail({
  fixture,
  type,
  model,
  name,
  manufacturer,
  color = '#38BDF8',
  active = true,
  size = 'sm',
  className = '',
}: FixtureThumbnailProps) {
  const kind = resolveFixtureIconKind({
    type: fixture?.type ?? type,
    model: fixture?.model ?? model,
    name: fixture?.name ?? name,
    group: fixture?.group,
    manufacturer: fixture?.manufacturer ?? manufacturer,
  });

  const glowColor = active ? color : '#475569';
  const lensOpacity = active ? 0.96 : 0.34;
  const effectiveGlow = kind === 'uv_bar' && active ? '#A855F7' : glowColor;

  return (
    <span
      data-fixture-icon={kind}
      className={`inline-flex shrink-0 items-center justify-center rounded-md border border-white/14 bg-[#070B13] p-[1.5px] shadow-inner ${SIZE_CLASSES[size]} ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" className="h-full w-full overflow-visible">
        {/* Moving Head / Robot — 3/4 silhouette inspired by real concert moving-head unit */}
        {kind === 'moving_head' && (
          <g>
            {/* Compact feet */}
            <rect x="6.5" y="28.3" width="3" height="1.6" rx="0.5" fill="#475569" />
            <rect x="22.5" y="28.3" width="3" height="1.6" rx="0.5" fill="#475569" />
            {/* Wide stepped rectangular base */}
            <rect
              x="4"
              y="21.8"
              width="24"
              height="6.8"
              rx="1.8"
              fill="#1E293B"
              stroke="#64748B"
              strokeWidth="1.1"
            />
            <rect x="6.5" y="20.4" width="19" height="2" rx="0.8" fill="#151D2C" stroke="#475569" strokeWidth="0.9" />
            {/* Front backlit DMX LCD screen */}
            <rect
              x="8.2"
              y="23.4"
              width="7.4"
              height="3.8"
              rx="0.7"
              fill="#0B192C"
              stroke={active ? '#7DD3FC' : '#475569'}
              strokeWidth="0.85"
            />
            <line
              x1="9.8"
              y1="25.3"
              x2="14"
              y2="25.3"
              stroke={active ? '#BAE6FD' : '#64748B'}
              strokeWidth="1.1"
              strokeLinecap="round"
            />
            {/* 4 mini keypad nav dots */}
            <circle cx="20.5" cy="24.2" r="0.75" fill={active ? '#38BDF8' : '#475569'} />
            <circle cx="20.5" cy="26.4" r="0.75" fill={active ? '#38BDF8' : '#475569'} />
            <circle cx="19.3" cy="25.3" r="0.75" fill={active ? '#38BDF8' : '#475569'} />
            <circle cx="21.7" cy="25.3" r="0.75" fill={active ? '#38BDF8' : '#475569'} />

            {/* Sculpted chunky U-yoke arms */}
            <path
              d="M6.4 21.2V10.6C6.4 8.8 7.6 7.8 9.2 7.8H10.5V17.4C10.5 18.6 11.4 19.2 12.6 19.2H19.4C20.6 19.2 21.5 18.6 21.5 17.4V7.8H22.8C24.4 7.8 25.6 8.8 25.6 10.6V21.2Z"
              fill="#1E293B"
              stroke="#64748B"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            {/* Rounded tilted optical head housing */}
            <path
              d="M8.8 6.8C8.8 4.4 11.2 2.8 15.6 2.8C20.1 2.8 22.8 4.8 22.8 8.4V13.4C22.8 16.4 20.4 18.4 16.6 18.4C12.2 18.4 8.8 15.8 8.8 11.6Z"
              fill="#0F172A"
              stroke="#94A3B8"
              strokeWidth="1.2"
            />
            {/* Deep recessed optical lens barrel angled slightly forward */}
            <ellipse
              cx="14.2"
              cy="9.2"
              rx="4.8"
              ry="4.5"
              fill="#050810"
              stroke="#64748B"
              strokeWidth="1.05"
            />
            <ellipse
              cx="14.2"
              cy="9.2"
              rx="3.7"
              ry="3.4"
              fill={effectiveGlow}
              opacity={lensOpacity}
            />
            {/* Convex lens hot core & specular arc */}
            <circle cx="13.5" cy="8.4" r="1.5" fill="#FFFFFF" opacity={active ? 0.68 : 0.16} />
            <circle cx="15.2" cy="10.4" r="0.8" fill="#FFFFFF" opacity={active ? 0.36 : 0.08} />
          </g>
        )}

        {/* Flat PAR LED / Wash Can */}
        {kind === 'led_par' && (
          <g>
            <path
              d="M3.8 18.5V12.2L6.6 10.6M28.2 18.5V12.2L25.4 10.6"
              fill="none"
              stroke="#64748B"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <circle cx="16" cy="16" r="10.6" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.25" />
            <circle cx="16" cy="16" r="8.2" fill="#070B13" stroke="#334155" strokeWidth="0.9" />
            <circle cx="16" cy="16" r="2.1" fill={effectiveGlow} opacity={lensOpacity} />
            <circle cx="16" cy="10.5" r="1.55" fill={effectiveGlow} opacity={lensOpacity} />
            <circle cx="16" cy="21.5" r="1.55" fill={effectiveGlow} opacity={lensOpacity} />
            <circle cx="11.2" cy="13.2" r="1.55" fill={effectiveGlow} opacity={lensOpacity} />
            <circle cx="20.8" cy="13.2" r="1.55" fill={effectiveGlow} opacity={lensOpacity} />
            <circle cx="11.2" cy="18.8" r="1.55" fill={effectiveGlow} opacity={lensOpacity} />
            <circle cx="20.8" cy="18.8" r="1.55" fill={effectiveGlow} opacity={lensOpacity} />
            <circle cx="16" cy="16" r="0.8" fill="#FFFFFF" opacity={active ? 0.7 : 0.16} />
          </g>
        )}

        {/* CLS-4 / KLS 4-PAR T-Bar on tripod */}
        {kind === 'cls_bar' && (
          <g>
            {/* Tripod pole & feet */}
            <path d="M16 14V25M16 21L10 28M16 21L22 28" stroke="#64748B" strokeWidth="1.6" strokeLinecap="round" />
            {/* Horizontal T-bar */}
            <rect x="2.5" y="10.5" width="27" height="3.8" rx="1.2" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.1" />
            {/* 4 mini PAR cans */}
            {[6.2, 12.7, 19.3, 25.8].map((cx) => (
              <g key={cx}>
                <circle cx={cx} cy="8.2" r="3" fill="#0F172A" stroke="#94A3B8" strokeWidth="1" />
                <circle cx={cx} cy="8.2" r="1.9" fill={effectiveGlow} opacity={lensOpacity} />
                <circle cx={cx - 0.5} cy="7.7" r="0.6" fill="#FFFFFF" opacity={active ? 0.6 : 0.15} />
              </g>
            ))}
          </g>
        )}

        {/* Wash Wall Bar (2 rows dense LED matrix) */}
        {kind === 'wash_wall' && (
          <g>
            <path d="M4.5 22.5V26M27.5 22.5V26" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
            <rect x="2" y="9.5" width="28" height="13" rx="2.2" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.2" />
            <rect x="3.8" y="11.2" width="24.4" height="9.6" rx="1.2" fill="#070B13" />
            {[6.2, 10.1, 14, 17.9, 21.8, 25.7].map((cx) => (
              <g key={cx}>
                <circle cx={cx} cy="13.9" r="1.5" fill={effectiveGlow} opacity={lensOpacity} />
                <circle cx={cx} cy="18.1" r="1.5" fill={effectiveGlow} opacity={lensOpacity} />
              </g>
            ))}
          </g>
        )}

        {/* Linear LED Pixel Bar */}
        {kind === 'pixel_bar' && (
          <g>
            <path d="M5.5 22V25.5M26.5 22V25.5" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
            <rect x="2.2" y="11" width="27.6" height="10.5" rx="2.2" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.2" />
            {[4.6, 8.8, 13, 17.2, 21.4, 25.6].map((px) => (
              <rect key={px} x={px} y="13.2" width="2.8" height="6.1" rx="0.9" fill={effectiveGlow} opacity={lensOpacity} />
            ))}
          </g>
        )}

        {/* Strobe / Atomic Flash */}
        {kind === 'strobe' && (
          <g>
            <rect x="3" y="8" width="26" height="16" rx="2.4" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.2" />
            <rect x="5" y="10" width="22" height="12" rx="1.4" fill="#070B13" />
            <rect
              x="6.4"
              y="14"
              width="19.2"
              height="4"
              rx="1.6"
              fill={active ? '#F8FAFC' : '#475569'}
              opacity={active ? 0.96 : 0.45}
            />
            <rect x="6.4" y="11.2" width="19.2" height="1.6" rx="0.7" fill={effectiveGlow} opacity={lensOpacity} />
            <rect x="6.4" y="19.2" width="19.2" height="1.6" rx="0.7" fill={effectiveGlow} opacity={lensOpacity} />
          </g>
        )}

        {/* 2x2 Audience Blinder */}
        {kind === 'blinder' && (
          <g>
            <rect x="4.2" y="4.2" width="23.6" height="23.6" rx="3" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.25" />
            {[
              [11, 11],
              [21, 11],
              [11, 21],
              [21, 21],
            ].map(([cx, cy], idx) => (
              <g key={idx}>
                <circle cx={cx} cy={cy} r="4.1" fill="#070B13" stroke="#475569" strokeWidth="0.9" />
                <circle cx={cx} cy={cy} r="3" fill={effectiveGlow} opacity={lensOpacity} />
                <circle cx={cx - 0.8} cy={cy - 0.8} r="1" fill="#FFFFFF" opacity={active ? 0.72 : 0.2} />
              </g>
            ))}
          </g>
        )}

        {/* Fogger / Smoke / Haze Machine */}
        {kind === 'fogger' && (
          <g>
            <path d="M8 12V8.2H17.2V12" fill="none" stroke="#94A3B8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="3.5" y="12" width="17" height="13.8" rx="2.2" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.2" />
            <circle cx="8" cy="18.8" r="1.4" fill={active ? '#34D399' : '#475569'} />
            <rect x="20.5" y="16.2" width="3.6" height="4.6" rx="0.8" fill="#64748B" />
            <circle cx="26.6" cy="18.4" r="2.2" fill={effectiveGlow} opacity={active ? 0.78 : 0.25} />
            <circle cx="28.9" cy="15.1" r="1.7" fill={effectiveGlow} opacity={active ? 0.55 : 0.16} />
            <circle cx="28.8" cy="21" r="1.6" fill={effectiveGlow} opacity={active ? 0.48 : 0.16} />
          </g>
        )}

        {/* Laser Projector (future-proof automatic detection) */}
        {kind === 'laser' && (
          <g>
            <rect x="3" y="11" width="14" height="12" rx="2" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.2" />
            <rect x="13.2" y="14.2" width="3.2" height="5.6" rx="0.8" fill="#070B13" stroke="#64748B" strokeWidth="0.9" />
            <path
              d="M16.5 17L29.5 9M16.5 17L30 14.5M16.5 17L30 19.5M16.5 17L29.5 25"
              stroke={effectiveGlow}
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity={lensOpacity}
            />
            <circle cx="15.5" cy="17" r="1.8" fill="#FFFFFF" opacity={active ? 0.9 : 0.2} />
          </g>
        )}

        {/* DMX Mirror Scanner (future-proof automatic detection) */}
        {kind === 'scanner' && (
          <g>
            <rect x="6" y="4.5" width="10.5" height="16" rx="2" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.2" />
            <circle cx="11.2" cy="16.5" r="2.6" fill={effectiveGlow} opacity={lensOpacity} />
            <path d="M11.2 20.5L15 24.5" stroke="#64748B" strokeWidth="1.8" strokeLinecap="round" />
            <path
              d="M10.5 27.2L22.5 20.2"
              stroke="#CBD5E1"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M16.5 23.7L28.5 13.5"
              stroke={effectiveGlow}
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity={active ? 0.72 : 0.2}
            />
          </g>
        )}

        {/* UV / Blacklight Bar (future-proof automatic detection) */}
        {kind === 'uv_bar' && (
          <g>
            <rect x="2.2" y="11" width="27.6" height="10" rx="2" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.2" />
            <rect x="5" y="14.2" width="22" height="3.6" rx="1.8" fill={effectiveGlow} opacity={lensOpacity} />
            <rect x="7" y="15.1" width="18" height="1.2" rx="0.6" fill="#FFFFFF" opacity={active ? 0.55 : 0.14} />
          </g>
        )}

        {/* Universal DMX Lamp Fallback (automatic logo for any unknown future fixture) */}
        {kind === 'generic' && (
          <g>
            <path d="M16 4V8" stroke="#64748B" strokeWidth="1.8" strokeLinecap="round" />
            <rect x="8.5" y="8" width="15" height="16" rx="4" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.2" />
            <circle cx="16" cy="15.5" r="4.8" fill="#070B13" stroke="#64748B" strokeWidth="1" />
            <circle cx="16" cy="15.5" r="3.4" fill={effectiveGlow} opacity={lensOpacity} />
            <circle cx="15" cy="14.4" r="1.2" fill="#FFFFFF" opacity={active ? 0.7 : 0.16} />
            <rect x="11" y="25.5" width="10" height="2.4" rx="1" fill="#475569" />
          </g>
        )}
      </svg>
    </span>
  );
}
