import {useEffect, useMemo, useState} from 'react';
import {EyeOff, Palette, RotateCcw, Sliders, X} from 'lucide-react';
import {
  DEFAULT_GROUP_DIMMERS,
  getFixtureChannelLabels,
  hexToRgb,
  QUICK_COLOR_SWATCHES,
  rgbToHex,
} from '../engine/dmxEngine';
import {useLanguage} from '../i18n/LanguageContext';
import {
  BeamFxState,
  ColorFxState,
  FaderWingTab,
  Fixture,
  FixtureComputedOutput,
  FlashFxState,
  GroupDimmerState,
  MoveFxState,
} from '../types/dmx';
import {ConsoleFader} from './ConsoleFader';
import {FixtureFadersBar} from './FixtureFadersBar';
import {FixtureThumbnail} from './FixtureThumbnail';
import {UniverseChannelOwner, UniverseMonitor} from './UniverseMonitor';
import {getConsoleSliderStyle, getFaderLevelColor} from '../utils/faderColor';

interface FaderWingPanelProps {
  mode: 'strip' | 'full';
  wingTab?: FaderWingTab;
  onChangeWingTab?: (tab: FaderWingTab) => void;
  onOpenFullWing?: (tab?: FaderWingTab, fixtureId?: string) => void;
  fixtures: Fixture[];
  universeRef: React.MutableRefObject<Uint8Array>;
  outputsRef: React.MutableRefObject<FixtureComputedOutput[]>;
  masterDimmer: number;
  onChangeMasterDimmer: (val: number) => void;
  groupDimmers: GroupDimmerState;
  onChangeGroupDimmers: (next: GroupDimmerState) => void;
  fixtureDimmers: Record<string, number>;
  onChangeFixtureDimmer: (fixtureId: string, val: number) => void;
  onResetAllFixtureDimmers: () => void;
  fixtureMutes: Record<string, boolean>;
  onToggleFixtureMute: (fixtureId: string) => void;
  onUnmuteAllFixtures: () => void;
  fixtureFlashes: Record<string, boolean>;
  onSetFixtureFlash: (fixtureId: string, active: boolean) => void;
  fixtureColors: Record<string, string>;
  onChangeFixtureColor: (fixtureId: string, hex: string | null) => void;
  onClearAllFixtureColors: () => void;
  selectedFixtureId?: string | null;
  onSelectFixture?: (fixtureId: string) => void;
  rawDmxOverrides: Record<number, number>;
  onSetRawDmxOverride: (channel1Based: number, value: number | null) => void;
  onClearRawDmxOverrides: (channels?: number[]) => void;
  moveFx: MoveFxState;
  onChangeMoveFx: (next: MoveFxState) => void;
  colorFx: ColorFxState;
  onChangeColorFx: (next: ColorFxState) => void;
  beamFx: BeamFxState;
  onChangeBeamFx: (next: BeamFxState) => void;
  flashFx: FlashFxState;
  onChangeFlashFx: (next: FlashFxState) => void;
  hideFixturesDeck?: boolean;
  fixtureFadersOpen?: boolean;
  onToggleFixtureFaders?: () => void;
}

