import {useState} from 'react';
import {EyeOff, SlidersHorizontal} from 'lucide-react';
import {DEFAULT_GROUP_DIMMERS} from '../engine/dmxEngine';
import {useLanguage} from '../i18n/LanguageContext';
import {Fixture, FlashFxState, GroupDimmerState} from '../types/dmx';
import {ConsoleFader} from './ConsoleFader';
import {FloatingGroupFadersWindow} from './FloatingGroupFadersWindow';

interface DimmerRailPanelProps {
  masterDimmer: number;
  onChangeMasterDimmer: (val: number) => void;
  groupDimmers: GroupDimmerState;
  onChangeGroupDimmers: (next: GroupDimmerState) => void;
  flashFx: FlashFxState;
  onChangeFlashFx: (next: FlashFxState) => void;
  fixtures: Fixture[];
  fixtureDimmers: Record<string, number>;
  onChangeFixtureDimmer: (fixtureId: string, val: number) => void;
  onResetAllFixtureDimmers: () => void;
  fixtureMutes: Record<string, boolean>;
  onToggleFixtureMute: (fixtureId: string) => void;
  onUnmuteAllFixtures: () => void;
  fixtureFlashes: Record<string, boolean>;
  onSetFixtureFlash: (fixtureId: string, active: boolean) => void;
  fixtureColors: Record<string, string>;
  groupFadersOpen?: boolean;
  onToggleGroupFaders?: () => void;
}

interface GroupMeta {
  key: 'beam' | 'wash' | 'fx' | 'smoke';
  label: string;
  accent: 'sky' | 'emerald' | 'amber' | 'indigo';
  dotClass: string;
  borderClass: string;
  activeBtnClass: string;
  hex: string;
}

