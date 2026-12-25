import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {createPortal} from 'react-dom';
import {GripHorizontal, RotateCcw, Sliders, X} from 'lucide-react';
import {useLanguage} from '../i18n/LanguageContext';
import {
  ColorFxState,
  Fixture,
  FixtureComputedOutput,
  FlashFxState,
  GroupDimmerState,
} from '../types/dmx';
import {FixtureFadersBar} from './FixtureFadersBar';

const FIXTURE_FADERS_POS_KEY = 'lightviana_floating_fixture_faders_pos_v1';
const FIXTURE_FADERS_SIZE_KEY = 'lightviana_floating_fixture_faders_size_v1';

const WINDOW_MARGIN = 8;
const MIN_WIDTH = 220;
const MIN_HEIGHT = 210;
const MAX_DEFAULT_WIDTH = 1280;
const DEFAULT_HEIGHT = 340;

type ResizeDir = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

interface WindowPos {
  x: number;
  y: number;
}

interface WindowSize {
  width: number;
  height: number;
}

interface WindowRect extends WindowPos, WindowSize {}

function loadSavedPos(): WindowPos | null {
  try {
    const raw = window.localStorage.getItem(FIXTURE_FADERS_POS_KEY);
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
      window.localStorage.removeItem(FIXTURE_FADERS_POS_KEY);
    } else {
      window.localStorage.setItem(FIXTURE_FADERS_POS_KEY, JSON.stringify(pos));
    }
  } catch {
    // Ignore storage failures
  }
}

