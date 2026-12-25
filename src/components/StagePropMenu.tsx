import {type PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {GripHorizontal, Plus, RotateCcw, Trash2, Users, X} from 'lucide-react';
import {useLanguage} from '../i18n/LanguageContext';
import {
  type PlacedStageProp,
  STAGE_BAND_PRESETS,
  STAGE_PROP_CATALOG,
  STAGE_PROP_MAP,
  type StageBandPreset,
  type StagePropCategory,
  type StagePropKind,
} from '../types/stageProps';
import {StagePropGlyph} from './StagePropGlyph';

interface StagePropMenuProps {
  placedProps: PlacedStageProp[];
  selectedPropId: string | null;
  onSelectProp: (id: string | null) => void;
  onAddProp: (kind: StagePropKind) => void;
  onRemoveProp: (id: string) => void;
  onApplyPreset: (preset: StageBandPreset) => void;
  onClearAll: () => void;
  onClose: () => void;
}

const MENU_POS_KEY = 'lightviana_stage_menu_pos_v1';

interface Pos {
  x: number;
  y: number;
}

function loadMenuPos(): Pos | null {
  try {
    const raw = window.localStorage.getItem(MENU_POS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Pos>;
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

function saveMenuPos(pos: Pos | null) {
  try {
    if (!pos) window.localStorage.removeItem(MENU_POS_KEY);
    else window.localStorage.setItem(MENU_POS_KEY, JSON.stringify(pos));
  } catch {
    // Ignore storage write errors
  }
}

export function StagePropMenu({
  placedProps,
  selectedPropId,
  onSelectProp,
  onAddProp,
  onRemoveProp,
  onApplyPreset,
  onClearAll,
  onClose,
}: StagePropMenuProps) {
  const {language} = useLanguage();
  const isPt = language === 'pt-PT';
  const [category, setCategory] = useState<'all' | StagePropCategory>('all');
  const [pos, setPos] = useState<Pos | null>(() =>
    typeof window !== 'undefined' ? loadMenuPos() : null,
  );
  const [isDragging, setIsDragging] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const clampPos = useCallback((x: number, y: number): Pos => {
    const margin = 8;
    const rect = cardRef.current?.getBoundingClientRect();
    const width =
      rect?.width && rect.width > 0 ? rect.width : Math.min(window.innerWidth * 0.94, 520);
    const height =
      rect?.height && rect.height > 0 ? rect.height : Math.min(window.innerHeight - 16, 460);
    const maxX = Math.max(margin, window.innerWidth - width - margin);
    const maxY = Math.max(margin, window.innerHeight - height - margin);
    return {
      x: Math.round(Math.max(margin, Math.min(maxX, x))),
      y: Math.round(Math.max(margin, Math.min(maxY, y))),
    };
  }, []);

  const getDefaultPos = useCallback((): Pos => {
    const rect = cardRef.current?.getBoundingClientRect();
    const width =
      rect?.width && rect.width > 0 ? rect.width : Math.min(window.innerWidth * 0.94, 520);
    return clampPos(window.innerWidth - width - 20, 120);
  }, [clampPos]);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      setPos((prev) => (prev ? clampPos(prev.x, prev.y) : getDefaultPos()));
    });
    const onResize = () => {
      setPos((prev) => (prev ? clampPos(prev.x, prev.y) : getDefaultPos()));
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [clampPos, getDefaultPos]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const origin = pos ?? getDefaultPos();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: origin.x,
      originY: origin.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    setPos(
      clampPos(
        drag.originX + (e.clientX - drag.startX),
        drag.originY + (e.clientY - drag.startY),
      ),
    );
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setIsDragging(false);
    setPos((current) => {
      if (current) saveMenuPos(current);
      return current;
    });
  };

  const resolvedPos =
    typeof window !== 'undefined' ? pos ?? getDefaultPos() : {x: 20, y: 120};

  const filteredItems =
    category === 'all'
      ? STAGE_PROP_CATALOG
      : STAGE_PROP_CATALOG.filter((item) => item.category === category);

  const tabs: {id: 'all' | StagePropCategory; label: string}[] = [
    {id: 'all', label: isPt ? 'Todos' : 'All'},
    {id: 'musicians', label: isPt ? 'Músicos' : 'Musicians'},
    {id: 'instruments', label: isPt ? 'Instrumentos' : 'Instruments'},
    {id: 'gear', label: isPt ? 'Micro & Tripés' : 'Mic & Stands'},
  ];

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={cardRef}
      role="dialog"
      aria-modal="false"
      style={{
        transform: `translate3d(${resolvedPos.x}px, ${resolvedPos.y}px, 0)`,
      }}
      className={`fixed left-0 top-0 z-50 max-h-[calc(100vh-16px)] w-[min(94vw,520px)] overflow-y-auto rounded-xl border bg-[#0B101B]/95 p-3.5 backdrop-blur-md transition-[border-color,box-shadow] ${
        isDragging
          ? 'border-sky-300/80 shadow-[0_24px_70px_rgba(0,0,0,0.9),0_0_0_1px_rgba(56,189,248,0.25)]'
          : 'border-sky-400/40 shadow-[0_20px_60px_rgba(0,0,0,0.82)]'
      }`}
    >
      <div className="space-y-3">
        {/* Draggable Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            title={isPt ? 'Arrastar para mover a janela' : 'Drag to move window'}
            className={`flex min-w-0 flex-1 select-none touch-none items-center gap-2 rounded-md py-1 pr-2 ${
              isDragging
                ? 'cursor-grabbing text-sky-200'
                : 'cursor-grab text-slate-300 hover:bg-white/[0.04]'
            }`}
          >
            <GripHorizontal
              className={`h-4 w-4 shrink-0 ${isDragging ? 'text-sky-300' : 'text-slate-400'}`}
            />
            <Users className="h-4 w-4 shrink-0 text-sky-400" />
            <h3 className="truncate font-display text-sm font-semibold text-white">
              {isPt ? 'Montagem de Palco — Músicos e Instrumentos' : 'Stage Setup — Musicians & Gear'}
            </h3>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                saveMenuPos(null);
                setPos(getDefaultPos());
              }}
              onPointerDown={(e) => e.stopPropagation()}
              title={isPt ? 'Repor posição' : 'Reset position'}
              aria-label={isPt ? 'Repor posição' : 'Reset position'}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#151D2E] text-slate-300 transition-colors hover:border-sky-400/45 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              onPointerDown={(e) => e.stopPropagation()}
              aria-label={isPt ? 'Fechar' : 'Close'}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#151D2E] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Hint */}
        <p className="text-[11px] text-slate-400">
          {isPt
            ? 'Clica para adicionar ao palco central. Depois arrasta cada elemento diretamente no Stage para montar a banda.'
            : 'Click an item to add it to the center stage. Drag items directly on the Stage to arrange your layout.'}
        </p>

        {/* Quick Band Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            {isPt ? 'Montagens:' : 'Presets:'}
          </span>
          {STAGE_BAND_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyPreset(preset)}
              className="rounded-md border border-sky-500/35 bg-sky-500/10 px-2 py-1 text-[11px] font-medium text-sky-200 transition-colors hover:border-sky-400/70 hover:bg-sky-500/20"
            >
              {isPt ? preset.labelPt : preset.labelEn}
            </button>
          ))}
          {placedProps.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="ml-auto flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-[11px] font-medium text-rose-300 transition-colors hover:border-rose-400/60 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3 w-3" />
              <span>{isPt ? 'Limpar' : 'Clear'}</span>
            </button>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`min-h-[30px] rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                category === tab.id
                  ? 'border-sky-400 bg-sky-500 text-slate-950'
                  : 'border-white/10 bg-[#141C2C] text-slate-300 hover:border-sky-400/45 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Prop Cards Grid */}
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
          {filteredItems.map((item) => {
            const countOnStage = placedProps.filter((p) => p.kind === item.kind).length;
            return (
              <button
                key={item.kind}
                type="button"
                onClick={() => onAddProp(item.kind)}
                className="group relative flex flex-col items-center gap-1 rounded-lg border border-white/[0.08] bg-[#121927] px-1.5 py-2 text-center transition-all hover:border-sky-400/60 hover:bg-[#172236]"
              >
                {countOnStage > 0 ? (
                  <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-sky-500/25 px-1 font-mono-tabular text-[9.5px] font-semibold text-sky-200">
                    ×{countOnStage}
                  </span>
                ) : (
                  <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-sky-500/15 text-sky-300 opacity-0 transition-opacity group-hover:opacity-100">
                    <Plus className="h-2.5 w-2.5" />
                  </span>
                )}
                <StagePropGlyph kind={item.kind} sizeClass="h-9 w-9" />
                <span className="text-[10.5px] font-medium leading-tight text-slate-200 group-hover:text-white">
                  {isPt ? item.labelPt : item.labelEn}
                </span>
              </button>
            );
          })}
        </div>

        {/* Individual Remove List — On Stage Now */}
        {placedProps.length > 0 && (
          <div className="space-y-1.5 border-t border-white/10 pt-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-200">
                {isPt
                  ? `No palco (${placedProps.length}) — remover um a um`
                  : `On stage (${placedProps.length}) — remove one by one`}
              </span>
            </div>
            <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto pr-0.5">
              {placedProps.map((prop, index) => {
                const meta = STAGE_PROP_MAP.get(prop.kind);
                const label = meta ? (isPt ? meta.labelPt : meta.labelEn) : prop.kind;
                const isSelected = prop.id === selectedPropId;
                return (
                  <div
                    key={prop.id}
                    className={`flex items-center gap-1 rounded-lg border py-0.5 pl-1 pr-0.5 transition-colors ${
                      isSelected
                        ? 'border-sky-400 bg-sky-500/15 text-white'
                        : 'border-white/10 bg-[#121927] text-slate-200 hover:border-white/25'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectProp(prop.id)}
                      className="flex items-center gap-1 text-[11px] font-medium"
                      title={isPt ? 'Selecionar no palco' : 'Select on stage'}
                    >
                      <StagePropGlyph kind={prop.kind} sizeClass="h-5 w-5" />
                      <span className="whitespace-nowrap">{label}</span>
                      <span className="font-mono-tabular text-[9.5px] text-slate-400">
                        #{index + 1}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveProp(prop.id)}
                      title={isPt ? `Remover ${label}` : `Remove ${label}`}
                      aria-label={isPt ? `Remover ${label}` : `Remove ${label}`}
                      className="flex h-6 w-6 items-center justify-center rounded-md text-rose-300 transition-colors hover:bg-rose-500/20 hover:text-rose-200"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