export function DimmerRailPanel({
  masterDimmer,
  onChangeMasterDimmer,
  groupDimmers,
  onChangeGroupDimmers,
  flashFx,
  onChangeFlashFx,
  fixtures,
  fixtureDimmers,
  onChangeFixtureDimmer,
  onResetAllFixtureDimmers,
  fixtureMutes,
  onToggleFixtureMute,
  onUnmuteAllFixtures,
  fixtureFlashes,
  onSetFixtureFlash,
  fixtureColors,
  groupFadersOpen: controlledGroupFadersOpen,
  onToggleGroupFaders,
}: DimmerRailPanelProps) {
  const {language, t} = useLanguage();
  const isPt = language === 'pt-PT';
  const [internalGroupFadersOpen, setInternalGroupFadersOpen] = useState(false);
  const groupFadersOpen = controlledGroupFadersOpen ?? internalGroupFadersOpen;

  const handleToggleGroupFaders = () => {
    if (onToggleGroupFaders) {
      onToggleGroupFaders();
    } else {
      setInternalGroupFadersOpen((v) => !v);
    }
  };

  const toggleGroupMute = (key: keyof GroupDimmerState) => {
    const cur = groupDimmers[key];
    onChangeGroupDimmers({
      ...groupDimmers,
      [key]: cur > 0 ? 0 : 100,
    });
  };

  const handleResetAll = () => {
    onChangeMasterDimmer(100);
    onChangeGroupDimmers({...DEFAULT_GROUP_DIMMERS, smoke: groupDimmers.smoke});
  };

  return (
    <section
      aria-label={t.dimmerRailTitle}
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#12151C] p-3"
    >
      {/* Header */}
      <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-1.5">
        <h2 className="font-display text-sm font-semibold tracking-tight text-white whitespace-nowrap">
          {t.dimmerRailTitle}
        </h2>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleToggleGroupFaders}
            aria-pressed={groupFadersOpen}
            title={
              isPt
                ? 'Abrir faders por grupo em janela flutuante'
                : 'Open group faders in floating window'
            }
            className={`flex min-h-[30px] items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 ${
              groupFadersOpen
                ? 'border-[#00B4FF] bg-[#00B4FF]/20 text-[#7AD8FF] shadow-[0_0_12px_rgba(0,180,255,0.25)]'
                : 'border-[#00B4FF]/35 bg-[#00B4FF]/10 text-[#7AD8FF] hover:border-[#00B4FF]/70 hover:bg-[#00B4FF]/20 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
            <span>{isPt ? 'Por Grupo' : 'Groups'}</span>
          </button>
          <button
            type="button"
            onClick={handleResetAll}
            title={isPt ? 'Repor a 100%' : 'Reset to 100%'}
            className="flex min-h-[30px] items-center gap-1 rounded-md border border-white/[0.08] bg-[#1A1F29] px-2 py-1 text-[11px] font-semibold text-slate-300 transition-colors hover:border-white/25 hover:text-white whitespace-nowrap shrink-0"
          >
            <span>{t.dimmerRailReset}</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeFlashFx({...flashFx, blackout: !flashFx.blackout})}
            aria-pressed={flashFx.blackout}
            title={flashFx.blackout ? t.blackoutActive : t.blackoutIdle}
            className={`flex min-h-[30px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-bold transition-all whitespace-nowrap shrink-0 ${
              flashFx.blackout
                ? 'border-rose-400 bg-rose-600 text-white shadow-[0_0_14px_rgba(239,68,68,0.45)]'
                : 'border-rose-500/30 bg-[#1A1F29] text-rose-200 hover:border-rose-500/60 hover:bg-rose-500/15 hover:text-white'
            }`}
          >
            <EyeOff className="h-3 w-3 shrink-0" />
            <span className="xl:hidden">{t.blackoutIdle}</span>
          </button>
        </div>
      </div>

      {/* Main 5-fader view */}
      <div className="flex flex-1 overflow-x-auto pb-0.5">
          <div className="grid min-w-[306px] flex-1 grid-cols-5 gap-1">
            <ConsoleFader
              label={t.faderMaster}
              sublabel="ALL"
              value={masterDimmer}
              defaultValue={100}
              accent="white"
              compact
              heightClass="h-[155px] xl:h-[268px]"
              widthClass="w-full min-w-[58px]"
              muted={flashFx.blackout}
              onChange={onChangeMasterDimmer}
              footer={
                <button
                  type="button"
                  onClick={() => onChangeMasterDimmer(masterDimmer > 0 ? 0 : 100)}
                  className={`console-btn-compact flex min-h-[26px] w-full items-center justify-center gap-1 rounded border px-1 font-bold transition-all ${
                    masterDimmer > 0 && !flashFx.blackout
                      ? 'border-white/30 bg-white/15 text-white shadow-[0_0_8px_rgba(255,255,255,0.14)] hover:bg-white/25'
                      : 'border-white/[0.08] bg-[#1A1F29] text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${
                      masterDimmer > 0 && !flashFx.blackout
                        ? 'bg-emerald-400 shadow-[0_0_6px_#10B981]'
                        : 'bg-slate-600'
                    }`}
                  />
                  <span>{masterDimmer > 0 ? 'ON' : '0%'}</span>
                </button>
              }
            />

            <ConsoleFader
              label={t.faderBeams}
              sublabel="SPOT"
              value={groupDimmers.beam}
              defaultValue={100}
              accent="sky"
              compact
              heightClass="h-[155px] xl:h-[268px]"
              widthClass="w-full min-w-[58px]"
              muted={flashFx.blackout || groupDimmers.beam === 0}
              onChange={(val) => onChangeGroupDimmers({...groupDimmers, beam: val})}
              footer={
                <button
                  type="button"
                  onClick={() => toggleGroupMute('beam')}
                  className={`console-btn-compact flex min-h-[26px] w-full items-center justify-center gap-1 rounded border px-1 font-bold transition-all ${
                    groupDimmers.beam > 0 && !flashFx.blackout
                      ? 'border-[#00B4FF]/55 bg-[#00B4FF]/20 text-[#7AD8FF] shadow-[0_0_10px_rgba(0,180,255,0.2)] hover:bg-[#00B4FF]/30'
                      : 'border-white/[0.08] bg-[#1A1F29] text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${
                      groupDimmers.beam > 0 && !flashFx.blackout
                        ? 'bg-[#00B4FF] shadow-[0_0_6px_#00B4FF]'
                        : 'bg-slate-600'
                    }`}
                  />
                  <span>{groupDimmers.beam > 0 ? 'ON' : 'OFF'}</span>
                </button>
              }
            />

            <ConsoleFader
              label={t.faderWash}
              sublabel="PAR"
              value={groupDimmers.wash}
              defaultValue={100}
              accent="emerald"
              compact
              heightClass="h-[155px] xl:h-[268px]"
              widthClass="w-full min-w-[58px]"
              muted={flashFx.blackout || groupDimmers.wash === 0}
              onChange={(val) => onChangeGroupDimmers({...groupDimmers, wash: val})}
              footer={
                <button
                  type="button"
                  onClick={() => toggleGroupMute('wash')}
                  className={`console-btn-compact flex min-h-[26px] w-full items-center justify-center gap-1 rounded border px-1 font-bold transition-all ${
                    groupDimmers.wash > 0 && !flashFx.blackout
                      ? 'border-emerald-500/55 bg-emerald-500/20 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.2)] hover:bg-emerald-500/30'
                      : 'border-white/[0.08] bg-[#1A1F29] text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${
                      groupDimmers.wash > 0 && !flashFx.blackout
                        ? 'bg-emerald-400 shadow-[0_0_6px_#10B981]'
                        : 'bg-slate-600'
                    }`}
                  />
                  <span>{groupDimmers.wash > 0 ? 'ON' : 'OFF'}</span>
                </button>
              }
            />

            <ConsoleFader
              label="FX"
              sublabel="BLIND"
              value={groupDimmers.fx}
              defaultValue={100}
              accent="amber"
              compact
              heightClass="h-[155px] xl:h-[268px]"
              widthClass="w-full min-w-[58px]"
              muted={flashFx.blackout || groupDimmers.fx === 0}
              onChange={(val) => onChangeGroupDimmers({...groupDimmers, fx: val})}
              footer={
                <button
                  type="button"
                  onClick={() => toggleGroupMute('fx')}
                  className={`console-btn-compact flex min-h-[26px] w-full items-center justify-center gap-1 rounded border px-1 font-bold transition-all ${
                    groupDimmers.fx > 0 && !flashFx.blackout
                      ? 'border-amber-500/55 bg-amber-500/20 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.2)] hover:bg-amber-500/30'
                      : 'border-white/[0.08] bg-[#1A1F29] text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${
                      groupDimmers.fx > 0 && !flashFx.blackout
                        ? 'bg-amber-400 shadow-[0_0_6px_#F59E0B]'
                        : 'bg-slate-600'
                    }`}
                  />
                  <span>{groupDimmers.fx > 0 ? 'ON' : 'OFF'}</span>
                </button>
              }
            />

            <ConsoleFader
              label={t.faderSmoke}
              sublabel="HAZE"
              value={groupDimmers.smoke}
              defaultValue={0}
              accent="indigo"
              compact
              heightClass="h-[155px] xl:h-[268px]"
              widthClass="w-full min-w-[58px]"
              muted={flashFx.blackout}
              onChange={(val) => onChangeGroupDimmers({...groupDimmers, smoke: val})}
              footer={
                <button
                  type="button"
                  onClick={() => toggleGroupMute('smoke')}
                  className={`console-btn-compact flex min-h-[26px] w-full items-center justify-center gap-1 rounded border px-1 font-bold transition-all ${
                    groupDimmers.smoke > 0 && !flashFx.blackout
                      ? 'border-indigo-400/60 bg-indigo-500/25 text-indigo-200 shadow-[0_0_10px_rgba(99,102,241,0.25)] hover:bg-indigo-500/35'
                      : 'border-white/[0.08] bg-[#1A1F29] text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${
                      groupDimmers.smoke > 0 && !flashFx.blackout
                        ? 'bg-indigo-400 shadow-[0_0_6px_#818CF8]'
                        : 'bg-slate-600'
                    }`}
                  />
                  <span>{groupDimmers.smoke > 0 ? 'ON' : 'OFF'}</span>
                </button>
              }
            />
          </div>
        </div>

      {!onToggleGroupFaders && internalGroupFadersOpen && (
        <FloatingGroupFadersWindow
          masterDimmer={masterDimmer}
          onChangeMasterDimmer={onChangeMasterDimmer}
          groupDimmers={groupDimmers}
          onChangeGroupDimmers={onChangeGroupDimmers}
          flashFx={flashFx}
          onChangeFlashFx={onChangeFlashFx}
          fixtures={fixtures}
          fixtureDimmers={fixtureDimmers}
          onChangeFixtureDimmer={onChangeFixtureDimmer}
          onResetAllFixtureDimmers={onResetAllFixtureDimmers}
          fixtureMutes={fixtureMutes}
          onToggleFixtureMute={onToggleFixtureMute}
          onUnmuteAllFixtures={onUnmuteAllFixtures}
          fixtureFlashes={fixtureFlashes}
          onSetFixtureFlash={onSetFixtureFlash}
          fixtureColors={fixtureColors}
          onClose={() => setInternalGroupFadersOpen(false)}
        />
      )}
    </section>
  );
}
