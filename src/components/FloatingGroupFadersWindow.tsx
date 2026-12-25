import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {createPortal} from 'react-dom';
import {
  EyeOff,
  GripHorizontal,
  Mic,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_GROUP_DIMMERS,
  isClubFourLaserFixture,
  resolveFixtureModeProfile,
} from '../engine/dmxEngine';
import {useLanguage} from '../i18n/LanguageContext';
import {Fixture, FixtureOperatingMode, FlashFxState, GroupDimmerState} from '../types/dmx';
import {type FaderAccent, getConsoleSliderStyle, getFaderLevelColor} from '../utils/faderColor';
import {
  getPadRigGroupLabel,
  iconKindToThumbnailHint,
  inferPadRigGroup,
  loadSavedPadRigGroupDefs,
  loadSavedPadRigGroups,
  PAD_GROUP_DEFS_EVENT,
  PAD_GROUP_DEFS_STORAGE_KEY,
  PAD_GROUP_STORAGE_KEY,
  PAD_GROUPS_EVENT,
  type PadRigGroupDef,
  type PadRigGroupId,
} from '../utils/padPalette';
import {ConsoleFader} from './ConsoleFader';
import {FixtureThumbnail} from './FixtureThumbnail';

const GROUP_FADERS_POS_KEY = 'lightviana_floating_group_faders_pos_v1';
const GROUP_FADERS_SIZE_KEY = 'lightviana_floating_group_faders_size_v1';

const WINDOW_MARGIN = 8;
const MIN_WIDTH = 240;
const MIN_HEIGHT = 230;
const MAX_DEFAULT_WIDTH = 1380;
const DEFAULT_HEIGHT = 400;

type GroupFilterKey = 'all' | string;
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
    const raw = window.localStorage.getItem(GROUP_FADERS_POS_KEY);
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
      window.localStorage.removeItem(GROUP_FADERS_POS_KEY);
    } else {
      window.localStorage.setItem(GROUP_FADERS_POS_KEY, JSON.stringify(pos));
    }
  } catch {
    // Ignore storage failures
  }
}

