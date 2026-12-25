import {useEffect, useRef, useState} from 'react';
import {
  Copy,
  ListMusic,
  Pause,
  Pencil,
  Play,
  Plus,
  Repeat,
  SkipBack,
  SkipForward,
  Square,
  Trash2,
} from 'lucide-react';
import {
  bpmToStepMs,
  CHASE_BPM_MAX,
  CHASE_BPM_MIN,
  CHASE_FADE_MS_MAX,
  CHASE_STEP_MS_MAX,
  CHASE_STEP_MS_MIN,
  resolveBaseStepDurationMs,
  resolveStepDurationMs,
  stepMsToBpm,
} from '../engine/chaseEngine';
import {useLanguage} from '../i18n/LanguageContext';
import {
  ChaseDirection,
  ChasePlayStatus,
  ChaseSequence,
  ChaseSpeedUnit,
  ChaseStopBehavior,
  SceneBank,
} from '../types/dmx';
import {getConsoleSliderStyle} from '../utils/faderColor';
import {ChaseEditorModal} from './ChaseEditorModal';

export interface ChaseLiveProgressRef {
  fadeProgress: number;
  stepProgress: number;
  activeStepIndex: number;
}

interface ChaseSequencerPanelProps {
  chases: ChaseSequence[];
  selectedChaseId: string | null;
  chaseStatus: ChasePlayStatus;
  activeStepIndex: number;
  chaseProgressRef: React.MutableRefObject<ChaseLiveProgressRef>;
  banks: SceneBank[];
  onSelectChase: (chaseId: string) => void;
  onSaveChase: (chase: ChaseSequence) => void;
  onDuplicateChase: (chaseId: string) => void;
  onDeleteChase: (chaseId: string) => void;
  onUpdateChaseLive: (
    chaseId: string,
    updater: (prev: ChaseSequence) => ChaseSequence,
  ) => void;
  onPlayPauseChase: (chaseId: string) => void;
  onStopChase: () => void;
  onStepJumpChase: (delta: -1 | 1) => void;
  onSelectStepIndex: (index: number) => void;
  onCaptureLiveDmxSnapshot: () => Record<number, number>;
}

