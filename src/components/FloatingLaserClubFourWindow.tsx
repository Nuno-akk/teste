import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {createPortal} from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  GripHorizontal,
  Mic,
  Power,
  RotateCcw,
  Sparkles,
  Waves,
  X,
  Shapes,
} from 'lucide-react';
import {
  CLUB_FOUR_DMX_MODES,
  CLUB_FOUR_PATTERN_COUNT,
  type ClubFourModeKey,
  clubFourPatternIndexToDmx,
  getClubFourPatternIndex,
  resolveClubFourModeKey,
} from '../engine/dmxEngine';
import {useLanguage} from '../i18n/LanguageContext';
import {Fixture, FixtureOperatingMode} from '../types/dmx';
import {getConsoleSliderStyle} from '../utils/faderColor';

const LASER_WIN_POS_KEY = 'lightviana_floating_club_four_pos_v1';
const WINDOW_MARGIN = 10;
const WINDOW_WIDTH = 392;

interface WindowPos {
  x: number;
  y: number;
}

function loadSavedPos(): WindowPos | null {
  try {
    const raw = window.localStorage.getItem(LASER_WIN_POS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WindowPos>;
    if (
      typeof parsed.x === 'number' &&
      Number.isFinite(parsed.x) &&
      typeof parsed.y === 'number' &&
      Number.isFinite(parsed.y)
    ) {
      return {x: parsed.x, y: parsed.y};
    }
    return null;
  } catch {
    return null;
  }
}

function savePos(pos: WindowPos | null) {
  try {
    if (!pos) window.localStorage.removeItem(LASER_WIN_POS_KEY);
    else window.localStorage.setItem(LASER_WIN_POS_KEY, JSON.stringify(pos));
  } catch {
    // Ignore storage failures
  }
}

function clampPos(pos: WindowPos): WindowPos {
  const maxX = Math.max(WINDOW_MARGIN, window.innerWidth - Math.min(WINDOW_WIDTH, window.innerWidth - 16) - WINDOW_MARGIN);
  const maxY = Math.max(WINDOW_MARGIN, window.innerHeight - 480);
  return {
    x: Math.round(Math.max(WINDOW_MARGIN, Math.min(maxX, pos.x))),
    y: Math.round(Math.max(WINDOW_MARGIN, Math.min(maxY, pos.y))),
  };
}

export interface FloatingLaserClubFourWindowProps {
  fixture: Fixture;
  universeRef: React.MutableRefObject<Uint8Array>;
  rawDmxOverrides: Record<number, number>;
  fixtureMode: FixtureOperatingMode;
  onSetChannelOverride: (channel1Based: number, value: number | null) => void;
  onClearFixtureOverrides: (channels: number[]) => void;
  onSetFixtureMode: (fixtureId: string, mode: FixtureOperatingMode) => void;
  onClose: () => void;
}

export function FloatingLaserClubFourWindow({
  fixture,
  universeRef,
  rawDmxOverrides,
  fixtureMode,
  onSetChannelOverride,
  onClearFixtureOverrides,
  onSetFixtureMode,
  onClose,
}: FloatingLaserClubFourWindowProps) {
  const {language} = useLanguage();
  const isPt = language === 'pt-PT';

  const [pos, setPos] = useState<WindowPos>(() => {
    const saved = loadSavedPos();
    if (saved) return clampPos(saved);
    return clampPos({
      x: Math.round((window.innerWidth - WINDOW_WIDTH) / 2),
      y: Math.max(54, Math.round((window.innerHeight - 520) / 2)),
    });
  });

  const dragRef = useRef<{startX: number; startY: number; origX: number; origY: number} | null>(
    null,
  );
  const xyPadRef = useRef<HTMLDivElement | null>(null);
  const xyDraggingRef = useRef(false);

  useEffect(() => {
    const onResize = () => setPos((prev) => clampPos(prev));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleHeaderDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
  };

  const handleHeaderMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const next = clampPos({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
    setPos(next);
  };

  const handleHeaderUp = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    savePos(pos);
  };

  const base = fixture.dmxStart;
  const readCh = useCallback(
    (offset: number, fallback: number): number => {
      const ch1 = base + offset;
      if (typeof rawDmxOverrides[ch1] === 'number') {
        return Math.max(0, Math.min(255, Math.round(rawDmxOverrides[ch1])));
      }
      const idx = ch1 - 1;
      if (idx >= 0 && idx < 512 && universeRef.current) {
        return universeRef.current[idx] ?? fallback;
      }
      return fallback;
    },
    [base, rawDmxOverrides, universeRef],
  );

  // Periodically tick live values while open when channels aren't manually overridden
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => (n + 1) & 1023), 180);
    return () => window.clearInterval(id);
  }, []);

  const ch1 = readCh(0, 0);
  const ch2 = readCh(1, 0);
  const ch3 = readCh(2, 128);
  const ch4 = readCh(3, 128);
  const ch5 = readCh(4, 128);
  const ch6 = readCh(5, 128);
  const ch7 = readCh(6, 180);

  const activeModeKey: ClubFourModeKey =
    typeof rawDmxOverrides[base] === 'number'
      ? resolveClubFourModeKey(rawDmxOverrides[base])
      : fixtureMode === 'auto'
        ? 'auto'
        : fixtureMode === 'sound'
          ? 'sound'
          : resolveClubFourModeKey(ch1);

  const patternIndex = getClubFourPatternIndex(ch2);
  const hasAnyOverride = [0, 1, 2, 3, 4, 5, 6].some(
    (offset) => typeof rawDmxOverrides[base + offset] === 'number',
  );

  const selectMode = (modeKey: ClubFourModeKey) => {
    if (modeKey === 'auto') {
      onSetChannelOverride(base, null);
      onSetFixtureMode(fixture.id, 'auto');
      return;
    }
    if (modeKey === 'sound') {
      onSetChannelOverride(base, null);
      onSetFixtureMode(fixture.id, 'sound');
      return;
    }
    onSetFixtureMode(fixture.id, 'dmx');
    onSetChannelOverride(base, CLUB_FOUR_DMX_MODES[modeKey]);
  };

  const updateXyFromPointer = (clientX: number, clientY: number) => {
    const el = xyPadRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const xVal = Math.round(
      Math.max(0, Math.min(255, ((clientX - rect.left) / rect.width) * 255)),
    );
    const yVal = Math.round(
      Math.max(0, Math.min(255, ((clientY - rect.top) / rect.height) * 255)),
    );
    onSetChannelOverride(base + 2, xVal);
    onSetChannelOverride(base + 3, yVal);
  };

  const handleReleaseToShow = () => {
    onClearFixtureOverrides([base, base + 1, base + 2, base + 3, base + 4, base + 5, base + 6]);
    onSetFixtureMode(fixture.id, 'dmx');
  };

  const modeButtons: Array<{
    key: ClubFourModeKey;
    label: string;
    range: string;
    activeClass: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'off',
      label: 'OFF',
      range: '0–49',
      activeClass: 'border-rose-400 bg-rose-600 text-white shadow-[0_0_10px_rgba(244,63,94,0.45)]',
      icon: <Power className="h-3 w-3" />,
    },
    {
      key: 'sound',
      label: isPt ? 'SOM' : 'SND',
      range: '50–99',
      activeClass: 'border-amber-300 bg-amber-400 text-slate-950 shadow-[0_0_10px_rgba(251,191,36,0.5)]',
      icon: <Mic className="h-3 w-3" />,
    },
    {
      key: 'auto',
      label: 'AUTO',
      range: '100–149',
      activeClass: 'border-emerald-300 bg-emerald-500 text-slate-950 shadow-[0_0_10px_rgba(16,185,129,0.5)]',
      icon: <Sparkles className="h-3 w-3" />,
    },
    {
      key: 'static',
      label: isPt ? 'ESTÁT.' : 'STATIC',
      range: '150–199',
      activeClass: 'border-sky-300 bg-sky-500 text-slate-950 shadow-[0_0_10px_rgba(14,165,233,0.5)]',
      icon: <Shapes className="h-3 w-3" />,
    },
    {
      key: 'dynamic',
      label: isPt ? 'DINÂM.' : 'DYN',
      range: '200–255',
      activeClass: 'border-cyan-300 bg-cyan-400 text-slate-950 shadow-[0_0_10px_rgba(34,211,238,0.5)]',
      icon: <Waves className="h-3 w-3" />,
    },
  ];

  const content = (
    <div
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        width: `min(${WINDOW_WIDTH}px, calc(100vw - 16px))`,
      }}
      className="fixed z-[110] flex flex-col overflow-hidden rounded-xl border border-emerald-400/35 bg-[#0A0E17]/98 text-slate-100 shadow-[0_18px_60px_rgba(0,0,0,0.8)] backdrop-blur-md"
    >
      {/* Drag Header */}
      <div
        onPointerDown={handleHeaderDown}
        onPointerMove={handleHeaderMove}
        onPointerUp={handleHeaderUp}
        className="flex cursor-grab items-center justify-between border-b border-white/[0.08] bg-[#101725] px-3 py-2 active:cursor-grabbing"
      >
        <div className="flex min-w-0 items-center gap-2">
          <GripHorizontal className="h-4 w-4 shrink-0 text-emerald-400/80" />
          <div className="min-w-0">
            <div className="truncate text-xs font-bold tracking-wide text-white">
              {fixture.name}
            </div>
            <div className="flex items-center gap-1.5 font-mono-tabular text-[10px] text-slate-400">
              <span>lightmaXX · 7CH</span>
              <span className="text-emerald-300">
                DMX {base}–{base + 6}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleReleaseToShow}
            disabled={!hasAnyOverride && fixtureMode === 'dmx'}
            title={isPt ? 'Devolver controlo ao Show / Cena' : 'Release manual overrides to Show'}
            className="flex items-center gap-1 rounded border border-white/[0.08] bg-[#1A2233] px-2 py-1 text-[10px] font-semibold text-slate-300 transition hover:border-emerald-400/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            <span>{isPt ? 'Show' : 'Show'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={isPt ? 'Fechar' : 'Close'}
            className="rounded p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex max-h-[78vh] flex-col gap-3 overflow-y-auto p-3">
        {/* Laser power indicator dots (R / G / B / Yellow mix) */}
        <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#070B12] px-2.5 py-1.5 text-[10px]">
          <span className="font-semibold text-slate-400">
            {isPt ? '4 Díodos Laser' : '4 Laser Diodes'}
          </span>
          <div className="flex items-center gap-2 font-mono-tabular">
            <span className="flex items-center gap-1 text-rose-300">
              <span className="h-2 w-2 rounded-full bg-red-500 shadow-[0_0_6px_#ef4444]" />
              R 100mW
            </span>
            <span className="flex items-center gap-1 text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#10b981]" />
              G 50mW
            </span>
            <span className="flex items-center gap-1 text-sky-300">
              <span className="h-2 w-2 rounded-full bg-sky-400 shadow-[0_0_6px_#38bdf8]" />
              B 50mW
            </span>
            <span className="flex items-center gap-1 text-yellow-300">
              <span className="h-2 w-2 rounded-full bg-yellow-400 shadow-[0_0_6px_#facc15]" />
              Y 150mW
            </span>
          </div>
        </div>

        {/* CH1 Mode Select */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-200">
              CH1 · {isPt ? 'Seleção de Modo' : 'Mode Select'}
            </span>
            <span className="font-mono-tabular text-[10px] text-emerald-300">
              DMX {base} = {ch1}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {modeButtons.map((btn) => {
              const active = activeModeKey === btn.key;
              return (
                <button
                  key={btn.key}
                  type="button"
                  onClick={() => selectMode(btn.key)}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-lg border px-1 py-1.5 text-[9.5px] font-bold transition ${
                    active
                      ? btn.activeClass
                      : 'border-white/[0.08] bg-[#141A26] text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {btn.icon}
                  <span>{btn.label}</span>
                  <span className={`font-mono-tabular text-[8px] font-normal ${active ? 'opacity-90' : 'text-slate-500'}`}>
                    {btn.range}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* CH2 Pattern Select (52 patterns) */}
        <div className="flex flex-col gap-1.5 rounded-lg border border-white/[0.06] bg-[#0D131F] p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-200">
              CH2 · {isPt ? 'Padrão / Figura' : 'Pattern Select'}
            </span>
            <span className="font-mono-tabular text-[10px] text-cyan-300">
              #{patternIndex}/{CLUB_FOUR_PATTERN_COUNT} · DMX {ch2}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onSetChannelOverride(
                  base + 1,
                  clubFourPatternIndexToDmx(
                    patternIndex <= 1 ? CLUB_FOUR_PATTERN_COUNT : patternIndex - 1,
                  ),
                )
              }
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-white/[0.1] bg-[#171F2E] text-slate-200 hover:border-cyan-400/50 hover:text-white"
              aria-label={isPt ? 'Padrão anterior' : 'Previous pattern'}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <input
              type="range"
              min={0}
              max={255}
              value={ch2}
              onChange={(e) => onSetChannelOverride(base + 1, Number(e.target.value))}
              style={getConsoleSliderStyle(ch2, 0, 255, {accent: 'sky'})}
              className="console-slider flex-1"
            />
            <button
              type="button"
              onClick={() =>
                onSetChannelOverride(
                  base + 1,
                  clubFourPatternIndexToDmx(
                    patternIndex >= CLUB_FOUR_PATTERN_COUNT ? 1 : patternIndex + 1,
                  ),
                )
              }
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-white/[0.1] bg-[#171F2E] text-slate-200 hover:border-cyan-400/50 hover:text-white"
              aria-label={isPt ? 'Próximo padrão' : 'Next pattern'}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* CH3 / CH4 X & Y Position Pad */}
        <div className="flex flex-col gap-1.5 rounded-lg border border-white/[0.06] bg-[#0D131F] p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-200">
              CH3 / CH4 · {isPt ? 'Posição Eixo X / Y' : 'X / Y Axis Position'}
            </span>
            <button
              type="button"
              onClick={() => {
                onSetChannelOverride(base + 2, 128);
                onSetChannelOverride(base + 3, 128);
              }}
              className="flex items-center gap-1 rounded border border-white/[0.08] bg-[#171F2E] px-1.5 py-0.5 text-[10px] text-slate-300 hover:border-emerald-400/50 hover:text-white"
            >
              <RotateCcw className="h-2.5 w-2.5" />
              <span>128, 128</span>
            </button>
          </div>
          <div
            ref={xyPadRef}
            onPointerDown={(e) => {
              xyDraggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateXyFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (xyDraggingRef.current) updateXyFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={() => {
              xyDraggingRef.current = false;
            }}
            className="relative h-24 w-full cursor-crosshair touch-none overflow-hidden rounded-lg border border-white/[0.08] bg-[#05080F] shadow-[inset_0_2px_10px_rgba(0,0,0,0.85)]"
            role="application"
            aria-label={isPt ? 'Pad X/Y Laser Club Four' : 'Club Four Laser X/Y Pad'}
          >
            <div className="pointer-events-none absolute inset-0">
              <div className="absolute bottom-0 left-1/2 top-0 w-px bg-white/10" />
              <div className="absolute left-0 right-0 top-1/2 h-px bg-white/10" />
              <div
                className="absolute h-px w-full bg-emerald-400/45"
                style={{top: `${(ch4 / 255) * 100}%`}}
              />
              <div
                className="absolute bottom-0 top-0 w-px bg-emerald-400/45"
                style={{left: `${(ch3 / 255) * 100}%`}}
              />
              <div
                className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-emerald-300 bg-emerald-400/50 shadow-[0_0_12px_rgba(16,185,129,0.8)]"
                style={{
                  left: `${(ch3 / 255) * 100}%`,
                  top: `${(ch4 / 255) * 100}%`,
                }}
              />
            </div>
            <div className="pointer-events-none absolute bottom-1 left-2 right-2 flex justify-between font-mono-tabular text-[10px] text-slate-400">
              <span>CH3 X: {ch3}</span>
              <span>CH4 Y: {ch4}</span>
            </div>
          </div>
        </div>

        {/* CH5 / CH6 / CH7 Speed & Size sliders */}
        <div className="flex flex-col gap-2.5 rounded-lg border border-white/[0.06] bg-[#0D131F] p-2.5">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-200">
                CH5 · {isPt ? 'Vel. Scanning' : 'Scanning Speed'}
              </span>
              <span className="font-mono-tabular text-[10px] text-slate-300">
                {ch5 === 0 ? (isPt ? 'Máx.' : 'Max') : ch5 >= 245 ? (isPt ? 'Lento' : 'Slow') : ch5}
                {' '}({isPt ? '0=Ráp · 255=Len' : '0=Fast · 255=Slow'})
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={255}
              value={ch5}
              onChange={(e) => onSetChannelOverride(base + 4, Number(e.target.value))}
              style={getConsoleSliderStyle(ch5, 0, 255, {accent: 'emerald'})}
              className="console-slider w-full"
            />
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-200">
                CH6 · {isPt ? 'Vel. Padrões Dinâmicos' : 'Dynamic Play Speed'}
              </span>
              <span className="font-mono-tabular text-[10px] text-slate-300">
                {ch6 === 0 ? (isPt ? 'Máx.' : 'Max') : ch6 >= 245 ? (isPt ? 'Lento' : 'Slow') : ch6}
                {' '}({isPt ? '0=Ráp · 255=Len' : '0=Fast · 255=Slow'})
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={255}
              value={ch6}
              onChange={(e) => onSetChannelOverride(base + 5, Number(e.target.value))}
              style={getConsoleSliderStyle(ch6, 0, 255, {accent: 'sky'})}
              className="console-slider w-full"
            />
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-200">
                CH7 · {isPt ? 'Tamanho Padrão Estático' : 'Static Pattern Size'}
              </span>
              <span className="font-mono-tabular text-[10px] text-amber-300">
                {Math.round((ch7 / 255) * 100)}% · DMX {ch7}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={255}
              value={ch7}
              onChange={(e) => onSetChannelOverride(base + 6, Number(e.target.value))}
              style={getConsoleSliderStyle(ch7, 0, 255, {accent: 'amber'})}
              className="console-slider w-full"
            />
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
