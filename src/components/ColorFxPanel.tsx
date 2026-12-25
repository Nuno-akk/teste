import {useRef, useState} from 'react';
import {Aperture, Hexagon} from 'lucide-react';
import {COLOR_FX_CATALOG} from '../engine/dmxEngine';
import {useLanguage} from '../i18n/LanguageContext';
import {ColorFxPattern, ColorFxState} from '../types/dmx';
import {getConsoleSliderStyle, getFaderLevelColor} from '../utils/faderColor';

interface ColorFxPanelProps {
  colorFx: ColorFxState;
  onChange: (next: ColorFxState) => void;
  onOpenOpticalPicker?: (mode: 'gobo' | 'prism') => void;
  activeOpticalMode?: 'gobo' | 'prism' | null;
  goboActive?: boolean;
  prismActive?: boolean;
  compact?: boolean;
}

const STATIC_COLOR_OVERRIDES = [
  {hex: '#FF1A1A', label: 'Red'},
  {hex: '#FF8C00', label: 'Amber'},
  {hex: '#FFE600', label: 'Yellow'},
  {hex: '#00E676', label: 'Green'},
  {hex: '#0088FF', label: 'Blue'},
  {hex: '#FFFFFF', label: 'White'},
];

function hsvToHex(hDeg: number, s: number, v = 1): string {
  const h = ((hDeg % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  const toHex = (n: number) =>
    Math.round(Math.max(0, Math.min(255, (n + m) * 255)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hexToHs(hex: string): {h: number; s: number} {
  const cleaned = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return {h: 200, s: 0.9};
  }
  const r = parseInt(cleaned.slice(0, 2), 16) / 255;
  const g = parseInt(cleaned.slice(2, 4), 16) / 255;
  const b = parseInt(cleaned.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const s = max === 0 ? 0 : d / max;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  return {h, s};
}

function splitWheelLabel(label: string): string[] {
  const trimmed = label.trim();
  if (trimmed.includes('/')) {
    const [left, ...rest] = trimmed.split('/');
    const right = rest.join('/').trim();
    const cleanLeft = left.trim();
    if (cleanLeft && right) {
      return cleanLeft.length + right.length <= 7
        ? [`${cleanLeft}/${right}`]
        : [`${cleanLeft} /`, right];
    }
  }
  const words = trimmed.split(/\s+/);
  if (words.length <= 1) return [trimmed];
  if (words.length === 2) return [words[0], words[1]];
  return [words[0], words.slice(1).join(' ')];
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

function getWedgeAccentHex(pattern: ColorFxPattern, colors: [string, string, string]): string {
  switch (pattern) {
    case 'rainbow':
      return '#EC4899';
    case 'dual_chase':
      return colors[0] || '#00B4FF';
    case 'pulse_fade':
      return colors[1] || '#A855F7';
    case 'ember':
      return '#F97316';
    case 'ocean':
      return '#06B6D4';
    case 'sparkle':
      return '#FACC15';
    case 'split':
      return colors[2] || '#10B981';
    case 'static_wash':
      return colors[0] || '#FFFFFF';
  }
}

export function ColorFxPanel({
  colorFx,
  onChange,
  onOpenOpticalPicker,
  activeOpticalMode = null,
  goboActive = false,
  prismActive = false,
  compact = false,
}: ColorFxPanelProps) {
  const {language, t} = useLanguage();
  const isPt = language === 'pt-PT';
  const [activeSlot, setActiveSlot] = useState<0 | 1 | 2>(0);
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const draggingWheelRef = useRef(false);
  const lastDynamicPatternRef = useRef<ColorFxPattern>(
    colorFx.pattern === 'static_wash' ? 'rainbow' : colorFx.pattern,
  );

  if (colorFx.pattern !== 'static_wash') {
    lastDynamicPatternRef.current = colorFx.pattern;
  }

  const updateColorSlot = (slot: 0 | 1 | 2, hex: string, keepStatic = false) => {
    const nextColors: [string, string, string] = [...colorFx.colors] as [
      string,
      string,
      string,
    ];
    nextColors[slot] = hex.toUpperCase();
    onChange({
      ...colorFx,
      colors: nextColors,
      enabled: true,
      ...(keepStatic ? {pattern: 'static_wash' as ColorFxPattern} : {}),
    });
  };

  const handleWheelPointer = (clientX: number, clientY: number) => {
    const el = wheelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const radius = rect.width / 2;
    const dist = Math.min(radius, Math.hypot(dx, dy));
    const sat = Math.max(0, Math.min(1, dist / (radius * 0.92)));
    const hue = ((Math.atan2(dy, dx) * 180) / Math.PI + 450) % 360;
    const pickedHex = hsvToHex(hue, sat, 1);
    updateColorSlot(activeSlot, pickedHex);
  };

  const handleToggleStaticColor = (hex: string) => {
    const isSameStatic =
      colorFx.enabled &&
      colorFx.pattern === 'static_wash' &&
      colorFx.colors[0].toUpperCase() === hex.toUpperCase();

    if (isSameStatic) {
      onChange({
        ...colorFx,
        pattern: lastDynamicPatternRef.current || 'rainbow',
        enabled: true,
      });
      return;
    }

    const nextColors: [string, string, string] = [
      hex.toUpperCase(),
      colorFx.colors[1],
      colorFx.colors[2],
    ];
    onChange({
      ...colorFx,
      pattern: 'static_wash',
      colors: nextColors,
      enabled: true,
    });
  };

  const slotLabel = (slot: 0 | 1 | 2) =>
    slot === 0 ? t.slotPrimary : slot === 1 ? t.slotSecondary : t.slotAccent;

  const cx = 140;
  const cy = 140;
  const rInner = 42;
  const rOuter = 134;
  const activeLabel = t.colorPatterns[colorFx.pattern];
  const activeHubLines = splitWheelLabel(activeLabel);

  const colorParameterSliders = (
    <div
      className={
        compact
          ? 'mt-1.5 space-y-1.5 border-t border-white/[0.08] pt-2'
          : 'mt-2.5 space-y-2 border-t border-white/[0.08] pt-2.5'
      }
    >
      <div>
        <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
          <label htmlFor="color-speed" className="font-medium text-slate-300">
            {t.sliderSpeed}
          </label>
          <span
            className="console-readout min-w-[2.9rem] shrink-0 text-right font-semibold"
            style={{
              color:
                colorFx.speed > 0
                  ? getFaderLevelColor(colorFx.speed, 0, 100, {accent: 'amber'}).rgb
                  : '#94A3B8',
            }}
          >
            {colorFx.speed}%
          </span>
        </div>
        <input
          id="color-speed"
          type="range"
          min={0}
          max={100}
          value={colorFx.speed}
          onChange={(e) => onChange({...colorFx, speed: Number(e.target.value)})}
          style={getConsoleSliderStyle(colorFx.speed, 0, 100, {accent: 'amber'})}
          className="console-slider w-full"
        />
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
          <label htmlFor="color-fade" className="font-medium text-slate-300">
            {t.sliderFadeSmooth}
          </label>
          <span
            className="console-readout min-w-[2.9rem] shrink-0 text-right font-semibold"
            style={{
              color:
                colorFx.fade > 0
                  ? getFaderLevelColor(colorFx.fade, 0, 100, {accent: 'amber'}).rgb
                  : '#94A3B8',
            }}
          >
            {colorFx.fade}%
          </span>
        </div>
        <input
          id="color-fade"
          type="range"
          min={0}
          max={100}
          value={colorFx.fade}
          onChange={(e) => onChange({...colorFx, fade: Number(e.target.value)})}
          style={getConsoleSliderStyle(colorFx.fade, 0, 100, {accent: 'amber'})}
          className="console-slider w-full"
        />
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
          <label htmlFor="color-shift" className="font-medium text-slate-300">
            {t.sliderPhaseShift}
          </label>
          <span
            className="console-readout min-w-[2.9rem] shrink-0 text-right font-semibold"
            style={{
              color:
                colorFx.shift > 0
                  ? getFaderLevelColor(colorFx.shift, 0, 100, {accent: 'amber'}).rgb
                  : '#94A3B8',
            }}
          >
            {colorFx.shift}%
          </span>
        </div>
        <input
          id="color-shift"
          type="range"
          min={0}
          max={100}
          value={colorFx.shift}
          onChange={(e) => onChange({...colorFx, shift: Number(e.target.value)})}
          style={getConsoleSliderStyle(colorFx.shift, 0, 100, {accent: 'amber'})}
          className="console-slider w-full"
        />
      </div>
    </div>
  );

  return (
    <section
      aria-label={t.colorFxAriaLabel}
      className={`flex h-full flex-col justify-between rounded-xl border border-white/[0.08] bg-[#12151C] shadow-[0_8px_24px_rgba(0,0,0,0.4)] ${
        compact ? 'p-2.5' : 'p-3.5'
      }`}
    >
      <div>
        {/* Header */}
        <div className={compact ? 'mb-2 space-y-1.5' : 'mb-2.5 space-y-2'}>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display text-sm font-semibold leading-tight tracking-tight text-white">
                {t.colorFxTitle}
              </h2>
              <p className="truncate text-[11px] leading-snug text-slate-400">
                {t.colorFxSubtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onChange({...colorFx, enabled: !colorFx.enabled})}
              className={`flex h-[30px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                colorFx.enabled
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200 shadow-[0_0_10px_rgba(245,158,11,0.2)]'
                  : 'border-white/[0.08] bg-[#1A1F29] text-slate-400 hover:text-white'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                  colorFx.enabled ? 'bg-amber-400 shadow-[0_0_5px_#F59E0B]' : 'bg-slate-600'
                }`}
              />
              <span>{colorFx.enabled ? t.statusActive : t.statusOff}</span>
            </button>
          </div>

          {onOpenOpticalPicker && (
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/[0.08] bg-[#0A0C11] p-0.5">
              <button
                type="button"
                onClick={() => onOpenOpticalPicker('gobo')}
                aria-pressed={activeOpticalMode === 'gobo'}
                className={`flex h-[28px] items-center justify-center gap-1.5 rounded-md border px-2 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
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
                className={`flex h-[28px] items-center justify-center gap-1.5 rounded-md border px-2 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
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
            </div>
          )}
        </div>

        {/* Top: Circular 8-Wedge Color FX Wheel */}
        <div
          className={
            compact
              ? 'mx-auto my-0.5 w-full max-w-[176px]'
              : 'mx-auto my-1 w-full max-w-[236px]'
          }
        >
          <svg
            viewBox="0 0 280 280"
            className="h-auto w-full select-none drop-shadow-[0_10px_22px_rgba(0,0,0,0.55)]"
            role="group"
            aria-label={t.colorFxTitle}
          >
            <circle
              cx={cx}
              cy={cy}
              r={136}
              fill="#06070A"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="1.5"
            />

            {COLOR_FX_CATALOG.map((item, idx) => {
              const centerDeg = -90 + idx * 45;
              const startDeg = centerDeg - 21.2;
              const endDeg = centerDeg + 21.2;
              const isSelected = colorFx.pattern === item.id;
              const isLit = isSelected && colorFx.enabled;
              const accentHex = getWedgeAccentHex(item.id, colorFx.colors);
              const rad = (centerDeg * Math.PI) / 180;
              const textR = 84;
              const textX = cx + textR * Math.cos(rad);
              const textY = cy + textR * Math.sin(rad);
              const swatchR = 121;
              const swatchX = cx + swatchR * Math.cos(rad);
              const swatchY = cy + swatchR * Math.sin(rad);
              const shortLabel = t.colorPatterns[item.id];
              const labelLines = splitWheelLabel(shortLabel);
              const isTwoLines = labelLines.length > 1;

              return (
                <g
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  aria-label={shortLabel}
                  aria-pressed={isLit}
                  onClick={() => onChange({...colorFx, pattern: item.id, enabled: true})}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onChange({...colorFx, pattern: item.id, enabled: true});
                    }
                  }}
                  className="cursor-pointer outline-none group"
                >
                  <path
                    d={buildAnnularWedgePath(cx, cy, rInner, rOuter, startDeg, endDeg)}
                    fill={
                      isLit
                        ? 'rgba(245, 158, 11, 0.22)'
                        : isSelected
                          ? 'rgba(245, 158, 11, 0.1)'
                          : '#1A1F29'
                    }
                    stroke={
                      isLit
                        ? '#F59E0B'
                        : isSelected
                          ? 'rgba(245, 158, 11, 0.45)'
                          : 'rgba(255,255,255,0.08)'
                    }
                    strokeWidth={isLit ? '2' : '1.2'}
                    className="transition-colors duration-150 group-hover:fill-[#222836]"
                  />

                  {/* Color indicator dot near outer rim */}
                  <circle
                    cx={swatchX}
                    cy={swatchY}
                    r="5.5"
                    fill={item.id === 'rainbow' ? '#EC4899' : accentHex}
                    stroke="rgba(255,255,255,0.6)"
                    strokeWidth="1.2"
                  />

                  <text
                    x={textX}
                    y={isTwoLines ? textY - 4.5 : textY}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={shortLabel.length > 12 ? '7.8' : '8.8'}
                    fontWeight={isLit ? '700' : '600'}
                    fill={isLit ? '#FFFFFF' : '#CBD5E1'}
                    className="pointer-events-none select-none"
                  >
                    {labelLines.map((line, lineIdx) => (
                      <tspan
                        key={lineIdx}
                        x={textX}
                        dy={lineIdx === 0 ? 0 : 10}
                      >
                        {line}
                      </tspan>
                    ))}
                  </text>
                </g>
              );
            })}

            {/* Center Hub */}
            <g
              role="button"
              tabIndex={0}
              aria-label={`${t.colorFxTitle}: ${activeLabel}`}
              onClick={() => onChange({...colorFx, enabled: !colorFx.enabled})}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onChange({...colorFx, enabled: !colorFx.enabled});
                }
              }}
              className="cursor-pointer outline-none"
            >
              <circle
                cx={cx}
                cy={cy}
                r={38}
                fill={colorFx.enabled ? '#291B07' : '#12151C'}
                stroke={colorFx.enabled ? '#F59E0B' : 'rgba(255,255,255,0.16)'}
                strokeWidth="2.5"
              />
              <text
                x={cx}
                y={cy - 15}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="7.6"
                fontWeight="700"
                fill={colorFx.enabled ? '#FCD34D' : '#64748B'}
                letterSpacing="0.06em"
              >
                {colorFx.enabled ? 'COLOR ON' : 'COLOR OFF'}
              </text>
              <text
                x={cx}
                y={activeHubLines.length > 1 ? cy - 2.5 : cy + 1.5}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={activeHubLines.length > 1 ? '8.6' : '9.6'}
                fontWeight="700"
                fill="#FFFFFF"
              >
                {activeHubLines.map((line, lineIdx) => (
                  <tspan key={lineIdx} x={cx} dy={lineIdx === 0 ? 0 : 9.5}>
                    {line}
                  </tspan>
                ))}
              </text>
              <text
                x={cx}
                y={cy + 20}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="8"
                fontWeight="600"
                fill="#94A3B8"
              >
                {colorFx.speed}% · {colorFx.fade}%
              </text>
            </g>
          </svg>
        </div>

        {/* Bottom-Right RGB Color Wheel + Static Color Override Pads */}
        <div
          className={`grid grid-cols-1 items-center rounded-lg border border-white/[0.08] bg-[#0A0B0E] ${
            compact
              ? 'mt-1.5 gap-2 p-2 sm:grid-cols-[88px_1fr]'
              : 'mt-2 gap-2.5 p-2.5 sm:grid-cols-[114px_1fr]'
          }`}
        >
          {/* Interactive RGB Spectrum Wheel */}
          <div className="flex flex-col items-center">
            <div
              ref={wheelRef}
              data-no-drag="true"
              onPointerDown={(e) => {
                e.stopPropagation();
                draggingWheelRef.current = true;
                (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                handleWheelPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (draggingWheelRef.current) {
                  handleWheelPointer(e.clientX, e.clientY);
                }
              }}
              onPointerUp={() => {
                draggingWheelRef.current = false;
              }}
              role="application"
              aria-label={t.colorWheelTitle}
              className={`relative shrink-0 cursor-crosshair touch-none rounded-full border-2 border-white/20 shadow-[0_6px_18px_rgba(0,0,0,0.6)] ${
                compact ? 'h-[92px] w-[92px]' : 'h-[112px] w-[112px]'
              }`}
              style={{
                background:
                  'radial-gradient(circle, #ffffff 0%, rgba(255,255,255,0) 70%), conic-gradient(from 0deg, #ff0000 0deg, #ffff00 60deg, #00ff00 120deg, #00ffff 180deg, #0000ff 240deg, #ff00ff 300deg, #ff0000 360deg)',
              }}
            >
              {([0, 1, 2] as const).map((slot) => {
                const {h, s} = hexToHs(colorFx.colors[slot]);
                const rad = ((h - 90) * Math.PI) / 180;
                const rPct = Math.min(46, s * 45);
                const leftPct = 50 + rPct * Math.cos(rad);
                const topPct = 50 + rPct * Math.sin(rad);
                const isActivePin = activeSlot === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setActiveSlot(slot);
                    }}
                    aria-label={t.selectColorSlotAria(slotLabel(slot))}
                    className={`absolute flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-[10.5px] font-bold shadow-md transition-transform ${
                      isActivePin
                        ? 'z-10 scale-115 border-white ring-2 ring-[#00B4FF]'
                        : 'border-white/80 opacity-90 hover:scale-105'
                    }`}
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      backgroundColor: colorFx.colors[slot],
                      color: '#000000',
                      textShadow: '0 0 3px #ffffff',
                    }}
                  >
                    {slot + 1}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right side: 3 Palette Slots + 6 Static Color Override Buttons */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-[11px] font-medium text-slate-300 whitespace-nowrap">{t.livePalette}</span>
              <div className="flex items-center gap-1">
                {([0, 1, 2] as const).map((slot) => {
                  const isEditing = activeSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setActiveSlot(slot)}
                      title={t.selectColorSlotAria(slotLabel(slot))}
                      aria-label={t.selectColorSlotAria(slotLabel(slot))}
                      className={`flex h-6 w-7 items-center justify-center rounded border text-[10px] font-bold transition-transform active:scale-95 ${
                        isEditing ? 'border-white ring-2 ring-[#00B4FF]' : 'border-white/25'
                      }`}
                      style={{
                        backgroundColor: colorFx.colors[slot],
                        color: '#0F172A',
                        textShadow: '0 0 3px rgba(255,255,255,0.8)',
                      }}
                    >
                      {slot + 1}
                    </button>
                  );
                })}
                <input
                  type="color"
                  aria-label={t.customColor}
                  value={colorFx.colors[activeSlot]}
                  onChange={(e) => updateColorSlot(activeSlot, e.target.value)}
                  className="h-6 w-6 cursor-pointer rounded border border-white/20 bg-transparent p-0"
                />
              </div>
            </div>

            <div>
              <div className="mb-1 text-[10px] font-medium text-slate-400">
                {t.staticColorsLabel}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {STATIC_COLOR_OVERRIDES.map((swatch) => {
                  const isStaticActive =
                    colorFx.enabled &&
                    colorFx.pattern === 'static_wash' &&
                    colorFx.colors[0].toUpperCase() === swatch.hex.toUpperCase();
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      onClick={() => handleToggleStaticColor(swatch.hex)}
                      aria-label={t.setColorAria(swatch.hex)}
                      aria-pressed={isStaticActive}
                      className={`min-h-[34px] rounded-md border shadow-[inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-2px_0_rgba(0,0,0,0.3)] transition-all active:scale-95 ${
                        isStaticActive
                          ? 'border-white ring-2 ring-[#00B4FF] scale-[1.03]'
                          : 'border-white/20 hover:border-white/60'
                      }`}
                      style={{
                        backgroundColor: swatch.hex,
                        boxShadow: isStaticActive ? `0 0 12px ${swatch.hex}66` : undefined,
                      }}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {colorParameterSliders}
    </section>
  );
}
