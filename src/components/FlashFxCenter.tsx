import {type PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  CloudFog,
  EyeOff,
  Flame,
  Pause,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import {useLanguage} from '../i18n/LanguageContext';
import {AudioSourceMode, BeamFxState, Fixture, FlashFxState, MoveFxState} from '../types/dmx';
import {getConsoleSliderStyle, getFaderLevelColor} from '../utils/faderColor';
import {OpticalWheelPicker} from './OpticalWheelPicker';

interface FlashFxCenterProps {
  moveFx: MoveFxState;
  onChangeMoveFx: (next: MoveFxState) => void;
  flashFx: FlashFxState;
  onChangeFlashFx: (next: FlashFxState) => void;
  beamFx: BeamFxState;
  onChangeBeamFx: (next: BeamFxState) => void;
  bpm: number;
  onTapBpm: () => void;
  onChangeBpm: (bpm: number) => void;
  masterDimmer: number;
  onChangeMasterDimmer: (val: number) => void;
  audioMode: AudioSourceMode;
  onChangeAudioMode: (mode: AudioSourceMode) => void;
  fixtures?: Fixture[];
  rawDmxOverrides?: Record<number, number>;
  onSetRawDmxOverride?: (channel1Based: number, value: number | null) => void;
}

type MomentaryKey = 'smoke' | 'blinder' | 'strobe' | 'wow';

const OPTICAL_PICKER_POS_KEY = 'lightviana_optical_picker_pos_v1';

interface PickerPosition {
  x: number;
  y: number;
}

function loadSavedPickerPosition(): PickerPosition | null {
  try {
    const raw = window.localStorage.getItem(OPTICAL_PICKER_POS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PickerPosition>;
    if (
      typeof parsed.x === 'number' &&
      Number.isFinite(parsed.x) &&
      typeof parsed.y === 'number' &&
      Number.isFinite(parsed.y)
    ) {
      return {x: parsed.x, y: parsed.y};
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function savePickerPosition(pos: PickerPosition | null) {
  try {
    if (!pos) {
      window.localStorage.removeItem(OPTICAL_PICKER_POS_KEY);
    } else {
      window.localStorage.setItem(OPTICAL_PICKER_POS_KEY, JSON.stringify(pos));
    }
  } catch {
    // Ignore storage write errors
  }
}

export function FlashFxCenter({
  moveFx,
  onChangeMoveFx,
  flashFx,
  onChangeFlashFx,
  beamFx,
  onChangeBeamFx,
  bpm,
  onTapBpm,
  onChangeBpm,
  masterDimmer,
  onChangeMasterDimmer,
  audioMode,
  onChangeAudioMode,
  fixtures = [],
  rawDmxOverrides = {},
  onSetRawDmxOverride,
}: FlashFxCenterProps) {
  const {language, t} = useLanguage();
  const isPt = language === 'pt-PT';
  const [latchFlash, setLatchFlash] = useState(false);
  const [opticalPickerMode, setOpticalPickerMode] = useState<'gobo' | 'prism' | null>(null);
  const [pickerPos, setPickerPos] = useState<PickerPosition | null>(() =>
    typeof window !== 'undefined' ? loadSavedPickerPosition() : null,
  );
  const [isDraggingPicker, setIsDraggingPicker] = useState(false);
  const [dragLatchedKeys, setDragLatchedKeys] = useState<Partial<Record<MomentaryKey, boolean>>>({});
  const padRef = useRef<HTMLDivElement | null>(null);
  const pickerCardRef = useRef<HTMLDivElement | null>(null);
  const pickerDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const draggingRef = useRef(false);
  const flashDownRectRef = useRef<{key: MomentaryKey; rect: DOMRect; draggedOut: boolean} | null>(
    null,
  );

  const clampPickerPosition = useCallback((x: number, y: number): PickerPosition => {
    const margin = 8;
    const rect = pickerCardRef.current?.getBoundingClientRect();
    const width = rect?.width && rect.width > 0 ? rect.width : Math.min(window.innerWidth * 0.94, 672);
    const height = rect?.height && rect.height > 0 ? rect.height : Math.min(window.innerHeight - 16, 480);
    const maxX = Math.max(margin, window.innerWidth - width - margin);
    const maxY = Math.max(margin, window.innerHeight - height - margin);
    return {
      x: Math.round(Math.max(margin, Math.min(maxX, x))),
      y: Math.round(Math.max(margin, Math.min(maxY, y))),
    };
  }, []);

  const getCenteredPickerPosition = useCallback((): PickerPosition => {
    const rect = pickerCardRef.current?.getBoundingClientRect();
    const width = rect?.width && rect.width > 0 ? rect.width : Math.min(window.innerWidth * 0.94, 672);
    const height = rect?.height && rect.height > 0 ? rect.height : Math.min(window.innerHeight - 16, 480);
    return clampPickerPosition(
      (window.innerWidth - width) / 2,
      (window.innerHeight - height) / 2,
    );
  }, [clampPickerPosition]);

  useEffect(() => {
    if (!opticalPickerMode) return;
    const rafId = window.requestAnimationFrame(() => {
      setPickerPos((prev) =>
        prev ? clampPickerPosition(prev.x, prev.y) : getCenteredPickerPosition(),
      );
    });
    const handleResize = () => {
      setPickerPos((prev) =>
        prev ? clampPickerPosition(prev.x, prev.y) : getCenteredPickerPosition(),
      );
    };
    window.addEventListener('resize', handleResize);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [opticalPickerMode, clampPickerPosition, getCenteredPickerPosition]);

  const handlePickerPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          'button, input, select, textarea, a, label, [role="button"], [role="slider"]',
        )
      ) {
        return;
      }
      const rect = e.currentTarget.getBoundingClientRect();
      if (e.clientX > rect.left + e.currentTarget.clientWidth) return;

      const origin = pickerPos ?? getCenteredPickerPosition();
      pickerDragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        originX: origin.x,
        originY: origin.y,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsDraggingPicker(true);
    },
    [pickerPos, getCenteredPickerPosition],
  );

  const handlePickerPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = pickerDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      const next = clampPickerPosition(
        drag.originX + (e.clientX - drag.startX),
        drag.originY + (e.clientY - drag.startY),
      );
      setPickerPos(next);
    },
    [clampPickerPosition],
  );

  const endPickerDrag = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = pickerDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    pickerDragRef.current = null;
    setIsDraggingPicker(false);
    setPickerPos((current) => {
      if (current) savePickerPosition(current);
      return current;
    });
  }, []);

  const handleResetPickerPosition = useCallback(() => {
    savePickerPosition(null);
    setPickerPos(getCenteredPickerPosition());
  }, [getCenteredPickerPosition]);

  const resolvedPickerPos =
    opticalPickerMode && typeof window !== 'undefined'
      ? pickerPos ?? getCenteredPickerPosition()
      : {x: 16, y: 16};

  const updateXyFromPointer = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const xPct = Math.round(
      Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)),
    );
    const yPct = Math.round(
      Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100)),
    );
    onChangeMoveFx({...moveFx, centerPan: xPct, centerTilt: yPct});
  };

  const handleMomentaryDown = (
    key: MomentaryKey,
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    const isCurrentlyOn = Boolean(flashFx[key]);
    if (latchFlash || dragLatchedKeys[key]) {
      setDragLatchedKeys((prev) => ({...prev, [key]: false}));
      onChangeFlashFx({...flashFx, [key]: !isCurrentlyOn});
      flashDownRectRef.current = null;
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    flashDownRectRef.current = {key, rect, draggedOut: false};
    onChangeFlashFx({...flashFx, [key]: true});
  };

  const handleMomentaryMove = (
    key: MomentaryKey,
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    const info = flashDownRectRef.current;
    if (!info || info.key !== key) return;
    const margin = 10;
    const outside =
      e.clientX < info.rect.left - margin ||
      e.clientX > info.rect.right + margin ||
      e.clientY < info.rect.top - margin ||
      e.clientY > info.rect.bottom + margin;
    if (outside && !info.draggedOut) {
      info.draggedOut = true;
      setDragLatchedKeys((prev) => ({...prev, [key]: true}));
    }
  };

  const handleMomentaryUp = (key: MomentaryKey) => {
    const info = flashDownRectRef.current;
    flashDownRectRef.current = null;
    if (latchFlash) return;
    if (info && info.key === key && info.draggedOut) {
      // Finger dragged outside button: stays latched ON until tapped again
      return;
    }
    setDragLatchedKeys((prev) => ({...prev, [key]: false}));
    onChangeFlashFx({...flashFx, [key]: false});
  };

  return (
    <section
      aria-label={t.flashCenterAriaLabel}
      className="flex h-full flex-col justify-between gap-2.5 rounded-xl border border-white/[0.08] bg-[#12151C] p-3.5 shadow-[0_8px_24px_rgba(0,0,0,0.4)]"
    >
      {/* Top: BPM Tap (with BPM inside button), Master Dimmer (full label) & Audio Pulse Row */}
      <div className="flex flex-col gap-2.5 overflow-hidden rounded-lg border border-white/[0.08] bg-[#0A0B0E] px-3 py-2.5">
        {/* Row 1: Tempo Sync + unified TAP / BPM button */}
        <div className="flex min-w-0 items-center justify-between gap-2">
          <div className="min-w-0 text-xs font-medium text-slate-300">
            {t.tempoSync}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onTapBpm}
              className="flex min-h-[44px] min-w-[106px] flex-col items-center justify-center rounded-lg border border-[#00B4FF]/45 bg-[#00B4FF]/15 px-3.5 py-1 transition-colors hover:bg-[#00B4FF]/25 active:scale-95 shrink-0"
            >
              <span className="text-[11px] font-bold tracking-wider text-[#7AD8FF] leading-none">
                TAP
              </span>
              <span className="font-mono-tabular mt-0.5 text-sm font-bold leading-tight text-white whitespace-nowrap">
                {bpm.toFixed(0)}{' '}
                <span className="text-[10px] font-semibold text-sky-200/80">BPM</span>
              </span>
            </button>
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => onChangeBpm(Math.min(200, bpm + 1))}
                aria-label={t.increaseBpm}
                className="flex h-[20px] w-7 items-center justify-center rounded border border-white/[0.08] bg-[#1A1F29] text-xs font-bold leading-none text-slate-300 hover:bg-white/15"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => onChangeBpm(Math.max(60, bpm - 1))}
                aria-label={t.decreaseBpm}
                className="flex h-[20px] w-7 items-center justify-center rounded border border-white/[0.08] bg-[#1A1F29] text-xs font-bold leading-none text-slate-300 hover:bg-white/15"
              >
                -
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Full-width Master Dimmer (never truncated) */}
        <div className="flex min-w-0 flex-col justify-center gap-1.5 border-t border-white/[0.06] pt-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <label
              htmlFor="master-dimmer"
              className="font-medium text-slate-300 whitespace-nowrap"
            >
              {t.masterDimmerLabel}
            </label>
            <span
              className="console-readout min-w-[3rem] shrink-0 text-right font-semibold"
              style={{
                color:
                  masterDimmer > 0
                    ? getFaderLevelColor(masterDimmer, 0, 100, {accent: 'white'}).rgb
                    : '#94A3B8',
              }}
            >
              {masterDimmer}%
            </span>
          </div>
          <input
            id="master-dimmer"
            type="range"
            min={0}
            max={100}
            value={masterDimmer}
            onChange={(e) => onChangeMasterDimmer(Number(e.target.value))}
            style={getConsoleSliderStyle(masterDimmer, 0, 100, {accent: 'white'})}
            className="console-slider w-full"
          />
        </div>

        {/* Row 3: Full-Width Audio Pulse Row (keeps Off | Beat Synth | Mic strictly inside rectangle) */}
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2">
          <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
            {t.audioPulse}
          </span>
          <div className="flex max-w-full flex-wrap items-center gap-0.5 rounded-md border border-white/[0.08] bg-[#12151C] p-0.5">
            {(['off', 'synth', 'mic'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeAudioMode(mode)}
                className={`rounded px-2.5 py-1 text-center text-[11px] font-medium transition-colors whitespace-nowrap ${
                  audioMode === mode
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {mode === 'off'
                  ? t.audioModeOff
                  : mode === 'synth'
                    ? t.audioModeSynth
                    : t.audioModeMic}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Middle: Flash FX Hardware Launchpad Keys (Smoke, Blinder, Strobe, WOW!, Freeze, Blackout) */}
      <div className="flex flex-col justify-between gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-sm font-semibold text-white whitespace-nowrap">{t.flashFxTitle}</h2>
            <span className="hidden text-[10px] text-slate-500 sm:inline">{t.latchDragTip}</span>
          </div>
          <div className="flex items-center gap-1 rounded-md border border-white/[0.08] bg-[#0A0B0E] p-0.5 text-xs shrink-0">
            <button
              type="button"
              onClick={() => setLatchFlash(false)}
              className={`rounded px-2.5 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                !latchFlash ? 'bg-[#1A1F29] text-white border border-white/10' : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              {t.modeHold}
            </button>
            <button
              type="button"
              onClick={() => setLatchFlash(true)}
              className={`rounded px-2.5 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                latchFlash ? 'bg-[#1A1F29] text-white border border-white/10' : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              {t.modeLatch}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          <button
            type="button"
            onPointerDown={(e) => handleMomentaryDown('smoke', e)}
            onPointerMove={(e) => handleMomentaryMove('smoke', e)}
            onPointerUp={() => handleMomentaryUp('smoke')}
            onPointerCancel={() => handleMomentaryUp('smoke')}
            className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border px-2 py-2 text-xs font-semibold transition-all active:scale-[0.97] select-none touch-none ${
              flashFx.smoke
                ? 'border-[#00B4FF] bg-[#00B4FF]/20 text-white shadow-[0_0_20px_rgba(0,180,255,0.3)]'
                : 'border-white/[0.08] bg-[#1A1F29] text-slate-200 hover:border-[#00B4FF]/40 hover:bg-[#222836]'
            }`}
          >
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1 bg-[#00B4FF]"
              style={{opacity: flashFx.smoke ? 1 : 0.45}}
            />
            <span
              aria-hidden="true"
              className={`absolute right-2 top-2 h-1.5 w-1.5 rounded-full ${
                flashFx.smoke ? 'bg-[#00B4FF] shadow-[0_0_6px_#00B4FF]' : 'bg-slate-600'
              }`}
            />
            <CloudFog className="h-4 w-4 text-[#00B4FF]" />
            <span>{t.flashSmoke}</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => handleMomentaryDown('blinder', e)}
            onPointerMove={(e) => handleMomentaryMove('blinder', e)}
            onPointerUp={() => handleMomentaryUp('blinder')}
            onPointerCancel={() => handleMomentaryUp('blinder')}
            className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border px-2 py-2 text-xs font-semibold transition-all active:scale-[0.97] select-none touch-none ${
              flashFx.blinder
                ? 'border-amber-300 bg-amber-400/25 text-white shadow-[0_0_24px_rgba(251,191,36,0.38)]'
                : 'border-white/[0.08] bg-[#1A1F29] text-slate-200 hover:border-amber-400/40 hover:bg-[#222836]'
            }`}
          >
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1 bg-amber-400"
              style={{opacity: flashFx.blinder ? 1 : 0.45}}
            />
            <span
              aria-hidden="true"
              className={`absolute right-2 top-2 h-1.5 w-1.5 rounded-full ${
                flashFx.blinder ? 'bg-amber-300 shadow-[0_0_6px_#FCD34D]' : 'bg-slate-600'
              }`}
            />
            <Sun className="h-4 w-4 text-amber-300" />
            <span>{t.flashBlinder}</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => handleMomentaryDown('strobe', e)}
            onPointerMove={(e) => handleMomentaryMove('strobe', e)}
            onPointerUp={() => handleMomentaryUp('strobe')}
            onPointerCancel={() => handleMomentaryUp('strobe')}
            className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border px-2 py-2 text-xs font-semibold transition-all active:scale-[0.97] select-none touch-none ${
              flashFx.strobe
                ? 'border-white bg-white/25 text-white shadow-[0_0_24px_rgba(255,255,255,0.35)]'
                : 'border-white/[0.08] bg-[#1A1F29] text-slate-200 hover:border-white/35 hover:bg-[#222836]'
            }`}
          >
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1 bg-white"
              style={{opacity: flashFx.strobe ? 1 : 0.35}}
            />
            <span
              aria-hidden="true"
              className={`absolute right-2 top-2 h-1.5 w-1.5 rounded-full ${
                flashFx.strobe ? 'bg-white shadow-[0_0_6px_#FFFFFF]' : 'bg-slate-600'
              }`}
            />
            <Zap className="h-4 w-4 text-white" />
            <span>{t.flashStrobe}</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => handleMomentaryDown('wow', e)}
            onPointerMove={(e) => handleMomentaryMove('wow', e)}
            onPointerUp={() => handleMomentaryUp('wow')}
            onPointerCancel={() => handleMomentaryUp('wow')}
            className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border px-2 py-2 text-xs font-bold transition-all active:scale-[0.97] select-none touch-none ${
              flashFx.wow
                ? 'border-fuchsia-400 bg-fuchsia-500/25 text-white shadow-[0_0_24px_rgba(217,70,239,0.42)]'
                : 'border-white/[0.08] bg-[#1A1F29] text-slate-200 hover:border-fuchsia-400/50 hover:bg-[#222836]'
            }`}
          >
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1 bg-fuchsia-400"
              style={{opacity: flashFx.wow ? 1 : 0.45}}
            />
            <span
              aria-hidden="true"
              className={`absolute right-2 top-2 h-1.5 w-1.5 rounded-full ${
                flashFx.wow ? 'bg-fuchsia-400 shadow-[0_0_6px_#E879F9]' : 'bg-slate-600'
              }`}
            />
            <Sparkles className="h-4 w-4 text-fuchsia-400" />
            <span>{t.flashWow}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onChangeFlashFx({...flashFx, freeze: !flashFx.freeze})}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all active:scale-[0.98] ${
              flashFx.freeze
                ? 'border-[#00B4FF] bg-[#00B4FF]/20 text-[#7AD8FF] shadow-[0_0_14px_rgba(0,180,255,0.22)]'
                : 'border-white/[0.08] bg-[#1A1F29] text-slate-300 hover:border-white/25 hover:text-white'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                flashFx.freeze ? 'bg-[#00B4FF] shadow-[0_0_6px_#00B4FF]' : 'bg-slate-600'
              }`}
            />
            <Pause className="h-3.5 w-3.5" />
            <span>{flashFx.freeze ? t.freezeActive : t.freezeIdle}</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeFlashFx({...flashFx, blackout: !flashFx.blackout})}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all active:scale-[0.98] ${
              flashFx.blackout
                ? 'border-rose-500 bg-rose-500/25 text-rose-200 shadow-[0_0_18px_rgba(239,68,68,0.35)]'
                : 'border-white/[0.08] bg-[#1A1F29] text-slate-300 hover:border-rose-500/45 hover:text-white'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                flashFx.blackout ? 'bg-rose-400 shadow-[0_0_6px_#EF4444]' : 'bg-slate-600'
              }`}
            />
            <EyeOff className="h-3.5 w-3.5" />
            <span>{flashFx.blackout ? t.blackoutActive : t.blackoutIdle}</span>
          </button>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <label htmlFor="strobe-rate" className="text-slate-400">
              {t.strobeRate}
            </label>
            <span
              className="console-readout min-w-[3.25rem] shrink-0 text-right font-semibold"
              style={{
                color: getFaderLevelColor(flashFx.strobeRate, 2, 24, {accent: 'rose'}).rgb,
              }}
            >
              {flashFx.strobeRate} Hz
            </span>
          </div>
          <input
            id="strobe-rate"
            type="range"
            min={2}
            max={24}
            value={flashFx.strobeRate}
            onChange={(e) => onChangeFlashFx({...flashFx, strobeRate: Number(e.target.value)})}
            style={getConsoleSliderStyle(flashFx.strobeRate, 2, 24, {accent: 'rose'})}
            className="console-slider w-full"
          />
        </div>
      </div>

      {/* Pan/Tilt Center Offset XY Pad + Beam Optics */}
      <div className="flex flex-col gap-2 border-t border-white/[0.08] pt-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-200">{t.panTiltCenter}</span>
          <button
            type="button"
            onClick={() => onChangeMoveFx({...moveFx, centerPan: 50, centerTilt: 75})}
            className="flex items-center gap-1 rounded border border-white/[0.06] bg-[#1A1F29] px-2 py-0.5 text-[11px] text-slate-300 hover:border-white/20 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{t.centerAction}</span>
          </button>
        </div>

        <div
          ref={padRef}
          onPointerDown={(e) => {
            draggingRef.current = true;
            (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
            updateXyFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (draggingRef.current) {
              updateXyFromPointer(e.clientX, e.clientY);
            }
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          className="relative h-24 w-full cursor-crosshair touch-none overflow-hidden rounded-lg border border-white/[0.08] bg-[#06070A] shadow-[inset_0_2px_10px_rgba(0,0,0,0.85)] sm:h-28"
          role="application"
          aria-label={t.panTiltPadAria}
        >
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute bottom-0 left-1/2 top-0 w-px bg-white/10" />
            <div className="absolute left-0 right-0 top-1/2 h-px bg-white/10" />
            <div
              className="absolute h-px w-full bg-[#00B4FF]/40"
              style={{top: `${moveFx.centerTilt}%`}}
            />
            <div
              className="absolute bottom-0 top-0 w-px bg-[#00B4FF]/40"
              style={{left: `${moveFx.centerPan}%`}}
            />
            <div
              className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#00B4FF] bg-[#00B4FF]/45 shadow-[0_0_12px_rgba(0,180,255,0.7)]"
              style={{left: `${moveFx.centerPan}%`, top: `${moveFx.centerTilt}%`}}
            />
          </div>

          <div className="pointer-events-none absolute bottom-1 left-2 right-2 flex justify-between font-mono-tabular text-[10px] text-slate-400">
            <span>X {moveFx.centerPan - 50}</span>
            <span>Y {moveFx.centerTilt - 50}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px]">
          <label htmlFor="beam-spread" className="whitespace-nowrap text-slate-400">
            {t.zoomLabel}
          </label>
          <input
            id="beam-spread"
            type="range"
            min={10}
            max={100}
            value={beamFx.beamSpread}
            onChange={(e) => onChangeBeamFx({...beamFx, beamSpread: Number(e.target.value)})}
            style={getConsoleSliderStyle(beamFx.beamSpread, 10, 100, {accent: 'emerald'})}
            className="console-slider w-full"
          />
          <span
            className="console-readout min-w-[3.25rem] shrink-0 text-right font-semibold"
            style={{
              color: getFaderLevelColor(beamFx.beamSpread, 10, 100, {accent: 'emerald'}).rgb,
            }}
          >
            {beamFx.beamSpread}%
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <div
            className={`flex min-h-[38px] overflow-hidden rounded-lg border transition-colors ${
              beamFx.goboSpin
                ? 'border-[#00B4FF] bg-[#00B4FF]/20 text-[#7AD8FF]'
                : 'border-white/[0.08] bg-[#1A1F29] text-slate-400'
            }`}
          >
            <button
              type="button"
              onClick={() => onChangeBeamFx({...beamFx, goboSpin: !beamFx.goboSpin})}
              className="flex-1 truncate px-1.5 py-1 text-[clamp(0.68rem,0.78vw,0.75rem)] font-medium hover:text-white whitespace-nowrap"
            >
              {t.goboSpin}
            </button>
            <button
              type="button"
              onClick={() =>
                setOpticalPickerMode((prev) => (prev === 'gobo' ? null : 'gobo'))
              }
              title={isPt ? 'Escolher gobos por projetor' : 'Pick gobos per projector'}
              aria-label={isPt ? 'Escolher gobos' : 'Pick gobos'}
              className={`flex w-7 shrink-0 items-center justify-center border-l transition-colors ${
                opticalPickerMode === 'gobo'
                  ? 'border-[#00B4FF] bg-[#00B4FF] text-slate-950'
                  : 'border-white/[0.1] text-sky-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>

          <div
            className={`flex min-h-[38px] overflow-hidden rounded-lg border transition-colors ${
              beamFx.prism
                ? 'border-[#00B4FF] bg-[#00B4FF]/20 text-[#7AD8FF]'
                : 'border-white/[0.08] bg-[#1A1F29] text-slate-400'
            }`}
          >
            <button
              type="button"
              onClick={() => onChangeBeamFx({...beamFx, prism: !beamFx.prism})}
              className="flex flex-1 items-center justify-center gap-1 truncate px-1.5 py-1 text-[clamp(0.68rem,0.78vw,0.75rem)] font-medium hover:text-white whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t.prism3x}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setOpticalPickerMode((prev) => (prev === 'prism' ? null : 'prism'))
              }
              title={isPt ? 'Escolher prismas por projetor' : 'Pick prisms per projector'}
              aria-label={isPt ? 'Escolher prismas' : 'Pick prisms'}
              className={`flex w-7 shrink-0 items-center justify-center border-l transition-colors ${
                opticalPickerMode === 'prism'
                  ? 'border-[#00B4FF] bg-[#00B4FF] text-slate-950'
                  : 'border-white/[0.1] text-sky-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onChangeBeamFx({...beamFx, irisPulse: !beamFx.irisPulse})}
            className={`min-h-[38px] rounded-lg border px-2 py-1 text-[clamp(0.68rem,0.78vw,0.75rem)] font-medium transition-colors whitespace-nowrap ${
              beamFx.irisPulse
                ? 'border-amber-500/70 bg-amber-500/20 text-amber-200'
                : 'border-white/[0.08] bg-[#1A1F29] text-slate-400 hover:text-white'
            }`}
          >
            {t.irisPulse}
          </button>

          <button
            type="button"
            onClick={() => onChangeBeamFx({...beamFx, uvMode: !beamFx.uvMode})}
            className={`flex min-h-[38px] items-center justify-center gap-1 rounded-lg border px-2 py-1 text-[clamp(0.68rem,0.78vw,0.75rem)] font-medium transition-colors whitespace-nowrap ${
              beamFx.uvMode
                ? 'border-violet-400 bg-violet-500/25 text-violet-200'
                : 'border-white/[0.08] bg-[#1A1F29] text-slate-400 hover:text-white'
            }`}
          >
            <Flame className="h-3.5 w-3.5 shrink-0" />
            <span>{t.uvLight}</span>
          </button>
        </div>
      </div>

      {opticalPickerMode &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={pickerCardRef}
            role="dialog"
            aria-modal="false"
            onPointerDown={handlePickerPointerDown}
            onPointerMove={handlePickerPointerMove}
            onPointerUp={endPickerDrag}
            onPointerCancel={endPickerDrag}
            style={{
              transform: `translate3d(${resolvedPickerPos.x}px, ${resolvedPickerPos.y}px, 0)`,
            }}
            className={`fixed left-0 top-0 z-50 max-h-[calc(100vh-16px)] w-[min(94vw,672px)] overflow-y-auto rounded-xl border bg-[#0B101B]/95 p-4 backdrop-blur-md transition-[border-color,box-shadow] ${
              isDraggingPicker
                ? 'cursor-grabbing select-none border-sky-300/80 shadow-[0_24px_70px_rgba(0,0,0,0.9),0_0_0_1px_rgba(56,189,248,0.25)]'
                : 'cursor-grab border-sky-400/40 shadow-[0_20px_60px_rgba(0,0,0,0.82)]'
            }`}
          >
            <OpticalWheelPicker
              mode={opticalPickerMode}
              fixtures={fixtures}
              beamFx={beamFx}
              onChangeBeamFx={onChangeBeamFx}
              rawDmxOverrides={rawDmxOverrides}
              onSetRawDmxOverride={onSetRawDmxOverride}
              onClose={() => setOpticalPickerMode(null)}
              onResetPosition={handleResetPickerPosition}
              isDragging={isDraggingPicker}
              showDragGrip
            />
          </div>,
          document.body,
        )}
    </section>
  );
}
