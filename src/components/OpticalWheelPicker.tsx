import {type PointerEvent as ReactPointerEvent, useMemo, useState} from 'react';
import {GripHorizontal, RotateCcw, SlidersHorizontal, X} from 'lucide-react';
import {
  findClosestGoboSlot,
  findClosestPrismSlot,
  getDefaultGlobalWheels,
  resolveFixtureOpticalProfile,
} from '../engine/goboPrismProfiles';
import {useLanguage} from '../i18n/LanguageContext';
import {BeamFxState, Fixture} from '../types/dmx';
import {getConsoleSliderStyle} from '../utils/faderColor';
import {GoboPatternGlyph, PrismPatternGlyph} from './OpticalPatternGlyph';

interface OpticalWheelPickerProps {
  mode: 'gobo' | 'prism';
  fixtures: Fixture[];
  beamFx: BeamFxState;
  onChangeBeamFx: (next: BeamFxState) => void;
  rawDmxOverrides?: Record<number, number>;
  onSetRawDmxOverride?: (channel1Based: number, value: number | null) => void;
  onClose: () => void;
  onHeaderPointerDown?: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onHeaderPointerMove?: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onHeaderPointerUp?: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onHeaderPointerCancel?: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onResetPosition?: () => void;
  isDragging?: boolean;
  showDragGrip?: boolean;
}

