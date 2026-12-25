import {useEffect, useMemo, useRef, useState} from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Layers,
  Pencil,
  Plus,
  Power,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {useLanguage} from '../i18n/LanguageContext';
import {BankScene, SceneBank, ShowPreset} from '../types/dmx';

interface PresetsDockProps {
  presets: ShowPreset[];
  activePresetId: string | null;
  onSelectPreset: (preset: ShowPreset) => void;
  onDeletePreset: (id: string) => void;
  onRenamePreset?: (id: string, newName: string) => void;
  onOpenSaveModal: (targetSlotIndex?: number) => void;
  onQuickSaveToSlot?: (slotIndex: number) => ShowPreset | void;
  onOpenAiModal?: () => void;
  presetFxActive?: boolean;
  onDisablePresetFx?: () => void;
  compact?: boolean;
  washInactive?: boolean;
  onRestoreWash?: () => void;
  banks?: SceneBank[];
  activeBankId?: string | null;
  activeSceneId?: string | null;
  onSelectBank?: (bankId: string) => void;
  onTriggerScene?: (bankId: string, scene: BankScene) => void;
  onOpenBankTab?: () => void;
  focusBanksSignal?: number;
}

const TOTAL_SLOTS = 50;
const PAGE_SIZE = 10;
const HOLD_DURATION_MS = 550;

const PAGES = [
  {page: 0, label: '01–10', start: 1, end: 10},
  {page: 1, label: '11–20', start: 11, end: 20},
  {page: 2, label: '21–30', start: 21, end: 30},
  {page: 3, label: '31–40', start: 31, end: 40},
  {page: 4, label: '41–50', start: 41, end: 50},
];