export function FaderWingPanel({
  mode,
  wingTab: controlledWingTab,
  onChangeWingTab,
  onOpenFullWing,
  fixtures,
  universeRef,
  outputsRef,
  masterDimmer,
  onChangeMasterDimmer,
  groupDimmers,
  onChangeGroupDimmers,
  fixtureDimmers,
  onChangeFixtureDimmer,
  onResetAllFixtureDimmers,
  fixtureMutes,
  onToggleFixtureMute,
  onUnmuteAllFixtures,
  fixtureFlashes,
  onSetFixtureFlash,
  fixtureColors,
  onChangeFixtureColor,
  onClearAllFixtureColors,
  selectedFixtureId: controlledSelectedFixtureId,
  onSelectFixture,
  rawDmxOverrides,
  onSetRawDmxOverride,
  onClearRawDmxOverrides,
  moveFx,
  onChangeMoveFx,
  colorFx,
  onChangeColorFx,
  beamFx,
  onChangeBeamFx,
  flashFx,
  onChangeFlashFx,
  hideFixturesDeck = false,
  fixtureFadersOpen = false,
  onToggleFixtureFaders,
}: FaderWingPanelProps) {
  const {language, t} = useLanguage();
  const [internalWingTab, setInternalWingTab] = useState<FaderWingTab>('groups');
  const [internalSelectedFixtureId, setInternalSelectedFixtureId] = useState<string>(
    fixtures[0]?.id || '',
  );
  const [stripEquipOpen, setStripEquipOpen] = useState(false);
  const [dmxBank, setDmxBank] = useState<number>(0); // 0..31 (16 channels per bank)
  const [groupInspectFilter, setGroupInspectFilter] = useState<
    'all' | 'beam' | 'wash' | 'fx' | 'smoke'
  >('all');
  const [inlineGroupFixtureId, setInlineGroupFixtureId] = useState<string | null>(null);
  const [, setLiveSampleTick] = useState(0);

  const wingTab = controlledWingTab ?? internalWingTab;
  const setWingTab = (tab: FaderWingTab) => {
    setInternalWingTab(tab);
    onChangeWingTab?.(tab);
  };

  const selectedFixtureId = controlledSelectedFixtureId || internalSelectedFixtureId;
  const setSelectedFixtureId = (id: string) => {
    setInternalSelectedFixtureId(id);
    onSelectFixture?.(id);
  };

  // Sample live RGB/DMX readout periodically when viewing live fixture colors or channel faders
  useEffect(() => {
    if (mode === 'full' && wingTab === 'universe') return;
    if (mode === 'full' && wingTab === 'groups' && !inlineGroupFixtureId) return;
    const id = window.setInterval(() => {
      setLiveSampleTick((t) => (t + 1) % 10000);
    }, 110);
    return () => window.clearInterval(id);
  }, [mode, wingTab, inlineGroupFixtureId]);

  // Build channel -> owner metadata map for DMX 512 bank labels
  const channelOwnerMap = useMemo(() => {
    const map = new Map<number, UniverseChannelOwner>();
    for (const f of fixtures) {
      const labels = getFixtureChannelLabels(f, language);
      for (let i = 0; i < f.channelCount; i += 1) {
        const ch = f.dmxStart + i;
        if (ch >= 1 && ch <= 512) {
          map.set(ch, {
            fixtureName: f.name,
            label: labels[i] || `CH ${i + 1}`,
            fixture: f,
          });
        }
      }
    }
    return map;
  }, [fixtures, language]);

  const customChannelLabels = useMemo<Record<number, string>>(() => {
    if (wingTab !== 'dmx512') return {};
    try {
      const raw = localStorage.getItem('lightrider_universe_labels_v1');
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const out: Record<number, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        const ch = Number(k);
        if (Number.isInteger(ch) && ch >= 1 && ch <= 512 && typeof v === 'string' && v.trim()) {
          out[ch] = v.trim();
        }
      }
      return out;
    } catch {
      return {};
    }
  }, [wingTab]);

  const activeFixture =
    fixtures.find((f) => f.id === selectedFixtureId) || fixtures[0] || null;

  const getFixtureLiveRgb = (fixture: Fixture) => {
    const customHex = fixtureColors[fixture.id];
    if (customHex) return hexToRgb(customHex);
    const liveOut = outputsRef.current.find((o) => o.fixtureId === fixture.id);
    if (liveOut) return {r: liveOut.r, g: liveOut.g, b: liveOut.b};
    return hexToRgb(colorFx.colors[0] || '#0EA5E9');
  };

  const activeCustomHex = activeFixture ? fixtureColors[activeFixture.id] : undefined;
  const activeRgb = activeFixture
    ? getFixtureLiveRgb(activeFixture)
    : {r: 14, g: 165, b: 233};
  const activeHex = activeCustomHex || rgbToHex(activeRgb.r, activeRgb.g, activeRgb.b);

  const customColorCount = Object.keys(fixtureColors).length;
  const overrideCount = Object.keys(rawDmxOverrides).length;

  const groupedFixtures = useMemo(() => {
    return {
      beam: fixtures.filter((f) => f.group === 'beam'),
      wash: fixtures.filter((f) => f.group === 'wash'),
      fx: fixtures.filter((f) => f.group === 'fx' && f.type !== 'fogger'),
      smoke: fixtures.filter((f) => f.type === 'fogger'),
    };
  }, [fixtures]);

  const groupMutes = useMemo(() => {
    const isGroupMuted = (list: Fixture[]) =>
      list.length > 0 &&
      list.every((f) => Boolean(fixtureMutes[f.id]) || (fixtureDimmers[f.id] ?? 100) <= 0);
    return {
      beam: isGroupMuted(groupedFixtures.beam),
      wash: isGroupMuted(groupedFixtures.wash),
      fx: isGroupMuted(groupedFixtures.fx),
      smoke: isGroupMuted(groupedFixtures.smoke),
    };
  }, [groupedFixtures, fixtureMutes, fixtureDimmers]);

  const inlineGroupFixture =
    (inlineGroupFixtureId ? fixtures.find((f) => f.id === inlineGroupFixtureId) : null) || null;
  const inlineGroupFixtureChannels = inlineGroupFixture
    ? getFixtureChannelLabels(inlineGroupFixture, language)
    : [];
  const inlineGroupOverrideChannels = inlineGroupFixture
    ? inlineGroupFixtureChannels
        .map((_, idx) => inlineGroupFixture.dmxStart + idx)
        .filter((ch) => typeof rawDmxOverrides[ch] === 'number')
    : [];

  const handleOpenGroupFixtures = (groupKey: 'beam' | 'wash' | 'fx' | 'smoke') => {
    const list = groupedFixtures[groupKey];
    setGroupInspectFilter(groupKey);
    if (list.length === 0) {
      setInlineGroupFixtureId(null);
      return;
    }
    const alreadyOpenInGroup =
      inlineGroupFixtureId !== null && list.some((f) => f.id === inlineGroupFixtureId);
    if (alreadyOpenInGroup && list.length === 1) {
      setInlineGroupFixtureId(null);
      return;
    }
    if (!alreadyOpenInGroup) {
      const preferred =
        list.find((f) => f.manufacturer?.toLowerCase().includes('shehds')) || list[0];
      setInlineGroupFixtureId(preferred.id);
      setSelectedFixtureId(preferred.id);
    }
  };

  const handleJumpFromStripGroup = (groupKey: 'beam' | 'wash' | 'fx' | 'smoke') => {
    if (!onOpenFullWing) return;
    const list = groupedFixtures[groupKey];
    const preferred =
      list.find((f) => f.manufacturer?.toLowerCase().includes('shehds')) || list[0];
    setGroupInspectFilter(groupKey);
    setInlineGroupFixtureId(preferred?.id ?? null);
    onOpenFullWing('groups', preferred?.id);
  };

  const visibleGroupFixtures =
    groupInspectFilter === 'all' ? fixtures : groupedFixtures[groupInspectFilter];

  // Compact Quick Fader Strip inside FX + Faders split view
  if (mode === 'strip') {
    return (
      <section className="flex h-full flex-col justify-between space-y-3 rounded-xl border border-white/[0.08] bg-[#12151C] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sliders className="h-4 w-4 shrink-0 text-[#00B4FF]" />
            <h2 className="font-display text-sm font-semibold text-white whitespace-nowrap">
              {t.stripTitle}
            </h2>
            <span className="hidden truncate text-[11px] text-slate-400 sm:inline">
              {t.stripSubtitle}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {onToggleFixtureFaders && (
              <button
                type="button"
                onClick={onToggleFixtureFaders}
                aria-pressed={fixtureFadersOpen}
                title={
                  language === 'pt-PT'
                    ? 'Abrir faders dos equipamentos em janela flutuante'
                    : 'Open fixture faders in floating window'
                }
                className={`flex min-h-[32px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  fixtureFadersOpen
                    ? 'border-[#00B4FF] bg-[#00B4FF]/20 text-[#7AD8FF] shadow-[0_0_12px_rgba(0,180,255,0.25)]'
                    : 'border-[#00B4FF]/35 bg-[#00B4FF]/10 text-[#7AD8FF] hover:border-[#00B4FF]/70 hover:bg-[#00B4FF]/20 hover:text-white'
                }`}
              >
                <Sliders className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {language === 'pt-PT' ? 'Fixture Faders' : 'Fixture Faders'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setStripEquipOpen((v) => !v)}
              aria-expanded={stripEquipOpen}
              className={`flex min-h-[32px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                stripEquipOpen
                  ? 'border-amber-400 bg-amber-500 text-slate-950 shadow-[0_0_12px_rgba(245,158,11,0.35)]'
                  : customColorCount > 0
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                    : 'border-white/[0.08] bg-[#1A1F29] text-slate-200 hover:border-amber-400/50 hover:text-white'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              <span>
                {t.stripEquipBtn}
                {customColorCount > 0 ? ` (${customColorCount})` : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeMasterDimmer(100);
                onChangeGroupDimmers({...DEFAULT_GROUP_DIMMERS});
              }}
              className="min-h-[32px] rounded-md border border-white/[0.08] bg-[#1A1F29] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:border-white/25 hover:text-white whitespace-nowrap shrink-0"
            >
              {t.resetDimmers}
            </button>
            <button
              type="button"
              onClick={() => onChangeFlashFx({...flashFx, blackout: !flashFx.blackout})}
              aria-pressed={flashFx.blackout}
              className={`flex min-h-[32px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-bold transition-all whitespace-nowrap shrink-0 ${
                flashFx.blackout
                  ? 'border-rose-400 bg-rose-600 text-white shadow-[0_0_16px_rgba(239,68,68,0.5)]'
                  : 'border-rose-500/40 bg-[#1A1F29] text-rose-200 hover:border-rose-500/70 hover:bg-rose-500/15 hover:text-white'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                  flashFx.blackout ? 'bg-white shadow-[0_0_6px_#ffffff]' : 'bg-rose-500'
                }`}
              />
              <EyeOff className="h-3.5 w-3.5" />
              <span>{flashFx.blackout ? t.blackoutGeneralActive : t.blackoutGeneral}</span>
            </button>
            {onOpenFullWing && (
              <button
                type="button"
                onClick={() => onOpenFullWing('fixtures', activeFixture?.id)}
                className="min-h-[32px] rounded-md bg-[#00B4FF]/15 px-2.5 py-1 text-[11px] font-semibold text-[#7AD8FF] ring-1 ring-[#00B4FF]/40 transition-colors hover:bg-[#00B4FF]/25 whitespace-nowrap shrink-0"
              >
                {t.fixturesAndColorsArrow}
              </button>
            )}
          </div>
        </div>

        {/* Main Horizontal Fader Strip */}
        <div className="flex flex-1 items-stretch gap-1.5 overflow-x-auto pb-0.5">
          <ConsoleFader
            label={t.faderMaster}
            sublabel={t.faderMasterSub}
            value={masterDimmer}
            defaultValue={100}
            accent="white"
            heightClass="h-32"
            widthClass="min-w-[60px] flex-1"
            muted={flashFx.blackout}
            onChange={onChangeMasterDimmer}
            footer={
              <button
                type="button"
                onClick={() => onChangeFlashFx({...flashFx, blackout: !flashFx.blackout})}
                aria-pressed={flashFx.blackout}
                className={`flex min-h-[26px] w-full items-center justify-center gap-1 truncate rounded border px-1 text-[10px] font-bold transition-all ${
                  flashFx.blackout
                    ? 'border-rose-400 bg-rose-600 text-white shadow-[0_0_12px_rgba(239,68,68,0.55)]'
                    : 'border-rose-500/35 bg-[#1A1F29] text-rose-200 hover:bg-rose-500/25'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    flashFx.blackout ? 'bg-white shadow-[0_0_6px_#fff]' : 'bg-rose-500/80'
                  }`}
                />
                <span className="truncate">{flashFx.blackout ? 'BLACKOUT' : 'Blackout'}</span>
              </button>
            }
          />
          <ConsoleFader
            label={t.faderBeams}
            sublabel={t.faderGroupSub}
            value={groupDimmers.beam}
            defaultValue={100}
            accent="sky"
            heightClass="h-[104px]"
            widthClass="min-w-[60px] flex-1"
            muted={flashFx.blackout || groupMutes.beam}
            icon={
              <FixtureThumbnail
                type="moving_head"
                color="#38BDF8"
                active={groupDimmers.beam > 0 && !flashFx.blackout && !groupMutes.beam}
                size="sm"
              />
            }
            onChange={(val) => onChangeGroupDimmers({...groupDimmers, beam: val})}
            footer={
              onOpenFullWing && groupedFixtures.beam.length > 0 ? (
                <button
                  type="button"
                  onClick={() => handleJumpFromStripGroup('beam')}
                  title={groupedFixtures.beam.map((f) => f.name).join(', ')}
                  className="min-h-[24px] w-full truncate rounded border border-sky-500/40 bg-sky-500/15 px-1 text-[10px] font-bold text-sky-200 transition-colors hover:bg-sky-500/30"
                >
                  {t.groupFixturesBtn(groupedFixtures.beam.length)}
                </button>
              ) : undefined
            }
          />
          <ConsoleFader
            label={t.faderWash}
            sublabel={t.faderParBarSub}
            value={groupDimmers.wash}
            defaultValue={100}
            accent="emerald"
            heightClass="h-[104px]"
            widthClass="min-w-[60px] flex-1"
            muted={flashFx.blackout || groupMutes.wash}
            icon={
              <FixtureThumbnail
                type="led_par"
                color="#34D399"
                active={groupDimmers.wash > 0 && !flashFx.blackout && !groupMutes.wash}
                size="sm"
              />
            }
            onChange={(val) => onChangeGroupDimmers({...groupDimmers, wash: val})}
            footer={
              onOpenFullWing && groupedFixtures.wash.length > 0 ? (
                <button
                  type="button"
                  onClick={() => handleJumpFromStripGroup('wash')}
                  title={groupedFixtures.wash.map((f) => f.name).join(', ')}
                  className="min-h-[24px] w-full truncate rounded border border-emerald-500/40 bg-emerald-500/15 px-1 text-[10px] font-bold text-emerald-200 transition-colors hover:bg-emerald-500/30"
                >
                  {t.groupFixturesBtn(groupedFixtures.wash.length)}
                </button>
              ) : undefined
            }
          />
          <ConsoleFader
            label={t.faderBlinders}
            sublabel={t.faderFxGrpSub}
            value={groupDimmers.fx}
            defaultValue={100}
            accent="amber"
            heightClass="h-[104px]"
            widthClass="min-w-[60px] flex-1"
            muted={flashFx.blackout || groupMutes.fx}
            icon={
              <FixtureThumbnail
                type="blinder"
                color="#FBBF24"
                active={groupDimmers.fx > 0 && !flashFx.blackout && !groupMutes.fx}
                size="sm"
              />
            }
            onChange={(val) => onChangeGroupDimmers({...groupDimmers, fx: val})}
            footer={
              onOpenFullWing && groupedFixtures.fx.length > 0 ? (
                <button
                  type="button"
                  onClick={() => handleJumpFromStripGroup('fx')}
                  title={groupedFixtures.fx.map((f) => f.name).join(', ')}
                  className="min-h-[24px] w-full truncate rounded border border-amber-500/40 bg-amber-500/15 px-1 text-[10px] font-bold text-amber-200 transition-colors hover:bg-amber-500/30"
                >
                  {t.groupFixturesBtn(groupedFixtures.fx.length)}
                </button>
              ) : undefined
            }
          />
          <ConsoleFader
            label={t.faderSmoke}
            sublabel={t.faderHazeSub}
            value={groupDimmers.smoke}
            defaultValue={0}
            accent="indigo"
            heightClass="h-[104px]"
            widthClass="min-w-[60px] flex-1"
            muted={flashFx.blackout || groupMutes.smoke}
            icon={
              <FixtureThumbnail
                type="fogger"
                color="#818CF8"
                active={(groupDimmers.smoke > 0 || flashFx.smoke) && !flashFx.blackout && !groupMutes.smoke}
                size="sm"
              />
            }
            onChange={(val) => onChangeGroupDimmers({...groupDimmers, smoke: val})}
            footer={
              onOpenFullWing && groupedFixtures.smoke.length > 0 ? (
                <button
                  type="button"
                  onClick={() => handleJumpFromStripGroup('smoke')}
                  title={groupedFixtures.smoke.map((f) => f.name).join(', ')}
                  className="min-h-[24px] w-full truncate rounded border border-indigo-500/40 bg-indigo-500/15 px-1 text-[10px] font-bold text-indigo-200 transition-colors hover:bg-indigo-500/30"
                >
                  {t.groupFixturesBtn(groupedFixtures.smoke.length)}
                </button>
              ) : undefined
            }
          />

          <div className="mx-0.5 w-px shrink-0 bg-white/10" aria-hidden="true" />

          <ConsoleFader
            label={t.faderMoveSpd}
            sublabel="FX"
            value={moveFx.speed}
            defaultValue={55}
            accent="sky"
            heightClass="h-32"
            widthClass="min-w-[60px] flex-1"
            onChange={(val) => onChangeMoveFx({...moveFx, speed: val})}
          />
          <ConsoleFader
            label={t.faderMoveSize}
            sublabel="FX"
            value={moveFx.size}
            defaultValue={70}
            accent="sky"
            heightClass="h-32"
            widthClass="min-w-[60px] flex-1"
            onChange={(val) => onChangeMoveFx({...moveFx, size: val})}
          />
          <ConsoleFader
            label={t.faderColorSpd}
            sublabel="FX"
            value={colorFx.speed}
            defaultValue={55}
            accent="amber"
            heightClass="h-32"
            widthClass="min-w-[60px] flex-1"
            onChange={(val) => onChangeColorFx({...colorFx, speed: val})}
          />
          <ConsoleFader
            label={t.faderColorFade}
            sublabel="FX"
            value={colorFx.fade}
            defaultValue={50}
            accent="amber"
            heightClass="h-32"
            widthClass="min-w-[64px] flex-1"
            onChange={(val) => onChangeColorFx({...colorFx, fade: val})}
            footer={
              <button
                type="button"
                onClick={() => setStripEquipOpen((v) => !v)}
                className={`min-h-[24px] w-full rounded text-[10px] font-bold transition-colors ${
                  stripEquipOpen
                    ? 'bg-amber-500 text-slate-950'
                    : 'border border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/30'
                }`}
              >
                {t.faderEquipBtn}
              </button>
            }
          />
          <ConsoleFader
            label={t.faderBeamZoom}
            sublabel={t.faderOpticSub}
            value={beamFx.beamSpread}
            defaultValue={45}
            accent="emerald"
            heightClass="h-32"
            widthClass="min-w-[60px] flex-1"
            onChange={(val) => onChangeBeamFx({...beamFx, beamSpread: val})}
          />
          <ConsoleFader
            label={t.faderStrobe}
            sublabel="HZ"
            value={flashFx.strobeRate}
            min={1}
            max={25}
            defaultValue={14}
            unit="Hz"
            accent="rose"
            heightClass="h-32"
            widthClass="min-w-[60px] flex-1"
            onChange={(val) => onChangeFlashFx({...flashFx, strobeRate: val})}
          />
        </div>

        {/* All Individual Fixture Faders framed underneath inside the same window */}
        {!hideFixturesDeck && (
          <FixtureFadersBar
            embedded
            fixtures={fixtures}
            outputsRef={outputsRef}
            groupDimmers={groupDimmers}
            fixtureDimmers={fixtureDimmers}
            onChangeFixtureDimmer={onChangeFixtureDimmer}
            onResetAllFixtureDimmers={onResetAllFixtureDimmers}
            fixtureMutes={fixtureMutes}
            onToggleFixtureMute={onToggleFixtureMute}
            onUnmuteAllFixtures={onUnmuteAllFixtures}
            fixtureFlashes={fixtureFlashes}
            onSetFixtureFlash={onSetFixtureFlash}
            fixtureColors={fixtureColors}
            colorFx={colorFx}
            flashFx={flashFx}
          />
        )}

        {/* Inline Direct Equipment Color & Dimmer Access Drawer (Opened via Button) */}
        {stripEquipOpen && activeFixture && (
          <div className="rounded-lg border border-amber-500/35 bg-[#0A0B0E] p-3">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-amber-400" />
                <span className="text-xs font-semibold text-white">
                  {t.equipDrawerTitle}
                </span>
                <span className="text-[11px] text-slate-400">
                  {t.equipDrawerSubtitle}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {activeCustomHex && (
                  <button
                    type="button"
                    onClick={() => onChangeFixtureColor(activeFixture.id, null)}
                    className="min-h-[30px] rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                  >
                    {t.autoColorFx}
                  </button>
                )}
                {customColorCount > 0 && (
                  <button
                    type="button"
                    onClick={onClearAllFixtureColors}
                    className="min-h-[30px] rounded-md border border-white/[0.08] bg-[#1A1F29] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
                  >
                    {t.resetAllColors(customColorCount)}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setStripEquipOpen(false)}
                  className="min-h-[30px] rounded-md border border-white/[0.08] bg-[#1A1F29] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
                >
                  {t.closeBtn}
                </button>
              </div>
            </div>

            {/* Equipment selector strip */}
            <div className="mb-3 flex items-center gap-1.5 overflow-x-auto pb-1">
              {fixtures.map((f) => {
                const selected = f.id === activeFixture.id;
                const rgb = getFixtureLiveRgb(f);
                const hasCustom = Boolean(fixtureColors[f.id]);
                const dimVal = fixtureDimmers[f.id] ?? 100;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelectedFixtureId(f.id)}
                    className={`flex min-h-[34px] shrink-0 items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                      selected
                        ? 'border-[#00B4FF] bg-[#00B4FF]/18 text-white shadow-[0_0_10px_rgba(0,180,255,0.2)]'
                        : hasCustom
                          ? 'border-amber-500/45 bg-[#1A1F29] text-amber-100 hover:border-amber-400'
                          : 'border-white/[0.08] bg-[#1A1F29] text-slate-300 hover:border-white/20 hover:text-white'
                    }`}
                  >
                    <FixtureThumbnail
                      fixture={f}
                      color={`rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`}
                      active={!fixtureMutes[f.id] && dimVal > 0 && !flashFx.blackout}
                      size="xs"
                    />
                    <span>{f.name}</span>
                    <span className="font-mono-tabular text-[10px] text-slate-400">
                      {dimVal}%
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Equipment Quick Swatches + Picker + Dimmer */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_COLOR_SWATCHES.map((hex) => {
                  const isCurrent = activeCustomHex?.toUpperCase() === hex.toUpperCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onChangeFixtureColor(activeFixture.id, hex)}
                      aria-label={t.setHexOnFixtureAria(hex, activeFixture.name)}
                      className={`h-8 w-8 rounded-md border transition-transform hover:scale-105 ${
                        isCurrent ? 'border-white ring-2 ring-white/80' : 'border-white/20'
                      }`}
                      style={{backgroundColor: hex}}
                    />
                  );
                })}
                <label className="ml-1 flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#1A1F29] px-2 text-xs text-slate-200 hover:border-white/30">
                  <input
                    type="color"
                    aria-label={t.customColorForAria(activeFixture.name)}
                    value={activeHex}
                    onChange={(e) =>
                      onChangeFixtureColor(activeFixture.id, e.target.value.toUpperCase())
                    }
                    className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span className="font-mono-tabular text-[11px]">{activeHex}</span>
                </label>
              </div>

              <div className="flex min-w-[210px] flex-1 max-w-xs items-center gap-3">
                <span className="text-[11px] font-medium text-slate-300 whitespace-nowrap">
                  Dimmer {activeFixture.name}
                </span>
                {(() => {
                  const activeDimVal = fixtureDimmers[activeFixture.id] ?? 100;
                  const activeDimOpts = {
                    label: 'Dimmer',
                    accent: 'white' as const,
                    color: activeHex,
                  };
                  const activeDimColor = getFaderLevelColor(
                    activeDimVal,
                    0,
                    100,
                    activeDimOpts,
                  );
                  return (
                    <>
                      <input
                        type="range"
                        aria-label={t.dimmerFixtureLabel(activeFixture.name)}
                        min={0}
                        max={100}
                        value={activeDimVal}
                        onChange={(e) =>
                          onChangeFixtureDimmer(activeFixture.id, Number(e.target.value))
                        }
                        style={getConsoleSliderStyle(activeDimVal, 0, 100, activeDimOpts)}
                        className="console-slider w-full"
                      />
                      <span
                        className="console-readout min-w-[3.1rem] shrink-0 text-right font-semibold"
                        style={{color: activeDimVal > 0 ? activeDimColor.rgb : '#94A3B8'}}
                      >
                        {activeDimVal}%
                      </span>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        )}
      </section>
    );
  }

  // Full Fader Wing View
  const activeFixtureChannels = activeFixture
    ? getFixtureChannelLabels(activeFixture, language)
    : [];
  const activeFixtureOverrideChannels = activeFixture
    ? activeFixtureChannels
        .map((_, idx) => activeFixture.dmxStart + idx)
        .filter((ch) => typeof rawDmxOverrides[ch] === 'number')
    : [];

  return (
    <section className="rounded-xl border border-white/[0.08] bg-[#12151C] p-2.5 sm:p-3">
      {/* Header & Wing Sub-Tabs */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2">
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="font-display text-sm font-semibold text-white whitespace-nowrap">
            {t.wingTitle}
          </h2>
          <p className="hidden truncate text-[11px] text-slate-400 xl:block">
            {t.wingSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0A0B0E] p-0.5">
          {(
            [
              {id: 'groups', label: t.wingTabGroups},
              {id: 'fixtures', label: t.wingTabFixtures(fixtures.length)},
              {id: 'channels', label: t.wingTabChannels},
              {id: 'dmx512', label: t.wingTabDmx512},
              {id: 'universe', label: t.wingTabUniverse},
            ] as Array<{id: FaderWingTab; label: string}>
          ).map((tab) => {
            const active = wingTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setWingTab(tab.id)}
                className={`min-h-[32px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#00B4FF] text-slate-950 shadow-[0_0_10px_rgba(0,180,255,0.28)]'
                    : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sub-Tab 1: Groups & FX */}
      {wingTab === 'groups' && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[11px] font-medium text-slate-300">
              {t.wingGroupsHeader}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setWingTab('fixtures')}
                className="min-h-[30px] rounded-lg bg-[#00B4FF]/15 px-2.5 py-1 text-[11px] font-semibold text-[#7AD8FF] ring-1 ring-[#00B4FF]/40 hover:bg-[#00B4FF]/25 whitespace-nowrap shrink-0"
              >
                {t.wingColorPerFixArrow}
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeMasterDimmer(100);
                  onChangeGroupDimmers({beam: 100, wash: 100, fx: 100, smoke: groupDimmers.smoke});
                }}
                className="min-h-[30px] rounded-lg border border-white/[0.08] bg-[#1A1F29] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-white/20 hover:text-white whitespace-nowrap shrink-0"
              >
                {t.allGroups100}
              </button>
              <button
                type="button"
                onClick={() => onChangeGroupDimmers({beam: 0, wash: 0, fx: 0, smoke: 0})}
                className="min-h-[30px] rounded-lg border border-white/[0.08] bg-[#1A1F29] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-rose-500/40 hover:text-rose-300 whitespace-nowrap shrink-0"
              >
                {t.zeroGroups}
              </button>
              <button
                type="button"
                onClick={() => onChangeFlashFx({...flashFx, blackout: !flashFx.blackout})}
                aria-pressed={flashFx.blackout}
                className={`flex min-h-[30px] items-center gap-1.5 rounded-lg border px-3 py-1 text-[11px] font-bold transition-all active:scale-[0.98] whitespace-nowrap shrink-0 ${
                  flashFx.blackout
                    ? 'border-rose-400 bg-rose-600 text-white shadow-[0_0_16px_rgba(239,68,68,0.5)]'
                    : 'border-rose-500/45 bg-[#1A1F29] text-rose-200 hover:bg-rose-500/20 hover:text-white'
                }`}
              >
                <EyeOff className="h-3 w-3" />
                <span>{flashFx.blackout ? t.blackoutGeneralActive : t.blackoutGeneral}</span>
              </button>
            </div>
          </div>

          <div className="flex items-stretch gap-1.5 overflow-x-auto pb-0.5">
            <ConsoleFader
              label={t.faderMaster}
              sublabel={t.faderGlobalSub}
              value={masterDimmer}
              defaultValue={100}
              accent="white"
              compact
              heightClass="h-28 sm:h-32"
              widthClass="min-w-[62px] flex-1"
              muted={flashFx.blackout}
              onChange={onChangeMasterDimmer}
              footer={
                <button
                  type="button"
                  onClick={() => onChangeFlashFx({...flashFx, blackout: !flashFx.blackout})}
                  aria-pressed={flashFx.blackout}
                  className={`console-btn-compact min-h-[22px] w-full truncate rounded border px-1 font-bold transition-colors ${
                    flashFx.blackout
                      ? 'border-rose-400 bg-rose-500 text-white'
                      : 'border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/30'
                  }`}
                >
                  {flashFx.blackout ? 'BLACKOUT' : 'Blackout'}
                </button>
              }
            />
            <ConsoleFader
              label={t.faderBeams}
              sublabel={t.faderMovingSub}
              value={groupDimmers.beam}
              defaultValue={100}
              accent="sky"
              compact
              heightClass="h-[92px] sm:h-[104px]"
              widthClass="min-w-[62px] flex-1"
              muted={flashFx.blackout || groupMutes.beam}
              icon={
                <FixtureThumbnail
                  type="moving_head"
                  color="#38BDF8"
                  active={groupDimmers.beam > 0 && !flashFx.blackout && !groupMutes.beam}
                  size="sm"
                />
              }
              onChange={(val) => onChangeGroupDimmers({...groupDimmers, beam: val})}
              footer={
                groupedFixtures.beam.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => handleOpenGroupFixtures('beam')}
                    title={groupedFixtures.beam.map((f) => f.name).join(', ')}
                    className={`console-btn-compact min-h-[22px] w-full truncate rounded border px-1 font-bold transition-colors ${
                      groupInspectFilter === 'beam' &&
                      inlineGroupFixture &&
                      groupedFixtures.beam.some((f) => f.id === inlineGroupFixture.id)
                        ? 'border-sky-400 bg-sky-500 text-slate-950'
                        : 'border-sky-500/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/30'
                    }`}
                  >
                    {groupedFixtures.beam.length === 1
                      ? groupedFixtures.beam[0].name
                      : t.groupFixturesBtn(groupedFixtures.beam.length)}
                  </button>
                ) : undefined
              }
            />
            <ConsoleFader
              label={t.faderWash}
              sublabel={t.faderParBarSub}
              value={groupDimmers.wash}
              defaultValue={100}
              accent="emerald"
              compact
              heightClass="h-[92px] sm:h-[104px]"
              widthClass="min-w-[62px] flex-1"
              muted={flashFx.blackout || groupMutes.wash}
              icon={
                <FixtureThumbnail
                  type="led_par"
                  color="#34D399"
                  active={groupDimmers.wash > 0 && !flashFx.blackout && !groupMutes.wash}
                  size="sm"
                />
              }
              onChange={(val) => onChangeGroupDimmers({...groupDimmers, wash: val})}
              footer={
                groupedFixtures.wash.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => handleOpenGroupFixtures('wash')}
                    title={groupedFixtures.wash.map((f) => f.name).join(', ')}
                    className={`console-btn-compact min-h-[22px] w-full truncate rounded border px-1 font-bold transition-colors ${
                      groupInspectFilter === 'wash' &&
                      inlineGroupFixture &&
                      groupedFixtures.wash.some((f) => f.id === inlineGroupFixture.id)
                        ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                        : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/30'
                    }`}
                  >
                    {groupedFixtures.wash.length === 1
                      ? groupedFixtures.wash[0].name
                      : t.groupFixturesBtn(groupedFixtures.wash.length)}
                  </button>
                ) : undefined
              }
            />
            <ConsoleFader
              label={t.faderBlinders}
              sublabel={t.faderFxGrpSub}
              value={groupDimmers.fx}
              defaultValue={100}
              accent="amber"
              compact
              heightClass="h-[92px] sm:h-[104px]"
              widthClass="min-w-[62px] flex-1"
              muted={flashFx.blackout || groupMutes.fx}
              icon={
                <FixtureThumbnail
                  type="blinder"
                  color="#FBBF24"
                  active={groupDimmers.fx > 0 && !flashFx.blackout && !groupMutes.fx}
                  size="sm"
                />
              }
              onChange={(val) => onChangeGroupDimmers({...groupDimmers, fx: val})}
              footer={
                groupedFixtures.fx.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => handleOpenGroupFixtures('fx')}
                    title={groupedFixtures.fx.map((f) => f.name).join(', ')}
                    className={`console-btn-compact min-h-[22px] w-full truncate rounded border px-1 font-bold transition-colors ${
                      groupInspectFilter === 'fx' &&
                      inlineGroupFixture &&
                      groupedFixtures.fx.some((f) => f.id === inlineGroupFixture.id)
                        ? 'border-amber-400 bg-amber-500 text-slate-950'
                        : 'border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/30'
                    }`}
                  >
                    {groupedFixtures.fx.length === 1
                      ? groupedFixtures.fx[0].name
                      : t.groupFixturesBtn(groupedFixtures.fx.length)}
                  </button>
                ) : undefined
              }
            />
            <ConsoleFader
              label={t.faderSmoke}
              sublabel={t.faderHazeOutSub}
              value={groupDimmers.smoke}
              defaultValue={0}
              accent="indigo"
              compact
              heightClass="h-[92px] sm:h-[104px]"
              widthClass="min-w-[62px] flex-1"
              muted={flashFx.blackout || groupMutes.smoke}
              icon={
                <FixtureThumbnail
                  type="fogger"
                  color="#818CF8"
                  active={(groupDimmers.smoke > 0 || flashFx.smoke) && !flashFx.blackout && !groupMutes.smoke}
                  size="sm"
                />
              }
              onChange={(val) => onChangeGroupDimmers({...groupDimmers, smoke: val})}
              footer={
                groupedFixtures.smoke.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => handleOpenGroupFixtures('smoke')}
                    title={groupedFixtures.smoke.map((f) => f.name).join(', ')}
                    className={`console-btn-compact min-h-[22px] w-full truncate rounded border px-1 font-bold transition-colors ${
                      groupInspectFilter === 'smoke' &&
                      inlineGroupFixture &&
                      groupedFixtures.smoke.some((f) => f.id === inlineGroupFixture.id)
                        ? 'border-indigo-400 bg-indigo-500 text-slate-950'
                        : 'border-indigo-500/40 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/30'
                    }`}
                  >
                    {groupedFixtures.smoke.length === 1
                      ? groupedFixtures.smoke[0].name
                      : t.groupFixturesBtn(groupedFixtures.smoke.length)}
                  </button>
                ) : undefined
              }
            />

            <div className="mx-0.5 w-px shrink-0 bg-white/10" aria-hidden="true" />

            <ConsoleFader
              label={t.faderMoveSpd}
              sublabel="MOVE FX"
              value={moveFx.speed}
              defaultValue={55}
              accent="sky"
              compact
              heightClass="h-28 sm:h-32"
              widthClass="min-w-[62px] flex-1"
              onChange={(val) => onChangeMoveFx({...moveFx, speed: val})}
            />
            <ConsoleFader
              label={t.faderMoveSize}
              sublabel="MOVE FX"
              value={moveFx.size}
              defaultValue={70}
              accent="sky"
              compact
              heightClass="h-28 sm:h-32"
              widthClass="min-w-[62px] flex-1"
              onChange={(val) => onChangeMoveFx({...moveFx, size: val})}
            />
            <ConsoleFader
              label={t.faderFanMove}
              sublabel={t.faderPhaseSub}
              value={moveFx.fan}
              min={-100}
              max={100}
              defaultValue={35}
              unit=""
              accent="sky"
              compact
              heightClass="h-28 sm:h-32"
              widthClass="min-w-[62px] flex-1"
              onChange={(val) => onChangeMoveFx({...moveFx, fan: val})}
            />
            <ConsoleFader
              label={t.faderColorSpd}
              sublabel="COLOR FX"
              value={colorFx.speed}
              defaultValue={55}
              accent="amber"
              compact
              heightClass="h-28 sm:h-32"
              widthClass="min-w-[62px] flex-1"
              onChange={(val) => onChangeColorFx({...colorFx, speed: val})}
            />
            <ConsoleFader
              label={t.faderColorFade}
              sublabel={t.faderSmoothSub}
              value={colorFx.fade}
              defaultValue={50}
              accent="amber"
              compact
              heightClass="h-28 sm:h-32"
              widthClass="min-w-[62px] flex-1"
              onChange={(val) => onChangeColorFx({...colorFx, fade: val})}
              footer={
                <button
                  type="button"
                  onClick={() => setWingTab('fixtures')}
                  className="console-btn-compact min-h-[22px] w-full rounded border border-amber-500/40 bg-amber-500/15 px-1 font-bold text-amber-200 transition-colors hover:bg-amber-500/30"
                >
                  {t.faderEquipBtn}
                </button>
              }
            />
            <ConsoleFader
              label={t.faderShiftColor}
              sublabel={t.faderSpreadSub}
              value={colorFx.shift}
              defaultValue={45}
              accent="amber"
              compact
              heightClass="h-28 sm:h-32"
              widthClass="min-w-[62px] flex-1"
              onChange={(val) => onChangeColorFx({...colorFx, shift: val})}
            />
            <ConsoleFader
              label={t.faderBeamZoom}
              sublabel={t.faderOpticSub}
              value={beamFx.beamSpread}
              defaultValue={45}
              accent="emerald"
              compact
              heightClass="h-28 sm:h-32"
              widthClass="min-w-[62px] flex-1"
              onChange={(val) => onChangeBeamFx({...beamFx, beamSpread: val})}
            />
            <ConsoleFader
              label={t.faderStrobeHzLabel}
              sublabel={t.faderFlashFxSub}
              value={flashFx.strobeRate}
              min={1}
              max={25}
              defaultValue={14}
              unit="Hz"
              accent="rose"
              compact
              heightClass="h-28 sm:h-32"
              widthClass="min-w-[62px] flex-1"
              onChange={(val) => onChangeFlashFx({...flashFx, strobeRate: val})}
            />
          </div>

          {/* Automatic Per-Fixture Individual Faders Quick Access Bar inside Fader Groups */}
          <div className="rounded-xl border border-white/[0.08] bg-[#0A0B0E] p-2.5">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <Sliders className="h-3.5 w-3.5 text-[#00B4FF]" />
                <span className="text-[11px] font-semibold text-white">
                  {t.groupFixturesStripTitle}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-0.5 rounded-lg border border-white/[0.08] bg-[#12151C] p-0.5">
                {(
                  [
                    {id: 'all', label: `${t.groupFixturesFilterAll} (${fixtures.length})`},
                    {id: 'beam', label: `${t.faderBeams} (${groupedFixtures.beam.length})`},
                    {id: 'wash', label: `${t.faderWash} (${groupedFixtures.wash.length})`},
                    {id: 'fx', label: `${t.faderBlinders} (${groupedFixtures.fx.length})`},
                    {id: 'smoke', label: `${t.faderSmoke} (${groupedFixtures.smoke.length})`},
                  ] as const
                ).map((flt) => {
                  const active = groupInspectFilter === flt.id;
                  return (
                    <button
                      key={flt.id}
                      type="button"
                      onClick={() => setGroupInspectFilter(flt.id)}
                      className={`min-h-[26px] rounded-md px-2 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#00B4FF] text-slate-950'
                          : 'text-slate-400 hover:bg-white/[0.04] hover:text-white'
                      }`}
                    >
                      {flt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {visibleGroupFixtures.length === 0 ? (
              <div className="py-2 text-center text-xs text-slate-400">
                {t.groupFixturesEmptyInGroup}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1">
                {visibleGroupFixtures.map((f) => {
                  const isOpen = inlineGroupFixture?.id === f.id;
                  const liveRgb = getFixtureLiveRgb(f);
                  const hasOverride = Array.from(
                    {length: f.channelCount},
                    (_, i) => f.dmxStart + i,
                  ).some((ch) => typeof rawDmxOverrides[ch] === 'number');
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        if (isOpen) {
                          setInlineGroupFixtureId(null);
                        } else {
                          setInlineGroupFixtureId(f.id);
                          setSelectedFixtureId(f.id);
                        }
                      }}
                      className={`flex min-h-[30px] items-center gap-1.5 rounded-md border px-2 py-1 text-left text-[11px] transition-colors ${
                        isOpen
                          ? 'border-[#00B4FF] bg-[#00B4FF]/20 text-white'
                          : hasOverride
                            ? 'border-amber-500/45 bg-[#1A1F29] text-amber-100 hover:border-amber-400'
                            : 'border-white/[0.08] bg-[#1A1F29] text-slate-200 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <FixtureThumbnail
                        fixture={f}
                        color={`rgb(${liveRgb.r}, ${liveRgb.g}, ${liveRgb.b})`}
                        active={!fixtureMutes[f.id] && (fixtureDimmers[f.id] ?? 100) > 0 && !flashFx.blackout}
                        size="xs"
                      />
                      <span className="font-semibold whitespace-nowrap">{f.name}</span>
                      <span className="font-mono-tabular text-[10.5px] text-slate-400 whitespace-nowrap">
                        CH {String(f.dmxStart).padStart(3, '0')} · {f.channelCount}ch
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Inline Individual Channel Faders for Selected Equipment */}
            {inlineGroupFixture && (
              <div className="mt-2 border-t border-white/[0.08] pt-2">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FixtureThumbnail
                      fixture={inlineGroupFixture}
                      color={`rgb(${getFixtureLiveRgb(inlineGroupFixture).r}, ${getFixtureLiveRgb(inlineGroupFixture).g}, ${getFixtureLiveRgb(inlineGroupFixture).b})`}
                      active={!fixtureMutes[inlineGroupFixture.id] && !flashFx.blackout}
                      size="sm"
                    />
                    <div className="flex flex-wrap items-baseline gap-2 min-w-0">
                      <div className="truncate text-xs font-semibold text-white">
                        {t.groupInlineChannelsTitle(
                          inlineGroupFixture.name,
                          inlineGroupFixtureChannels.length,
                        )}
                      </div>
                      <div className="truncate font-mono-tabular text-[10px] text-slate-400">
                        {inlineGroupFixture.manufacturer
                          ? `${inlineGroupFixture.manufacturer} · `
                          : ''}
                        {inlineGroupFixture.model} · CH{' '}
                        {String(inlineGroupFixture.dmxStart).padStart(3, '0')}–
                        {String(
                          inlineGroupFixture.dmxStart + inlineGroupFixture.channelCount - 1,
                        ).padStart(3, '0')}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {inlineGroupOverrideChannels.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onClearRawDmxOverrides(inlineGroupOverrideChannels)}
                        className="flex min-h-[28px] items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>{t.releaseFixture(inlineGroupOverrideChannels.length)}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFixtureId(inlineGroupFixture.id);
                        setWingTab('fixtures');
                      }}
                      className="min-h-[28px] rounded-md border border-white/[0.08] bg-[#1A1F29] px-2 py-0.5 text-[10px] font-medium text-slate-200 hover:text-white whitespace-nowrap shrink-0"
                    >
                      {t.btnColorEdit}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFixtureId(inlineGroupFixture.id);
                        setWingTab('channels');
                      }}
                      className="min-h-[28px] rounded-md bg-[#00B4FF]/15 px-2 py-0.5 text-[10px] font-semibold text-[#7AD8FF] ring-1 ring-[#00B4FF]/40 hover:bg-[#00B4FF]/25 whitespace-nowrap shrink-0"
                    >
                      {t.groupOpenChannelsTab}
                    </button>
                    <button
                      type="button"
                      onClick={() => setInlineGroupFixtureId(null)}
                      aria-label={t.closeBtn}
                      className="flex min-h-[28px] items-center gap-1 rounded-md border border-white/[0.08] bg-[#1A1F29] px-2 py-0.5 text-[10px] font-medium text-slate-300 hover:text-white whitespace-nowrap shrink-0"
                    >
                      <X className="h-3 w-3" />
                      <span>{t.closeBtn}</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-stretch gap-1 overflow-x-auto pb-0.5">
                  {inlineGroupFixtureChannels.map((chLabel, idx) => {
                    const dmxCh = inlineGroupFixture.dmxStart + idx;
                    if (dmxCh > 512) return null;
                    const overridden = typeof rawDmxOverrides[dmxCh] === 'number';
                    const val = overridden
                      ? rawDmxOverrides[dmxCh]
                      : (universeRef.current[dmxCh - 1] ?? 0);
                    const chAccent = overridden ? 'amber' : 'sky';
                    const chColor = getFaderLevelColor(val, 0, 255, {
                      label: chLabel,
                      accent: chAccent,
                    });

                    return (
                      <ConsoleFader
                        key={dmxCh}
                        label={chLabel}
                        sublabel={`DMX ${String(dmxCh).padStart(3, '0')}`}
                        value={val}
                        min={0}
                        max={255}
                        unit=""
                        accent={chAccent}
                        compact
                        heightClass="h-24 sm:h-28"
                        widthClass="min-w-[60px] flex-1 max-w-[96px]"
                        isOverridden={overridden}
                        onChange={(nextVal) => onSetRawDmxOverride(dmxCh, nextVal)}
                        onReset={() => onSetRawDmxOverride(dmxCh, null)}
                        footer={
                          <button
                            type="button"
                            disabled={!overridden}
                            onClick={() => onSetRawDmxOverride(dmxCh, null)}
                            style={
                              val > 0
                                ? {
                                    backgroundColor: chColor.rgba(overridden ? 0.24 : 0.12),
                                    color: chColor.rgb,
                                  }
                                : undefined
                            }
                            className={`console-btn-compact min-h-[20px] w-full rounded px-1 font-semibold transition-colors ${
                              overridden
                                ? val > 0
                                  ? 'hover:brightness-110'
                                  : 'bg-amber-500/20 text-amber-200 hover:bg-amber-500/35'
                                : val > 0
                                  ? 'cursor-default'
                                  : 'bg-white/5 text-slate-600 cursor-default'
                            }`}
                          >
                            {overridden ? t.btnRelease : t.btnAutoFx}
                          </button>
                        }
                      />
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-Tab 2: Individual Fixtures — Dimmers + Per-Equipment Color & RGB Fade */}
      {wingTab === 'fixtures' && (
        <div className="space-y-2.5">
          {/* Selected Equipment Color & RGB Fader Deck */}
          {activeFixture && (
            <div className="rounded-xl border border-white/[0.08] bg-[#0A0B0E] p-2.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-1.5">
                <div className="flex items-center gap-2">
                  <FixtureThumbnail
                    fixture={activeFixture}
                    color={activeHex}
                    active={!fixtureMutes[activeFixture.id] && (fixtureDimmers[activeFixture.id] ?? 100) > 0 && !flashFx.blackout}
                    size="md"
                  />
                  <div className="flex flex-wrap items-baseline gap-2">
                    <div className="text-xs font-semibold text-white">
                      {t.fixtureColorFadeDimmerTitle(activeFixture.name)}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono-tabular">
                      CH {String(activeFixture.dmxStart).padStart(3, '0')} ·{' '}
                      {activeCustomHex
                        ? t.fixedColorBadge(activeCustomHex)
                        : t.followingGlobalColorFx}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {activeCustomHex && (
                    <button
                      type="button"
                      onClick={() => onChangeFixtureColor(activeFixture.id, null)}
                      className="min-h-[30px] rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                    >
                      {t.returnToColorFx}
                    </button>
                  )}
                  {customColorCount > 0 && (
                    <button
                      type="button"
                      onClick={onClearAllFixtureColors}
                      className="min-h-[30px] rounded-lg border border-white/[0.08] bg-[#1A1F29] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:text-white"
                    >
                      {t.clearColorsCount(customColorCount)}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onResetAllFixtureDimmers}
                    className="min-h-[30px] rounded-lg border border-white/[0.08] bg-[#1A1F29] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:text-white"
                  >
                    {t.allDimmers100}
                  </button>
                  <button
                    type="button"
                    onClick={onUnmuteAllFixtures}
                    className="min-h-[30px] rounded-lg border border-white/[0.08] bg-[#1A1F29] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:text-white"
                  >
                    {t.unmuteAll}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
                {/* Color Palette & Picker for Selected Equipment */}
                <div className="flex flex-col justify-between gap-2 lg:col-span-6">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span className="font-medium text-slate-300">
                        {t.quickPaletteFor(activeFixture.name)}
                      </span>
                      <label className="flex cursor-pointer items-center gap-1.5 text-slate-300">
                        <span className="font-mono-tabular">{activeHex}</span>
                        <input
                          type="color"
                          aria-label={t.customColorForAria(activeFixture.name)}
                          value={activeHex}
                          onChange={(e) =>
                            onChangeFixtureColor(
                              activeFixture.id,
                              e.target.value.toUpperCase(),
                            )
                          }
                          className="h-6 w-8 cursor-pointer rounded border border-white/20 bg-transparent p-0"
                        />
                      </label>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {QUICK_COLOR_SWATCHES.map((hex) => {
                        const isSelected =
                          activeCustomHex?.toUpperCase() === hex.toUpperCase();
                        return (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => onChangeFixtureColor(activeFixture.id, hex)}
                            aria-label={t.setHexOnFixtureAria(hex, activeFixture.name)}
                            className={`h-7 rounded-md border transition-transform hover:scale-105 ${
                              isSelected
                                ? 'border-white ring-2 ring-white/80'
                                : 'border-white/15'
                            }`}
                            style={{backgroundColor: hex}}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <p className="text-[10px] leading-tight text-slate-400">
                    {t.fixturePaletteTip}
                  </p>
                </div>

                {/* Vertical Faders for Selected Equipment: Dimmer, Color Fade, Red, Green, Blue */}
                <div className="flex items-stretch gap-1.5 overflow-x-auto pb-0.5 lg:col-span-6 lg:justify-end">
                  <ConsoleFader
                    label="Dimmer"
                    sublabel={activeFixture.name}
                    value={fixtureDimmers[activeFixture.id] ?? 100}
                    defaultValue={100}
                    accent="white"
                    compact
                    heightClass="h-[88px] sm:h-24"
                    widthClass="min-w-[62px] flex-1 max-w-[84px]"
                    icon={
                      <FixtureThumbnail
                        fixture={activeFixture}
                        color={activeHex}
                        active={!fixtureMutes[activeFixture.id] && (fixtureDimmers[activeFixture.id] ?? 100) > 0 && !flashFx.blackout}
                        size="sm"
                      />
                    }
                    muted={Boolean(fixtureMutes[activeFixture.id])}
                    onChange={(val) => onChangeFixtureDimmer(activeFixture.id, val)}
                  />
                  <ConsoleFader
                    label={t.faderColorFade}
                    sublabel={t.faderSmoothSub}
                    value={colorFx.fade}
                    defaultValue={50}
                    accent="amber"
                    compact
                    heightClass="h-24 sm:h-28"
                    widthClass="min-w-[62px] flex-1 max-w-[84px]"
                    onChange={(val) => onChangeColorFx({...colorFx, fade: val})}
                  />
                  <ConsoleFader
                    label={t.faderRed}
                    sublabel="RGB"
                    value={activeRgb.r}
                    min={0}
                    max={255}
                    unit=""
                    accent="rose"
                    compact
                    heightClass="h-24 sm:h-28"
                    widthClass="min-w-[60px] flex-1 max-w-[82px]"
                    isOverridden={Boolean(activeCustomHex)}
                    onChange={(rVal) =>
                      onChangeFixtureColor(
                        activeFixture.id,
                        rgbToHex(rVal, activeRgb.g, activeRgb.b),
                      )
                    }
                  />
                  <ConsoleFader
                    label={t.faderGreen}
                    sublabel="RGB"
                    value={activeRgb.g}
                    min={0}
                    max={255}
                    unit=""
                    accent="emerald"
                    compact
                    heightClass="h-24 sm:h-28"
                    widthClass="min-w-[60px] flex-1 max-w-[82px]"
                    isOverridden={Boolean(activeCustomHex)}
                    onChange={(gVal) =>
                      onChangeFixtureColor(
                        activeFixture.id,
                        rgbToHex(activeRgb.r, gVal, activeRgb.b),
                      )
                    }
                  />
                  <ConsoleFader
                    label={t.faderBlue}
                    sublabel="RGB"
                    value={activeRgb.b}
                    min={0}
                    max={255}
                    unit=""
                    accent="sky"
                    compact
                    heightClass="h-24 sm:h-28"
                    widthClass="min-w-[60px] flex-1 max-w-[82px]"
                    isOverridden={Boolean(activeCustomHex)}
                    onChange={(bVal) =>
                      onChangeFixtureColor(
                        activeFixture.id,
                        rgbToHex(activeRgb.r, activeRgb.g, bVal),
                      )
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {/* Horizontal Rack of All Fixture Dimmers + Direct Color Button */}
          <div className="flex items-stretch gap-1.5 overflow-x-auto pb-1">
            {fixtures.map((f) => {
              const dimVal = fixtureDimmers[f.id] ?? 100;
              const isMuted = Boolean(fixtureMutes[f.id]);
              const isFlashing = Boolean(fixtureFlashes[f.id]);
              const customHex = fixtureColors[f.id];
              const isSelected = f.id === activeFixture?.id;
              const liveRgb = getFixtureLiveRgb(f);
              const liveColor = `rgb(${liveRgb.r}, ${liveRgb.g}, ${liveRgb.b})`;
              const accent =
                f.group === 'beam' ? 'sky' : f.group === 'wash' ? 'emerald' : 'amber';

              return (
                <ConsoleFader
                  key={f.id}
                  label={f.name}
                  sublabel={`CH ${String(f.dmxStart).padStart(3, '0')}`}
                  value={dimVal}
                  defaultValue={100}
                  accent={accent}
                  faderColor={customHex}
                  compact
                  heightClass="h-[88px] sm:h-24"
                  widthClass="min-w-[74px] flex-1"
                  muted={isMuted}
                  isOverridden={isSelected || Boolean(customHex)}
                  colorDot={liveColor}
                  icon={
                    <FixtureThumbnail
                      fixture={f}
                      color={customHex || liveColor}
                      active={!isMuted && dimVal > 0 && !flashFx.blackout}
                      size="md"
                    />
                  }
                  onChange={(val) => onChangeFixtureDimmer(f.id, val)}
                  footer={
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => setSelectedFixtureId(f.id)}
                        className={`console-btn-compact flex min-h-[24px] w-full items-center justify-center gap-1 rounded border px-1 font-semibold transition-all ${
                          isSelected
                            ? 'border-[#00B4FF] bg-[#00B4FF] text-slate-950 shadow-[0_0_10px_rgba(0,180,255,0.35)]'
                            : customHex
                              ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                              : 'border-white/[0.08] bg-[#1A1F29] text-slate-200 hover:border-white/25'
                        }`}
                      >
                        <span
                          className="h-2 w-2 shrink-0 rounded-sm border border-black/30"
                          style={{backgroundColor: customHex || liveColor}}
                          aria-hidden="true"
                        />
                        <span className="truncate">{customHex ? t.btnFixedColor : t.btnColorEdit}</span>
                      </button>

                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() => onToggleFixtureMute(f.id)}
                          aria-pressed={isMuted}
                          className={`console-btn-compact flex min-h-[26px] items-center justify-center gap-0.5 rounded border px-0.5 font-bold transition-all ${
                            isMuted
                              ? 'border-rose-400 bg-rose-600 text-white shadow-[0_0_10px_rgba(239,68,68,0.5)]'
                              : 'border-white/[0.08] bg-[#1A1F29] text-slate-300 hover:border-rose-500/40 hover:text-white'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              isMuted ? 'bg-white shadow-[0_0_5px_#fff]' : 'bg-rose-500/40'
                            }`}
                          />
                          <span>{t.btnMute}</span>
                        </button>
                        <button
                          type="button"
                          onPointerDown={() => onSetFixtureFlash(f.id, true)}
                          onPointerUp={() => onSetFixtureFlash(f.id, false)}
                          onPointerLeave={() => onSetFixtureFlash(f.id, false)}
                          onPointerCancel={() => onSetFixtureFlash(f.id, false)}
                          className={`console-btn-compact flex min-h-[26px] touch-none select-none items-center justify-center gap-0.5 rounded border px-0.5 font-bold transition-all ${
                            isFlashing
                              ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.65)]'
                              : 'border-white/[0.08] bg-[#1A1F29] text-slate-300 hover:border-amber-400/50 hover:text-white'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              isFlashing ? 'bg-slate-950' : 'bg-amber-400/40'
                            }`}
                          />
                          <span>{t.btnFlash}</span>
                        </button>
                      </div>
                    </div>
                  }
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Sub-Tab 3: Per-Fixture Raw Channel Faders */}
      {wingTab === 'channels' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {fixtures.map((f) => {
                const selected = f.id === activeFixture?.id;
                const hasAnyOverride = Array.from(
                  {length: f.channelCount},
                  (_, i) => f.dmxStart + i,
                ).some((ch) => typeof rawDmxOverrides[ch] === 'number');
                const rgb = getFixtureLiveRgb(f);
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelectedFixtureId(f.id)}
                    className={`flex min-h-[30px] shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      selected
                        ? 'border-[#00B4FF] bg-[#00B4FF]/20 text-white'
                        : hasAnyOverride
                          ? 'border-amber-500/50 bg-amber-500/10 text-amber-200'
                          : 'border-white/[0.08] bg-[#1A1F29] text-slate-300 hover:text-white'
                    }`}
                  >
                    <FixtureThumbnail
                      fixture={f}
                      color={`rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`}
                      active={!fixtureMutes[f.id] && !flashFx.blackout}
                      size="xs"
                    />
                    <span>{f.name}</span>
                  </button>
                );
              })}
            </div>

            {activeFixtureOverrideChannels.length > 0 && (
              <button
                type="button"
                onClick={() => onClearRawDmxOverrides(activeFixtureOverrideChannels)}
                className="flex min-h-[30px] items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{t.releaseFixture(activeFixtureOverrideChannels.length)}</span>
              </button>
            )}
          </div>

          {activeFixture ? (
            <div className="flex items-stretch gap-1.5 overflow-x-auto pb-0.5">
              {activeFixtureChannels.map((chLabel, idx) => {
                const dmxCh = activeFixture.dmxStart + idx;
                if (dmxCh > 512) return null;
                const overridden = typeof rawDmxOverrides[dmxCh] === 'number';
                const val = overridden
                  ? rawDmxOverrides[dmxCh]
                  : (universeRef.current[dmxCh - 1] ?? 0);
                const chAccent = overridden ? 'amber' : 'sky';
                const chColor = getFaderLevelColor(val, 0, 255, {
                  label: chLabel,
                  accent: chAccent,
                });

                return (
                  <ConsoleFader
                    key={dmxCh}
                    label={chLabel}
                    sublabel={`DMX ${String(dmxCh).padStart(3, '0')}`}
                    value={val}
                    min={0}
                    max={255}
                    unit=""
                    accent={chAccent}
                    compact
                    heightClass="h-32 sm:h-36"
                    widthClass="min-w-[60px] flex-1 max-w-[96px]"
                    isOverridden={overridden}
                    onChange={(nextVal) => onSetRawDmxOverride(dmxCh, nextVal)}
                    onReset={() => onSetRawDmxOverride(dmxCh, null)}
                    footer={
                      <button
                        type="button"
                        disabled={!overridden}
                        onClick={() => onSetRawDmxOverride(dmxCh, null)}
                        style={
                          val > 0
                            ? {
                                backgroundColor: chColor.rgba(overridden ? 0.24 : 0.12),
                                color: chColor.rgb,
                              }
                            : undefined
                        }
                        className={`console-btn-compact min-h-[22px] w-full rounded px-1 font-semibold transition-colors ${
                          overridden
                            ? val > 0
                              ? 'hover:brightness-110'
                              : 'bg-amber-500/20 text-amber-200 hover:bg-amber-500/35'
                            : val > 0
                              ? 'cursor-default'
                              : 'bg-white/5 text-slate-600 cursor-default'
                        }`}
                      >
                        {overridden ? t.btnRelease : t.btnAutoFx}
                      </button>
                    }
                  />
                );
              })}
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-slate-400">
              {t.noFixturesPatched}
            </div>
          )}
        </div>
      )}

      {/* Sub-Tab 4: Raw DMX 512 Universe Banks (16 channels per bank) */}
      {wingTab === 'dmx512' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            {/* Range Toggle + Bank Grid */}
            <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
              <div className="flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-[#0A0B0E] p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (dmxBank >= 16) setDmxBank(dmxBank - 16);
                  }}
                  className={`min-h-[26px] rounded-md px-2 py-0.5 font-mono-tabular text-[10px] font-semibold transition-colors whitespace-nowrap ${
                    dmxBank < 16
                      ? 'bg-[#00B4FF] text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  001–256
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (dmxBank < 16) setDmxBank(dmxBank + 16);
                  }}
                  className={`min-h-[26px] rounded-md px-2 py-0.5 font-mono-tabular text-[10px] font-semibold transition-colors whitespace-nowrap ${
                    dmxBank >= 16
                      ? 'bg-[#00B4FF] text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  257–512
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1 sm:grid-cols-8 2xl:grid-cols-16 flex-1 min-w-[260px]">
                {Array.from({length: 16}, (_, idx) => {
                  const bankIdx = (dmxBank >= 16 ? 16 : 0) + idx;
                  const startCh = bankIdx * 16 + 1;
                  const endCh = startCh + 15;
                  const isActive = dmxBank === bankIdx;
                  let bankPeak = 0;
                  let bankPeakCh = startCh;
                  for (let ch = startCh; ch <= endCh; ch++) {
                    const chVal =
                      typeof rawDmxOverrides[ch] === 'number'
                        ? rawDmxOverrides[ch]
                        : (universeRef.current[ch - 1] ?? 0);
                    if (chVal > bankPeak) {
                      bankPeak = chVal;
                      bankPeakCh = ch;
                    }
                  }
                  const peakOwner = channelOwnerMap.get(bankPeakCh);
                  const peakCustomLabel = customChannelLabels[bankPeakCh];
                  const peakOverridden = typeof rawDmxOverrides[bankPeakCh] === 'number';
                  const bankColor = getFaderLevelColor(bankPeak, 0, 255, {
                    label: peakOwner?.label || peakCustomLabel,
                    accent: peakOverridden ? 'amber' : peakOwner ? 'sky' : 'white',
                  });
                  return (
                    <button
                      key={bankIdx}
                      type="button"
                      onClick={() => setDmxBank(bankIdx)}
                      style={
                        bankPeak > 0
                          ? {
                              borderColor: isActive
                                ? bankColor.rgb
                                : bankColor.rgba(0.45),
                              backgroundColor: isActive
                                ? bankColor.rgba(0.24)
                                : bankColor.rgba(0.1),
                              boxShadow: isActive
                                ? `0 0 12px ${bankColor.rgba(0.32)}`
                                : undefined,
                            }
                          : undefined
                      }
                      className={`relative min-h-[26px] overflow-hidden rounded border px-1.5 py-0.5 font-mono-tabular text-[clamp(0.58rem,0.68vw,0.68rem)] font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? bankPeak > 0
                            ? 'text-white font-bold'
                            : 'border-[#00B4FF] bg-[#00B4FF] text-slate-950 font-bold'
                          : 'border-white/[0.08] bg-[#1A1F29] text-slate-300 hover:bg-[#222938]'
                      }`}
                    >
                      <span>
                        {String(startCh).padStart(3, '0')}-{String(endCh).padStart(3, '0')}
                      </span>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] transition-all duration-100"
                        style={{
                          backgroundColor: bankPeak > 0 ? bankColor.rgb : 'transparent',
                          width: `${bankColor.pct}%`,
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {overrideCount > 0 && (
              <button
                type="button"
                onClick={() => onClearRawDmxOverrides()}
                className="flex min-h-[26px] items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{t.releaseAllCount(overrideCount)}</span>
              </button>
            )}
          </div>

          <div className="flex items-stretch gap-1 overflow-x-auto pb-0.5">
            {Array.from({length: 16}, (_, offset) => {
              const dmxCh = dmxBank * 16 + offset + 1;
              if (dmxCh > 512) return null;
              const owner = channelOwnerMap.get(dmxCh);
              const customLabel = customChannelLabels[dmxCh];
              const overridden = typeof rawDmxOverrides[dmxCh] === 'number';
              const val = overridden
                ? rawDmxOverrides[dmxCh]
                : (universeRef.current[dmxCh - 1] ?? 0);
              const chAccent = overridden ? 'amber' : owner ? 'sky' : 'white';
              const chColor = getFaderLevelColor(val, 0, 255, {
                label: owner?.label || customLabel,
                accent: chAccent,
              });

              return (
                <ConsoleFader
                  key={dmxCh}
                  label={owner ? owner.label : customLabel || `CH ${String(dmxCh).padStart(3, '0')}`}
                  sublabel={
                    owner
                      ? `${String(dmxCh).padStart(3, '0')} · ${owner.fixtureName}`
                      : `DMX ${String(dmxCh).padStart(3, '0')}`
                  }
                  value={val}
                  min={0}
                  max={255}
                  unit=""
                  accent={chAccent}
                  compact
                  heightClass="h-28 sm:h-32"
                  widthClass="min-w-[58px] flex-1"
                  isOverridden={overridden}
                  icon={
                    owner?.fixture ? (
                      <FixtureThumbnail
                        fixture={owner.fixture}
                        color={chColor.rgb}
                        active={val > 0 && !flashFx.blackout}
                        size="sm"
                      />
                    ) : undefined
                  }
                  onChange={(nextVal) => onSetRawDmxOverride(dmxCh, nextVal)}
                  onReset={() => onSetRawDmxOverride(dmxCh, null)}
                  footer={
                    <button
                      type="button"
                      disabled={!overridden}
                      onClick={() => onSetRawDmxOverride(dmxCh, null)}
                      style={
                        val > 0
                          ? {
                              backgroundColor: chColor.rgba(overridden ? 0.24 : 0.12),
                              color: chColor.rgb,
                            }
                          : undefined
                      }
                      className={`console-btn-compact min-h-[22px] w-full rounded px-1 font-semibold transition-colors ${
                        overridden
                          ? val > 0
                            ? 'hover:brightness-110'
                            : 'bg-amber-500/20 text-amber-200 hover:bg-amber-500/35'
                          : val > 0
                            ? 'cursor-default'
                            : 'bg-white/5 text-slate-600 cursor-default'
                      }`}
                    >
                      {overridden ? t.btnRelShort : t.btnLive}
                    </button>
                  }
                />
              );
            })}
          </div>
        </div>
      )}
      {/* Sub-Tab 5: Live 512-Channel Universe Monitor (Hex & Decimal) */}
      {wingTab === 'universe' && (
        <UniverseMonitor
          universeRef={universeRef}
          channelOwnerMap={channelOwnerMap}
          rawDmxOverrides={rawDmxOverrides}
          onSetRawDmxOverride={onSetRawDmxOverride}
          onClearRawDmxOverrides={onClearRawDmxOverrides}
        />
      )}
    </section>
  );
}