export function ChaseSequencerPanel({
  chases,
  selectedChaseId,
  chaseStatus,
  activeStepIndex,
  chaseProgressRef,
  banks,
  onSelectChase,
  onSaveChase,
  onDuplicateChase,
  onDeleteChase,
  onUpdateChaseLive,
  onPlayPauseChase,
  onStopChase,
  onStepJumpChase,
  onSelectStepIndex,
  onCaptureLiveDmxSnapshot,
}: ChaseSequencerPanelProps) {
  const {t} = useLanguage();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingChase, setEditingChase] = useState<ChaseSequence | null>(null);
  const tapTimesRef = useRef<number[]>([]);
  const stepProgressBarRef = useRef<HTMLDivElement | null>(null);
  const fadeProgressBarRef = useRef<HTMLDivElement | null>(null);

  const selectedChase =
    chases.find((c) => c.id === selectedChaseId) || chases[0] || null;

  // Lightweight DOM-only 60fps progress bar animation (zero React re-renders)
  useEffect(() => {
    const updateBars = () => {
      const p = chaseProgressRef.current;
      if (stepProgressBarRef.current) {
        stepProgressBarRef.current.style.width = `${Math.round(
          Math.max(0, Math.min(1, p.stepProgress)) * 100,
        )}%`;
      }
      if (fadeProgressBarRef.current) {
        fadeProgressBarRef.current.style.width = `${Math.round(
          Math.max(0, Math.min(1, p.fadeProgress)) * 100,
        )}%`;
      }
    };

    if (chaseStatus !== 'playing') {
      updateBars();
      return;
    }

    let rafId = 0;
    const loop = () => {
      updateBars();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [chaseStatus, chaseProgressRef, activeStepIndex]);

  const handleTapTempo = () => {
    if (!selectedChase) return;
    const now = performance.now();
    const taps = tapTimesRef.current;
    if (taps.length > 0 && now - taps[taps.length - 1] > 2200) {
      tapTimesRef.current = [now];
      return;
    }
    const nextTaps = [...taps, now].slice(-5);
    tapTimesRef.current = nextTaps;
    if (nextTaps.length >= 2) {
      let sum = 0;
      for (let i = 1; i < nextTaps.length; i += 1) {
        sum += nextTaps[i] - nextTaps[i - 1];
      }
      const avgMs = Math.max(
        CHASE_STEP_MS_MIN,
        Math.min(CHASE_STEP_MS_MAX, Math.round(sum / (nextTaps.length - 1))),
      );
      const calcBpm = stepMsToBpm(avgMs);
      onUpdateChaseLive(selectedChase.id, (prev) => ({
        ...prev,
        bpm: calcBpm,
        stepMs: prev.speedUnit === 'ms' ? avgMs : bpmToStepMs(calcBpm),
      }));
    }
  };

  const directions: Array<{id: ChaseDirection; label: string}> = [
    {id: 'forward', label: t.chaseDirForward},
    {id: 'backward', label: t.chaseDirBackward},
    {id: 'ping_pong', label: t.chaseDirPingPong},
    {id: 'random', label: t.chaseDirRandom},
  ];

  const isRunningThisChase = chaseStatus !== 'stopped' && selectedChase !== null;
  const currentStep =
    selectedChase && selectedChase.steps[activeStepIndex]
      ? selectedChase.steps[activeStepIndex]
      : null;

  return (
    <section className="rounded-xl border border-white/[0.08] bg-[#12151C] p-3.5 shadow-[0_8px_24px_rgba(0,0,0,0.4)]">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.08] pb-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <ListMusic className="h-4 w-4 shrink-0 text-amber-400" />
          <h2 className="font-display text-base font-semibold text-white">
            {t.chaseSectionTitle}
          </h2>
          <span className="text-xs text-slate-400">{t.chaseSectionSubtitle}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedChase && (
            <span
              className={`inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-semibold ${
                chaseStatus === 'playing'
                  ? 'text-emerald-400'
                  : chaseStatus === 'paused'
                    ? 'text-amber-300'
                    : 'text-slate-400'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  chaseStatus === 'playing'
                    ? 'bg-emerald-400 shadow-[0_0_6px_#10B981] animate-pulse'
                    : chaseStatus === 'paused'
                      ? 'bg-amber-400 shadow-[0_0_6px_#F59E0B]'
                      : 'bg-slate-600'
                }`}
              />
              {chaseStatus === 'playing'
                ? t.chaseStatusPlaying
                : chaseStatus === 'paused'
                  ? t.chaseStatusPaused
                  : t.chaseStatusStopped}
              {isRunningThisChase && currentStep
                ? ` · ${t.chaseStepOf(activeStepIndex + 1, selectedChase.steps.length)} · ${currentStep.label}`
                : ''}
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              setEditingChase(null);
              setEditorOpen(true);
            }}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/25 hover:text-white whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t.chaseNewBtn}</span>
          </button>
        </div>
      </div>

      {/* Chase Selector Tabs */}
      {chases.length === 0 ? (
        <div className="mt-3 rounded-lg border border-dashed border-white/15 bg-[#0A0B0E] p-6 text-center text-xs text-slate-400">
          <p className="mb-3">{t.chaseEmptySeq}</p>
          <button
            type="button"
            onClick={() => {
              setEditingChase(null);
              setEditorOpen(true);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t.chaseNewBtn}</span>
          </button>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {chases.map((chase) => {
                const selected = chase.id === selectedChase?.id;
                return (
                  <button
                    key={chase.id}
                    type="button"
                    onClick={() => onSelectChase(chase.id)}
                    className={`flex min-h-[40px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      selected
                        ? 'border-amber-400 bg-amber-500/15 text-white shadow-[0_0_12px_rgba(245,158,11,0.16)]'
                        : 'border-white/[0.08] bg-[#1A1F29] text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        selected ? 'bg-amber-400 shadow-[0_0_5px_#F59E0B]' : 'bg-slate-600'
                      }`}
                    />
                    <span>{chase.name}</span>
                    <span className="font-mono-tabular text-[11px] text-slate-400">
                      ({chase.steps.length})
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedChase && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditingChase(selectedChase);
                    setEditorOpen(true);
                  }}
                  className="flex min-h-[34px] items-center gap-1 rounded-md border border-white/[0.08] bg-[#1A1F29] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-[#00B4FF]/50 hover:text-white whitespace-nowrap shrink-0"
                >
                  <Pencil className="h-3 w-3" />
                  <span>{t.chaseEditBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicateChase(selectedChase.id)}
                  title={t.chaseDuplicateBtn}
                  className="flex min-h-[34px] items-center gap-1 rounded-md border border-white/[0.08] bg-[#1A1F29] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white whitespace-nowrap shrink-0"
                >
                  <Copy className="h-3 w-3" />
                  <span>{t.chaseDuplicateBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteChase(selectedChase.id)}
                  title={t.chaseDeleteBtn}
                  className="flex min-h-[34px] items-center gap-1 rounded-md border border-white/[0.08] bg-[#1A1F29] px-2.5 py-1 text-[11px] font-medium text-slate-400 hover:border-rose-500/40 hover:text-rose-300 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>

          {/* Live Transport + Speed / Fade Sliders + Direction / Tap Tempo */}
          {selectedChase && (
            <>
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-white/[0.08] bg-[#0A0B0E] p-3 xl:grid-cols-12">
                {/* Transport & Tap Tempo */}
                <div className="flex flex-wrap items-center gap-2 xl:col-span-4">
                  <button
                    type="button"
                    disabled={selectedChase.steps.length === 0}
                    onClick={() => onPlayPauseChase(selectedChase.id)}
                    className={`flex min-h-[42px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all disabled:opacity-40 whitespace-nowrap shrink-0 ${
                      chaseStatus === 'playing'
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-[0_0_14px_rgba(245,158,11,0.3)]'
                        : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.22)]'
                    }`}
                  >
                    {chaseStatus === 'playing' ? (
                      <>
                        <Pause className="h-3.5 w-3.5" />
                        <span>{t.chasePauseBtn}</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        <span>
                          {chaseStatus === 'paused' ? t.chaseResumeBtn : t.chasePlayBtn}
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={chaseStatus === 'stopped'}
                    onClick={onStopChase}
                    className="flex min-h-[42px] items-center gap-1.5 rounded-lg border border-rose-500/45 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/25 disabled:opacity-35 whitespace-nowrap shrink-0"
                  >
                    <Square className="h-3.5 w-3.5" />
                    <span>{t.chaseStopBtn}</span>
                  </button>

                  <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#1A1F29] p-0.5">
                    <button
                      type="button"
                      disabled={selectedChase.steps.length === 0}
                      onClick={() => onStepJumpChase(-1)}
                      aria-label={t.chasePrevStepAria}
                      className="flex h-9 w-9 items-center justify-center rounded text-slate-300 hover:bg-white/10 hover:text-white disabled:opacity-35"
                    >
                      <SkipBack className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={selectedChase.steps.length === 0}
                      onClick={() => onStepJumpChase(1)}
                      aria-label={t.chaseNextStepAria}
                      className="flex h-9 w-9 items-center justify-center rounded text-slate-300 hover:bg-white/10 hover:text-white disabled:opacity-35"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleTapTempo}
                    className="flex min-h-[42px] items-center rounded-lg border border-[#00B4FF]/45 bg-[#00B4FF]/15 px-3.5 py-1.5 text-xs font-semibold text-[#7AD8FF] transition-colors hover:bg-[#00B4FF]/25 active:scale-[0.98] whitespace-nowrap shrink-0"
                  >
                    {t.chaseTapTempoBtn}
                  </button>
                </div>

                {/* Live Speed & Fade Time Sliders */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:col-span-4">
                  {/* Speed */}
                  <div>
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
                        {t.chaseSpeedLabel}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="console-readout-compact font-semibold text-white">
                          {selectedChase.speedUnit === 'bpm'
                            ? `${selectedChase.bpm} BPM · ${resolveBaseStepDurationMs(selectedChase)} ms`
                            : `${selectedChase.stepMs} ms · ${stepMsToBpm(selectedChase.stepMs)} BPM`}
                        </span>
                        <div className="flex rounded border border-white/[0.08] bg-[#1A1F29] p-0.5">
                          {(['bpm', 'ms'] as ChaseSpeedUnit[]).map((unit) => (
                            <button
                              key={unit}
                              type="button"
                              onClick={() =>
                                onUpdateChaseLive(selectedChase.id, (prev) => ({
                                  ...prev,
                                  speedUnit: unit,
                                  bpm:
                                    unit === 'bpm'
                                      ? stepMsToBpm(prev.stepMs)
                                      : prev.bpm,
                                  stepMs:
                                    unit === 'ms'
                                      ? bpmToStepMs(prev.bpm)
                                      : prev.stepMs,
                                }))
                              }
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                selectedChase.speedUnit === unit
                                  ? 'bg-[#00B4FF] text-slate-950'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              {unit === 'bpm' ? t.chaseUnitBpm : t.chaseUnitMs}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                    {selectedChase.speedUnit === 'bpm' ? (
                      <input
                        type="range"
                        aria-label={t.chaseSpeedLabel}
                        min={CHASE_BPM_MIN}
                        max={CHASE_BPM_MAX}
                        value={selectedChase.bpm}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          onUpdateChaseLive(selectedChase.id, (prev) => ({
                            ...prev,
                            bpm: val,
                            stepMs: bpmToStepMs(val),
                          }));
                        }}
                        style={getConsoleSliderStyle(
                          selectedChase.bpm,
                          CHASE_BPM_MIN,
                          CHASE_BPM_MAX,
                          {accent: 'sky'},
                        )}
                        className="console-slider w-full"
                      />
                    ) : (
                      <input
                        type="range"
                        aria-label={t.chaseSpeedLabel}
                        min={CHASE_STEP_MS_MIN}
                        max={CHASE_STEP_MS_MAX}
                        step={50}
                        value={selectedChase.stepMs}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          onUpdateChaseLive(selectedChase.id, (prev) => ({
                            ...prev,
                            stepMs: val,
                            bpm: stepMsToBpm(val),
                          }));
                        }}
                        style={getConsoleSliderStyle(
                          selectedChase.stepMs,
                          CHASE_STEP_MS_MIN,
                          CHASE_STEP_MS_MAX,
                          {accent: 'sky'},
                        )}
                        className="console-slider w-full"
                      />
                    )}
                  </div>

                  {/* Fade Time */}
                  <div>
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
                        {t.chaseFadeTimeLabel}
                      </span>
                      <span className="console-readout-compact font-semibold text-amber-300">
                        {selectedChase.fadeTimeMs === 0
                          ? `0 ms · ${t.chaseSnapLabel}`
                          : `${selectedChase.fadeTimeMs} ms`}
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label={t.chaseFadeTimeLabel}
                      min={0}
                      max={CHASE_FADE_MS_MAX}
                      step={50}
                      value={selectedChase.fadeTimeMs}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onUpdateChaseLive(selectedChase.id, (prev) => ({
                          ...prev,
                          fadeTimeMs: val,
                        }));
                      }}
                      style={getConsoleSliderStyle(
                        selectedChase.fadeTimeMs,
                        0,
                        CHASE_FADE_MS_MAX,
                        {accent: 'amber'},
                      )}
                      className="console-slider w-full"
                    />
                  </div>
                </div>

                {/* Direction + Loop + Stop Mode */}
                <div className="flex flex-wrap items-center justify-between gap-2 xl:col-span-4">
                  <div className="grid flex-1 grid-cols-2 gap-1 rounded-lg border border-white/[0.08] bg-[#1A1F29] p-0.5 sm:grid-cols-4">
                    {directions.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() =>
                          onUpdateChaseLive(selectedChase.id, (prev) => ({
                            ...prev,
                            direction: d.id,
                          }))
                        }
                        className={`min-h-[34px] rounded px-1.5 py-1 text-[clamp(0.625rem,0.72vw,0.7rem)] font-semibold transition-colors whitespace-nowrap ${
                          selectedChase.direction === d.id
                            ? 'bg-[#00B4FF] text-slate-950'
                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateChaseLive(selectedChase.id, (prev) => ({
                        ...prev,
                        loop: !prev.loop,
                      }))
                    }
                    className={`flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      selectedChase.loop
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                        : 'border-white/[0.08] bg-[#1A1F29] text-slate-400 hover:text-white'
                    }`}
                  >
                    <Repeat className="h-3 w-3" />
                    <span>
                      {selectedChase.loop ? t.chaseLoopLabel : t.chaseSinglePassLabel}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateChaseLive(selectedChase.id, (prev) => ({
                        ...prev,
                        stopBehavior: (prev.stopBehavior === 'restore'
                          ? 'blackout'
                          : 'restore') as ChaseStopBehavior,
                      }))
                    }
                    title={t.chaseStopBehaviorLabel}
                    className={`min-h-[36px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      selectedChase.stopBehavior === 'blackout'
                        ? 'border-rose-500/45 bg-rose-500/15 text-rose-300'
                        : 'border-white/[0.08] bg-[#1A1F29] text-slate-200 hover:text-white'
                    }`}
                  >
                    {t.chaseStopBehaviorLabel}:{' '}
                    {selectedChase.stopBehavior === 'blackout'
                      ? t.chaseStopBlackout
                      : t.chaseStopRestore}
                  </button>
                </div>
              </div>

              {/* Real-time Step / Fade Progress Strips */}
              {isRunningThisChase && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="h-1.5 overflow-hidden rounded-full bg-[#06070A]">
                    <div
                      ref={stepProgressBarRef}
                      className="h-full bg-[#00B4FF] transition-none"
                      style={{width: '0%'}}
                    />
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[#06070A]">
                    <div
                      ref={fadeProgressBarRef}
                      className="h-full bg-amber-400 transition-none"
                      style={{width: '0%'}}
                    />
                  </div>
                </div>
              )}

              {/* Visual Step Strip */}
              {selectedChase.steps.length === 0 ? (
                <div className="rounded-lg border border-dashed border-white/15 bg-[#0A0B0E] p-4 text-center text-xs text-slate-400">
                  {t.chaseNoStepsNotice}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                  {selectedChase.steps.map((step, idx) => {
                    const isActive =
                      chaseStatus !== 'stopped' && activeStepIndex === idx;
                    const durMs = resolveStepDurationMs(selectedChase, step);
                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => onSelectStepIndex(idx)}
                        className={`relative min-h-[70px] overflow-hidden rounded-lg border p-2.5 text-left transition-all active:scale-[0.98] ${
                          isActive
                            ? 'border-amber-400 bg-amber-500/15 shadow-[0_0_20px_rgba(251,191,36,0.22)]'
                            : 'border-white/[0.08] bg-[#1A1F29] hover:border-white/25 hover:bg-[#222836]'
                        }`}
                      >
                        <div
                          className="absolute inset-x-0 top-0 h-1.5"
                          style={{
                            backgroundColor: step.colorTag,
                            opacity: isActive ? 1 : 0.7,
                          }}
                          aria-hidden="true"
                        />
                        <div className="mt-1.5 flex items-center justify-between gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold ${
                              isActive ? 'text-amber-300' : 'text-slate-400'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isActive
                                  ? 'bg-amber-400 shadow-[0_0_6px_#F59E0B]'
                                  : 'bg-slate-600'
                              }`}
                            />
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="font-mono-tabular whitespace-nowrap shrink-0 text-[10px] text-slate-400">
                            {durMs}ms
                          </span>
                        </div>
                        <div className="mt-1 truncate text-xs font-semibold text-white">
                          {step.label}
                        </div>
                        <div className="mt-0.5 truncate text-[10px] text-slate-400">
                          {step.sourceType === 'dmx_snapshot'
                            ? t.chaseDmxSnapshotTag
                            : t.sceneTrigger}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      <ChaseEditorModal
        isOpen={editorOpen}
        editingChase={editingChase}
        banks={banks}
        onCaptureLiveDmxSnapshot={onCaptureLiveDmxSnapshot}
        onClose={() => {
          setEditorOpen(false);
          setEditingChase(null);
        }}
        onSave={(saved) => {
          onSaveChase(saved);
          setEditorOpen(false);
          setEditingChase(null);
        }}
      />
    </section>
  );
}
