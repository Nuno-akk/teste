import {useEffect, useMemo, useRef, useState} from 'react';
import {RotateCcw, Volume2, VolumeX, Zap} from 'lucide-react';
import {hexToRgb, rgbToHex} from '../engine/dmxEngine';
import {useLanguage} from '../i18n/LanguageContext';
import {
  ColorFxState,
  Fixture,
  FixtureComputedOutput,
  FlashFxState,
  GroupDimmerState,
} from '../types/dmx';
import {ConsoleFader} from './ConsoleFader';
import {FixtureThumbnail} from './FixtureThumbnail';

interface FixtureFadersBarProps {
  fixtures: Fixture[];
  outputsRef: React.MutableRefObject<FixtureComputedOutput[]>;
  groupDimmers: GroupDimmerState;
  fixtureDimmers: Record<string, number>;
  onChangeFixtureDimmer: (fixtureId: string, val: number) => void;
  onResetAllFixtureDimmers: () => void;
  fixtureMutes: Record<string, boolean>;
  onToggleFixtureMute: (fixtureId: string) => void;
  onUnmuteAllFixtures: () => void;
  fixtureFlashes: Record<string, boolean>;
  onSetFixtureFlash: (fixtureId: string, active: boolean) => void;
  fixtureColors: Record<string, string>;
  colorFx: ColorFxState;
  flashFx: FlashFxState;
  /** Optional wrapper style: standalone card (default) or embedded sub-panel */
  embedded?: boolean;
  /** Fill parent height and dynamically scale fader tracks when window is resized */
  resizableFill?: boolean;
}

