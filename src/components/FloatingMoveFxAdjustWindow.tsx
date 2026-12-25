import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {createPortal} from 'react-dom';
import {GripHorizontal, RotateCcw, SlidersHorizontal, X} from 'lucide-react';
import {MOVE_FX_CATALOG} from '../engine/dmxEngine';
import {useLanguage} from '../i18n/LanguageContext';
import {MoveFxState} from '../types/dmx';
import {getConsoleSliderStyle, getFaderLevelColor} from '../utils/faderColor';

const ADJUST_FX_POS_KEY = 'lightviana_floating_adjust_fx_pos_v1';

interface WindowPos {
  x: number;
  y: number;
}

function loadSavedPos(): WindowPos | null {
  try {
    const raw = window.localStorage.getItem(ADJUST_FX_POS_KEY);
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
    if (!pos) {
      window.localStorage.removeItem(ADJUST_FX_POS_KEY);
    } else {
      window.localStorage.setItem(ADJUST_FX_POS_KEY, JSON.stringify(pos));
    }
  } catch {
    // Ignore storage failures
  }
}

interface FloatingMoveFxAdjustWindowProps {
  moveFx: MoveFxState;
  onChange: (next: MoveFxState) => void;
  onClose: () => void;
}

export function FloatingMoveFxAdjustWindow({
  moveFx,
  onChange,
  onClose,
}: FloatingMoveFxAdjustWindowProps) {
  const {language, t} = useLanguage();
  const isPt = language === 'pt-PT';
  const [pos, setPos] = useState<WindowPos | null>(() =>
    typeof window !== 'undefined' ? loadSavedPos() : null,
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
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const clampPos = useCallback((x: number, y: number): WindowPos => {
    const margin = 8;
    const rect = cardRef.current?.getBoundingClientRect();
    const width =
      rect?.width && rect.width > 0
        ? rect.width
        : Math.min(window.innerWidth * 0.94, 420);
    const height =
      rect?.height && rect.height > 0
        ? rect.height
        : Math.min(window.innerHeight - 16, 460);
    const maxX = Math.max(margin, window.innerWidth - width - margin);
    const maxY = Math.max(margin, window.innerHeight - height - margin);
    return {
      x: Math.round(Math.max(margin, Math.min(maxX, x))),
      y: Math.round(Math.max(margin, Math.min(maxY, y))),
    };
  }, []);

  const getCenteredPos = useCallback((): WindowPos => {
    const rect = cardRef.current?.getBoundingClientRect();
    const width =
      rect?.width && rect.width > 0
        ? rect.width
        : Math.min(window.innerWidth * 0.94, 420);
    const height =
      rect?.height && rect.height > 0
        ? rect.height
        : Math.min(window.innerHeight - 16, 460);
    return clampPos(
      (window.innerWidth - width) / 2,
      (window.innerHeight - height) / 2,
    );
  }, [clampPos]);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setPos((prev) => {
        const next = prev ? clampPos(prev.x, prev.y) : getCenteredPos();
        if (prev && prev.x === next.x && prev.y === next.y) return prev;
        return next;
      });
    });
    const handleResize = () => {
      setPos((prev) => {
        const next = prev ? clampPos(prev.x, prev.y) : getCenteredPos();
        if (prev && prev.x === next.x && prev.y === next.y) return prev;
        return next;
      });
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [clampPos, getCenteredPos]);

  const handlePointerDown = useCallback(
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
      // Don't hijack drags on the vertical scrollbar track
      const rect = e.currentTarget.getBoundingClientRect();
      if (e.clientX > rect.left + e.currentTarget.clientWidth) return;

      const origin = pos ?? getCenteredPos();
      dragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        originX: origin.x,
        originY: origin.y,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsDragging(true);
    },
    [pos, getCenteredPos],
  );

  const handlePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      setPos(
        clampPos(
          drag.originX + (e.clientX - drag.startX),
          drag.originY + (e.clientY - drag.startY),
        ),
      );
    },
    [clampPos],
  );

  const endDrag = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setIsDragging(false);
    setPos((current) => {
      if (current) savePos(current);
      return current;
    });
  }, []);

  const handleResetPos = useCallback(() => {
    savePos(null);
    setPos(getCenteredPos());
  }, [getCenteredPos]);

  if (typeof document === 'undefined') return null;

  const resolvedPos = pos ?? getCenteredPos();

  return createPortal(
    <div
      ref={cardRef}
      role="dialog"
      aria-modal="false"
      aria-label={`${t.moveFxTitle} — ${t.wheelParamsBtn}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      style={{
        transform: `translate3d(${resolvedPos.x}px, ${resolvedPos.y}px, 0)`,
      }}
      className={`console-panel fixed left-0 top-0 z-50 max-h-[calc(100vh-16px)] w-[min(94vw,420px)] overflow-y-auto rounded-xl border bg-[#0B101B]/95 p-4 backdrop-blur-md transition-[border-color,box-shadow] ${
        isDragging
          ? 'cursor-grabbing select-none border-sky-300/80 shadow-[0_24px_70px_rgba(0,0,0,0.9),0_0_0_1px_rgba(56,189,248,0.25)]'
          : 'cursor-grab border-sky-400/40 shadow-[0_20px_60px_rgba(0,0,0,0.82)]'
      }`}
    >
      {/* Header */}
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-white/10 pb-2.5 touch-none select-none">
        <div className="flex min-w-0 items-center gap-2">
          <GripHorizontal
            className={`h-4 w-4 shrink-0 transition-colors ${
              isDragging ? 'text-sky-300' : 'text-slate-400'
            }`}
          />
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-sky-400" />
          <h3 className="truncate font-display text-sm font-semibold text-white">
            {t.moveFxTitle} · {t.wheelParamsBtn}
          </h3>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChange({...moveFx, enabled: !moveFx.enabled})}
            className={`flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
              moveFx.enabled
                ? 'border-[#00B4FF] bg-[#00B4FF]/20 text-[#7AD8FF]'
                : 'border-white/10 bg-[#151D2E] text-slate-400 hover:text-white'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                moveFx.enabled
                  ? 'bg-[#00B4FF] shadow-[0_0_5px_#00B4FF]'
                  : 'bg-slate-600'
              }`}
            />
            <span>{moveFx.enabled ? t.statusActive : t.statusOff}</span>
          </button>

          <button
            type="button"
            onClick={handleResetPos}
            title={isPt ? 'Centrar janela' : 'Center window'}
            aria-label={isPt ? 'Centrar janela' : 'Center window'}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-[#151D2E] text-slate-300 transition-colors hover:border-sky-400/45 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={isPt ? 'Fechar' : 'Close'}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-[#151D2E] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 8 Move FX Pattern Buttons */}
      <div className="mb-3.5">
        <div className="mb-1.5 text-[11px] font-medium text-slate-400">
          {t.moveFxSubtitle}
        </div>
        <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-white/[0.08] bg-[#0A0B0E] p-2">
          {MOVE_FX_CATALOG.map((item) => {
            const isSelected = moveFx.pattern === item.id;
            const isLit = isSelected && moveFx.enabled;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  onChange({...moveFx, pattern: item.id, enabled: true})
                }
                aria-pressed={isLit}
                className={`min-h-[38px] cursor-pointer rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                  isLit
                    ? 'border-[#00B4FF] bg-[#00B4FF]/20 text-white shadow-[0_0_0_1px_rgba(0,180,255,0.2)]'
                    : isSelected
                      ? 'border-sky-400/40 bg-[#151D2E] text-sky-200 hover:border-sky-400/60'
                      : 'border-white/[0.08] bg-[#1A1F29] text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                {t.movePatterns[item.id]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Parameter Faders: Speed, Size, Fan */}
      <div className="space-y-2.5 rounded-lg border border-white/[0.08] bg-[#0A0B0E] p-3">
        <div>
          <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
            <label
              htmlFor="float-move-speed"
              className="font-medium text-slate-300"
            >
              {t.sliderSpeed}
            </label>
            <span
              className="console-readout min-w-[2.9rem] shrink-0 text-right font-semibold"
              style={{
                color:
                  moveFx.speed > 0
                    ? getFaderLevelColor(moveFx.speed, 0, 100, {accent: 'sky'})
                        .rgb
                    : '#94A3B8',
              }}
            >
              {moveFx.speed}%
            </span>
          </div>
          <input
            id="float-move-speed"
            type="range"
            min={0}
            max={100}
            value={moveFx.speed}
            onChange={(e) =>
              onChange({...moveFx, speed: Number(e.target.value)})
            }
            style={getConsoleSliderStyle(moveFx.speed, 0, 100, {accent: 'sky'})}
            className="console-slider w-full"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
            <label
              htmlFor="float-move-size"
              className="font-medium text-slate-300"
            >
              {t.sliderSize}
            </label>
            <span
              className="console-readout min-w-[2.9rem] shrink-0 text-right font-semibold"
              style={{
                color:
                  moveFx.size > 0
                    ? getFaderLevelColor(moveFx.size, 0, 100, {accent: 'sky'})
                        .rgb
                    : '#94A3B8',
              }}
            >
              {moveFx.size}%
            </span>
          </div>
          <input
            id="float-move-size"
            type="range"
            min={0}
            max={100}
            value={moveFx.size}
            onChange={(e) =>
              onChange({...moveFx, size: Number(e.target.value)})
            }
            style={getConsoleSliderStyle(moveFx.size, 0, 100, {accent: 'sky'})}
            className="console-slider w-full"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
            <label
              htmlFor="float-move-fan"
              className="font-medium text-slate-300"
            >
              {t.sliderFan}
            </label>
            <span
              className="console-readout min-w-[3.25rem] shrink-0 text-right font-semibold"
              style={{
                color: getFaderLevelColor(moveFx.fan, -100, 100, {
                  accent: 'sky',
                }).rgb,
              }}
            >
              {moveFx.fan > 0 ? `+${moveFx.fan}` : moveFx.fan}%
            </span>
          </div>
          <input
            id="float-move-fan"
            type="range"
            min={-100}
            max={100}
            value={moveFx.fan}
            onChange={(e) => onChange({...moveFx, fan: Number(e.target.value)})}
            style={getConsoleSliderStyle(moveFx.fan, -100, 100, {
              accent: 'sky',
            })}
            className="console-slider w-full"
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}