export function OpticalWheelPicker({
  mode,
  fixtures,
  beamFx,
  onChangeBeamFx,
  rawDmxOverrides = {},
  onSetRawDmxOverride,
  onClose,
  onHeaderPointerDown,
  onHeaderPointerMove,
  onHeaderPointerUp,
  onHeaderPointerCancel,
  onResetPosition,
  isDragging = false,
  showDragGrip = false,
}: OpticalWheelPickerProps) {
  const {language} = useLanguage();
  const isPt = language === 'pt-PT';
  const [targetFixtureId, setTargetFixtureId] = useState<string>('all');

  const opticalProfiles = useMemo(
    () =>
      fixtures
        .map(resolveFixtureOpticalProfile)
        .filter((p) => p.hasGobo || p.hasPrism),
    [fixtures],
  );

  const defaultGlobalWheels = useMemo(
    () => getDefaultGlobalWheels(opticalProfiles),
    [opticalProfiles],
  );

  const activeProfile =
    targetFixtureId !== 'all'
      ? opticalProfiles.find((p) => p.fixtureId === targetFixtureId) || null
      : null;

  const goboDmxCh = activeProfile?.goboDmxAddress ?? null;
  const goboSpinDmxCh = activeProfile?.goboSpinDmxAddress ?? null;
  const prismDmxCh = activeProfile?.prismDmxAddress ?? null;

  const currentGoboValue = beamFx.goboSpin ? (beamFx.goboValue ?? 180) : 0;
  const currentPrismValue = beamFx.prism ? (beamFx.prismValue ?? 200) : 0;

  const hasPerFixtureGoboOverride =
    goboDmxCh !== null && typeof rawDmxOverrides[goboDmxCh] === 'number';
  const hasPerFixtureSpinOverride =
    goboSpinDmxCh !== null && typeof rawDmxOverrides[goboSpinDmxCh] === 'number';
  const hasPerFixturePrismOverride =
    prismDmxCh !== null && typeof rawDmxOverrides[prismDmxCh] === 'number';

  const effectiveGoboVal =
    activeProfile && goboDmxCh !== null
      ? hasPerFixtureGoboOverride
        ? rawDmxOverrides[goboDmxCh]
        : currentGoboValue
      : currentGoboValue;

  const effectiveGoboSpinVal =
    goboSpinDmxCh !== null && hasPerFixtureSpinOverride
      ? rawDmxOverrides[goboSpinDmxCh]
      : 0;

  const effectivePrismVal =
    activeProfile && prismDmxCh !== null
      ? hasPerFixturePrismOverride
        ? rawDmxOverrides[prismDmxCh]
        : currentPrismValue
      : currentPrismValue;

  const activeGoboSlots = activeProfile
    ? activeProfile.goboWheel
    : defaultGlobalWheels.goboWheel;

  const activePrismSlots = activeProfile
    ? activeProfile.prismWheel
    : defaultGlobalWheels.prismWheel;

  const selectedGoboSlotId =
    findClosestGoboSlot(activeGoboSlots, effectiveGoboVal)?.id ?? null;
  const selectedPrismSlotId =
    findClosestPrismSlot(activePrismSlots, effectivePrismVal)?.id ?? null;

  const title =
    mode === 'gobo'
      ? isPt
        ? 'Gobos — Desenhos por Projetor'
        : 'Gobos — Per-Projector Drawings'
      : isPt
        ? 'Prismas — Desenhos por Projetor'
        : 'Prisms — Per-Projector Drawings';

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div
          onPointerDown={onHeaderPointerDown}
          onPointerMove={onHeaderPointerMove}
          onPointerUp={onHeaderPointerUp}
          onPointerCancel={onHeaderPointerCancel}
          title={
            onHeaderPointerDown
              ? isPt
                ? 'Arrastar para mover a janela'
                : 'Drag to move window'
              : undefined
          }
          className={`flex min-w-0 flex-1 items-center gap-2 rounded-md py-1 pr-2 ${
            onHeaderPointerDown || showDragGrip
              ? `select-none touch-none ${
                  isDragging
                    ? 'cursor-grabbing text-sky-200'
                    : 'cursor-grab text-slate-300 hover:bg-white/[0.04]'
                }`
              : ''
          }`}
        >
          {(onHeaderPointerDown || showDragGrip) && (
            <GripHorizontal
              className={`h-4 w-4 shrink-0 transition-colors ${
                isDragging ? 'text-sky-300' : 'text-slate-400'
              }`}
            />
          )}
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-sky-400" />
          <h3 className="truncate font-display text-sm font-semibold text-white">{title}</h3>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {onResetPosition && (
            <button
              type="button"
              onClick={onResetPosition}
              onPointerDown={(e) => e.stopPropagation()}
              title={isPt ? 'Centrar janela' : 'Center window'}
              aria-label={isPt ? 'Centrar janela' : 'Center window'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#151D2E] text-slate-300 transition-colors hover:border-sky-400/45 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            onPointerDown={(e) => e.stopPropagation()}
            aria-label={isPt ? 'Fechar' : 'Close'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#151D2E] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Automatic Projector Tabs */}
      {opticalProfiles.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTargetFixtureId('all')}
              className={`min-h-[32px] rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                targetFixtureId === 'all'
                  ? 'border-sky-400 bg-sky-500 text-slate-950'
                  : 'border-white/10 bg-[#151D2E] text-slate-300 hover:border-sky-400/50 hover:text-white'
              }`}
            >
              {isPt ? 'Todos os Robots' : 'All Projectors'}
            </button>

            {opticalProfiles.map((profile) => {
              const supported = mode === 'gobo' ? profile.hasGobo : profile.hasPrism;
              const isSelected = targetFixtureId === profile.fixtureId;
              const chAddr =
                mode === 'gobo' ? profile.goboDmxAddress : profile.prismDmxAddress;
              const chOverride =
                chAddr !== null && typeof rawDmxOverrides[chAddr] === 'number';
              return (
                <button
                  key={profile.fixtureId}
                  type="button"
                  onClick={() => setTargetFixtureId(profile.fixtureId)}
                  className={`flex min-h-[32px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    isSelected
                      ? supported
                        ? 'border-sky-400 bg-sky-500/20 text-white'
                        : 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                      : supported
                        ? 'border-white/10 bg-[#151D2E] text-slate-300 hover:border-sky-400/45 hover:text-white'
                        : 'border-white/5 bg-[#101521] text-slate-500 hover:border-white/15'
                  }`}
                >
                  <span>{profile.fixtureName}</span>
                  {supported && chAddr !== null ? (
                    <span className="font-mono-tabular text-[10px] opacity-75">
                      DMX {chAddr}
                    </span>
                  ) : (
                    <span className="text-[10px] opacity-70">
                      {isPt ? 'N/D' : 'N/A'}
                    </span>
                  )}
                  {chOverride && (
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-white/8 bg-[#101624] px-2.5 py-1.5 text-[11px] text-slate-300">
            {activeProfile ? (
              <span>
                <strong className="text-sky-300">{activeProfile.profileLabel}</strong>
                {' · '}
                {mode === 'gobo'
                  ? activeProfile.hasGobo
                    ? isPt
                      ? `Roda de Gobos no CH ${(activeProfile.goboChannelOffset ?? 0) + 1} (DMX ${activeProfile.goboDmxAddress})`
                      : `Gobo wheel on CH ${(activeProfile.goboChannelOffset ?? 0) + 1} (DMX ${activeProfile.goboDmxAddress})`
                    : isPt
                      ? 'Sem canal de gobo detetado'
                      : 'No gobo channel detected'
                  : activeProfile.hasPrism
                    ? isPt
                      ? `Prisma no CH ${(activeProfile.prismChannelOffset ?? 0) + 1} (DMX ${activeProfile.prismDmxAddress})`
                      : `Prism on CH ${(activeProfile.prismChannelOffset ?? 0) + 1} (DMX ${activeProfile.prismDmxAddress})`
                    : isPt
                      ? 'Este projetor não tem canal de prisma'
                      : 'This projector has no prism channel'}
              </span>
            ) : (
              <span className="text-slate-400">
                {isPt
                  ? `${opticalProfiles.length} projetor(es) detetado(s) automaticamente.`
                  : `${opticalProfiles.length} projector(s) auto-detected.`}
              </span>
            )}

            {activeProfile &&
              mode === 'gobo' &&
              (hasPerFixtureGoboOverride || hasPerFixtureSpinOverride) &&
              onSetRawDmxOverride && (
                <button
                  type="button"
                  onClick={() => {
                    if (goboDmxCh !== null) onSetRawDmxOverride(goboDmxCh, null);
                    if (goboSpinDmxCh !== null) onSetRawDmxOverride(goboSpinDmxCh, null);
                  }}
                  className="rounded border border-white/15 bg-[#151D2E] px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-sky-400/50 hover:text-white"
                >
                  {isPt ? 'Voltar ao Global' : 'Release to Global'}
                </button>
              )}

            {activeProfile &&
              mode === 'prism' &&
              hasPerFixturePrismOverride &&
              onSetRawDmxOverride &&
              prismDmxCh !== null && (
                <button
                  type="button"
                  onClick={() => onSetRawDmxOverride(prismDmxCh, null)}
                  className="rounded border border-white/15 bg-[#151D2E] px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-sky-400/50 hover:text-white"
                >
                  {isPt ? 'Voltar ao Global' : 'Release to Global'}
                </button>
              )}
          </div>
        </div>
      )}

      {/* Pattern Grid */}
      {mode === 'gobo' ? (
        activeProfile && !activeProfile.hasGobo ? (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-center text-xs text-amber-200">
            {isPt
              ? `${activeProfile.fixtureName} não tem canal de roda de gobos.`
              : `${activeProfile.fixtureName} has no gobo wheel channel.`}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid max-h-[340px] grid-cols-2 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-4 md:grid-cols-5">
              {activeGoboSlots.map((slot) => {
                const isSelected = selectedGoboSlotId === slot.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => {
                      if (activeProfile && goboDmxCh !== null && onSetRawDmxOverride) {
                        onSetRawDmxOverride(goboDmxCh, slot.dmxValue);
                      } else {
                        onChangeBeamFx({
                          ...beamFx,
                          goboSpin: slot.dmxValue > 0,
                          goboValue: slot.dmxValue,
                        });
                      }
                    }}
                    className={`flex flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 text-center transition-all ${
                      isSelected
                        ? 'border-sky-400 bg-sky-500/20 text-white shadow-[0_0_14px_rgba(56,189,248,0.22)]'
                        : 'border-white/10 bg-[#151D2E] text-slate-300 hover:border-sky-400/45 hover:text-white'
                    }`}
                  >
                    <GoboPatternGlyph shape={slot.shape} active={isSelected} />
                    <div className="min-w-0 w-full">
                      <div className="truncate text-[11px] font-semibold">
                        {isPt ? slot.labelPt : slot.labelEn}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-slate-400">
                        DMX {slot.dmxValue}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="flex flex-wrap items-center gap-2.5 rounded-md border border-white/8 bg-[#101624] px-3 py-2">
                <span className="text-xs font-medium text-slate-300 whitespace-nowrap">
                  {isPt ? 'Ajuste Fino Gobo' : 'Gobo Fine DMX'}
                </span>
                <input
                  type="range"
                  min={0}
                  max={255}
                  value={effectiveGoboVal}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (activeProfile && goboDmxCh !== null && onSetRawDmxOverride) {
                      onSetRawDmxOverride(goboDmxCh, val);
                    } else {
                      onChangeBeamFx({
                        ...beamFx,
                        goboSpin: val > 0,
                        goboValue: val,
                      });
                    }
                  }}
                  style={getConsoleSliderStyle(effectiveGoboVal, 0, 255, {accent: 'sky'})}
                  className="console-slider min-w-[100px] flex-1"
                />
                <span className="console-readout min-w-[4.5rem] text-right text-sky-300">
                  DMX {effectiveGoboVal}
                </span>
              </div>

              {goboSpinDmxCh !== null && onSetRawDmxOverride && (
                <div className="flex flex-wrap items-center gap-2.5 rounded-md border border-white/8 bg-[#101624] px-3 py-2">
                  <span className="text-xs font-medium text-slate-300 whitespace-nowrap">
                    {isPt
                      ? `Rotação Gobo (DMX ${goboSpinDmxCh})`
                      : `Gobo Spin (DMX ${goboSpinDmxCh})`}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={255}
                    value={effectiveGoboSpinVal}
                    onChange={(e) =>
                      onSetRawDmxOverride(goboSpinDmxCh, Number(e.target.value))
                    }
                    style={getConsoleSliderStyle(effectiveGoboSpinVal, 0, 255, {
                      accent: 'amber',
                    })}
                    className="console-slider min-w-[100px] flex-1"
                  />
                  <span className="console-readout min-w-[4.5rem] text-right text-amber-300">
                    {effectiveGoboSpinVal === 0 ? 'STOP' : `DMX ${effectiveGoboSpinVal}`}
                  </span>
                </div>
              )}
            </div>
          </div>
        )
      ) : activeProfile && !activeProfile.hasPrism ? (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-center text-xs text-amber-200">
          {isPt
            ? `O projetor ${activeProfile.fixtureName} (${activeProfile.profileLabel}) não tem canal de prisma — seleciona um robot com prisma (ex.: 200W Beam) acima.`
            : `${activeProfile.fixtureName} (${activeProfile.profileLabel}) does not have a prism channel — pick a prism-equipped projector above.`}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
            {activePrismSlots.map((slot) => {
              const isSelected = selectedPrismSlotId === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => {
                    if (activeProfile && prismDmxCh !== null && onSetRawDmxOverride) {
                      onSetRawDmxOverride(prismDmxCh, slot.dmxValue);
                    } else {
                      onChangeBeamFx({
                        ...beamFx,
                        prism: slot.dmxValue > 0,
                        prismValue: slot.dmxValue,
                      });
                    }
                  }}
                  className={`flex flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 text-center transition-all ${
                    isSelected
                      ? 'border-sky-400 bg-sky-500/20 text-white shadow-[0_0_14px_rgba(56,189,248,0.22)]'
                      : 'border-white/10 bg-[#151D2E] text-slate-300 hover:border-sky-400/45 hover:text-white'
                  }`}
                >
                  <PrismPatternGlyph shape={slot.shape} active={isSelected} />
                  <div className="min-w-0 w-full">
                    <div className="truncate text-[11px] font-semibold">
                      {isPt ? slot.labelPt : slot.labelEn}
                    </div>
                    <div className="font-mono-tabular text-[10px] text-slate-400">
                      {slot.shape === 'prism_6_12' || slot.shape === 'prism_6_12_spin'
                        ? `6+12 · DMX ${slot.dmxValue}`
                        : slot.facets > 1
                          ? `${slot.facets}x · DMX ${slot.dmxValue}`
                          : `DMX ${slot.dmxValue}`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-md border border-white/8 bg-[#101624] px-3 py-2">
            <span className="text-xs font-medium text-slate-300 whitespace-nowrap">
              {isPt ? 'Ajuste Fino Prisma' : 'Prism Fine DMX'}
            </span>
            <input
              type="range"
              min={0}
              max={255}
              value={effectivePrismVal}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (activeProfile && prismDmxCh !== null && onSetRawDmxOverride) {
                  onSetRawDmxOverride(prismDmxCh, val);
                } else {
                  onChangeBeamFx({
                    ...beamFx,
                    prism: val > 0,
                    prismValue: val,
                  });
                }
              }}
              style={getConsoleSliderStyle(effectivePrismVal, 0, 255, {accent: 'sky'})}
              className="console-slider min-w-[120px] flex-1"
            />
            <span className="console-readout min-w-[4.5rem] text-right text-sky-300">
              DMX {effectivePrismVal}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
