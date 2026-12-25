import {useCallback, useRef, useState} from 'react';
import {useLanguage} from '../i18n/LanguageContext';
import {type FaderAccent, getFaderLevelColor} from '../utils/faderColor';

export type {FaderAccent};

interface ConsoleFaderProps {
  label: string;
  sublabel?: string;
  value: number;
  min?: number;
  max?: number;
  defaultValue?: number;
  unit?: string;
  accent?: FaderAccent;
  faderColor?: string;
  heightClass?: string;
  trackHeightPx?: number;
  widthClass?: string;
  compact?: boolean;
  muted?: boolean;
  isOverridden?: boolean;
  colorDot?: string;
  icon?: React.ReactNode;
  onChange: (next: number) => void;
  onReset?: () => void;
  footer?: React.ReactNode;
}

const SCALE_TICKS = [100, 75, 50, 25, 0] as const;

export function ConsoleFader({
  label,
  sublabel,
  value,
  min = 0,
  max = 100,
  defaultValue,
  unit = '%',
  accent = 'sky',
  faderColor,
  heightClass = 'h-44',
  trackHeightPx,
  widthClass = 'w-[80px]',
  compact = false,
  muted = false,
  isOverridden = false,
  colorDot,
  icon,
  onChange,
  onReset,
  footer,
}: ConsoleFaderProps) {
  const {t} = useLanguage();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  const clampedVal = Math.max(min, Math.min(max, value));
  const levelColor = getFaderLevelColor(clampedVal, min, max, {
    label,
    accent,
    color: faderColor,
  });
  const pct = levelColor.pct;
  const activeRatio = muted ? 0 : levelColor.ratio;

  const updateFromClientY = useCallback(
    (clientY: number) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const pad = compact ? 11 : 14; // half fader cap height margin
      const usable = Math.max(1, rect.height - pad * 2);
      const yFromBottom = rect.bottom - pad - clientY;
      const norm = Math.max(0, Math.min(1, yFromBottom / usable));
      const next = Math.round(min + norm * (max - min));
      onChange(next);
    },
    [compact, max, min, onChange],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = max > 100 ? 5 : 2;
    const bigStep = max > 100 ? 25 : 10;
    let next: number | null = null;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') next = clampedVal + step;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') next = clampedVal - step;
    else if (e.key === 'PageUp') next = clampedVal + bigStep;
    else if (e.key === 'PageDown') next = clampedVal - bigStep;
    else if (e.key === 'Home') next = min;
    else if (e.key === 'End') next = max;

    if (next !== null) {
      e.preventDefault();
      onChange(Math.max(min, Math.min(max, next)));
    }
  };

  const cardBorderColor = muted
    ? 'rgba(100, 116, 139, 0.25)'
    : isDragging
      ? levelColor.rgba(0.85)
      : isOverridden
        ? levelColor.rgba(0.68)
        : activeRatio > 0.01
          ? levelColor.rgba(0.24 + activeRatio * 0.34)
          : 'rgba(255, 255, 255, 0.08)';

  const cardBackground =
    !muted && activeRatio > 0.01
      ? `linear-gradient(180deg, ${levelColor.rgba(0.08 + activeRatio * 0.12)} 0%, var(--stage-panel) 62%, var(--stage-base) 100%)`
      : undefined;

  return (
    <div
      className={`console-fader-strip flex shrink-0 flex-col items-center rounded-lg border transition-[border-color,box-shadow] duration-150 ${
        compact ? 'px-1 py-1.5' : 'px-1.5 py-2.5'
      } ${widthClass}`}
      style={{
        borderColor: cardBorderColor,
        backgroundColor: isOverridden ? 'var(--stage-card)' : 'var(--stage-panel)',
        backgroundImage: cardBackground,
        boxShadow: isDragging
          ? `0 0 18px ${levelColor.rgba(0.26)}, inset 0 1px 0 var(--hw-bevel-top, rgba(255,255,255,0.08))`
          : undefined,
      }}
    >
      {/* Top Digital Value Readout */}
      <div
        className={`console-fader-readout flex w-full min-w-0 items-center justify-between overflow-hidden rounded border border-white/[0.08] bg-[#06070A] ${
          compact ? 'mb-1.5 gap-0.5 px-1 py-0.5' : 'mb-2 gap-0.5 px-1 py-1'
        }`}
      >
        {colorDot ? (
          <span
            className={`${compact ? 'h-1.5 w-1.5' : 'h-2 w-2'} shrink-0 rounded-sm border border-white/25`}
            style={{
              backgroundColor: colorDot,
              boxShadow: !muted && activeRatio > 0.05 ? `0 0 6px ${colorDot}` : undefined,
            }}
            aria-hidden="true"
          />
        ) : (
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
              muted
                ? 'bg-rose-500/60'
                : activeRatio > 0.02
                  ? ''
                  : 'bg-slate-700'
            }`}
            style={
              !muted && activeRatio > 0.02
                ? {backgroundColor: levelColor.rgb, boxShadow: `0 0 6px ${levelColor.rgb}`}
                : undefined
            }
            aria-hidden="true"
          />
        )}
        <span
          className={`min-w-0 font-mono-tabular font-bold leading-none tracking-tighter whitespace-nowrap transition-colors ${
            compact ? 'text-[9.5px]' : 'text-[10px]'
          } ${muted ? 'text-slate-500 line-through' : ''}`}
          style={
            muted
              ? undefined
              : {
                  color: activeRatio > 0.01 ? levelColor.rgb : '#94A3B8',
                }
          }
        >
          {clampedVal}
          {unit}
        </span>
      </div>

      {/* Physical Recessed Vertical Fader Channel */}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={clampedVal}
        onKeyDown={handleKeyDown}
        onDoubleClick={() => {
          if (onReset) onReset();
          else if (typeof defaultValue === 'number') onChange(defaultValue);
        }}
        onPointerDown={(e) => {
          draggingRef.current = true;
          setIsDragging(true);
          (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
          updateFromClientY(e.clientY);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) {
            updateFromClientY(e.clientY);
          }
        }}
        onPointerUp={() => {
          draggingRef.current = false;
          setIsDragging(false);
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
          setIsDragging(false);
        }}
        style={trackHeightPx ? {height: `${trackHeightPx}px`} : undefined}
        className={`console-fader-well relative flex ${trackHeightPx ? '' : heightClass} ${
          compact ? 'w-10' : 'w-12'
        } cursor-ns-resize touch-none select-none items-center justify-center rounded-md border border-white/[0.08] bg-[#06070A] shadow-[inset_0_2px_8px_rgba(0,0,0,0.92)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4FF]`}
        title={t.faderTooltip}
      >
        {/* Calibrated 0% / 25% / 50% / 75% / 100% Scale Tick Marks */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute flex flex-col justify-between ${
            compact ? 'inset-y-2.5 left-1 right-1' : 'inset-y-3 left-1.5 right-1.5'
          }`}
        >
          {SCALE_TICKS.map((tickPct) => {
            const isMajor = tickPct === 0 || tickPct === 50 || tickPct === 100;
            const isLit = !muted && pct >= tickPct - 1 && activeRatio > 0.01;
            return (
              <div key={tickPct} className="flex w-full items-center justify-between">
                <span
                  className={`h-px transition-colors ${
                    isMajor ? 'w-2' : 'w-1'
                  } ${
                    isLit
                      ? 'bg-slate-300'
                      : isMajor
                        ? 'bg-slate-500/75'
                        : 'bg-slate-700/60'
                  }`}
                />
                {!compact && isMajor && (
                  <span className="pointer-events-none select-none font-mono-tabular text-[9px] leading-none text-slate-500">
                    {tickPct}
                  </span>
                )}
                <span
                  className={`h-px transition-colors ${
                    isMajor ? 'w-2' : 'w-1'
                  } ${
                    isLit
                      ? 'bg-slate-300'
                      : isMajor
                        ? 'bg-slate-500/75'
                        : 'bg-slate-700/60'
                  }`}
                />
              </div>
            );
          })}
        </div>

        {/* Center Mechanical Slot Groove with Luminous Fill */}
        <div
          aria-hidden="true"
          className={`console-fader-slot pointer-events-none relative overflow-hidden rounded-full bg-[#020305] ring-1 ring-white/[0.08] shadow-[inset_0_1px_4px_rgba(0,0,0,1)] ${
            compact ? 'h-[calc(100%-22px)] w-2' : 'h-[calc(100%-28px)] w-2.5'
          }`}
        >
          <div
            className="absolute bottom-0 left-0 right-0 rounded-full transition-[background,box-shadow] duration-75"
            style={{
              height: `${pct}%`,
              background: muted
                ? 'rgba(100, 116, 139, 0.35)'
                : `linear-gradient(to top, ${levelColor.rgba(0.55)}, ${levelColor.rgb})`,
              boxShadow:
                !muted && activeRatio > 0.02
                  ? `0 0 12px ${levelColor.rgba(0.78)}`
                  : 'none',
            }}
          />
        </div>

        {/* Sculpted Hardware Fader Cap with Tactile Grip Grooves */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute ${
            compact ? 'inset-y-2.5 left-0.5 right-0.5' : 'inset-y-3 left-0.5 right-0.5'
          }`}
        >
          <div
            className={`console-fader-cap absolute left-0 right-0 flex -translate-y-1/2 flex-col items-center justify-center gap-[2.5px] rounded-[4px] border transition-[border-color,box-shadow,transform] duration-75 ${
              compact ? 'h-[22px]' : 'h-[26px]'
            } ${isDragging ? 'scale-[1.04]' : ''}`}
            style={{
              top: `${100 - pct}%`,
              borderColor: muted
                ? 'rgb(71, 85, 105)'
                : isDragging
                  ? '#FFFFFF'
                  : activeRatio > 0.01
                    ? levelColor.rgba(0.88)
                    : 'rgba(148, 163, 184, 0.42)',
              boxShadow: isDragging
                ? `0 4px 12px rgba(0,0,0,0.9), 0 0 14px ${levelColor.rgba(0.65)}`
                : undefined,
            }}
          >
            {/* Top tactile ridge */}
            <span
              className={`h-px rounded-full bg-black/70 ${
                compact ? 'w-5' : 'w-7'
              }`}
            />
            {/* Illuminated center pointer hairline */}
            <span
              className={`h-[2px] rounded-full transition-[background-color,box-shadow] duration-75 ${
                compact ? 'w-6' : 'w-8'
              }`}
              style={{
                backgroundColor: muted
                  ? 'rgb(100, 116, 139)'
                  : activeRatio > 0.01
                    ? levelColor.rgb
                    : '#CBD5E1',
                boxShadow:
                  !muted && activeRatio > 0.01
                    ? `0 0 8px ${levelColor.rgba(0.95)}`
                    : 'none',
              }}
            />
            {/* Bottom tactile ridge */}
            <span
              className={`h-px rounded-full bg-black/70 ${
                compact ? 'w-5' : 'w-7'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Optional Fixture Thumbnail Icon */}
      {icon && (
        <div className={`${compact ? 'mt-1' : 'mt-1.5'} flex w-full items-center justify-center`}>
          {icon}
        </div>
      )}

      {/* Label & Sublabel */}
      <div className={`${icon ? 'mt-0.5' : compact ? 'mt-1' : 'mt-2'} w-full min-w-0 text-center`}>
        <div
          className={`truncate font-semibold text-slate-100 ${
            compact ? 'console-fader-label' : 'text-[11px]'
          }`}
          title={label}
        >
          {label}
        </div>
        {sublabel && (
          <div
            className={`truncate font-mono-tabular whitespace-nowrap text-slate-400 ${
              compact ? 'text-[10.5px] leading-tight' : 'text-[11px]'
            }`}
            title={sublabel}
          >
            {sublabel}
          </div>
        )}
      </div>

      {/* Optional Footer Hardware LED Controls (Mute / Flash / Release) */}
      {footer && <div className={`${compact ? 'mt-1.5' : 'mt-2'} w-full`}>{footer}</div>}
    </div>
  );
}
