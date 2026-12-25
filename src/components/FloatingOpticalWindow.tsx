import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {createPortal} from 'react-dom';
import {Aperture, Hexagon} from 'lucide-react';
import {useLanguage} from '../i18n/LanguageContext';
import {BeamFxState, Fixture} from '../types/dmx';
import {OpticalWheelPicker} from './OpticalWheelPicker';

const OPTICAL_WINDOW_POS_KEY = 'lightviana_floating_optical_pos_v1';

interface OpticalWindowPos {
  x: number;
  y: number;
}

function loadSavedOpticalWindowPos(): OpticalWindowPos | null {
  try {
    const raw = window.localStorage.getItem(OPTICAL_WINDOW_POS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OpticalWindowPos>;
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

function saveOpticalWindowPos(pos: OpticalWindowPos | null) {
  try {
    if (!pos) {
      window.localStorage.removeItem(OPTICAL_WINDOW_POS_KEY);
    } else {
      window.localStorage.setItem(OPTICAL_WINDOW_POS_KEY, JSON.stringify(pos));
    }
  } catch {
    // Ignore storage failures
  }
}

interface FloatingOpticalWindowProps {
  mode: 'gobo' | 'prism';
  onChangeMode: (next: 'gobo' | 'prism') => void;
  fixtures: Fixture[];
  beamFx: BeamFxState;
  onChangeBeamFx: (next: BeamFxState) => void;
  rawDmxOverrides?: Record<number, number>;
  onSetRawDmxOverride?: (channel1Based: number, value: number | null) => void;
  onClose: () => void;
}

export function FloatingOpticalWindow({
  mode,
  onChangeMode,
  fixtures,
  beamFx,
  onChangeBeamFx,
  rawDmxOverrides = {},
  onSetRawDmxOverride,
  onClose,
}: FloatingOpticalWindowProps) {
  const {language} = useLanguage();
  const isPt = language === 'pt-PT';
  const [pos, setPos] = useState<OpticalWindowPos | null>(() =>
    typeof window !== 'undefined' ? loadSavedOpticalWindowPos() : null,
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

  const clampPos = useCallback((x: number, y: number): OpticalWindowPos => {
    const margin = 8;
    const rect = cardRef.current?.getBoundingClientRect();
    const width =
      rect?.width && rect.width > 0
        ? rect.width
        : Math.min(window.innerWidth * 0.94, 672);
    const height =
      rect?.height && rect.height > 0
        ? rect.height
        : Math.min(window.innerHeight - 16, 520);
    const maxX = Math.max(margin, window.innerWidth - width - margin);
    const maxY = Math.max(margin, window.innerHeight - height - margin);
    return {
      x: Math.round(Math.max(margin, Math.min(maxX, x))),
      y: Math.round(Math.max(margin, Math.min(maxY, y))),
    };
  }, []);

  const getCenteredPos = useCallback((): OpticalWindowPos => {
    const rect = cardRef.current?.getBoundingClientRect();
    const width =
      rect?.width && rect.width > 0
        ? rect.width
        : Math.min(window.innerWidth * 0.94, 672);
    const height =
      rect?.height && rect.height > 0
        ? rect.height
        : Math.min(window.innerHeight - 16, 520);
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
      if (current) saveOpticalWindowPos(current);
      return current;
    });
  }, []);

  const handleResetPos = useCallback(() => {
    saveOpticalWindowPos(null);
    setPos(getCenteredPos());
  }, [getCenteredPos]);

  if (typeof document === 'undefined') return null;

  const resolvedPos = pos ?? getCenteredPos();

  return createPortal(
    <div
      ref={cardRef}
      role="dialog"
      aria-modal="false"
      aria-label={
        mode === 'gobo'
          ? isPt
            ? 'Janela de Gobos dos Robots'
            : 'Moving Heads Gobos Window'
          : isPt
            ? 'Janela de Prismas dos Robots'
            : 'Moving Heads Prisms Window'
      }
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      style={{
        transform: `translate3d(${resolvedPos.x}px, ${resolvedPos.y}px, 0)`,
      }}
      className={`console-panel fixed left-0 top-0 z-50 max-h-[calc(100vh-16px)] w-[min(94vw,672px)] overflow-y-auto rounded-xl border bg-[#0B101B]/95 p-4 backdrop-blur-md transition-[border-color,box-shadow] ${
        isDragging
          ? 'cursor-grabbing select-none border-sky-300/80 shadow-[0_24px_70px_rgba(0,0,0,0.9),0_0_0_1px_rgba(56,189,248,0.25)]'
          : 'cursor-grab border-sky-400/40 shadow-[0_20px_60px_rgba(0,0,0,0.82)]'
      }`}
    >
      {/* Quick switcher between Gobos & Prismas */}
      <div className="mb-3 flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#101624] p-1">
        <button
          type="button"
          onClick={() => onChangeMode('gobo')}
          className={`flex min-h-[34px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border px-3 text-xs font-semibold transition-colors ${
            mode === 'gobo'
              ? 'border-sky-400 bg-sky-500/20 text-white'
              : 'border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-white'
          }`}
        >
          <Aperture className="h-3.5 w-3.5 shrink-0" />
          <span>Gobos</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeMode('prism')}
          className={`flex min-h-[34px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border px-3 text-xs font-semibold transition-colors ${
            mode === 'prism'
              ? 'border-sky-400 bg-sky-500/20 text-white'
              : 'border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-white'
          }`}
        >
          <Hexagon className="h-3.5 w-3.5 shrink-0" />
          <span>{isPt ? 'Prismas' : 'Prisms'}</span>
        </button>
      </div>

      <OpticalWheelPicker
        mode={mode}
        fixtures={fixtures}
        beamFx={beamFx}
        onChangeBeamFx={onChangeBeamFx}
        rawDmxOverrides={rawDmxOverrides}
        onSetRawDmxOverride={onSetRawDmxOverride}
        onClose={onClose}
        onResetPosition={handleResetPos}
        isDragging={isDragging}
        showDragGrip
      />
    </div>,
    document.body,
  );
}