export function FixtureFadersBar({
  fixtures,
  outputsRef,
  groupDimmers,
  fixtureDimmers,
  onChangeFixtureDimmer,
  onResetAllFixtureDimmers,
  fixtureMutes,
  onToggleFixtureMute,
  onUnmuteAllFixtures,
  fixtureFlashes,
  onSetFixtureFlash,
  fixtureColors,
  colorFx,
  flashFx,
  embedded = false,
  resizableFill = false,
}: FixtureFadersBarProps) {
  const {language, t} = useLanguage();
  const isPt = language === 'pt-PT';
  const [filter, setFilter] = useState<'all' | 'beam' | 'wash' | 'fx' | 'smoke'>('all');
  const [, setLiveSampleTick] = useState(0);
  const gridWrapRef = useRef<HTMLDivElement | null>(null);
  const [gridSize, setGridSize] = useState<{width: number; height: number}>({
    width: 0,
    height: 0,
  });

  // Sample live RGB colors from the DMX engine when running standalone
  useEffect(() => {
    if (embedded) return;
    const id = window.setInterval(() => {
      setLiveSampleTick((tick) => (tick + 1) % 10000);
    }, 140);
    return () => window.clearInterval(id);
  }, [embedded]);

  useEffect(() => {
    if (!resizableFill) return;
    const el = gridWrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = (w: number, h: number) => {
      const rw = Math.round(w);
      const rh = Math.round(h);
      setGridSize((prev) =>
        Math.abs(prev.width - rw) < 2 && Math.abs(prev.height - rh) < 2
          ? prev
          : {width: rw, height: rh},
      );
    };
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      update(entry.contentRect.width, entry.contentRect.height);
    });
    ro.observe(el);
    update(el.clientWidth, el.clientHeight);
    return () => ro.disconnect();
  }, [resizableFill, filter, fixtures.length]);

  const groupedFixtures = useMemo(() => {
    return {
      beam: fixtures.filter((f) => f.group === 'beam'),
      wash: fixtures.filter((f) => f.group === 'wash'),
      fx: fixtures.filter((f) => f.group === 'fx' && f.type !== 'fogger'),
      smoke: fixtures.filter((f) => f.type === 'fogger'),
    };
  }, [fixtures]);

  const mutedCount = useMemo(
    () => fixtures.filter((f) => Boolean(fixtureMutes[f.id])).length,
    [fixtures, fixtureMutes],
  );

  const filterOptions = (
    [
      {key: 'all' as const, label: isPt ? 'Todos' : 'All', count: fixtures.length},
      {key: 'beam' as const, label: t.faderBeams, count: groupedFixtures.beam.length},
      {key: 'wash' as const, label: t.faderWash, count: groupedFixtures.wash.length},
      {key: 'fx' as const, label: 'FX', count: groupedFixtures.fx.length},
      {key: 'smoke' as const, label: t.faderSmoke, count: groupedFixtures.smoke.length},
    ] as const
  ).filter((opt) => opt.key === 'all' || opt.count > 0);

  const visibleFixtures =
    filter === 'all' ? fixtures : groupedFixtures[filter];

  const getFixtureLiveColor = (fixture: Fixture) => {
    const customHex = fixtureColors[fixture.id];
    if (customHex) return customHex;
    const liveOut = outputsRef.current.find((o) => o.fixtureId === fixture.id);
    if (liveOut) return rgbToHex(liveOut.r, liveOut.g, liveOut.b);
    const rgb = hexToRgb(colorFx.colors[0] || '#0EA5E9');
    return rgbToHex(rgb.r, rgb.g, rgb.b);
  };

  const dynamicTrackHeightPx = useMemo(() => {
    if (!resizableFill || gridSize.height <= 0 || gridSize.width <= 0) {
      return undefined;
    }
    const count = Math.max(1, visibleFixtures.length);
    const minCardW = 54;
    const gap = 4;
    const cols = Math.max(
      1,
      Math.min(count, Math.floor((gridSize.width + gap) / (minCardW + gap))),
    );
    const rows = Math.max(1, Math.ceil(count / cols));
    const cardChromeH = 124;
    const rowBudget = (gridSize.height - (rows - 1) * gap) / rows;
    const rawTrackH = Math.floor(rowBudget - cardChromeH);
    return Math.max(60, Math.min(340, rawTrackH));
  }, [resizableFill, gridSize.width, gridSize.height, visibleFixtures.length]);

  return (
    <section
      aria-label={isPt ? 'Faders dos Equipamentos' : 'Fixture Faders'}
      className={
        embedded
          ? `rounded-lg border border-white/[0.08] bg-[#0A0B0E] p-2 ${
              resizableFill ? 'flex h-full min-h-0 flex-col' : ''
            }`
          : 'rounded-xl border border-white/[0.08] bg-[#12151C] p-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.4)]'
      }
    >
      <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-1.5">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="text-[11px] font-semibold text-slate-200 whitespace-nowrap">
            {isPt ? 'Faders dos Equipamentos' : 'Fixture Faders'}
          </span>
          <span className="font-mono-tabular text-[10px] text-slate-400">
            ({fixtures.length})
          </span>
          <div className="ml-1 flex flex-wrap items-center gap-1">
            {filterOptions.map((opt) => {
              const active = filter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setFilter(opt.key)}
                  className={`flex min-h-[22px] cursor-pointer items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[#00B4FF]/60 bg-[#00B4FF]/20 text-[#7AD8FF]'
                      : 'border-white/[0.08] bg-[#0A0B0E] text-slate-400 hover:border-white/20 hover:text-white'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span className="font-mono-tabular text-[9.5px] opacity-75">
                    {opt.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {mutedCount > 0 && (
            <button
              type="button"
              onClick={onUnmuteAllFixtures}
              title={
                isPt ? 'Ativar todas as luzes silenciadas' : 'Unmute all fixtures'
              }
              className="flex min-h-[22px] cursor-pointer items-center gap-1 rounded border border-rose-500/45 bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 hover:bg-rose-500/25 whitespace-nowrap"
            >
              <Volume2 className="h-3 w-3" />
              <span>{mutedCount}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onResetAllFixtureDimmers();
              onUnmuteAllFixtures();
            }}
            title={
              isPt
                ? 'Repor faders dos equipamentos a 100%'
                : 'Reset fixture faders to 100%'
            }
            className="flex min-h-[22px] cursor-pointer items-center gap-1 rounded border border-white/[0.08] bg-[#1A1F29] px-1.5 py-0.5 text-[10px] font-medium text-slate-300 transition-colors hover:border-white/25 hover:text-white whitespace-nowrap"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            <span>{t.dimmerRailReset}</span>
          </button>
        </div>
      </div>

      {visibleFixtures.length === 0 ? (
        <div className="py-3 text-center text-xs text-slate-400">
          {isPt
            ? 'Sem equipamentos neste grupo.'
            : 'No fixtures patched in this group.'}
        </div>
      ) : (
        <div
          ref={gridWrapRef}
          className={
            resizableFill
              ? 'min-h-0 flex-1 overflow-y-auto overflow-x-hidden pr-0.5'
              : ''
          }
        >
          <div className="grid grid-cols-[repeat(auto-fit,minmax(54px,1fr))] gap-1">
            {visibleFixtures.map((fixture) => {
              const isSmoke = fixture.type === 'fogger';
              const grpAccent =
                fixture.group === 'beam'
                  ? ('sky' as const)
                  : fixture.group === 'wash'
                    ? ('emerald' as const)
                    : isSmoke
                      ? ('indigo' as const)
                      : ('amber' as const);
              const value = fixtureDimmers[fixture.id] ?? (isSmoke ? 0 : 100);
              const isMuted = Boolean(fixtureMutes[fixture.id]);
              const isFlashing = Boolean(fixtureFlashes[fixture.id]);
              const isGroupOff =
                (isSmoke ? groupDimmers.smoke : groupDimmers[fixture.group]) === 0;
              const liveColor = getFixtureLiveColor(fixture);

              return (
                <ConsoleFader
                  key={fixture.id}
                  label={fixture.name}
                  sublabel={`DMX ${fixture.dmxStart}`}
                  value={value}
                  defaultValue={isSmoke ? 0 : 100}
                  accent={grpAccent}
                  compact
                  heightClass="h-[92px]"
                  trackHeightPx={dynamicTrackHeightPx}
                  widthClass="w-full min-w-[54px]"
                colorDot={liveColor}
                muted={flashFx.blackout || isGroupOff || isMuted}
                icon={
                  <FixtureThumbnail
                    fixture={fixture}
                    color={liveColor}
                    active={
                      value > 0 && !isMuted && !isGroupOff && !flashFx.blackout
                    }
                    size="sm"
                  />
                }
                onChange={(nextVal) => onChangeFixtureDimmer(fixture.id, nextVal)}
                footer={
                  <div className="flex w-full items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onToggleFixtureMute(fixture.id)}
                      title={
                        isMuted
                          ? isPt
                            ? 'Ativar luz'
                            : 'Unmute fixture'
                          : isPt
                            ? 'Silenciar luz'
                            : 'Mute fixture'
                      }
                      className={`flex min-h-[22px] flex-1 cursor-pointer items-center justify-center rounded border text-[10px] font-bold transition-colors ${
                        isMuted
                          ? 'border-rose-400 bg-rose-600 text-white'
                          : 'border-white/[0.08] bg-[#1A1F29] text-slate-300 hover:border-rose-400/50 hover:text-white'
                      }`}
                    >
                      {isMuted ? <VolumeX className="h-2.5 w-2.5" /> : 'M'}
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => onSetFixtureFlash(fixture.id, true)}
                      onPointerUp={() => onSetFixtureFlash(fixture.id, false)}
                      onPointerLeave={() => {
                        if (isFlashing) onSetFixtureFlash(fixture.id, false);
                      }}
                      onPointerCancel={() => {
                        if (isFlashing) onSetFixtureFlash(fixture.id, false);
                      }}
                      title={
                        isPt ? 'Flash (manter premido)' : 'Flash (hold)'
                      }
                      className={`flex min-h-[22px] flex-1 cursor-pointer touch-none items-center justify-center rounded border text-[10px] font-bold transition-colors ${
                        isFlashing
                          ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-[0_0_8px_rgba(251,191,36,0.5)]'
                          : 'border-white/[0.08] bg-[#1A1F29] text-amber-200 hover:border-amber-400/50 hover:bg-amber-500/15'
                      }`}
                    >
                      <Zap className="h-2.5 w-2.5" />
                    </button>
                  </div>
                }
              />
            );
          })}
          </div>
        </div>
      )}
    </section>
  );
}
