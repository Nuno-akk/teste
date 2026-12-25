import {useEffect, useMemo, useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Check,
  GripVertical,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  bpmToStepMs,
  CHASE_BPM_MAX,
  CHASE_BPM_MIN,
  CHASE_FADE_MS_MAX,
  CHASE_STEP_MS_MAX,
  CHASE_STEP_MS_MIN,
  findSceneForStep,
  stepMsToBpm,
} from '../engine/chaseEngine';
import {QUICK_COLOR_SWATCHES} from '../engine/dmxEngine';
import {useLanguage} from '../i18n/LanguageContext';
import {
  BankScene,
  ChaseDirection,
  ChaseSequence,
  ChaseSpeedUnit,
  ChaseStep,
  ChaseStopBehavior,
  SceneBank,
} from '../types/dmx';

interface ChaseEditorModalProps {
  isOpen: boolean;
  editingChase: ChaseSequence | null;
  banks: SceneBank[];
  onCaptureLiveDmxSnapshot: () => Record<number, number>;
  onClose: () => void;
  onSave: (chase: ChaseSequence) => void;
}

export function ChaseEditorModal({
  isOpen,
  editingChase,
  banks,
  onCaptureLiveDmxSnapshot,
  onClose,
  onSave,
}: ChaseEditorModalProps) {
  const {t} = useLanguage();

  const [name, setName] = useState('');
  const [speedUnit, setSpeedUnit] = useState<ChaseSpeedUnit>('bpm');
  const [bpm, setBpm] = useState(120);
  const [stepMs, setStepMs] = useState(500);
  const [fadeTimeMs, setFadeTimeMs] = useState(250);
  const [direction, setDirection] = useState<ChaseDirection>('forward');
  const [loop, setLoop] = useState(true);
  const [stopBehavior, setStopBehavior] = useState<ChaseStopBehavior>('restore');
  const [steps, setSteps] = useState<ChaseStep[]>([]);
  const [sceneSearch, setSceneSearch] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingChase) {
      setName(editingChase.name);
      setSpeedUnit(editingChase.speedUnit);
      setBpm(editingChase.bpm);
      setStepMs(editingChase.stepMs);
      setFadeTimeMs(editingChase.fadeTimeMs);
      setDirection(editingChase.direction);
      setLoop(editingChase.loop);
      setStopBehavior(editingChase.stopBehavior);
      setSteps(
        editingChase.steps.map((s) => ({
          ...s,
          ...(s.dmxSnapshot ? {dmxSnapshot: {...s.dmxSnapshot}} : {}),
        })),
      );
    } else {
      setName('');
      setSpeedUnit('bpm');
      setBpm(120);
      setStepMs(500);
      setFadeTimeMs(250);
      setDirection('forward');
      setLoop(true);
      setStopBehavior('restore');
      setSteps([]);
    }
    setSceneSearch('');
    setDragIndex(null);
    setDropTargetIndex(null);
  }, [isOpen, editingChase]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const filteredBanks = useMemo(() => {
    const q = sceneSearch.trim().toLowerCase();
    if (!q) return banks;
    return banks
      .map((bank) => ({
        ...bank,
        scenes: bank.scenes.filter(
          (sc) =>
            sc.name.toLowerCase().includes(q) ||
            bank.name.toLowerCase().includes(q),
        ),
      }))
      .filter((b) => b.scenes.length > 0);
  }, [banks, sceneSearch]);

  if (!isOpen) return null;

  const makeStepId = () =>
    `cstep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const handleAddSceneStep = (bankId: string, scene: BankScene) => {
    setSteps((prev) => [
      ...prev,
      {
        id: makeStepId(),
        sourceType: 'scene',
        bankId,
        sceneId: scene.id,
        label: scene.name,
        colorTag: scene.colorTag || '#0EA5E9',
      },
    ]);
  };

  const handleAddEntireBank = (bank: SceneBank) => {
    if (bank.scenes.length === 0) return;
    setSteps((prev) => [
      ...prev,
      ...bank.scenes.map((sc) => ({
        id: makeStepId(),
        sourceType: 'scene' as const,
        bankId: bank.id,
        sceneId: sc.id,
        label: sc.name,
        colorTag: sc.colorTag || '#0EA5E9',
      })),
    ]);
  };

  const handleCaptureDmxStep = () => {
    const dmxSnapshot = onCaptureLiveDmxSnapshot();
    const snapshotCount =
      steps.filter((s) => s.sourceType === 'dmx_snapshot').length + 1;
    const colorTag =
      QUICK_COLOR_SWATCHES[snapshotCount % QUICK_COLOR_SWATCHES.length] || '#0EA5E9';
    setSteps((prev) => [
      ...prev,
      {
        id: makeStepId(),
        sourceType: 'dmx_snapshot',
        label: t.chaseLiveSnapshotStepName(snapshotCount),
        colorTag,
        dmxSnapshot,
      },
    ]);
  };

  const handleMoveStep = (fromIdx: number, toIdx: number) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= steps.length ||
      toIdx >= steps.length
    ) {
      return;
    }
    setSteps((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const handleRemoveStep = (idx: number) => {
    setSteps((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateStepDuration = (idx: number, raw: string) => {
    const trimmed = raw.trim();
    setSteps((prev) =>
      prev.map((step, i) => {
        if (i !== idx) return step;
        if (!trimmed) {
          const rest = {...step};
          delete rest.durationMs;
          return rest;
        }
        const num = Number(trimmed);
        if (!Number.isFinite(num) || num <= 0) {
          return step;
        }
        return {
          ...step,
          durationMs: Math.max(CHASE_STEP_MS_MIN, Math.min(60000, Math.round(num))),
        };
      }),
    );
  };

  const handleUpdateStepLabel = (idx: number, val: string) => {
    setSteps((prev) =>
      prev.map((step, i) => (i === idx ? {...step, label: val} : step)),
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName =
      name.trim() || editingChase?.name || `Chase ${new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}`;
    const safeBpm = Math.max(CHASE_BPM_MIN, Math.min(CHASE_BPM_MAX, Math.round(bpm)));
    const safeStepMs = Math.max(
      CHASE_STEP_MS_MIN,
      Math.min(CHASE_STEP_MS_MAX, Math.round(stepMs)),
    );
    const saved: ChaseSequence = {
      id: editingChase?.id ?? `chase-${Date.now()}`,
      name: cleanName,
      steps: steps.map((s) => ({
        ...s,
        label: s.label.trim() || 'Step',
      })),
      bpm: speedUnit === 'bpm' ? safeBpm : stepMsToBpm(safeStepMs),
      stepMs: speedUnit === 'ms' ? safeStepMs : bpmToStepMs(safeBpm),
      speedUnit,
      fadeTimeMs: Math.max(0, Math.min(CHASE_FADE_MS_MAX, Math.round(fadeTimeMs))),
      direction,
      loop,
      stopBehavior,
    };
    onSave(saved);
  };

  const directions: Array<{id: ChaseDirection; label: string}> = [
    {id: 'forward', label: t.chaseDirForward},
    {id: 'backward', label: t.chaseDirBackward},
    {id: 'ping_pong', label: t.chaseDirPingPong},
    {id: 'random', label: t.chaseDirRandom},
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chase-editor-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-white/15 bg-[#0F1522] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#0B101B] px-4 py-3">
          <div>
            <h2
              id="chase-editor-title"
              className="font-display text-base font-semibold text-white"
            >
              {editingChase ? t.chaseModalEditTitle : t.chaseModalCreateTitle}
            </h2>
            <p className="text-xs text-slate-400">{t.chaseDragReorderHint}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeModalAria}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#151D2E] text-slate-300 transition-colors hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          {/* Chase Config Row */}
          <div className="grid grid-cols-1 gap-3 border-b border-white/10 bg-[#11192A] px-4 py-3 md:grid-cols-12">
            <div className="md:col-span-4">
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                {t.chaseNameLabel}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.chaseNamePlaceholder}
                maxLength={42}
                className="min-h-[36px] w-full rounded-lg border border-white/15 bg-[#080C14] px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <div className="mb-1 flex items-center justify-between">
                <label className="text-[11px] font-medium text-slate-400">
                  {t.chaseSpeedLabel}
                </label>
                <div className="flex rounded bg-[#080C14] p-0.5 ring-1 ring-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      if (speedUnit !== 'bpm') {
                        setBpm(stepMsToBpm(stepMs));
                        setSpeedUnit('bpm');
                      }
                    }}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                      speedUnit === 'bpm'
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {t.chaseUnitBpm}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (speedUnit !== 'ms') {
                        setStepMs(bpmToStepMs(bpm));
                        setSpeedUnit('ms');
                      }
                    }}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                      speedUnit === 'ms'
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {t.chaseUnitMs}
                  </button>
                </div>
              </div>
              {speedUnit === 'bpm' ? (
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={CHASE_BPM_MIN}
                    max={CHASE_BPM_MAX}
                    value={bpm}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setBpm(val);
                      setStepMs(bpmToStepMs(val));
                    }}
                    className="h-2 flex-1 accent-sky-500"
                  />
                  <span className="console-readout min-w-[4.75rem] shrink-0 text-right font-semibold text-white">
                    {bpm} BPM
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={CHASE_STEP_MS_MIN}
                    max={CHASE_STEP_MS_MAX}
                    step={50}
                    value={stepMs}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setStepMs(val);
                      setBpm(stepMsToBpm(val));
                    }}
                    className="h-2 flex-1 accent-sky-500"
                  />
                  <span className="console-readout min-w-[4.75rem] shrink-0 text-right font-semibold text-white">
                    {stepMs} ms
                  </span>
                </div>
              )}
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                {t.chaseFadeTimeLabel}
              </label>
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="range"
                  min={0}
                  max={CHASE_FADE_MS_MAX}
                  step={50}
                  value={fadeTimeMs}
                  onChange={(e) => setFadeTimeMs(Number(e.target.value))}
                  className="h-2 flex-1 accent-amber-400"
                />
                <span className="console-readout min-w-[4.25rem] shrink-0 text-right font-semibold text-amber-300">
                  {fadeTimeMs === 0 ? t.chaseSnapLabel : `${fadeTimeMs}ms`}
                </span>
              </div>
            </div>

            <div className="md:col-span-3 flex flex-col justify-between gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-400">
                  {t.chaseDirectionLabel}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setLoop((v) => !v)}
                    className={`rounded border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                      loop
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                        : 'border-white/10 bg-[#080C14] text-slate-400'
                    }`}
                  >
                    {loop ? t.chaseLoopLabel : t.chaseSinglePassLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setStopBehavior((prev) =>
                        prev === 'restore' ? 'blackout' : 'restore',
                      )
                    }
                    className={`rounded border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                      stopBehavior === 'blackout'
                        ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                        : 'border-sky-500/40 bg-sky-500/10 text-sky-300'
                    }`}
                  >
                    {stopBehavior === 'blackout'
                      ? t.chaseStopBlackout
                      : t.chaseStopRestore}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#080C14] p-0.5 ring-1 ring-white/10 sm:grid-cols-4">
                {directions.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDirection(d.id)}
                    className={`rounded px-1.5 py-1 text-[10px] font-semibold transition-colors whitespace-nowrap ${
                      direction === d.id
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Main 2-column Picker & Ordered Sequence Steps */}
          <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-white/10 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            {/* Left: Available Scenes + Live DMX Snapshot Capture */}
            <div className="flex min-h-[260px] flex-col bg-[#0B101B] p-3.5 lg:col-span-5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-white">
                  {t.chaseSourcesTitle}
                </h3>
                <button
                  type="button"
                  onClick={handleCaptureDmxStep}
                  title={t.chaseCaptureDmxHint}
                  className="flex min-h-[32px] items-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 transition-colors hover:bg-amber-500/25 hover:text-white whitespace-nowrap shrink-0"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>{t.chaseCaptureDmxBtn}</span>
                </button>
              </div>

              <div className="relative mb-2.5">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={sceneSearch}
                  onChange={(e) => setSceneSearch(e.target.value)}
                  placeholder={t.chaseSearchScenesPlaceholder}
                  className="min-h-[34px] w-full rounded-lg border border-white/10 bg-[#080B12] pl-8 pr-3 py-1 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
                {filteredBanks.map((bank) => (
                  <div key={bank.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-sm"
                          style={{backgroundColor: bank.color}}
                          aria-hidden="true"
                        />
                        <span className="truncate text-[11px] font-semibold text-slate-300">
                          {bank.name}
                        </span>
                      </div>
                      {bank.scenes.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleAddEntireBank(bank)}
                          className="text-[10px] font-semibold text-sky-400 hover:text-sky-300 whitespace-nowrap shrink-0"
                        >
                          {t.chaseAddAllBankBtn}
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
                      {bank.scenes.map((scene) => (
                        <button
                          key={scene.id}
                          type="button"
                          onClick={() => handleAddSceneStep(bank.id, scene)}
                          className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#141C2E] px-2.5 py-2 text-left transition-colors hover:border-sky-500/60 hover:bg-[#19243B]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="h-3 w-3 shrink-0 rounded-sm border border-white/15"
                              style={{backgroundColor: scene.colorTag}}
                              aria-hidden="true"
                            />
                            <span className="truncate text-xs font-medium text-white">
                              {scene.name}
                            </span>
                          </div>
                          <span className="flex items-center gap-1 text-[11px] font-semibold text-sky-300 whitespace-nowrap shrink-0">
                            <Plus className="h-3.5 w-3.5" />
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Ordered Steps List (Drag-and-Drop + Up/Down + Individual Duration) */}
            <div className="flex min-h-[260px] flex-col bg-[#0F1522] p-3.5 lg:col-span-7">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-white font-mono-tabular">
                  {t.chaseStepsListTitle(steps.length)}
                </h3>
                <span className="text-[11px] text-slate-400">
                  {speedUnit === 'bpm'
                    ? `${bpm} BPM · ${bpmToStepMs(bpm)} ms/step`
                    : `${stepMs} ms/step · ${stepMsToBpm(stepMs)} BPM`}
                </span>
              </div>

              {steps.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#0B101B] p-6 text-center">
                  <p className="max-w-xs text-xs text-slate-400">
                    {t.chaseNoStepsNotice}
                  </p>
                </div>
              ) : (
                <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
                  {steps.map((step, idx) => {
                    const matched =
                      step.sourceType === 'scene'
                        ? findSceneForStep(step, banks)
                        : null;
                    const isDropTarget =
                      dropTargetIndex === idx &&
                      dragIndex !== null &&
                      dragIndex !== idx;
                    return (
                      <div
                        key={step.id}
                        draggable
                        onDragStart={() => {
                          setDragIndex(idx);
                          setDropTargetIndex(idx);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dropTargetIndex !== idx) {
                            setDropTargetIndex(idx);
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (dragIndex !== null && dragIndex !== idx) {
                            handleMoveStep(dragIndex, idx);
                          }
                          setDragIndex(null);
                          setDropTargetIndex(null);
                        }}
                        onDragEnd={() => {
                          setDragIndex(null);
                          setDropTargetIndex(null);
                        }}
                        className={`flex flex-wrap items-center gap-2 rounded-lg border px-2.5 py-2 transition-colors sm:flex-nowrap ${
                          isDropTarget
                            ? 'border-sky-400 bg-sky-500/15'
                            : dragIndex === idx
                              ? 'border-white/25 bg-[#1B253B] opacity-70'
                              : 'border-white/10 bg-[#141C2E]'
                        }`}
                      >
                        <span
                          className="cursor-grab text-slate-500 hover:text-slate-300 shrink-0"
                          aria-hidden="true"
                        >
                          <GripVertical className="h-4 w-4" />
                        </span>

                        <span className="font-mono-tabular min-w-[1.75rem] shrink-0 whitespace-nowrap text-xs font-bold text-slate-400">
                          {String(idx + 1).padStart(2, '0')}
                        </span>

                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-sm border border-white/20"
                          style={{backgroundColor: step.colorTag}}
                          aria-hidden="true"
                        />

                        <div className="min-w-[140px] flex-1">
                          <input
                            type="text"
                            value={step.label}
                            onChange={(e) =>
                              handleUpdateStepLabel(idx, e.target.value)
                            }
                            maxLength={40}
                            className="w-full rounded border border-transparent bg-transparent px-1 py-0.5 text-xs font-semibold text-white focus:border-sky-500/50 focus:bg-[#080B12] focus:outline-none"
                          />
                          <div className="px-1 text-[10px] text-slate-400">
                            {step.sourceType === 'dmx_snapshot'
                              ? t.chaseDmxSnapshotTag
                              : matched
                                ? matched.bank.name
                                : t.chaseMissingSceneTag}
                          </div>
                        </div>

                        {/* Optional Individual Duration */}
                        <div className="flex items-center gap-1 shrink-0">
                          <label className="text-[10px] text-slate-400">
                            {t.chaseDurationLabel}:
                          </label>
                          <input
                            type="number"
                            min={CHASE_STEP_MS_MIN}
                            max={60000}
                            step={50}
                            value={step.durationMs ?? ''}
                            placeholder={t.chaseCustomDurationPlaceholder}
                            onChange={(e) =>
                              handleUpdateStepDuration(idx, e.target.value)
                            }
                            className="font-mono-tabular h-7 w-16 rounded border border-white/15 bg-[#080B12] px-1.5 text-right text-[11px] text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                          />
                        </div>

                        {/* Reorder & Remove */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveStep(idx, idx - 1)}
                            aria-label={t.chaseMoveUpAria}
                            className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-[#0B101B] text-slate-300 hover:text-white disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === steps.length - 1}
                            onClick={() => handleMoveStep(idx, idx + 1)}
                            aria-label={t.chaseMoveDownAria}
                            className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-[#0B101B] text-slate-300 hover:text-white disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveStep(idx)}
                            aria-label={t.chaseRemoveStepAria}
                            className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-[#0B101B] text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-white/10 bg-[#0B101B] px-4 py-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] rounded-lg border border-white/10 bg-[#151D2E] px-4 py-1.5 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap shrink-0"
            >
              {t.cancelBtn}
            </button>
            <button
              type="submit"
              disabled={steps.length === 0}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Check className="h-4 w-4" />
              <span>{t.chaseSaveBtn}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