export function PresetsDock({
  presets,
  activePresetId,
  onSelectPreset,
  onDeletePreset,
  onRenamePreset,
  onOpenSaveModal,
  onQuickSaveToSlot,
  onOpenAiModal,
  presetFxActive = false,
  onDisablePresetFx,
  compact = false,
  washInactive = false,
  onRestoreWash,
  banks = [],
  activeBankId = null,
  activeSceneId = null,
  onSelectBank,
  onTriggerScene,
  onOpenBankTab,
  focusBanksSignal = 0,
}: PresetsDockProps) {
  const {language, t} = useLanguage();
  const isPt = language === 'pt-PT';
  const [activePage, setActivePage] = useState(0);
  const [viewMode, setViewMode] = useState<'pages' | 'saved' | 'banks'>('pages');
  const lastFocusSignalRef = useRef(focusBanksSignal);

  useEffect(() => {
    if (focusBanksSignal > lastFocusSignalRef.current) {
      lastFocusSignalRef.current = focusBanksSignal;
      if (banks.length > 0) {
        setViewMode('banks');
      }
    }
  }, [focusBanksSignal, banks.length]);

  const selectedBank = useMemo(() => {
    if (banks.length === 0) return null;
    return banks.find((b) => b.id === activeBankId) || banks[0];
  }, [banks, activeBankId]);
  const [holdingSlot, setHoldingSlot] = useState<number | null>(null);
  const [holdProgress, setHoldProgress] = useState(0);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);
  const [renamingPresetId, setRenamingPresetId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);
  const holdCompletedRef = useRef(false);

  // Map presets deterministically into Slots 1..50 (honoring explicit slotIndex first)
  const slotMap = useMemo(() => {
    const map = new Map<number, ShowPreset>();
    const unslotted: ShowPreset[] = [];
    for (const p of presets) {
      if (
        typeof p.slotIndex === 'number' &&
        p.slotIndex >= 1 &&
        p.slotIndex <= TOTAL_SLOTS &&
        !map.has(p.slotIndex)
      ) {
        map.set(p.slotIndex, p);
      } else {
        unslotted.push(p);
      }
    }
    let cursor = 1;
    for (const p of unslotted) {
      while (cursor <= TOTAL_SLOTS && map.has(cursor)) {
        cursor += 1;
      }
      if (cursor <= TOTAL_SLOTS) {
        map.set(cursor, p);
        cursor += 1;
      }
    }
    return map;
  }, [presets]);

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldingSlot(null);
    setHoldProgress(0);
  };

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) {
        window.clearInterval(holdTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!savedFeedback) return;
    const id = window.setTimeout(() => setSavedFeedback(null), 2600);
    return () => window.clearTimeout(id);
  }, [savedFeedback]);

  const startSlotHold = (slotNum: number) => {
    if (!onQuickSaveToSlot || renamingPresetId) return;
    clearHoldTimer();
    holdCompletedRef.current = false;
    holdStartRef.current = performance.now();
    setHoldingSlot(slotNum);
    setHoldProgress(4);

    holdTimerRef.current = window.setInterval(() => {
      const elapsed = performance.now() - holdStartRef.current;
      const pct = Math.min(100, Math.round((elapsed / HOLD_DURATION_MS) * 100));
      setHoldProgress(pct);
      if (elapsed >= HOLD_DURATION_MS) {
        holdCompletedRef.current = true;
        clearHoldTimer();
        const saved = onQuickSaveToSlot(slotNum);
        const savedName = saved?.name || `Preset ${String(slotNum).padStart(2, '0')}`;
        setSavedFeedback(t.presetsSlotSavedFeedback(slotNum, savedName));
      }
    }, 25);
  };

  const endSlotHold = (slotNum: number, existingPreset: ShowPreset | undefined) => {
    const completed = holdCompletedRef.current;
    clearHoldTimer();
    if (completed) {
      holdCompletedRef.current = false;
      return;
    }
    if (existingPreset) {
      onSelectPreset(existingPreset);
    } else {
      onOpenSaveModal(slotNum);
    }
  };

  const commitRename = (id: string) => {
    const trimmed = renameDraft.trim();
    if (trimmed && onRenamePreset) {
      onRenamePreset(id, trimmed);
    }
    setRenamingPresetId(null);
    setRenameDraft('');
  };

  const pageSlots = useMemo(() => {
    const start = activePage * PAGE_SIZE + 1;
    return Array.from({length: PAGE_SIZE}, (_, idx) => start + idx);
  }, [activePage]);

  return (
    <section
      aria-label={t.presetsAriaLabel}
      className={`rounded-xl border border-white/[0.08] bg-[#12151C] ${compact ? 'p-2.5' : 'p-3.5'}`}
    >
      {/* Top Bar: Title + Feedback + Actions */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <h2 className={`font-display font-semibold text-white ${compact ? 'text-xs' : 'text-sm'}`}>
            {t.presetsTitle}
          </h2>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular text-slate-300">{t.presetsCount(presets.length)}</span>
          <span aria-hidden="true" className="hidden md:inline">
            ·
          </span>
          <span className="hidden text-[11px] text-slate-400 md:inline">
            {savedFeedback ? (
              <strong className="font-semibold text-[#7AD8FF]">{savedFeedback}</strong>
            ) : (
              t.presetsHoldToSaveHint
            )}
          </span>
          {washInactive && onRestoreWash && (
            <button
              type="button"
              onClick={onRestoreWash}
              className="flex min-h-[28px] items-center gap-1.5 rounded-md border border-amber-500/50 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 transition-colors hover:bg-amber-500/25 whitespace-nowrap shrink-0"
            >
              <span>{t.washInactiveNotice}</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300 underline">{t.activateWashBtn}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onDisablePresetFx && (
            <button
              type="button"
              onClick={onDisablePresetFx}
              disabled={!presetFxActive}
              title={t.disablePresetFxTitle}
              className={`flex items-center gap-1.5 rounded-lg border font-medium transition-colors whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-40 ${
                compact ? 'min-h-[30px] px-2.5 py-0.5 text-[11px]' : 'min-h-[34px] px-3 py-1 text-xs'
              } ${
                presetFxActive
                  ? 'border-rose-500/45 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25 hover:text-white'
                  : 'border-white/[0.08] bg-[#1A1F29] text-slate-400'
              }`}
            >
              <Power className="h-3.5 w-3.5 shrink-0" />
              <span>{t.disablePresetFxBtn}</span>
            </button>
          )}

          {onOpenAiModal && (
            <button
              type="button"
              onClick={onOpenAiModal}
              title={t.aiPresetBtnTitle}
              className={`flex items-center gap-1.5 rounded-lg border border-violet-500/45 bg-violet-500/15 font-semibold text-violet-200 transition-colors hover:bg-violet-500/25 hover:text-white whitespace-nowrap shrink-0 ${
                compact ? 'min-h-[30px] px-2.5 py-0.5 text-[11px]' : 'min-h-[34px] px-3 py-1 text-xs'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-violet-300" />
              <span>{t.aiPresetBtn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenSaveModal()}
            className={`flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#1A1F29] font-medium text-slate-200 transition-colors hover:border-[#00B4FF]/50 hover:text-white whitespace-nowrap shrink-0 ${
              compact ? 'min-h-[30px] px-2.5 py-0.5 text-[11px]' : 'min-h-[34px] px-3 py-1 text-xs'
            }`}
          >
            <Plus className="h-3.5 w-3.5 text-[#00B4FF]" />
            <span>{t.saveCurrentPreset}</span>
          </button>
        </div>
      </div>

      {/* Console Bank Page Strip (< 01-10 | 11-20 | 21-30 | 31-40 | 41-50 >) */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0A0B0E] p-0.5">
          <button
            type="button"
            onClick={() => {
              setViewMode('pages');
              setActivePage((p) => (p + PAGES.length - 1) % PAGES.length);
            }}
            aria-label={t.presetsPrevPageAria}
            className="flex min-h-[30px] w-7 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-white/5 hover:text-white"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>

          {PAGES.map((p) => {
            const countOnPage = Array.from({length: PAGE_SIZE}, (_, idx) =>
              slotMap.has(p.start + idx),
            ).filter(Boolean).length;
            const isActive = viewMode === 'pages' && activePage === p.page;
            return (
              <button
                key={p.page}
                type="button"
                onClick={() => {
                  setViewMode('pages');
                  setActivePage(p.page);
                }}
                className={`flex min-h-[30px] items-center gap-1.5 rounded-md px-2.5 py-1 font-mono-tabular text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#00B4FF] text-slate-950 shadow-[0_0_10px_rgba(0,180,255,0.28)]'
                    : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <span>{p.label}</span>
                <span className={isActive ? 'opacity-80' : 'text-slate-500'}>
                  ({countOnPage})
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setViewMode('pages');
              setActivePage((p) => (p + 1) % PAGES.length);
            }}
            aria-label={t.presetsNextPageAria}
            className="flex min-h-[30px] w-7 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-white/5 hover:text-white"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {banks.length > 0 && onTriggerScene && (
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'banks' ? 'pages' : 'banks'))}
              className={`flex min-h-[30px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'banks'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-100 shadow-[0_0_10px_rgba(245,158,11,0.22)]'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-200 hover:border-amber-400/60 hover:text-white'
              }`}
            >
              <Layers className="h-3.5 w-3.5 text-amber-300" />
              <span>
                {isPt ? 'Banks / Cenas' : 'Banks / Scenes'} ({banks.length})
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'saved' ? 'pages' : 'saved'))}
            className={`min-h-[30px] rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
              viewMode === 'saved'
                ? 'border-[#00B4FF] bg-[#00B4FF]/20 text-[#7AD8FF]'
                : 'border-white/[0.08] bg-[#1A1F29] text-slate-300 hover:text-white'
            }`}
          >
            {viewMode === 'saved' ? t.presetsViewPages : t.presetsViewAll}
          </button>
        </div>
      </div>

      {/* Presets / Banks Matrix Grid */}
      {viewMode === 'banks' && selectedBank && onTriggerScene ? (
        <div className="space-y-2">
          {/* Bank selector strip */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {banks.map((bank) => {
                const isSelected = bank.id === selectedBank.id;
                return (
                  <button
                    key={bank.id}
                    type="button"
                    onClick={() => onSelectBank?.(bank.id)}
                    className={`flex min-h-[28px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'border-amber-400 bg-amber-500/20 text-white'
                        : 'border-white/[0.08] bg-[#0E121A] text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{backgroundColor: bank.color || '#F59E0B'}}
                    />
                    <span>{bank.name}</span>
                    <span className="font-mono-tabular text-[10px] opacity-75">
                      ({bank.scenes.length})
                    </span>
                  </button>
                );
              })}
            </div>

            {onOpenBankTab && (
              <button
                type="button"
                onClick={onOpenBankTab}
                className="flex min-h-[28px] items-center gap-1 rounded-md border border-white/10 bg-[#1A1F29] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:border-sky-400/50 hover:text-white whitespace-nowrap"
              >
                <span>{isPt ? 'Gerir na aba Bank' : 'Manage in Bank tab'}</span>
                <ExternalLink className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Scenes launchpad grid */}
          {selectedBank.scenes.length === 0 ? (
            <div className="rounded-lg border border-dashed border-white/10 bg-[#0A0B0E] px-3 py-4 text-center text-xs text-slate-400">
              {isPt
                ? 'Este Bank ainda não tem cenas guardadas.'
                : 'This Bank has no scenes yet.'}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-8">
              {selectedBank.scenes.map((scene, idx) => {
                const isActive = scene.id === activeSceneId;
                const primaryColor = scene.colorFx.colors[0] || scene.colorTag || '#F59E0B';
                const secondaryColor = scene.colorFx.colors[1] || primaryColor;
                const numLabel = String(idx + 1).padStart(2, '0');
                return (
                  <button
                    key={scene.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onTriggerScene(selectedBank.id, scene)}
                    style={
                      isActive
                        ? {boxShadow: `0 0 18px ${primaryColor}38`}
                        : undefined
                    }
                    className={`group flex min-h-[64px] flex-col justify-between overflow-hidden rounded-lg border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400 ${
                      isActive
                        ? 'border-amber-400 bg-[#1E2430]'
                        : 'border-white/[0.08] bg-[#1A1F29] hover:border-white/25 hover:bg-[#222836]'
                    }`}
                  >
                    <div
                      aria-hidden="true"
                      className="h-1.5 w-full"
                      style={{
                        background: `linear-gradient(90deg, ${primaryColor}, ${secondaryColor})`,
                        boxShadow: isActive ? `0 2px 10px ${primaryColor}` : undefined,
                      }}
                    />
                    <div className="flex w-full flex-1 flex-col justify-between px-2 py-1.5">
                      <div className="flex w-full items-center justify-between gap-1">
                        <span
                          className={`font-mono-tabular text-[10px] font-bold ${
                            isActive ? 'text-amber-300' : 'text-slate-400'
                          }`}
                        >
                          S{numLabel}
                        </span>
                        <span className="font-mono-tabular text-[10px] text-slate-400">
                          {scene.bpm}
                        </span>
                      </div>
                      <span className="truncate text-[11px] font-semibold leading-tight text-white">
                        {scene.name}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : viewMode === 'pages' ? (
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5 lg:grid-cols-10">
          {pageSlots.map((slotNum) => {
            const preset = slotMap.get(slotNum);
            const isActive = Boolean(preset && preset.id === activePresetId);
            const isHolding = holdingSlot === slotNum;
            const isRenaming = Boolean(preset && renamingPresetId === preset.id);
            const primaryColor = preset?.colorFx.colors[0] || '#00B4FF';
            const secondaryColor = preset?.colorFx.colors[1] || '#F59E0B';
            const slotLabel = String(slotNum).padStart(2, '0');

            return (
              <div
                key={slotNum}
                style={
                  isActive
                    ? {
                        boxShadow: `0 0 18px ${primaryColor}35`,
                      }
                    : undefined
                }
                className={`group relative flex min-h-[64px] flex-col justify-between overflow-hidden rounded-lg border transition-all select-none ${
                  isActive
                    ? 'border-[#00B4FF] bg-[#162333]'
                    : preset
                      ? 'border-white/[0.08] bg-[#1A1F29] hover:border-white/25 hover:bg-[#222836]'
                      : 'border-dashed border-white/[0.08] bg-[#0A0B0E] hover:border-[#00B4FF]/40 hover:bg-[#151A24]'
                }`}
              >
                {/* Hold-to-Save Progress Sweep */}
                {isHolding && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 bg-[#00B4FF]/30 transition-none"
                    style={{width: `${holdProgress}%`}}
                  />
                )}

                {/* Launchpad Top color edge bar */}
                <div
                  aria-hidden="true"
                  className="h-1.5 w-full"
                  style={{
                    background: preset
                      ? `linear-gradient(90deg, ${primaryColor}, ${secondaryColor})`
                      : 'rgba(255,255,255,0.04)',
                    opacity: isActive ? 1 : preset ? 0.72 : 1,
                    boxShadow: isActive ? `0 2px 10px ${primaryColor}` : undefined,
                  }}
                />

                {isRenaming && preset ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      commitRename(preset.id);
                    }}
                    className="relative z-20 flex flex-1 items-center gap-1 px-1.5 py-1"
                  >
                    <input
                      type="text"
                      autoFocus
                      maxLength={32}
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          setRenamingPresetId(null);
                          setRenameDraft('');
                        }
                      }}
                      placeholder={t.presetsRenamePlaceholder}
                      className="min-w-0 flex-1 rounded border border-[#00B4FF]/60 bg-[#0B0D12] px-1.5 py-0.5 text-[11px] text-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded bg-[#00B4FF] p-1 text-slate-950 hover:bg-[#38C5FF]"
                    >
                      <Check className="h-3 w-3" />
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    aria-pressed={isActive}
                    onPointerDown={(e) => {
                      if (e.button !== 0 && e.pointerType === 'mouse') return;
                      startSlotHold(slotNum);
                    }}
                    onPointerUp={() => endSlotHold(slotNum, preset)}
                    onPointerCancel={clearHoldTimer}
                    onPointerLeave={() => {
                      if (holdingSlot === slotNum) clearHoldTimer();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (e.shiftKey && onQuickSaveToSlot) {
                          const saved = onQuickSaveToSlot(slotNum);
                          const savedName =
                            saved?.name || `Preset ${String(slotNum).padStart(2, '0')}`;
                          setSavedFeedback(t.presetsSlotSavedFeedback(slotNum, savedName));
                        } else if (preset) {
                          onSelectPreset(preset);
                        } else {
                          onOpenSaveModal(slotNum);
                        }
                      }
                    }}
                    className="relative z-10 flex w-full flex-1 flex-col justify-between px-2 py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#00B4FF]"
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span
                        className={`font-mono-tabular text-[10px] font-bold ${
                          isActive ? 'text-[#7AD8FF]' : 'text-slate-400'
                        }`}
                      >
                        #{slotLabel}
                      </span>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-[#00B4FF] shadow-[0_0_6px_#00B4FF]"
                        />
                      )}
                    </div>

                    {preset ? (
                      <span className="truncate text-[11px] font-semibold leading-tight text-white">
                        {preset.name}
                      </span>
                    ) : (
                      <span className="truncate text-[10px] font-medium text-slate-500">
                        {t.presetsEmptySlot}
                      </span>
                    )}
                  </button>
                )}

                {preset && !isRenaming && (
                  <div className="absolute right-1 top-1.5 z-20 hidden items-center gap-0.5 group-hover:flex focus-within:flex">
                    {onRenamePreset && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setRenamingPresetId(preset.id);
                          setRenameDraft(preset.name);
                        }}
                        aria-label={t.presetsRenameAria(preset.name)}
                        className="rounded bg-[#0D1016]/85 p-0.5 text-slate-300 hover:bg-[#00B4FF]/25 hover:text-[#7AD8FF]"
                      >
                        <Pencil className="h-2.5 w-2.5" />
                      </button>
                    )}
                    {preset.isCustom && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeletePreset(preset.id);
                        }}
                        aria-label={t.deletePresetAria(preset.name)}
                        className="rounded bg-[#0D1016]/85 p-0.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                      >
                        <Trash2 className="h-2.5 w-2.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex gap-2 overflow-x-auto pb-0.5">
          {presets.map((preset) => {
            const isActive = preset.id === activePresetId;
            const moveLabel = t.movePatterns[preset.moveFx.pattern] ?? preset.moveFx.pattern;
            const primaryColor = preset.colorFx.colors[0] || '#00B4FF';
            const secondaryColor = preset.colorFx.colors[1] || '#F59E0B';

            return (
              <div
                key={preset.id}
                className={`group relative flex min-w-[148px] max-w-[178px] shrink-0 flex-col justify-between overflow-hidden rounded-lg border transition-all ${
                  isActive
                    ? 'border-[#00B4FF] bg-[#162333] shadow-[0_0_16px_rgba(0,180,255,0.22)]'
                    : 'border-white/[0.08] bg-[#1A1F29] hover:border-white/25 hover:bg-[#222836]'
                }`}
              >
                <div
                  aria-hidden="true"
                  className="h-1.5 w-full"
                  style={{
                    background: `linear-gradient(90deg, ${primaryColor}, ${secondaryColor})`,
                    boxShadow: isActive ? `0 2px 10px ${primaryColor}` : undefined,
                  }}
                />
                <button
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onSelectPreset(preset)}
                  className="flex w-full flex-col items-start px-2.5 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#00B4FF]"
                >
                  <span className="flex w-full items-center gap-1.5 pr-4">
                    <span className="truncate text-xs font-semibold text-white">
                      {preset.name}
                    </span>
                  </span>
                  <span className="mt-0.5 flex w-full items-center gap-1.5 text-[10px] text-slate-400">
                    <span className="font-mono-tabular whitespace-nowrap shrink-0">{preset.bpm} BPM</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{moveLabel}</span>
                  </span>
                </button>
                {preset.isCustom && (
                  <button
                    type="button"
                    onClick={() => onDeletePreset(preset.id)}
                    aria-label={t.deletePresetAria(preset.name)}
                    className="absolute right-1 top-2 hidden rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 group-hover:block focus-visible:block"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
