import {useState} from 'react';
import {Aperture, Hexagon, SlidersHorizontal} from 'lucide-react';
import {MOVE_FX_CATALOG} from '../engine/dmxEngine';
import {useLanguage} from '../i18n/LanguageContext';
import {MoveFxPattern, MoveFxState} from '../types/dmx';
import {getConsoleSliderStyle, getFaderLevelColor} from '../utils/faderColor';
import {FloatingMoveFxAdjustWindow} from './FloatingMoveFxAdjustWindow';

interface MoveFxPanelProps {
  moveFx: MoveFxState;
  onChange: (next: MoveFxState) => void;
  onOpenOpticalPicker?: (mode: 'gobo' | 'prism') => void;
  activeOpticalMode?: 'gobo' | 'prism' | null;
  goboActive?: boolean;
  prismActive?: boolean;
  adjustFxOpen?: boolean;
  onToggleAdjustFx?: () => void;
  compact?: boolean;
}

function MovePatternGlyph({
  pattern,
  cx,
  cy,
  stroke,
}: {
  pattern: MoveFxPattern;
  cx: number;
  cy: number;
  stroke: string;
}) {
  return (
    <g transform={`translate(${cx - 13}, ${cy - 15})`} fill="none" stroke={stroke} strokeWidth="2">
      {pattern === 'circle' && (
        <>
          <circle cx="13" cy="13" r="8" />
          <circle cx="21" cy="13" r="1.8" fill={stroke} />
        </>
      )}
      {pattern === 'figure8' && (
        <path d="M4 13c0-4 4-6.5 9 0s9 4 9 0-4-6.5-9 0-9 4-9 0z" />
      )}
      {pattern === 'pan_sweep' && (
        <>
          <line x1="3" y1="13" x2="23" y2="13" strokeLinecap="round" />
          <polyline points="8,8.5 3,13 8,17.5" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="18,8.5 23,13 18,17.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {pattern === 'tilt_wave' && (
        <>
          <line x1="13" y1="3" x2="13" y2="23" strokeLinecap="round" />
          <polyline points="8.5,8 13,3 17.5,8" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="8.5,18 13,23 17.5,18" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {pattern === 'cross' && (
        <>
          <line x1="5" y1="5" x2="21" y2="21" strokeLinecap="round" />
          <line x1="21" y1="5" x2="5" y2="21" strokeLinecap="round" />
        </>
      )}
      {pattern === 'ballyhoo' && (
        <>
          <path d="M4 16c2.5-8.5 7-9 9-2s6.5 7 9-4" strokeLinecap="round" />
          <path d="M4 10c3 7 7.5 7.5 9.5 1s5.5-7 8.5 4.5" strokeLinecap="round" opacity="0.55" />
        </>
      )}
      {pattern === 'diamond' && (
        <polygon points="13,3.5 22.5,13 13,22.5 3.5,13" strokeLinejoin="round" />
      )}
      {pattern === 'snap_home' && (
        <>
          <circle cx="13" cy="13" r="2.6" fill={stroke} />
          <path d="M13 3v4.5M13 18.5V23M3 13h4.5M18.5 13H23" strokeLinecap="round" />
        </>
      )}
    </g>
  );
}

function buildAnnularWedgePath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number,
): string {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const x1 = cx + rOuter * Math.cos(toRad(startDeg));
  const y1 = cy + rOuter * Math.sin(toRad(startDeg));
  const x2 = cx + rOuter * Math.cos(toRad(endDeg));
  const y2 = cy + rOuter * Math.sin(toRad(endDeg));
  const x3 = cx + rInner * Math.cos(toRad(endDeg));
  const y3 = cy + rInner * Math.sin(toRad(endDeg));
  const x4 = cx + rInner * Math.cos(toRad(startDeg));
  const y4 = cy + rInner * Math.sin(toRad(startDeg));

  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 0 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export function MoveFxPanel({
  moveFx,
  onChange,
  onOpenOpticalPicker,
  activeOpticalMode = null,
  goboActive = false,
  prismActive = false,
  adjustFxOpen: controlledAdjustFxOpen,
  onToggleAdjustFx,
  compact = false,
}: MoveFxPanelProps) {
  const {language, t} = useLanguage();
  const isPt = language === 'pt-PT';
  const [internalAdjustFxOpen, setInternalAdjustFxOpen] = useState(false);
  const adjustFxOpen = controlledAdjustFxOpen ?? internalAdjustFxOpen;

  const handleToggleAdjustFx = () => {
    if (onToggleAdjustFx) {
      onToggleAdjustFx();
    } else {
      setInternalAdjustFxOpen((v) => !v);
    }
  };

  const cx = 140;
  const cy = 140;
  const rInner = 47;
  const rOuter = 132;
  const activeLabel = t.movePatterns[moveFx.pattern];

  const parameterSliders = (
    <div
      className={
        compact
          ? 'mt-1.5 space-y-1.5 border-t border-white/[0.08] pt-2'
          : 'mt-2 space-y-2 border-t border-white/[0.08] pt-2.5'
      }
    >
      <div>
        <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
          <label htmlFor="move-speed" className="font-medium text-slate-300">
            {t.sliderSpeed}
          </label>
          <span
            className="console-readout min-w-[2.9rem] shrink-0 text-right font-semibold"
            style={{
              color:
                moveFx.speed > 0
                  ? getFaderLevelColor(moveFx.speed, 0, 100, {accent: 'sky'}).rgb
                  : '#94A3B8',
            }}
          >
            {moveFx.speed}%
          </span>
        </div>
        <input
          id="move-speed"
          type="range"
          min={0}
          max={100}
          value={moveFx.speed}
          onChange={(e) => onChange({...moveFx, speed: Number(e.target.value)})}
          style={getConsoleSliderStyle(moveFx.speed, 0, 100, {accent: 'sky'})}
          className="console-slider w-full"
        />
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
          <label htmlFor="move-size" className="font-medium text-slate-300">
            {t.sliderSize}
          </label>
          <span
            className="console-readout min-w-[2.9rem] shrink-0 text-right font-semibold"
            style={{
              color:
                moveFx.size > 0
                  ? getFaderLevelColor(moveFx.size, 0, 100, {accent: 'sky'}).rgb
                  : '#94A3B8',
            }}
          >
            {moveFx.size}%
          </span>
        </div>
        <input
          id="move-size"
          type="range"
          min={0}
          max={100}
          value={moveFx.size}
          onChange={(e) => onChange({...moveFx, size: Number(e.target.value)})}
          style={getConsoleSliderStyle(moveFx.size, 0, 100, {accent: 'sky'})}
          className="console-slider w-full"
        />
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
          <label htmlFor="move-fan" className="font-medium text-slate-300">
            {t.sliderFan}
          </label>
          <span
            className="console-readout min-w-[3.25rem] shrink-0 text-right font-semibold"
            style={{color: getFaderLevelColor(moveFx.fan, -100, 100, {accent: 'sky'}).rgb}}
          >
            {moveFx.fan > 0 ? `+${moveFx.fan}` : moveFx.fan}%
          </span>
        </div>
        <input
          id="move-fan"
          type="range"
          min={-100}
          max={100}
          value={moveFx.fan}
          onChange={(e) => onChange({...moveFx, fan: Number(e.target.value)})}
          style={getConsoleSliderStyle(moveFx.fan, -100, 100, {accent: 'sky'})}
          className="console-slider w-full"
        />
      </div>
    </div>
  );

  return (
    <section
      aria-label={t.moveFxAriaLabel}
      className={`flex h-full flex-col justify-between rounded-xl border border-white/[0.08] bg-[#12151C] shadow-[0_8px_24px_rgba(0,0,0,0.4)] ${
        compact ? 'p-2.5' : 'p-3.5'
      }`}
    >
      <div>
        {/* Chassis Header */}
        <div className={compact ? 'mb-2 space-y-1.5' : 'mb-2.5 space-y-2'}>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display text-sm font-semibold leading-tight tracking-tight text-white">
                {t.moveFxTitle}
              </h2>
              <p className="truncate text-[11px] leading-snug text-slate-400">
                {t.moveFxSubtitle}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!onOpenOpticalPicker && (
                <button
                  type="button"
                  onClick={handleToggleAdjustFx}
                  aria-pressed={adjustFxOpen}
                  title={t.wheelParamsBtn}
                  className={`flex h-[30px] items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    adjustFxOpen
                      ? 'border-[#00B4FF]/60 bg-[#00B4FF]/15 text-[#7AD8FF]'
                      : 'border-white/[0.08] bg-[#1A1F29] text-slate-300 hover:border-white/20 hover:text-white'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">{t.wheelParamsBtn}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onChange({...moveFx, enabled: !moveFx.enabled})}
                className={`flex h-[30px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  moveFx.enabled
                    ? 'border-[#00B4FF] bg-[#00B4FF]/20 text-[#7AD8FF] shadow-[0_0_10px_rgba(0,180,255,0.2)]'
                    : 'border-white/[0.08] bg-[#1A1F29] text-slate-400 hover:text-white'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                    moveFx.enabled ? 'bg-[#00B4FF] shadow-[0_0_5px_#00B4FF]' : 'bg-slate-600'
                  }`}
                />
                <span>{moveFx.enabled ? t.statusActive : t.statusOff}</span>
              </button>
            </div>
          </div>

          {onOpenOpticalPicker && (
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-white/[0.08] bg-[#0A0C11] p-0.5">
              <button
                type="button"
                onClick={() => onOpenOpticalPicker('gobo')}
                aria-pressed={activeOpticalMode === 'gobo'}
                className={`flex h-[28px] items-center justify-center gap-1 rounded-md border px-1.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                  goboActive || activeOpticalMode === 'gobo'
                    ? 'border-sky-400/70 bg-sky-500/20 text-white'
                    : 'border-transparent text-slate-300 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <Aperture
                  className={`h-3 w-3 shrink-0 ${
                    goboActive || activeOpticalMode === 'gobo' ? 'text-sky-300' : 'text-[#00B4FF]'
                  }`}
                />
                <span className="truncate">Gobos</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenOpticalPicker('prism')}
                aria-pressed={activeOpticalMode === 'prism'}
                className={`flex h-[28px] items-center justify-center gap-1 rounded-md border px-1.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                  prismActive || activeOpticalMode === 'prism'
                    ? 'border-sky-400/70 bg-sky-500/20 text-white'
                    : 'border-transparent text-slate-300 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <Hexagon
                  className={`h-3 w-3 shrink-0 ${
                    prismActive || activeOpticalMode === 'prism' ? 'text-sky-300' : 'text-[#00B4FF]'
                  }`}
                />
                <span className="truncate">{isPt ? 'Prismas' : 'Prisms'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleAdjustFx}
                aria-pressed={adjustFxOpen}
                title={t.wheelParamsBtn}
                className={`flex h-[28px] items-center justify-center gap-1 rounded-md border px-1.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                  adjustFxOpen
                    ? 'border-[#00B4FF]/60 bg-[#00B4FF]/18 text-[#7AD8FF]'
                    : 'border-transparent text-slate-300 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3 shrink-0 text-[#00B4FF]" />
                <span className="truncate">{t.wheelParamsBtn}</span>
              </button>
            </div>
          )}
        </div>

        {/* Circular 8-Wedge Move FX Wheel */}
        <div
          className={
            compact
              ? 'mx-auto my-0.5 w-full max-w-[196px]'
              : 'mx-auto my-1 w-full max-w-[276px]'
          }
        >
            <svg
              viewBox="0 0 280 280"
              className="h-auto w-full select-none drop-shadow-[0_10px_24px_rgba(0,0,0,0.55)]"
              role="group"
              aria-label={t.moveFxTitle}
            >
              {/* Outer matte bezel ring */}
              <circle
                cx={cx}
                cy={cy}
                r={136}
                fill="#06070A"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="1.5"
              />

              {MOVE_FX_CATALOG.map((item, idx) => {
                const centerDeg = -90 + idx * 45;
                const startDeg = centerDeg - 21.2;
                const endDeg = centerDeg + 21.2;
                const isSelected = moveFx.pattern === item.id;
                const isLit = isSelected && moveFx.enabled;
                const rad = (centerDeg * Math.PI) / 180;
                const iconR = 92;
                const iconX = cx + iconR * Math.cos(rad);
                const iconY = cy + iconR * Math.sin(rad);
                const shortLabel = t.movePatterns[item.id];

                return (
                  <g
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    aria-label={shortLabel}
                    aria-pressed={isLit}
                    onClick={() => onChange({...moveFx, pattern: item.id, enabled: true})}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onChange({...moveFx, pattern: item.id, enabled: true});
                      }
                    }}
                    className="cursor-pointer outline-none group"
                  >
                    <path
                      d={buildAnnularWedgePath(cx, cy, rInner, rOuter, startDeg, endDeg)}
                      fill={
                        isLit
                          ? 'rgba(0, 180, 255, 0.24)'
                          : isSelected
                            ? 'rgba(56, 189, 248, 0.1)'
                            : '#1A1F29'
                      }
                      stroke={
                        isLit
                          ? '#00B4FF'
                          : isSelected
                            ? 'rgba(56, 189, 248, 0.45)'
                            : 'rgba(255,255,255,0.08)'
                      }
                      strokeWidth={isLit ? '2' : '1.2'}
                      className="transition-colors duration-150 group-hover:fill-[#222836]"
                    />
                    <MovePatternGlyph
                      pattern={item.id}
                      cx={iconX}
                      cy={iconY - 4}
                      stroke={isLit ? '#FFFFFF' : isSelected ? '#7AD8FF' : '#94A3B8'}
                    />
                    <text
                      x={iconX}
                      y={iconY + 18}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontWeight={isLit ? '700' : '600'}
                      fill={isLit ? '#FFFFFF' : '#CBD5E1'}
                      className="pointer-events-none select-none"
                    >
                      {shortLabel.length > 11 ? `${shortLabel.slice(0, 10)}.` : shortLabel}
                    </text>
                  </g>
                );
              })}

              {/* Center Interactive Core Hub */}
              <g
                role="button"
                tabIndex={0}
                aria-label={`${t.moveFxTitle}: ${activeLabel}`}
                onClick={() => onChange({...moveFx, enabled: !moveFx.enabled})}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onChange({...moveFx, enabled: !moveFx.enabled});
                  }
                }}
                className="cursor-pointer outline-none"
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={41}
                  fill={moveFx.enabled ? '#0A2233' : '#12151C'}
                  stroke={moveFx.enabled ? '#00B4FF' : 'rgba(255,255,255,0.16)'}
                  strokeWidth="2.5"
                />
                <text
                  x={cx}
                  y={cy - 9}
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="700"
                  fill={moveFx.enabled ? '#7AD8FF' : '#64748B'}
                  letterSpacing="0.06em"
                >
                  {moveFx.enabled ? 'MOVE ON' : 'MOVE OFF'}
                </text>
                <text
                  x={cx}
                  y={cy + 6}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="700"
                  fill="#FFFFFF"
                >
                  {activeLabel.length > 12 ? `${activeLabel.slice(0, 11)}.` : activeLabel}
                </text>
                <text
                  x={cx}
                  y={cy + 21}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="600"
                  fill="#94A3B8"
                >
                  {moveFx.speed}% · {moveFx.size}%
                </text>
              </g>
            </svg>
        </div>
      </div>

      {parameterSliders}

      {!onToggleAdjustFx && internalAdjustFxOpen && (
        <FloatingMoveFxAdjustWindow
          moveFx={moveFx}
          onChange={onChange}
          onClose={() => setInternalAdjustFxOpen(false)}
        />
      )}
    </section>
  );
}