function loadSavedSize(): WindowSize | null {
  try {
    const raw = window.localStorage.getItem(FIXTURE_FADERS_SIZE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WindowSize>;
    if (
      typeof parsed.width === 'number' &&
      Number.isFinite(parsed.width) &&
      typeof parsed.height === 'number' &&
      Number.isFinite(parsed.height)
    ) {
      return {width: parsed.width, height: parsed.height};
    }
    return null;
  } catch {
    return null;
  }
}

function saveSize(size: WindowSize | null) {
  try {
    if (!size) {
      window.localStorage.removeItem(FIXTURE_FADERS_SIZE_KEY);
    } else {
      window.localStorage.setItem(
        FIXTURE_FADERS_SIZE_KEY,
        JSON.stringify(size),
      );
    }
  } catch {
    // Ignore storage failures
  }
}

function getViewportBounds() {
  const maxWidth = Math.max(MIN_WIDTH, window.innerWidth - WINDOW_MARGIN * 2);
  const maxHeight = Math.max(
    MIN_HEIGHT,
    window.innerHeight - WINDOW_MARGIN * 2,
  );
  return {maxWidth, maxHeight};
}

function getDefaultSize(): WindowSize {
  const {maxWidth, maxHeight} = getViewportBounds();
  const width = Math.round(
    Math.max(
      MIN_WIDTH,
      Math.min(maxWidth, Math.min(window.innerWidth * 0.96, MAX_DEFAULT_WIDTH)),
    ),
  );
  const height = Math.round(
    Math.max(MIN_HEIGHT, Math.min(maxHeight, DEFAULT_HEIGHT)),
  );
  return {width, height};
}

function clampRect(rect: WindowRect): WindowRect {
  const {maxWidth, maxHeight} = getViewportBounds();
  const width = Math.round(Math.max(MIN_WIDTH, Math.min(maxWidth, rect.width)));
  const height = Math.round(
    Math.max(MIN_HEIGHT, Math.min(maxHeight, rect.height)),
  );
  const maxX = Math.max(
    WINDOW_MARGIN,
    window.innerWidth - width - WINDOW_MARGIN,
  );
  const maxY = Math.max(
    WINDOW_MARGIN,
    window.innerHeight - height - WINDOW_MARGIN,
  );
  const x = Math.round(Math.max(WINDOW_MARGIN, Math.min(maxX, rect.x)));
  const y = Math.round(Math.max(WINDOW_MARGIN, Math.min(maxY, rect.y)));
  return {x, y, width, height};
}

function getCenteredRect(size: WindowSize): WindowRect {
  return clampRect({
    x: (window.innerWidth - size.width) / 2,
    y: (window.innerHeight - size.height) / 2,
    width: size.width,
    height: size.height,
  });
}

function computeResizedRect(
  origin: WindowRect,
  dir: ResizeDir,
  dx: number,
  dy: number,
): WindowRect {
  const {maxWidth, maxHeight} = getViewportBounds();
  let left = origin.x;
  let top = origin.y;
  let right = origin.x + origin.width;
  let bottom = origin.y + origin.height;

  if (dir.includes('e')) {
    const nextRight = Math.min(window.innerWidth - WINDOW_MARGIN, right + dx);
    const width = Math.max(MIN_WIDTH, Math.min(maxWidth, nextRight - left));
    right = left + width;
  }
  if (dir.includes('w')) {
    const nextLeft = Math.max(WINDOW_MARGIN, left + dx);
    const width = Math.max(MIN_WIDTH, Math.min(maxWidth, right - nextLeft));
    left = right - width;
  }
  if (dir.includes('s')) {
    const nextBottom = Math.min(
      window.innerHeight - WINDOW_MARGIN,
      bottom + dy,
    );
    const height = Math.max(MIN_HEIGHT, Math.min(maxHeight, nextBottom - top));
    bottom = top + height;
  }
  if (dir.includes('n')) {
    const nextTop = Math.max(WINDOW_MARGIN, top + dy);
    const height = Math.max(MIN_HEIGHT, Math.min(maxHeight, bottom - nextTop));
    top = bottom - height;
  }

  return clampRect({
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  });
}

interface FloatingFixtureFadersWindowProps {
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
  onClose: () => void;
}

export function FloatingFixtureFadersWindow({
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
  onClose,
}: FloatingFixtureFadersWindowProps) {
  const {language} = useLanguage();
  const isPt = language === 'pt-PT';
  const [rect, setRect] = useState<WindowRect>(() => {
    if (typeof window === 'undefined') {
      return {x: 16, y: 16, width: MAX_DEFAULT_WIDTH, height: DEFAULT_HEIGHT};
    }
    const savedSize = loadSavedSize() ?? getDefaultSize();
    const savedPos = loadSavedPos();
    return savedPos
      ? clampRect({...savedPos, ...savedSize})
      : getCenteredRect(savedSize);
  });
  const [isDragging, setIsDragging] = useState(false);
  const [activeResizeDir, setActiveResizeDir] = useState<ResizeDir | null>(
    null,
  );
  const cardRef = useRef<HTMLDivElement | null>(null);
  const rectRef = useRef<WindowRect>(rect);
  rectRef.current = rect;

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const resizeRef = useRef<{
    pointerId: number;
    dir: ResizeDir;
    startX: number;
    startY: number;
    origin: WindowRect;
  } | null>(null);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const handleViewportResize = () => {
      setRect((prev) => {
        const next = clampRect(prev);
        if (
          next.x === prev.x &&
          next.y === prev.y &&
          next.width === prev.width &&
          next.height === prev.height
        ) {
          return prev;
        }
        return next;
      });
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('resize', handleViewportResize);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', handleViewportResize);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleDragPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          'button, input, select, textarea, a, label, [role="button"], [role="slider"], [data-no-drag="true"], [data-resize-handle="true"]',
        )
      ) {
        return;
      }
      const bounds = e.currentTarget.getBoundingClientRect();
      if (e.clientX > bounds.left + e.currentTarget.clientWidth) return;
      if (e.clientY > bounds.top + e.currentTarget.clientHeight) return;

      const origin = rectRef.current;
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
    [],
  );

  const handleDragPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      const cur = rectRef.current;
      setRect(
        clampRect({
          x: drag.originX + (e.clientX - drag.startX),
          y: drag.originY + (e.clientY - drag.startY),
          width: cur.width,
          height: cur.height,
        }),
      );
    },
    [],
  );

  const endDrag = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setIsDragging(false);
    const finalRect = rectRef.current;
    savePos({x: finalRect.x, y: finalRect.y});
  }, []);

  const handleResizePointerDown = useCallback(
    (dir: ResizeDir) => (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      resizeRef.current = {
        pointerId: e.pointerId,
        dir,
        startX: e.clientX,
        startY: e.clientY,
        origin: rectRef.current,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      setActiveResizeDir(dir);
    },
    [],
  );

  const handleResizePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const r = resizeRef.current;
      if (!r || r.pointerId !== e.pointerId) return;
      e.stopPropagation();
      const next = computeResizedRect(
        r.origin,
        r.dir,
        e.clientX - r.startX,
        e.clientY - r.startY,
      );
      setRect(next);
    },
    [],
  );

  const endResize = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const r = resizeRef.current;
    if (!r || r.pointerId !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    resizeRef.current = null;
    setActiveResizeDir(null);
    const finalRect = rectRef.current;
    savePos({x: finalRect.x, y: finalRect.y});
    saveSize({width: finalRect.width, height: finalRect.height});
  }, []);

  const handleResetRect = useCallback(() => {
    savePos(null);
    saveSize(null);
    setRect(getCenteredRect(getDefaultSize()));
  }, []);

  if (typeof document === 'undefined') return null;

  const isInteracting = isDragging || activeResizeDir !== null;
  const resizeTooltip = isPt
    ? 'Arrastar para redimensionar e mudar formato (duplo clique para repor)'
    : 'Drag to resize and reshape (double-click to reset)';

  return createPortal(
    <div
      ref={cardRef}
      role="dialog"
      aria-modal="false"
      aria-label={isPt ? 'Faders dos Equipamentos' : 'Fixture Faders'}
      onPointerDown={handleDragPointerDown}
      onPointerMove={handleDragPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      style={{
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        transform: `translate3d(${rect.x}px, ${rect.y}px, 0)`,
      }}
      className={`console-panel fixed left-0 top-0 z-50 flex flex-col overflow-hidden rounded-xl border bg-[#0B101B]/95 p-2.5 backdrop-blur-md transition-[border-color,box-shadow] ${
        isInteracting
          ? 'select-none border-sky-300/85 shadow-[0_24px_70px_rgba(0,0,0,0.9),0_0_0_1px_rgba(56,189,248,0.28)]'
          : 'border-sky-400/40 shadow-[0_20px_60px_rgba(0,0,0,0.82)]'
      } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
    >
      {/* Header */}
      <div className="mb-2 flex shrink-0 items-center justify-between gap-2 border-b border-white/10 pb-2 touch-none select-none">
        <div className="flex min-w-0 items-center gap-2">
          <GripHorizontal
            className={`h-4 w-4 shrink-0 transition-colors ${
              isDragging ? 'text-sky-300' : 'text-slate-400'
            }`}
          />
          <Sliders className="h-4 w-4 shrink-0 text-sky-400" />
          <h3 className="truncate font-display text-sm font-semibold text-white">
            {isPt ? 'Faders dos Equipamentos' : 'Fixture Faders'}
          </h3>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleResetRect}
            title={
              isPt ? 'Repor tamanho e posição' : 'Reset size and position'
            }
            aria-label={
              isPt ? 'Repor tamanho e posição' : 'Reset size and position'
            }
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-[#151D2E] text-slate-300 transition-colors hover:border-sky-400/45 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={isPt ? 'Fechar' : 'Close'}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-[#151D2E] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Body fills remaining window height so faders adapt as window is resized */}
      <div className="min-h-0 flex-1 overflow-hidden">
        <FixtureFadersBar
          embedded
          resizableFill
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
      </div>

      {/* 8-direction mouse resize handles (all 4 edges + 4 corners) */}
      {/* Edges */}
      <div
        data-resize-handle="true"
        data-no-drag="true"
        title={resizeTooltip}
        onDoubleClick={handleResetRect}
        onPointerDown={handleResizePointerDown('n')}
        onPointerMove={handleResizePointerMove}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        className="group absolute inset-x-4 top-0 z-20 flex h-2 cursor-ns-resize touch-none items-start justify-center"
      >
        <span
          className={`h-[2px] w-12 rounded-full transition-colors ${
            activeResizeDir === 'n'
              ? 'bg-sky-300'
              : 'bg-transparent group-hover:bg-sky-400/60'
          }`}
        />
      </div>
      <div
        data-resize-handle="true"
        data-no-drag="true"
        title={resizeTooltip}
        onDoubleClick={handleResetRect}
        onPointerDown={handleResizePointerDown('s')}
        onPointerMove={handleResizePointerMove}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        className="group absolute inset-x-4 bottom-0 z-20 flex h-2 cursor-ns-resize touch-none items-end justify-center"
      >
        <span
          className={`h-[2px] w-12 rounded-full transition-colors ${
            activeResizeDir === 's'
              ? 'bg-sky-300'
              : 'bg-white/15 group-hover:bg-sky-400/75'
          }`}
        />
      </div>
      <div
        data-resize-handle="true"
        data-no-drag="true"
        title={resizeTooltip}
        onDoubleClick={handleResetRect}
        onPointerDown={handleResizePointerDown('w')}
        onPointerMove={handleResizePointerMove}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        className="group absolute inset-y-4 left-0 z-20 flex w-2 cursor-ew-resize touch-none items-center justify-start"
      >
        <span
          className={`h-10 w-[2px] rounded-full transition-colors ${
            activeResizeDir === 'w'
              ? 'bg-sky-300'
              : 'bg-transparent group-hover:bg-sky-400/60'
          }`}
        />
      </div>
      <div
        data-resize-handle="true"
        data-no-drag="true"
        title={resizeTooltip}
        onDoubleClick={handleResetRect}
        onPointerDown={handleResizePointerDown('e')}
        onPointerMove={handleResizePointerMove}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        className="group absolute inset-y-4 right-0 z-20 flex w-2 cursor-ew-resize touch-none items-center justify-end"
      >
        <span
          className={`h-10 w-[2px] rounded-full transition-colors ${
            activeResizeDir === 'e'
              ? 'bg-sky-300'
              : 'bg-white/15 group-hover:bg-sky-400/75'
          }`}
        />
      </div>

      {/* Corners */}
      <div
        data-resize-handle="true"
        data-no-drag="true"
        title={resizeTooltip}
        onDoubleClick={handleResetRect}
        onPointerDown={handleResizePointerDown('nw')}
        onPointerMove={handleResizePointerMove}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        className="absolute left-0 top-0 z-30 h-4 w-4 cursor-nwse-resize touch-none"
      />
      <div
        data-resize-handle="true"
        data-no-drag="true"
        title={resizeTooltip}
        onDoubleClick={handleResetRect}
        onPointerDown={handleResizePointerDown('ne')}
        onPointerMove={handleResizePointerMove}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        className="absolute right-0 top-0 z-30 h-4 w-4 cursor-nesw-resize touch-none"
      />
      <div
        data-resize-handle="true"
        data-no-drag="true"
        title={resizeTooltip}
        onDoubleClick={handleResetRect}
        onPointerDown={handleResizePointerDown('sw')}
        onPointerMove={handleResizePointerMove}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        className="absolute bottom-0 left-0 z-30 h-4 w-4 cursor-nesw-resize touch-none"
      />
      <div
        data-resize-handle="true"
        data-no-drag="true"
        title={resizeTooltip}
        aria-label={resizeTooltip}
        onDoubleClick={handleResetRect}
        onPointerDown={handleResizePointerDown('se')}
        onPointerMove={handleResizePointerMove}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        className="group absolute bottom-0 right-0 z-30 flex h-5 w-5 cursor-nwse-resize touch-none items-end justify-end p-[3px]"
      >
        <svg
          viewBox="0 0 12 12"
          className={`h-3 w-3 transition-colors ${
            activeResizeDir === 'se'
              ? 'text-sky-300'
              : 'text-slate-400/75 group-hover:text-sky-300'
          }`}
          aria-hidden="true"
        >
          <path
            d="M11 3L3 11M11 7L7 11"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>,
    document.body,
  );
}