function loadSavedSize(): WindowSize | null {
  try {
    const raw = window.localStorage.getItem(GROUP_FADERS_SIZE_KEY);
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
      window.localStorage.removeItem(GROUP_FADERS_SIZE_KEY);
    } else {
      window.localStorage.setItem(
        GROUP_FADERS_SIZE_KEY,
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

interface FamilyStyle {
  accent: FaderAccent;
  dotClass: string;
  borderClass: string;
  activeBtnClass: string;
  hex: string;
}

const FAMILY_STYLES: Record<'sky' | 'emerald' | 'amber' | 'indigo', FamilyStyle> = {
  sky: {
    accent: 'sky',
    dotClass: 'bg-[#00B4FF] shadow-[0_0_6px_#00B4FF]',
    borderClass: 'border-[#00B4FF]/25',
    activeBtnClass:
      'border-[#00B4FF]/55 bg-[#00B4FF]/20 text-[#7AD8FF] hover:bg-[#00B4FF]/30',
    hex: '#38BDF8',
  },
  emerald: {
    accent: 'emerald',
    dotClass: 'bg-emerald-400 shadow-[0_0_6px_#10B981]',
    borderClass: 'border-emerald-500/25',
    activeBtnClass:
      'border-emerald-500/55 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30',
    hex: '#10B981',
  },
  amber: {
    accent: 'amber',
    dotClass: 'bg-amber-400 shadow-[0_0_6px_#F59E0B]',
    borderClass: 'border-amber-500/25',
    activeBtnClass:
      'border-amber-500/55 bg-amber-500/20 text-amber-300 hover:bg-amber-500/30',
    hex: '#F59E0B',
  },
  indigo: {
    accent: 'indigo',
    dotClass: 'bg-indigo-400 shadow-[0_0_6px_#818CF8]',
    borderClass: 'border-indigo-500/25',
    activeBtnClass:
      'border-indigo-400/60 bg-indigo-500/25 text-indigo-200 hover:bg-indigo-500/35',
    hex: '#818CF8',
  },
};

const FAMILY_STYLE_CYCLE: Array<'sky' | 'emerald' | 'amber' | 'indigo'> = [
  'sky',
  'emerald',
  'amber',
  'indigo',
];

function resolveFamilyStyle(groupId: string, index: number): FamilyStyle {
  if (groupId === 'beams' || groupId === 'rotating_bar') return FAMILY_STYLES.sky;
  if (groupId === 'wash') return FAMILY_STYLES.emerald;
  if (groupId === 'wash_2' || groupId === 'smoke') return FAMILY_STYLES.indigo;
  if (groupId === 'bars' || groupId === 'fx' || groupId === 'other') {
    return FAMILY_STYLES.amber;
  }
  const key = FAMILY_STYLE_CYCLE[index % FAMILY_STYLE_CYCLE.length];
  return FAMILY_STYLES[key];
}

interface GroupMeta extends FamilyStyle {
  key: string;
  label: string;
  fixtures: Fixture[];
  iconHint: {type: Fixture['type']; model: string};
  isSmoke: boolean;
}

interface FloatingGroupFadersWindowProps {
  masterDimmer: number;
  onChangeMasterDimmer: (val: number) => void;
  groupDimmers: GroupDimmerState;
  onChangeGroupDimmers: (next: GroupDimmerState) => void;
  flashFx: FlashFxState;
  onChangeFlashFx: (next: FlashFxState) => void;
  fixtures: Fixture[];
  padRigGroups?: Record<string, PadRigGroupId>;
  fixtureDimmers: Record<string, number>;
  onChangeFixtureDimmer: (fixtureId: string, val: number) => void;
  onChangeFixtureDimmersBatch?: (updates: Record<string, number>) => void;
  onResetAllFixtureDimmers: () => void;
  fixtureMutes: Record<string, boolean>;
  onToggleFixtureMute: (fixtureId: string) => void;
  onSetFixturesMuteBatch?: (fixtureIds: string[], muted: boolean) => void;
  onUnmuteAllFixtures: () => void;
  fixtureFlashes: Record<string, boolean>;
  onSetFixtureFlash: (fixtureId: string, active: boolean) => void;
  fixtureColors: Record<string, string>;
  fixtureModes?: Record<string, FixtureOperatingMode>;
  onSetFixtureMode?: (fixtureId: string, mode: FixtureOperatingMode) => void;
  onSetFixturesModeBatch?: (fixtureIds: string[], mode: FixtureOperatingMode) => void;
  onOpenLaserControl?: (fixtureId: string) => void;
  onClose: () => void;
}

export function FloatingGroupFadersWindow({
  masterDimmer,
  onChangeMasterDimmer,
  groupDimmers,
  onChangeGroupDimmers,
  flashFx,
  onChangeFlashFx,
  fixtures,
  padRigGroups: controlledPadRigGroups,
  fixtureDimmers,
  onChangeFixtureDimmer,
  onChangeFixtureDimmersBatch,
  onResetAllFixtureDimmers,
  fixtureMutes,
  onToggleFixtureMute,
  onSetFixturesMuteBatch,
  onUnmuteAllFixtures,
  fixtureFlashes,
  onSetFixtureFlash,
  fixtureColors,
  fixtureModes = {},
  onSetFixtureMode,
  onSetFixturesModeBatch,
  onOpenLaserControl,
  onClose,
}: FloatingGroupFadersWindowProps) {
  const {language, t} = useLanguage();
  const isPt = language === 'pt-PT';
  const [groupFilter, setGroupFilter] = useState<GroupFilterKey>('all');
  const [groupDefs, setGroupDefs] = useState<PadRigGroupDef[]>(() =>
    loadSavedPadRigGroupDefs(),
  );
  const [internalPadRigGroups, setInternalPadRigGroups] = useState<
    Record<string, PadRigGroupId>
  >(() => loadSavedPadRigGroups());
  const effectivePadRigGroups = controlledPadRigGroups ?? internalPadRigGroups;

  useEffect(() => {
    const syncDefs = () => {
      const loaded = loadSavedPadRigGroupDefs();
      setGroupDefs((prev) =>
        JSON.stringify(prev) === JSON.stringify(loaded) ? prev : loaded,
      );
    };
    const syncGroups = () => {
      if (controlledPadRigGroups) return;
      const loaded = loadSavedPadRigGroups();
      setInternalPadRigGroups((prev) =>
        JSON.stringify(prev) === JSON.stringify(loaded) ? prev : loaded,
      );
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === PAD_GROUP_DEFS_STORAGE_KEY) {
        syncDefs();
      }
      if (e.key === null || e.key === PAD_GROUP_STORAGE_KEY) {
        syncGroups();
      }
    };
    window.addEventListener(PAD_GROUP_DEFS_EVENT, syncDefs);
    window.addEventListener(PAD_GROUPS_EVENT, syncGroups);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(PAD_GROUP_DEFS_EVENT, syncDefs);
      window.removeEventListener(PAD_GROUPS_EVENT, syncGroups);
      window.removeEventListener('storage', handleStorage);
    };
  }, [controlledPadRigGroups]);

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
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [bodySize, setBodySize] = useState<{width: number; height: number}>({
    width: 0,
    height: 0,
  });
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

  useEffect(() => {
    const el = bodyRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = (w: number, h: number) => {
      const rw = Math.round(w);
      const rh = Math.round(h);
      setBodySize((prev) =>
        Math.abs(prev.width - rw) < 2 && Math.abs(prev.height - rh) < 2
          ? prev
          : {width: rw, height: rh},
      );
    };
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      update(entry.contentRect.width, entry.contentRect.height);
    });
    ro.observe(el);
    update(el.clientWidth, el.clientHeight);
    return () => ro.disconnect();
  }, [groupFilter, fixtures.length]);

  const handlePointerDown = useCallback(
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
      // Don't hijack drags on the vertical or horizontal scrollbar tracks
      const bounds = e.currentTarget.getBoundingClientRect();
      if (e.clientX > bounds.left + e.currentTarget.clientWidth) return;
      if (e.clientY > bounds.top + e.currentTarget.clientHeight) return;
      const scrollContainer = target?.closest('.overflow-x-auto') as HTMLElement | null;
      if (scrollContainer) {
        const sRect = scrollContainer.getBoundingClientRect();
        if (e.clientY > sRect.top + scrollContainer.clientHeight) return;
      }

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

  const handlePointerMove = useCallback(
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
      setRect(
        computeResizedRect(
          r.origin,
          r.dir,
          e.clientX - r.startX,
          e.clientY - r.startY,
        ),
      );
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

  const applyFixturesDimmerBatch = useCallback(
    (list: Fixture[], val: number) => {
      const updates: Record<string, number> = {};
      for (const f of list) {
        updates[f.id] = val;
      }
      if (onChangeFixtureDimmersBatch) {
        onChangeFixtureDimmersBatch(updates);
      } else {
        for (const f of list) {
          onChangeFixtureDimmer(f.id, val);
        }
      }
    },
    [onChangeFixtureDimmer, onChangeFixtureDimmersBatch],
  );

  const applyFixturesMuteBatch = useCallback(
    (list: Fixture[], muted: boolean) => {
      if (onSetFixturesMuteBatch) {
        onSetFixturesMuteBatch(
          list.map((f) => f.id),
          muted,
        );
      } else {
        for (const f of list) {
          if (Boolean(fixtureMutes[f.id]) !== muted) {
            onToggleFixtureMute(f.id);
          }
        }
      }
    },
    [fixtureMutes, onSetFixturesMuteBatch, onToggleFixtureMute],
  );

  const groupsMeta = useMemo<GroupMeta[]>(() => {
    const builtInLabels = {
      wash: t.padsGroupWashLabel,
      wash2: t.padsGroupWash2Label,
      beams: t.padsGroupBeamsLabel,
      bars: t.padsGroupBarsLabel,
      rotatingBar: t.padsGroupRotatingBarLabel,
    };

    const colorCapable = fixtures.filter((f) => f.type !== 'fogger');
    const foggerFixtures = fixtures.filter((f) => f.type === 'fogger');
    const buckets: Record<string, Fixture[]> = {};
    for (const def of groupDefs) {
      buckets[def.id] = [];
    }
    const unassigned: Fixture[] = [];

    for (const f of colorCapable) {
      const assigned = effectivePadRigGroups[f.id] ?? inferPadRigGroup(f);
      if (assigned && buckets[assigned]) {
        buckets[assigned].push(f);
      } else {
        unassigned.push(f);
      }
    }

    const list: GroupMeta[] = groupDefs.map((def, idx) => ({
      key: def.id,
      label: getPadRigGroupLabel(def, builtInLabels),
      fixtures: buckets[def.id] ?? [],
      iconHint: iconKindToThumbnailHint(def.iconKind, def.id),
      isSmoke: false,
      ...resolveFamilyStyle(def.id, idx),
    }));

    if (unassigned.length > 0) {
      const allFx = unassigned.every((f) => f.group === 'fx');
      const fallbackKey = allFx ? '__fallback_fx__' : '__fallback_other__';
      list.push({
        key: fallbackKey,
        label: allFx ? 'FX' : isPt ? 'Outros' : 'Other',
        fixtures: unassigned,
        iconHint: allFx
          ? {type: 'blinder', model: 'strobe'}
          : {type: 'led_par', model: 'led par'},
        isSmoke: false,
        ...resolveFamilyStyle(allFx ? 'fx' : 'other', list.length),
      });
    }

    if (foggerFixtures.length > 0) {
      list.push({
        key: '__smoke__',
        label: t.faderSmoke,
        fixtures: foggerFixtures,
        iconHint: {type: 'fogger', model: 'fogger'},
        isSmoke: true,
        ...resolveFamilyStyle('smoke', list.length),
      });
    }

    return list;
  }, [
    effectivePadRigGroups,
    fixtures,
    groupDefs,
    isPt,
    t.faderSmoke,
    t.padsGroupBarsLabel,
    t.padsGroupBeamsLabel,
    t.padsGroupRotatingBarLabel,
    t.padsGroupWash2Label,
    t.padsGroupWashLabel,
  ]);

  const getFamilyState = useCallback(
    (meta: GroupMeta) => {
      if (meta.isSmoke) {
        const level = groupDimmers.smoke;
        return {level, isOff: level === 0, allMuted: false, avgLevel: level};
      }
      const list = meta.fixtures;
      if (list.length === 0) {
        return {level: 0, isOff: true, allMuted: false, avgLevel: 0};
      }
      const allMuted = list.every((f) => Boolean(fixtureMutes[f.id]));
      const avgLevel = Math.round(
        list.reduce((sum, f) => sum + (fixtureDimmers[f.id] ?? 100), 0) /
          list.length,
      );
      const isOff = allMuted || avgLevel === 0;
      const level = allMuted ? 0 : avgLevel;
      return {level, isOff, allMuted, avgLevel};
    },
    [fixtureDimmers, fixtureMutes, groupDimmers.smoke],
  );

  const handleFamilySliderChange = useCallback(
    (meta: GroupMeta, nextVal: number) => {
      if (meta.isSmoke) {
        onChangeGroupDimmers({...groupDimmers, smoke: nextVal});
        return;
      }
      applyFixturesDimmerBatch(meta.fixtures, nextVal);
      if (nextVal > 0 && meta.fixtures.some((f) => Boolean(fixtureMutes[f.id]))) {
        applyFixturesMuteBatch(meta.fixtures, false);
      }
    },
    [
      applyFixturesDimmerBatch,
      applyFixturesMuteBatch,
      fixtureMutes,
      groupDimmers,
      onChangeGroupDimmers,
    ],
  );

  const toggleGroupMute = useCallback(
    (meta: GroupMeta) => {
      if (meta.isSmoke) {
        const cur = groupDimmers.smoke;
        onChangeGroupDimmers({...groupDimmers, smoke: cur > 0 ? 0 : 100});
        return;
      }
      const {isOff, avgLevel} = getFamilyState(meta);
      if (isOff) {
        applyFixturesMuteBatch(meta.fixtures, false);
        if (avgLevel === 0) {
          applyFixturesDimmerBatch(meta.fixtures, 100);
        }
      } else {
        applyFixturesMuteBatch(meta.fixtures, true);
      }
    },
    [
      applyFixturesDimmerBatch,
      applyFixturesMuteBatch,
      getFamilyState,
      groupDimmers,
      onChangeGroupDimmers,
    ],
  );

  const mutedCount = useMemo(
    () => fixtures.filter((f) => Boolean(fixtureMutes[f.id])).length,
    [fixtures, fixtureMutes],
  );

  const filterOptions = useMemo<
    Array<{key: GroupFilterKey; label: string; count: number}>
  >(() => {
    const opts: Array<{key: GroupFilterKey; label: string; count: number}> = [
      {key: 'all', label: isPt ? 'Todos' : 'All', count: fixtures.length},
    ];
    for (const meta of groupsMeta) {
      if (meta.fixtures.length > 0) {
        opts.push({
          key: meta.key,
          label: meta.label,
          count: meta.fixtures.length,
        });
      }
    }
    return opts;
  }, [fixtures.length, groupsMeta, isPt]);

  useEffect(() => {
    if (
      groupFilter !== 'all' &&
      !filterOptions.some((opt) => opt.key === groupFilter)
    ) {
      setGroupFilter('all');
    }
  }, [filterOptions, groupFilter]);

  const visibleGroups = useMemo(
    () =>
      groupsMeta.filter((g) => {
        if (groupFilter !== 'all') return g.key === groupFilter;
        return g.fixtures.length > 0;
      }),
    [groupFilter, groupsMeta],
  );

  const handleResetAll = () => {
    onResetAllFixtureDimmers();
    onUnmuteAllFixtures();
    onChangeMasterDimmer(100);
    onChangeGroupDimmers({...DEFAULT_GROUP_DIMMERS, smoke: groupDimmers.smoke});
  };

  const dynamicTrackHeightPx = useMemo(() => {
    if (bodySize.width <= 0 || bodySize.height <= 0 || visibleGroups.length === 0) {
      return 104;
    }
    const cardGap = 8;
    const faderW = 66;
    const faderGap = 4;
    const cardPadX = 18; // p-2 + border
    const cardOverheadY = 70; // header + mb-2 + pb-1.5 + p-2 + borders
    const compactCardOverheadY = 90; // stacked header for <=2 fixture groups
    const faderChromeY = 148; // readout + icon + labels + M/Flash + Auto/Sound footer + padding

    const packedRows: Array<{overheadY: number; maxFaderRows: number}> = [];
    let curRowW = 0;
    let curRowOverheadY = 0;
    let curRowMaxFaderRows = 0;

    for (const meta of visibleGroups) {
      const count = Math.max(1, meta.fixtures.length);
      const isCompact = count <= 2;
      const naturalW = count * faderW + (count - 1) * faderGap + cardPadX;
      const cardW = Math.min(bodySize.width, naturalW);
      const maxCols = Math.max(
        1,
        Math.floor((bodySize.width - cardPadX + faderGap) / (faderW + faderGap)),
      );
      const innerRows = Math.max(1, Math.ceil(count / maxCols));
      const overheadY = isCompact ? compactCardOverheadY : cardOverheadY;

      if (curRowW === 0) {
        curRowW = cardW;
        curRowOverheadY = overheadY;
        curRowMaxFaderRows = innerRows;
      } else if (curRowW + cardGap + cardW <= bodySize.width) {
        curRowW += cardGap + cardW;
        curRowOverheadY = Math.max(curRowOverheadY, overheadY);
        curRowMaxFaderRows = Math.max(curRowMaxFaderRows, innerRows);
      } else {
        packedRows.push({
          overheadY: curRowOverheadY,
          maxFaderRows: curRowMaxFaderRows,
        });
        curRowW = cardW;
        curRowOverheadY = overheadY;
        curRowMaxFaderRows = innerRows;
      }
    }
    if (curRowW > 0) {
      packedRows.push({
        overheadY: curRowOverheadY,
        maxFaderRows: curRowMaxFaderRows,
      });
    }

    const totalCardOverhead = packedRows.reduce((acc, r) => acc + r.overheadY, 0);
    const totalCardGaps = Math.max(0, packedRows.length - 1) * cardGap;
    const totalFaderRows = Math.max(
      1,
      packedRows.reduce((acc, r) => acc + r.maxFaderRows, 0),
    );
    const totalInnerGaps = packedRows.reduce(
      (acc, r) => acc + Math.max(0, r.maxFaderRows - 1) * faderGap,
      0,
    );
    const availableForTracks =
      bodySize.height -
      totalCardOverhead -
      totalCardGaps -
      totalInnerGaps -
      totalFaderRows * faderChromeY;

    return Math.max(
      64,
      Math.min(300, Math.floor(availableForTracks / totalFaderRows)),
    );
  }, [bodySize.width, bodySize.height, visibleGroups]);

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
      aria-label={isPt ? 'Faders por Grupo' : 'Group Faders'}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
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
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-sky-400" />
          <h3 className="truncate font-display text-sm font-semibold text-white">
            {isPt ? 'Faders por Grupo' : 'Group Faders'}
          </h3>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleResetAll}
            title={isPt ? 'Repor a 100%' : 'Reset to 100%'}
            className="flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-[#151D2E] px-2 text-[11px] font-semibold text-slate-300 transition-colors hover:border-white/25 hover:text-white whitespace-nowrap"
          >
            <RotateCcw className="h-3 w-3 shrink-0" />
            <span>{t.dimmerRailReset}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onChangeFlashFx({...flashFx, blackout: !flashFx.blackout})
            }
            aria-pressed={flashFx.blackout}
            title={flashFx.blackout ? t.blackoutActive : t.blackoutIdle}
            className={`flex h-7 cursor-pointer items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition-colors whitespace-nowrap ${
              flashFx.blackout
                ? 'border-rose-400 bg-rose-600 text-white shadow-[0_0_12px_rgba(239,68,68,0.45)]'
                : 'border-rose-500/35 bg-[#151D2E] text-rose-200 hover:border-rose-400 hover:bg-rose-500/15 hover:text-white'
            }`}
          >
            <EyeOff className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">{t.blackoutIdle}</span>
          </button>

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

      {/* Combined Horizontal Master Bar + Filter Tabs */}
      <div className="mb-2.5 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#101624] px-2.5 py-1.5">
        <div className="flex min-w-[160px] flex-1 items-center gap-2 sm:max-w-[320px]">
          <span className="text-[11px] font-semibold text-slate-300 whitespace-nowrap">
            {t.faderMaster}
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={masterDimmer}
            onChange={(e) => onChangeMasterDimmer(Number(e.target.value))}
            style={getConsoleSliderStyle(masterDimmer, 0, 100, {accent: 'white'})}
            className="console-slider w-full"
            aria-label={t.masterDimmerLabel}
          />
          <span
            className="font-mono-tabular w-9 shrink-0 text-right text-[11px] font-bold"
            style={{
              color:
                masterDimmer > 0
                  ? getFaderLevelColor(masterDimmer, 0, 100, {accent: 'white'})
                      .rgb
                  : '#94A3B8',
            }}
          >
            {masterDimmer}%
          </span>
          {mutedCount > 0 && (
            <button
              type="button"
              onClick={onUnmuteAllFixtures}
              title={
                isPt
                  ? 'Ativar todas as luzes silenciadas'
                  : 'Unmute all fixtures'
              }
              className="flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded border border-rose-500/45 bg-rose-500/15 px-1.5 text-[10px] font-bold text-rose-200 hover:bg-rose-500/25"
            >
              <Volume2 className="h-3 w-3" />
              <span>{mutedCount}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 overflow-x-auto">
          {filterOptions.map((opt) => {
            const isActive = groupFilter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setGroupFilter(opt.key)}
                className={`flex min-h-[26px] shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? 'border-[#00B4FF]/60 bg-[#00B4FF]/20 text-[#7AD8FF]'
                    : 'border-white/[0.08] bg-[#0B101B] text-slate-400 hover:border-white/20 hover:text-white'
                }`}
              >
                <span>{opt.label}</span>
                <span className="font-mono-tabular text-[10px] opacity-75">
                  {opt.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* All Groups & Individual Faders adapt smoothly as window is resized */}
      <div
        ref={bodyRef}
        className="flex min-h-0 flex-1 flex-wrap content-start items-stretch justify-start gap-2 overflow-y-auto overflow-x-hidden pr-0.5"
      >
        {visibleGroups.length === 0 ? (
          <div className="flex w-full items-center justify-center rounded-lg border border-white/[0.08] bg-[#101624] p-4 text-center text-xs text-slate-400">
            {isPt
              ? 'Sem equipamentos neste grupo.'
              : 'No fixtures patched in this group.'}
          </div>
        ) : (
          visibleGroups.map((meta) => {
            const list = meta.fixtures;
            const {level: groupLevel, isOff: isGroupOff} = getFamilyState(meta);
            const isCompactGroup = list.length <= 2;
            const modeCapableFixtures = list.filter(
              (f) => resolveFixtureModeProfile(f) !== null,
            );
            const hasModeControls =
              modeCapableFixtures.length > 0 &&
              Boolean(onSetFixtureMode || onSetFixturesModeBatch);
            const groupAutoCount = modeCapableFixtures.filter(
              (f) => (fixtureModes[f.id] ?? 'dmx') === 'auto',
            ).length;
            const groupSoundCount = modeCapableFixtures.filter(
              (f) => (fixtureModes[f.id] ?? 'dmx') === 'sound',
            ).length;
            const allGroupAuto =
              modeCapableFixtures.length > 0 &&
              groupAutoCount === modeCapableFixtures.length;
            const allGroupSound =
              modeCapableFixtures.length > 0 &&
              groupSoundCount === modeCapableFixtures.length;

            const toggleFamilyMode = (target: 'auto' | 'sound') => {
              const allActive =
                target === 'auto' ? allGroupAuto : allGroupSound;
              const nextMode: FixtureOperatingMode = allActive ? 'dmx' : target;
              const ids = modeCapableFixtures.map((f) => f.id);
              if (onSetFixturesModeBatch) {
                onSetFixturesModeBatch(ids, nextMode);
              } else if (onSetFixtureMode) {
                for (const id of ids) {
                  onSetFixtureMode(id, nextMode);
                }
              }
            };

            return (
              <div
                key={meta.key}
                className={`flex max-w-full flex-col rounded-lg border bg-[#101624] p-2 ${
                  isCompactGroup ? 'shrink-0' : 'min-w-0 shrink-0'
                } ${meta.borderClass}`}
              >
                <div
                  className={`mb-2 border-b border-white/[0.06] pb-1.5 ${
                    isCompactGroup
                      ? 'flex flex-col gap-1.5'
                      : 'flex flex-wrap items-center justify-between gap-2'
                  }`}
                >
                  <div className="flex min-w-0 items-center justify-between gap-1.5">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${meta.dotClass}`}
                      />
                      <FixtureThumbnail
                        fixture={list[0]}
                        type={meta.iconHint.type}
                        model={meta.iconHint.model}
                        color={meta.hex}
                        active={!isGroupOff && !flashFx.blackout}
                        size="xs"
                      />
                      <span className="truncate text-[11px] font-bold text-white">
                        {meta.label}
                      </span>
                      <span className="font-mono-tabular text-[10px] text-slate-400">
                        ({list.length})
                      </span>
                    </div>
                    {isCompactGroup && (
                      <button
                        type="button"
                        onClick={() => toggleGroupMute(meta)}
                        className={`min-h-[20px] shrink-0 cursor-pointer rounded border px-1.5 py-0.5 text-[9.5px] font-bold transition-colors ${
                          !isGroupOff && !flashFx.blackout
                            ? meta.activeBtnClass
                            : 'border-white/[0.08] bg-[#1A1F29] text-slate-500 hover:text-slate-300'
                        }`}
                      >
                        {isGroupOff ? 'OFF' : 'ON'}
                      </button>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <div className={isCompactGroup ? 'w-[56px]' : 'w-[72px]'}>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={groupLevel}
                        onChange={(e) =>
                          handleFamilySliderChange(meta, Number(e.target.value))
                        }
                        style={getConsoleSliderStyle(groupLevel, 0, 100, {
                          accent: meta.accent,
                        })}
                        className="console-slider w-full"
                        aria-label={`${meta.label} ${isPt ? 'grupo' : 'group'}`}
                      />
                    </div>
                    <span className="font-mono-tabular w-7 text-right text-[10px] font-semibold text-slate-200">
                      {groupLevel}%
                    </span>
                    {hasModeControls && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => toggleFamilyMode('auto')}
                          aria-pressed={allGroupAuto}
                          title={
                            isPt
                              ? `Modo automático (${meta.label})`
                              : `Auto mode (${meta.label})`
                          }
                          className={`flex min-h-[22px] cursor-pointer items-center gap-0.5 rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-tight transition-colors ${
                            allGroupAuto
                              ? 'border-emerald-400 bg-emerald-500 text-slate-950 shadow-[0_0_8px_rgba(16,185,129,0.5)]'
                              : groupAutoCount > 0
                                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                                : 'border-white/[0.08] bg-[#1A1F29] text-slate-400 hover:border-emerald-400/45 hover:text-emerald-200'
                          }`}
                        >
                          <Sparkles className="h-2.5 w-2.5 shrink-0" />
                          <span>AUTO</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFamilyMode('sound')}
                          aria-pressed={allGroupSound}
                          title={
                            isPt
                              ? `Modo som (${meta.label})`
                              : `Sound mode (${meta.label})`
                          }
                          className={`flex min-h-[22px] cursor-pointer items-center gap-0.5 rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-tight transition-colors ${
                            allGroupSound
                              ? 'border-fuchsia-400 bg-fuchsia-500 text-white shadow-[0_0_8px_rgba(217,70,239,0.5)]'
                              : groupSoundCount > 0
                                ? 'border-fuchsia-400/60 bg-fuchsia-500/20 text-fuchsia-200 hover:bg-fuchsia-500/30'
                                : 'border-white/[0.08] bg-[#1A1F29] text-slate-400 hover:border-fuchsia-400/45 hover:text-fuchsia-200'
                          }`}
                        >
                          <Mic className="h-2.5 w-2.5 shrink-0" />
                          <span>{isPt ? 'SOM' : 'SND'}</span>
                        </button>
                      </div>
                    )}
                    {!isCompactGroup && (
                      <button
                        type="button"
                        onClick={() => toggleGroupMute(meta)}
                        className={`min-h-[22px] cursor-pointer rounded border px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                          !isGroupOff && !flashFx.blackout
                            ? meta.activeBtnClass
                            : 'border-white/[0.08] bg-[#1A1F29] text-slate-500 hover:text-slate-300'
                        }`}
                      >
                        {isGroupOff ? 'OFF' : 'ON'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-wrap items-stretch gap-1">
                  {list.map((fixture) => {
                    const isFixtureSmoke = fixture.type === 'fogger';
                    const value =
                      fixtureDimmers[fixture.id] ?? (isFixtureSmoke ? 0 : 100);
                    const isMuted = Boolean(fixtureMutes[fixture.id]);
                    const isFlashing = Boolean(fixtureFlashes[fixture.id]);
                    const colorOverride = fixtureColors[fixture.id];
                    const isBusMuted = isFixtureSmoke
                      ? groupDimmers.smoke === 0
                      : groupDimmers[fixture.group] === 0;
                    const isClubFour = isClubFourLaserFixture(fixture);
                    const modeProfile = resolveFixtureModeProfile(fixture);
                    const opMode: FixtureOperatingMode =
                      fixtureModes[fixture.id] ?? 'dmx';
                    const isAutoMode = opMode === 'auto';
                    const isSoundMode = opMode === 'sound';

                    return (
                      <ConsoleFader
                        key={fixture.id}
                        label={fixture.name}
                        sublabel={`DMX ${fixture.dmxStart}`}
                        value={value}
                        defaultValue={isFixtureSmoke ? 0 : 100}
                        accent={meta.accent}
                        compact
                        heightClass="h-[104px]"
                        trackHeightPx={dynamicTrackHeightPx}
                        widthClass="w-[66px] shrink-0"
                        colorDot={colorOverride}
                        muted={
                          flashFx.blackout || isGroupOff || isMuted || isBusMuted
                        }
                        icon={
                          <FixtureThumbnail
                            type={fixture.type}
                            model={fixture.model}
                            color={colorOverride || (isClubFour ? '#10B981' : meta.hex)}
                            active={
                              value > 0 &&
                              !isMuted &&
                              !isGroupOff &&
                              !isBusMuted &&
                              !flashFx.blackout
                            }
                            size="sm"
                          />
                        }
                        onChange={(nextVal) =>
                          onChangeFixtureDimmer(fixture.id, nextVal)
                        }
                        footer={
                          <div className="flex w-full flex-col gap-0.5">
                            {isClubFour && onOpenLaserControl && (
                              <button
                                type="button"
                                onClick={() => onOpenLaserControl(fixture.id)}
                                title={
                                  isPt
                                    ? 'Abrir controlo completo 7CH do Laser Club Four'
                                    : 'Open full 7CH Club Four Laser controls'
                                }
                                className="flex min-h-[19px] w-full cursor-pointer items-center justify-center rounded border border-emerald-400/50 bg-emerald-500/15 text-[8.5px] font-bold tracking-wide text-emerald-200 transition-colors hover:border-emerald-300 hover:bg-emerald-500/30 hover:text-white"
                              >
                                LASER 7CH
                              </button>
                            )}
                            <div className="flex w-full items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => onToggleFixtureMute(fixture.id)}
                                title={
                                  isMuted
                                    ? isPt
                                      ? 'Ativar luz'
                                      : 'Unmute fixture'
                                    : isPt
                                      ? 'Silenciar luz'
                                      : 'Mute fixture'
                                }
                                className={`flex min-h-[21px] flex-1 cursor-pointer items-center justify-center rounded border text-[10px] font-bold transition-colors ${
                                  isMuted
                                    ? 'border-rose-400 bg-rose-600 text-white'
                                    : 'border-white/[0.08] bg-[#1A1F29] text-slate-300 hover:border-rose-400/50 hover:text-white'
                                }`}
                              >
                                {isMuted ? (
                                  <VolumeX className="h-2.5 w-2.5" />
                                ) : (
                                  'M'
                                )}
                              </button>
                              <button
                                type="button"
                                onPointerDown={() =>
                                  onSetFixtureFlash(fixture.id, true)
                                }
                                onPointerUp={() =>
                                  onSetFixtureFlash(fixture.id, false)
                                }
                                onPointerLeave={() => {
                                  if (isFlashing)
                                    onSetFixtureFlash(fixture.id, false);
                                }}
                                onPointerCancel={() => {
                                  if (isFlashing)
                                    onSetFixtureFlash(fixture.id, false);
                                }}
                                title={
                                  isPt ? 'Flash (manter premido)' : 'Flash (hold)'
                                }
                                className={`flex min-h-[21px] flex-1 cursor-pointer touch-none items-center justify-center rounded border text-[10px] font-bold transition-colors ${
                                  isFlashing
                                    ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-[0_0_8px_rgba(251,191,36,0.5)]'
                                    : 'border-white/[0.08] bg-[#1A1F29] text-amber-200 hover:border-amber-400/50 hover:bg-amber-500/15'
                                }`}
                              >
                                <Zap className="h-2.5 w-2.5" />
                              </button>
                            </div>
                            <div className="flex w-full items-center gap-0.5">
                              <button
                                type="button"
                                disabled={!modeProfile || !onSetFixtureMode}
                                aria-pressed={isAutoMode}
                                onClick={() =>
                                  onSetFixtureMode?.(
                                    fixture.id,
                                    isAutoMode ? 'dmx' : 'auto',
                                  )
                                }
                                title={
                                  !modeProfile
                                    ? isPt
                                      ? 'Sem modo automático neste equipamento'
                                      : 'No auto mode on this fixture'
                                    : isPt
                                      ? `Modo automático (${modeProfile.modeLabel} = ${isAutoMode ? '0' : modeProfile.autoValue})`
                                      : `Auto mode (${modeProfile.modeLabel} = ${isAutoMode ? '0' : modeProfile.autoValue})`
                                }
                                className={`flex min-h-[20px] flex-1 items-center justify-center rounded border text-[8.5px] font-bold uppercase tracking-tight transition-colors ${
                                  !modeProfile
                                    ? 'cursor-not-allowed border-white/[0.04] bg-[#111622] text-slate-600 opacity-45'
                                    : isAutoMode
                                      ? 'cursor-pointer border-emerald-400 bg-emerald-500 text-slate-950 shadow-[0_0_8px_rgba(16,185,129,0.55)]'
                                      : 'cursor-pointer border-white/[0.08] bg-[#1A1F29] text-slate-400 hover:border-emerald-400/45 hover:text-emerald-200'
                                }`}
                              >
                                AUTO
                              </button>
                              <button
                                type="button"
                                disabled={!modeProfile || !onSetFixtureMode}
                                aria-pressed={isSoundMode}
                                onClick={() =>
                                  onSetFixtureMode?.(
                                    fixture.id,
                                    isSoundMode ? 'dmx' : 'sound',
                                  )
                                }
                                title={
                                  !modeProfile
                                    ? isPt
                                      ? 'Sem modo som neste equipamento'
                                      : 'No sound mode on this fixture'
                                    : isPt
                                      ? `Modo som (${modeProfile.modeLabel} = ${isSoundMode ? '0' : modeProfile.soundValue})`
                                      : `Sound mode (${modeProfile.modeLabel} = ${isSoundMode ? '0' : modeProfile.soundValue})`
                                }
                                className={`flex min-h-[20px] flex-1 items-center justify-center rounded border text-[8.5px] font-bold uppercase tracking-tight transition-colors ${
                                  !modeProfile
                                    ? 'cursor-not-allowed border-white/[0.04] bg-[#111622] text-slate-600 opacity-45'
                                    : isSoundMode
                                      ? 'cursor-pointer border-fuchsia-400 bg-fuchsia-500 text-white shadow-[0_0_8px_rgba(217,70,239,0.55)]'
                                      : 'cursor-pointer border-white/[0.08] bg-[#1A1F29] text-slate-400 hover:border-fuchsia-400/45 hover:text-fuchsia-200'
                                }`}
                              >
                                {isPt ? 'SOM' : 'SND'}
                              </button>
                            </div>
                          </div>
                        }
                      />
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 8-direction mouse resize handles (all 4 edges + 4 corners) */}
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
