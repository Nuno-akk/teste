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
  Aperture,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flame,
  GripVertical,
  Hexagon,
  Palette,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {rgbToHex} from '../engine/dmxEngine';
import {resolveFixtureOpticalProfile} from '../engine/goboPrismProfiles';
import {useLanguage} from '../i18n/LanguageContext';
import {
  BeamFxState,
  Fixture,
  FixtureComputedOutput,
  FixtureGroup,
  GroupDimmerState,
} from '../types/dmx';
import {
  DEFAULT_PAD_PALETTE,
  DEFAULT_PAD_RIG_GROUPS,
  getPadRigGroupLabel,
  iconKindToThumbnailHint,
  inferPadRigGroup,
  isLightSwatch,
  loadSavedPadPalette,
  loadSavedPadRigGroupDefs,
  loadSavedPadRigGroups,
  normalizeHexColor,
  PAD_GROUP_DEFS_EVENT,
  PAD_GROUP_DEFS_STORAGE_KEY,
  PAD_PALETTE_EVENT,
  PAD_PALETTE_STORAGE_KEY,
  PAD_RIG_GROUP_ICON_OPTIONS as GROUP_ICON_OPTIONS,
  type PadPaletteSwatch,
  type PadRigGroupDef,
  type PadRigGroupId,
  resetSavedPadRigGroupDefs,
  savePadPalette,
  savePadRigGroupDefs,
  savePadRigGroups,
} from '../utils/padPalette';
import {FixtureThumbnail} from './FixtureThumbnail';
import {OpticalWheelPicker} from './OpticalWheelPicker';

interface ColorPadsViewProps {
  fixtures: Fixture[];
  outputsRef: React.MutableRefObject<FixtureComputedOutput[]>;
  masterDimmer: number;
  groupDimmers: GroupDimmerState;
  fixtureDimmers: Record<string, number>;
  fixtureMutes: Record<string, boolean>;
  fixtureColors: Record<string, string>;
  fixtureUvs: Record<string, boolean>;
  fixtureFlashes: Record<string, boolean>;
  blackout: boolean;
  blinderActive: boolean;
  padPalette?: PadPaletteSwatch[];
  onChangePadPalette?: (next: PadPaletteSwatch[]) => void;
  padRigGroups?: Record<string, PadRigGroupId>;
  onChangePadRigGroups?: (next: Record<string, PadRigGroupId>) => void;
  onToggleFixturePower: (fixture: Fixture) => void;
  onToggleFixtureColorPad: (fixture: Fixture, hex: string) => void;
  onToggleFixtureUvPad: (fixture: Fixture, hex: string | null) => void;
  onClearFixtureColor: (fixtureId: string) => void;
  onChangeFixtureDimmer: (fixtureId: string, val: number) => void;
  onChangeBatchFixtureDimmer: (targetFixtures: Fixture[], val: number) => void;
  onSetFixtureFlash: (fixtureId: string, active: boolean) => void;
  onApplyBatchColor: (targetFixtures: Fixture[], hex: string | null) => void;
  onApplyBatchUv: (targetFixtures: Fixture[], hex: string | null) => void;
  onTurnOffColorPadTargets: (targetFixtures: Fixture[]) => void;
  onSetBatchPower: (targetFixtures: Fixture[], turnOn: boolean) => void;
  beamFx?: BeamFxState;
  onChangeBeamFx?: (next: BeamFxState) => void;
  rawDmxOverrides?: Record<number, number>;
  onSetRawDmxOverride?: (channel1Based: number, value: number | null) => void;
}

const FALLBACK_BEAM_FX: BeamFxState = {
  goboSpin: false,
  prism: false,
  irisPulse: false,
  uvMode: false,
  beamSpread: 50,
  goboValue: 180,
  prismValue: 200,
  irisSpeed: 60,
  uvIntensity: 100,
};

type PadTriggerMode = 'toggle' | 'flash';

const PAD_MODE_STORAGE_KEY = 'lightviana_pad_trigger_mode';
const OPTICAL_PICKER_POS_STORAGE_KEY = 'lightviana_pads_optical_pos_v1';

interface OpticalPickerPos {
  x: number;
  y: number;
}

function loadSavedOpticalPickerPos(): OpticalPickerPos | null {
  try {
    const raw = window.localStorage.getItem(OPTICAL_PICKER_POS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OpticalPickerPos>;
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

function saveOpticalPickerPos(pos: OpticalPickerPos | null) {
  try {
    if (!pos) {
      window.localStorage.removeItem(OPTICAL_PICKER_POS_STORAGE_KEY);
    } else {
      window.localStorage.setItem(OPTICAL_PICKER_POS_STORAGE_KEY, JSON.stringify(pos));
    }
  } catch {
    // Ignore storage failures
  }
}


const UV_PALETTE: Array<{
  id: 'pure' | 'deep' | 'violet' | 'neon';
  hex: string | null;
  swatchColor: string;
}> = [
  {id: 'pure', hex: null, swatchColor: '#6C16F5'},
  {id: 'deep', hex: '#3B0764', swatchColor: '#3B0764'},
  {id: 'violet', hex: '#6D28D9', swatchColor: '#6D28D9'},
  {id: 'neon', hex: '#A855F7', swatchColor: '#A855F7'},
];

export function ColorPadsView({
  fixtures,
  outputsRef,
  masterDimmer,
  groupDimmers,
  fixtureDimmers,
  fixtureMutes,
  fixtureColors,
  fixtureUvs,
  fixtureFlashes,
  blackout,
  blinderActive,
  padPalette: controlledPadPalette,
  onChangePadPalette,
  padRigGroups: controlledPadRigGroups,
  onChangePadRigGroups,
  onToggleFixturePower,
  onToggleFixtureColorPad,
  onToggleFixtureUvPad,
  onClearFixtureColor,
  onChangeFixtureDimmer,
  onChangeBatchFixtureDimmer,
  onSetFixtureFlash,
  onApplyBatchColor,
  onApplyBatchUv,
  onTurnOffColorPadTargets,
  onSetBatchPower,
  beamFx,
  onChangeBeamFx,
  rawDmxOverrides = {},
  onSetRawDmxOverride,
}: ColorPadsViewProps) {
  const {language, t} = useLanguage();
  const isPt = language === 'pt-PT';
  const [opticalModalMode, setOpticalModalMode] = useState<'gobo' | 'prism' | null>(null);
  const [opticalPickerPos, setOpticalPickerPos] = useState<OpticalPickerPos | null>(() =>
    typeof window !== 'undefined' ? loadSavedOpticalPickerPos() : null,
  );
  const [isDraggingOptical, setIsDraggingOptical] = useState(false);
  const opticalCardRef = useRef<HTMLDivElement | null>(null);
  const opticalDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const [groupFilter, setGroupFilter] = useState<'all' | FixtureGroup>('all');
  const [padMode, setPadMode] = useState<PadTriggerMode>(() => {
    try {
      const saved = window.localStorage.getItem(PAD_MODE_STORAGE_KEY);
      return saved === 'flash' ? 'flash' : 'toggle';
    } catch {
      return 'toggle';
    }
  });
  const [internalGroupOverrides, setInternalGroupOverrides] = useState<
    Record<string, PadRigGroupId>
  >(() => loadSavedPadRigGroups());
  const groupOverrides = controlledPadRigGroups ?? internalGroupOverrides;
  const [groupDefs, setGroupDefs] = useState<PadRigGroupDef[]>(() =>
    loadSavedPadRigGroupDefs(),
  );
  const [isAddingGroup, setIsAddingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupIcon, setNewGroupIcon] =
    useState<NonNullable<PadRigGroupDef['iconKind']>>('moving_head');
  const [confirmDeleteGroupId, setConfirmDeleteGroupId] =
    useState<PadRigGroupId | null>(null);
  const [editingGroupId, setEditingGroupId] = useState<PadRigGroupId | null>(null);
  const [isFixturesSectionOpen, setIsFixturesSectionOpen] = useState(false);
  const [groupTargetIds, setGroupTargetIds] = useState<
    Partial<Record<PadRigGroupId, string[]>>
  >({});
  const [renamingGroupId, setRenamingGroupId] = useState<PadRigGroupId | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [draggedGroupId, setDraggedGroupId] = useState<PadRigGroupId | null>(null);
  const [dragOverGroupId, setDragOverGroupId] = useState<PadRigGroupId | null>(null);
  const [dragOffset, setDragOffset] = useState<{x: number; y: number}>({x: 0, y: 0});
  const [isActivelyDragging, setIsActivelyDragging] = useState(false);
  const [selectedMoveGroupId, setSelectedMoveGroupId] =
    useState<PadRigGroupId | null>(null);
  const [recentlyMovedGroupId, setRecentlyMovedGroupId] =
    useState<PadRigGroupId | null>(null);
  const cardDragRef = useRef<{
    groupId: PadRigGroupId;
    pointerId: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const recentlyMovedTimerRef = useRef<number | null>(null);
  const [internalPadPalette, setInternalPadPalette] = useState<PadPaletteSwatch[]>(
    () => loadSavedPadPalette(),
  );
  const padPalette = controlledPadPalette ?? internalPadPalette;
  const [isEditingColors, setIsEditingColors] = useState(false);
  const [draftPalette, setDraftPalette] = useState<PadPaletteSwatch[]>(() =>
    loadSavedPadPalette(),
  );
  const [colorsSavedFeedback, setColorsSavedFeedback] = useState(false);
  const [liveTick, setLiveTick] = useState(0);

  // Track active momentary/flash holds by pointerId for reliable multi-touch release-off
  const activeHoldsRef = useRef<Map<number, Fixture[]>>(new Map());
  const activeKeyHoldsRef = useRef<Map<string, Fixture[]>>(new Map());
  const onTurnOffRef = useRef(onTurnOffColorPadTargets);
  onTurnOffRef.current = onTurnOffColorPadTargets;

  useEffect(() => {
    try {
      window.localStorage.setItem(PAD_MODE_STORAGE_KEY, padMode);
    } catch {
      // Ignore storage failures
    }
  }, [padMode]);

  const didMountRigGroupsRef = useRef(false);

  useEffect(() => {
    if (controlledPadRigGroups) return;
    if (!didMountRigGroupsRef.current) {
      didMountRigGroupsRef.current = true;
      return;
    }
    savePadRigGroups(internalGroupOverrides);
  }, [controlledPadRigGroups, internalGroupOverrides]);

  useEffect(() => {
    if (controlledPadPalette) return;
    const syncPalette = () => {
      const loaded = loadSavedPadPalette();
      setInternalPadPalette((prev) =>
        JSON.stringify(prev) === JSON.stringify(loaded) ? prev : loaded,
      );
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === PAD_PALETTE_STORAGE_KEY) {
        syncPalette();
      }
    };
    window.addEventListener(PAD_PALETTE_EVENT, syncPalette);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(PAD_PALETTE_EVENT, syncPalette);
      window.removeEventListener('storage', handleStorage);
    };
  }, [controlledPadPalette]);

  useEffect(() => {
    const syncDefs = () => {
      const loaded = loadSavedPadRigGroupDefs();
      setGroupDefs((prev) =>
        JSON.stringify(prev) === JSON.stringify(loaded) ? prev : loaded,
      );
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === PAD_GROUP_DEFS_STORAGE_KEY) {
        syncDefs();
      }
    };
    window.addEventListener(PAD_GROUP_DEFS_EVENT, syncDefs);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(PAD_GROUP_DEFS_EVENT, syncDefs);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  useEffect(() => {
    if (!selectedMoveGroupId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedMoveGroupId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedMoveGroupId]);

  useEffect(() => {
    return () => {
      if (recentlyMovedTimerRef.current !== null) {
        window.clearTimeout(recentlyMovedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!colorsSavedFeedback) return;
    const timer = window.setTimeout(() => setColorsSavedFeedback(false), 3000);
    return () => window.clearTimeout(timer);
  }, [colorsSavedFeedback]);

  const clampOpticalPos = useCallback((x: number, y: number): OpticalPickerPos => {
    const margin = 8;
    const rect = opticalCardRef.current?.getBoundingClientRect();
    const width =
      rect?.width && rect.width > 0 ? rect.width : Math.min(window.innerWidth * 0.94, 672);
    const height =
      rect?.height && rect.height > 0 ? rect.height : Math.min(window.innerHeight - 16, 520);
    const maxX = Math.max(margin, window.innerWidth - width - margin);
    const maxY = Math.max(margin, window.innerHeight - height - margin);
    return {
      x: Math.round(Math.max(margin, Math.min(maxX, x))),
      y: Math.round(Math.max(margin, Math.min(maxY, y))),
    };
  }, []);

  const getCenteredOpticalPos = useCallback((): OpticalPickerPos => {
    const rect = opticalCardRef.current?.getBoundingClientRect();
    const width =
      rect?.width && rect.width > 0 ? rect.width : Math.min(window.innerWidth * 0.94, 672);
    const height =
      rect?.height && rect.height > 0 ? rect.height : Math.min(window.innerHeight - 16, 520);
    return clampOpticalPos(
      (window.innerWidth - width) / 2,
      (window.innerHeight - height) / 2,
    );
  }, [clampOpticalPos]);

  useEffect(() => {
    if (!opticalModalMode) return;
    const rafId = window.requestAnimationFrame(() => {
      setOpticalPickerPos((prev) =>
        prev ? clampOpticalPos(prev.x, prev.y) : getCenteredOpticalPos(),
      );
    });
    const handleResize = () => {
      setOpticalPickerPos((prev) =>
        prev ? clampOpticalPos(prev.x, prev.y) : getCenteredOpticalPos(),
      );
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpticalModalMode(null);
      }
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [opticalModalMode, clampOpticalPos, getCenteredOpticalPos]);

  const handleOpticalPointerDown = useCallback(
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

      const origin = opticalPickerPos ?? getCenteredOpticalPos();
      opticalDragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        originX: origin.x,
        originY: origin.y,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsDraggingOptical(true);
    },
    [opticalPickerPos, getCenteredOpticalPos],
  );

  const handleOpticalPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = opticalDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      setOpticalPickerPos(
        clampOpticalPos(
          drag.originX + (e.clientX - drag.startX),
          drag.originY + (e.clientY - drag.startY),
        ),
      );
    },
    [clampOpticalPos],
  );

  const endOpticalDrag = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = opticalDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    opticalDragRef.current = null;
    setIsDraggingOptical(false);
    setOpticalPickerPos((current) => {
      if (current) saveOpticalPickerPos(current);
      return current;
    });
  }, []);

  const handleResetOpticalPos = useCallback(() => {
    saveOpticalPickerPos(null);
    setOpticalPickerPos(getCenteredOpticalPos());
  }, [getCenteredOpticalPos]);

  const resolvedOpticalPos =
    opticalModalMode && typeof window !== 'undefined'
      ? opticalPickerPos ?? getCenteredOpticalPos()
      : {x: 16, y: 16};

  const effectiveBeamFx = beamFx ?? FALLBACK_BEAM_FX;

  const opticalSummary = useMemo(() => {
    const profiles = fixtures
      .map(resolveFixtureOpticalProfile)
      .filter((p) => p.hasGobo || p.hasPrism);
    let goboFixtureCount = 0;
    let prismFixtureCount = 0;
    let goboOverrideCount = 0;
    let prismOverrideCount = 0;
    for (const p of profiles) {
      if (p.hasGobo) {
        goboFixtureCount += 1;
        if (
          p.goboDmxAddress !== null &&
          typeof rawDmxOverrides[p.goboDmxAddress] === 'number' &&
          rawDmxOverrides[p.goboDmxAddress] > 0
        ) {
          goboOverrideCount += 1;
        }
      }
      if (p.hasPrism) {
        prismFixtureCount += 1;
        if (
          p.prismDmxAddress !== null &&
          typeof rawDmxOverrides[p.prismDmxAddress] === 'number' &&
          rawDmxOverrides[p.prismDmxAddress] > 0
        ) {
          prismOverrideCount += 1;
        }
      }
    }
    return {
      robotCount: profiles.length,
      goboFixtureCount,
      prismFixtureCount,
      goboOverrideCount,
      prismOverrideCount,
      goboActive: effectiveBeamFx.goboSpin || goboOverrideCount > 0,
      prismActive: effectiveBeamFx.prism || prismOverrideCount > 0,
    };
  }, [fixtures, rawDmxOverrides, effectiveBeamFx.goboSpin, effectiveBeamFx.prism]);

  const getSwatchDisplayName = (swatch: PadPaletteSwatch) =>
    swatch.customName?.trim()
      ? swatch.customName
      : language === 'pt-PT'
        ? swatch.pt
        : swatch.en;

  const handleOpenColorEditor = () => {
    setDraftPalette(padPalette.map((s) => ({...s})));
    setColorsSavedFeedback(false);
    setIsEditingColors(true);
  };

  const handleSaveEditedColors = () => {
    const saved = savePadPalette(draftPalette);
    if (onChangePadPalette) {
      onChangePadPalette(saved);
    } else {
      setInternalPadPalette(saved);
    }
    setIsEditingColors(false);
    setColorsSavedFeedback(true);
  };

  const handleResetDefaultColors = () => {
    setDraftPalette(DEFAULT_PAD_PALETTE.map((s) => ({...s})));
  };

  const handleAddDraftColor = () => {
    if (draftPalette.length >= 21) return;
    const idx = draftPalette.length + 1;
    setDraftPalette((prev) => [
      ...prev,
      {
        id: `pad-custom-${Date.now()}-${idx}`,
        hex: '#EC4899',
        en: `Color ${idx}`,
        pt: `Cor ${idx}`,
        customName: language === 'pt-PT' ? `Cor ${idx}` : `Color ${idx}`,
      },
    ]);
  };

  // Sample live engine output at ~15fps so each fixture pad reflects real-time color & dimmer
  useEffect(() => {
    const id = window.setInterval(() => {
      setLiveTick((v) => (v + 1) % 10000);
    }, 66);
    return () => window.clearInterval(id);
  }, []);

  // Global pointer release & blur cleanup for Flash mode
  useEffect(() => {
    const releasePointer = (pointerId: number) => {
      const released = activeHoldsRef.current.get(pointerId);
      if (!released) return;
      activeHoldsRef.current.delete(pointerId);

      // Only turn off fixtures not still held by another finger/pointer
      const stillHeldIds = new Set<string>();
      activeHoldsRef.current.forEach((list) => {
        for (const item of list) stillHeldIds.add(item.id);
      });
      activeKeyHoldsRef.current.forEach((list) => {
        for (const item of list) stillHeldIds.add(item.id);
      });
      const toTurnOff = released.filter((fx) => !stillHeldIds.has(fx.id));
      if (toTurnOff.length > 0) {
        onTurnOffRef.current(toTurnOff);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      releasePointer(e.pointerId);
    };

    const releaseAllHolds = () => {
      if (activeHoldsRef.current.size === 0 && activeKeyHoldsRef.current.size === 0) {
        return;
      }
      const uniqueFixtures = new Map<string, Fixture>();
      activeHoldsRef.current.forEach((list) => {
        for (const fx of list) uniqueFixtures.set(fx.id, fx);
      });
      activeKeyHoldsRef.current.forEach((list) => {
        for (const fx of list) uniqueFixtures.set(fx.id, fx);
      });
      activeHoldsRef.current.clear();
      activeKeyHoldsRef.current.clear();
      if (uniqueFixtures.size > 0) {
        onTurnOffRef.current(Array.from(uniqueFixtures.values()));
      }
    };

    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('blur', releaseAllHolds);

    return () => {
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('blur', releaseAllHolds);
      releaseAllHolds();
    };
  }, [padMode]);

  const liveOutputMap = useMemo(() => {
    const map = new Map<string, FixtureComputedOutput>();
    for (const out of outputsRef.current) {
      map.set(out.fixtureId, out);
    }
    return map;
  }, [liveTick, outputsRef]);

  const visibleFixtures = useMemo(() => {
    if (groupFilter === 'all') return fixtures;
    return fixtures.filter((f) => f.group === groupFilter);
  }, [fixtures, groupFilter]);

  const isFixturePoweredOn = (f: Fixture) => {
    if (blackout) return false;
    if (fixtureMutes[f.id]) return false;
    if ((fixtureDimmers[f.id] ?? 100) <= 0) return false;
    if (f.type === 'fogger') {
      return groupDimmers.smoke > 0 || Boolean(fixtureFlashes[f.id]);
    }
    if (masterDimmer <= 0) return false;
    if ((groupDimmers[f.group] ?? 100) <= 0) return false;
    if (f.type === 'blinder') {
      return (
        blinderActive ||
        Boolean(fixtureColors[f.id]) ||
        Boolean(fixtureUvs[f.id]) ||
        Boolean(fixtureFlashes[f.id])
      );
    }
    return true;
  };

  const poweredOnCount = visibleFixtures.filter((f) => isFixturePoweredOn(f)).length;
  const colorCapableAll = useMemo(
    () => fixtures.filter((f) => f.type !== 'fogger'),
    [fixtures],
  );
  const rigGroups = useMemo(() => {
    const buckets: Record<string, Fixture[]> = {};
    for (const def of groupDefs) {
      buckets[def.id] = [];
    }
    for (const f of fixtures) {
      const assigned = groupOverrides[f.id] ?? inferPadRigGroup(f);
      if (assigned && buckets[assigned]) {
        buckets[assigned].push(f);
      }
    }
    return buckets;
  }, [fixtures, groupDefs, groupOverrides]);

  const missingBuiltInGroups = useMemo(() => {
    const existingIds = new Set(groupDefs.map((g) => g.id));
    return DEFAULT_PAD_RIG_GROUPS.some((def) => !existingIds.has(def.id));
  }, [groupDefs]);

  const handleCreateGroup = () => {
    const trimmed = newGroupName.trim();
    if (!trimmed) return;
    const slug = trimmed
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32);
    const idBase = slug || 'group';
    const existingIds = new Set(groupDefs.map((g) => g.id));
    let candidateId = idBase;
    let suffix = 2;
    while (existingIds.has(candidateId)) {
      candidateId = `${idBase}_${suffix}`;
      suffix += 1;
    }
    const nextDef: PadRigGroupDef = {
      id: candidateId,
      label: trimmed,
      iconKind: newGroupIcon,
      isBuiltIn: false,
    };
    const saved = savePadRigGroupDefs([...groupDefs, nextDef]);
    setGroupDefs(saved);
    setNewGroupName('');
    setIsAddingGroup(false);
    setEditingGroupId(candidateId);
  };

  const handleDeleteGroup = (groupId: PadRigGroupId) => {
    const nextDefs = groupDefs.filter((g) => g.id !== groupId);
    const savedDefs = savePadRigGroupDefs(nextDefs);
    setGroupDefs(savedDefs);
    setConfirmDeleteGroupId(null);
    if (editingGroupId === groupId) {
      setEditingGroupId(null);
    }
    if (selectedMoveGroupId === groupId) {
      setSelectedMoveGroupId(null);
    }
    // Remove fixture overrides that referenced the deleted group
    let changed = false;
    const nextOverrides: Record<string, PadRigGroupId> = {};
    for (const [fxId, gid] of Object.entries(groupOverrides)) {
      if (gid === groupId) {
        changed = true;
      } else {
        nextOverrides[fxId] = gid;
      }
    }
    if (changed) {
      const savedOverrides = savePadRigGroups(nextOverrides);
      if (onChangePadRigGroups) {
        onChangePadRigGroups(savedOverrides);
      } else {
        setInternalGroupOverrides(savedOverrides);
      }
    }
  };

  const handleRestoreDefaultGroups = () => {
    const saved = resetSavedPadRigGroupDefs();
    // Keep any user-created custom groups alongside the restored defaults
    const builtInIds = new Set(saved.map((g) => g.id));
    const customOnly = groupDefs.filter((g) => !g.isBuiltIn && !builtInIds.has(g.id));
    const merged = savePadRigGroupDefs([...saved, ...customOnly]);
    setGroupDefs(merged);
    setConfirmDeleteGroupId(null);
  };

  const handleStartRenameGroup = (groupDef: PadRigGroupDef, currentLabel: string) => {
    setRenamingGroupId(groupDef.id);
    setRenameDraft(currentLabel);
  };

  const handleCancelRenameGroup = () => {
    setRenamingGroupId(null);
    setRenameDraft('');
  };

  const handleCommitRenameGroup = (groupId: PadRigGroupId) => {
    const trimmed = renameDraft.trim().slice(0, 40);
    const nextDefs = groupDefs.map((def) => {
      if (def.id !== groupId) return def;
      if (!trimmed) {
        if (def.isBuiltIn) {
          const rest = {...def};
          delete rest.label;
          return rest;
        }
        return def;
      }
      return {...def, label: trimmed};
    });
    const saved = savePadRigGroupDefs(nextDefs);
    setGroupDefs(saved);
    setRenamingGroupId(null);
    setRenameDraft('');
  };

  const flashMovedGroup = useCallback((groupId: PadRigGroupId) => {
    if (recentlyMovedTimerRef.current !== null) {
      window.clearTimeout(recentlyMovedTimerRef.current);
    }
    setRecentlyMovedGroupId(groupId);
    recentlyMovedTimerRef.current = window.setTimeout(() => {
      setRecentlyMovedGroupId(null);
      recentlyMovedTimerRef.current = null;
    }, 750);
  }, []);

  const handleMoveGroupBy = (groupId: PadRigGroupId, delta: -1 | 1) => {
    const idx = groupDefs.findIndex((g) => g.id === groupId);
    if (idx === -1) return;
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= groupDefs.length) return;
    const next = [...groupDefs];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    const saved = savePadRigGroupDefs(next);
    setGroupDefs(saved);
    flashMovedGroup(groupId);
  };

  const handleReorderGroupTo = useCallback(
    (fromId: PadRigGroupId, toId: PadRigGroupId) => {
      if (fromId === toId) return;
      setGroupDefs((prev) => {
        const fromIdx = prev.findIndex((g) => g.id === fromId);
        const toIdx = prev.findIndex((g) => g.id === toId);
        if (fromIdx === -1 || toIdx === -1) return prev;
        const next = [...prev];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        return savePadRigGroupDefs(next);
      });
      setSelectedMoveGroupId(null);
      flashMovedGroup(fromId);
    },
    [flashMovedGroup],
  );

  const findGroupCardAtPoint = useCallback(
    (clientX: number, clientY: number, excludeId: PadRigGroupId): PadRigGroupId | null => {
      const elements = document.elementsFromPoint(clientX, clientY);
      for (const el of elements) {
        const card = (el as HTMLElement).closest?.('[data-pad-group-id]') as HTMLElement | null;
        if (!card) continue;
        const id = card.getAttribute('data-pad-group-id');
        if (id && id !== excludeId) return id;
      }
      return null;
    },
    [],
  );

  const handleCardPointerDown = useCallback(
    (groupId: PadRigGroupId, isRenaming: boolean) =>
      (e: ReactPointerEvent<HTMLElement>) => {
        if (isRenaming || groupDefs.length <= 1) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const target = e.target as HTMLElement | null;
        if (target) {
          const isDragHandle = Boolean(target.closest('[data-card-drag-handle="true"]'));
          if (
            !isDragHandle &&
            target.closest(
              'button, input, select, textarea, a, label, [role="button"], [role="slider"], [data-no-card-drag="true"]',
            )
          ) {
            return;
          }
        }
        e.preventDefault();
        cardDragRef.current = {
          groupId,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          moved: false,
        };
        setDraggedGroupId(groupId);
        setDragOffset({x: 0, y: 0});
        setIsActivelyDragging(false);
        setDragOverGroupId(null);
        e.currentTarget.setPointerCapture(e.pointerId);
      },
    [groupDefs.length],
  );

  const handleCardPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      const drag = cardDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) > 4) {
        drag.moved = true;
        setIsActivelyDragging(true);
        setSelectedMoveGroupId(null);
      }
      if (drag.moved) {
        setDragOffset({x: dx, y: dy});
        const targetId = findGroupCardAtPoint(e.clientX, e.clientY, drag.groupId);
        setDragOverGroupId((prev) => (prev === targetId ? prev : targetId));
      }
    },
    [findGroupCardAtPoint],
  );

  const handleCardPointerEnd = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      const drag = cardDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      cardDragRef.current = null;
      const wasMoved = drag.moved;
      const groupId = drag.groupId;
      const targetId = wasMoved
        ? findGroupCardAtPoint(e.clientX, e.clientY, groupId)
        : null;

      setDraggedGroupId(null);
      setDragOverGroupId(null);
      setIsActivelyDragging(false);
      setDragOffset({x: 0, y: 0});

      if (wasMoved) {
        if (targetId && targetId !== groupId) {
          handleReorderGroupTo(groupId, targetId);
        }
      } else {
        setSelectedMoveGroupId((prev) => (prev === groupId ? null : groupId));
      }
    },
    [findGroupCardAtPoint, handleReorderGroupTo],
  );

  const handleToggleFixtureInPadGroup = (
    fixture: Fixture,
    groupId: PadRigGroupId,
  ) => {
    const next = {...groupOverrides};
    const current = next[fixture.id] ?? inferPadRigGroup(fixture);
    if (current === groupId) {
      if (fixture.id in next) {
        delete next[fixture.id];
      }
    } else {
      next[fixture.id] = groupId;
    }
    const saved = savePadRigGroups(next);
    if (onChangePadRigGroups) {
      onChangePadRigGroups(saved);
    } else {
      setInternalGroupOverrides(saved);
    }
  };
  const colorCapableVisible = visibleFixtures.filter((f) => f.type !== 'fogger');

  // Check if every color-capable visible fixture shares the same fixed non-UV color
  const sharedFixedColor = useMemo(() => {
    if (colorCapableVisible.length === 0) return null;
    const first = fixtureColors[colorCapableVisible[0].id]?.toUpperCase();
    if (!first || fixtureUvs[colorCapableVisible[0].id]) return null;
    const allMatch = colorCapableVisible.every(
      (f) =>
        isFixturePoweredOn(f) &&
        !fixtureUvs[f.id] &&
        fixtureColors[f.id]?.toUpperCase() === first,
    );
    return allMatch ? first : null;
  }, [
    colorCapableVisible,
    fixtureColors,
    fixtureUvs,
    fixtureMutes,
    fixtureDimmers,
    masterDimmer,
    groupDimmers,
    blackout,
    blinderActive,
    fixtureFlashes,
  ]);

  const sharedPureUv = useMemo(() => {
    if (colorCapableVisible.length === 0) return false;
    return colorCapableVisible.every(
      (f) =>
        isFixturePoweredOn(f) &&
        Boolean(fixtureUvs[f.id]) &&
        !fixtureColors[f.id],
    );
  }, [
    colorCapableVisible,
    fixtureUvs,
    fixtureColors,
    fixtureMutes,
    fixtureDimmers,
    masterDimmer,
    groupDimmers,
    blackout,
    blinderActive,
    fixtureFlashes,
  ]);

  const anyFixedColorActive = visibleFixtures.some(
    (f) => Boolean(fixtureColors[f.id]) || Boolean(fixtureUvs[f.id]),
  );

  const uvLabels = {
    pure: t.padsUvPureLabel,
    deep: t.padsUvDeepLabel,
    violet: t.padsUvElectricLabel,
    neon: t.padsUvNeonLabel,
  } as const;

  const handleFlashPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    targets: Fixture[],
    hex: string,
  ) => {
    if (padMode !== 'flash' || targets.length === 0) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    activeHoldsRef.current.set(e.pointerId, targets);
    onApplyBatchColor(targets, hex);
  };

  const handleUvFlashPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    targets: Fixture[],
    hex: string | null,
  ) => {
    if (padMode !== 'flash' || targets.length === 0) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    activeHoldsRef.current.set(e.pointerId, targets);
    onApplyBatchUv(targets, hex);
  };

  const handleFlashKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    keyTag: string,
    targets: Fixture[],
    hex: string,
  ) => {
    if (padMode !== 'flash' || targets.length === 0) return;
    if (e.key !== ' ' && e.key !== 'Enter') return;
    if (e.repeat) return;
    e.preventDefault();
    activeKeyHoldsRef.current.set(keyTag, targets);
    onApplyBatchColor(targets, hex);
  };

  const handleUvFlashKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    keyTag: string,
    targets: Fixture[],
    hex: string | null,
  ) => {
    if (padMode !== 'flash' || targets.length === 0) return;
    if (e.key !== ' ' && e.key !== 'Enter') return;
    if (e.repeat) return;
    e.preventDefault();
    activeKeyHoldsRef.current.set(keyTag, targets);
    onApplyBatchUv(targets, hex);
  };

  const handleFlashKeyUp = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    keyTag: string,
  ) => {
    if (padMode !== 'flash') return;
    if (e.key !== ' ' && e.key !== 'Enter') return;
    const released = activeKeyHoldsRef.current.get(keyTag);
    if (!released) return;
    activeKeyHoldsRef.current.delete(keyTag);
    const stillHeldIds = new Set<string>();
    activeHoldsRef.current.forEach((list) => {
      for (const item of list) stillHeldIds.add(item.id);
    });
    activeKeyHoldsRef.current.forEach((list) => {
      for (const item of list) stillHeldIds.add(item.id);
    });
    const toTurnOff = released.filter((fx) => !stillHeldIds.has(fx.id));
    if (toTurnOff.length > 0) {
      onTurnOffColorPadTargets(toTurnOff);
    }
  };

  return (
    <div className="space-y-2.5">
      {/* Header + Master 1-Tap Color Palette Bar */}
      <section className="rounded-xl border border-white/[0.08] bg-[#12151C] p-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.4)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <h1 className="font-display text-sm font-semibold text-white">
                {t.padsTitle}
              </h1>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="font-mono-tabular text-[11px] font-medium text-[#00B4FF]">
                {t.padsConnectedCount(poweredOnCount, visibleFixtures.length)}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">{t.padsSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Pad Trigger Mode Switch: Toggle (Tap On/Off) vs Flash (Release Off) */}
            <div className="flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-[#0A0B0E] p-0.5">
              <button
                type="button"
                onClick={() => setPadMode('toggle')}
                className={`min-h-[28px] rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  padMode === 'toggle'
                    ? 'bg-[#00B4FF]/15 text-[#7AD8FF] border border-[#00B4FF]/45'
                    : 'text-slate-400 hover:text-white border border-transparent'
                }`}
              >
                {t.padsModeToggle}
              </button>
              <button
                type="button"
                onClick={() => setPadMode('flash')}
                className={`flex min-h-[28px] items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  padMode === 'flash'
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-500/45'
                    : 'text-slate-400 hover:text-white border border-transparent'
                }`}
              >
                <Zap className="h-3 w-3 shrink-0" />
                <span>{t.padsModeFlash}</span>
              </button>
            </div>

            {/* Group Filter Tabs */}
            <div className="flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-[#0A0B0E] p-0.5">
              {(
                [
                  {id: 'all', label: t.padsFilterAll},
                  {id: 'beam', label: t.padsFilterBeam},
                  {id: 'wash', label: t.padsFilterWash},
                  {id: 'fx', label: t.padsFilterFx},
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setGroupFilter(tab.id)}
                  className={`min-h-[28px] rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    groupFilter === tab.id
                      ? 'bg-[#1A1F29] text-white border border-white/10'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onSetBatchPower(visibleFixtures, true)}
              disabled={visibleFixtures.length === 0}
              className="flex min-h-[30px] items-center gap-1 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25 hover:text-white whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              <Power className="h-3 w-3 shrink-0" />
              <span>{t.padsAllOnBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => onSetBatchPower(visibleFixtures, false)}
              disabled={visibleFixtures.length === 0}
              className="flex min-h-[30px] items-center gap-1 rounded-lg border border-rose-500/45 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200 transition-colors hover:bg-rose-500/25 hover:text-white whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              <Power className="h-3 w-3 shrink-0" />
              <span>{t.padsAllOffBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => onApplyBatchColor(visibleFixtures, null)}
              disabled={!anyFixedColorActive}
              className="flex min-h-[30px] items-center gap-1 rounded-lg border border-white/[0.08] bg-[#1A1F29] px-2.5 py-0.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-[#00B4FF]/45 hover:text-white whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw className="h-3 w-3 text-[#00B4FF] shrink-0" />
              <span>{t.padsAutoFxBtn}</span>
            </button>
          </div>
        </div>

        {/* Master 1-Tap Color Palette + Master UV Strip */}
        <div className="mt-2 border-t border-white/[0.08] pt-2">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-slate-400">
            <div className="flex flex-wrap items-center gap-2">
              <span>{t.padsMasterTitle}</span>
              {colorsSavedFeedback && (
                <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  <Check className="h-3 w-3 shrink-0" />
                  <span>{t.padsColorsSavedNotice}</span>
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {sharedPureUv && (
                <span className="font-mono-tabular text-violet-300">
                  {t.padsUvBadge}
                </span>
              )}
              {sharedFixedColor && (
                <span className="font-mono-tabular text-[#00B4FF]">
                  {t.padsFixedColorLabel(sharedFixedColor)}
                </span>
              )}
              <button
                type="button"
                onClick={() =>
                  isEditingColors
                    ? setIsEditingColors(false)
                    : handleOpenColorEditor()
                }
                className={`flex min-h-[28px] items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isEditingColors
                    ? 'border-[#00B4FF] bg-[#00B4FF]/20 text-[#7AD8FF]'
                    : 'border-white/10 bg-[#1A1F29] text-slate-200 hover:border-[#00B4FF]/45 hover:text-white'
                }`}
              >
                <Palette className="h-3 w-3 text-[#00B4FF] shrink-0" />
                <span>
                  {isEditingColors
                    ? t.padsCancelEditColorsBtn
                    : t.padsEditColorsBtn}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (padMode !== 'toggle') return;
                  if (sharedPureUv) {
                    onTurnOffColorPadTargets(colorCapableVisible);
                  } else {
                    onApplyBatchUv(colorCapableVisible, null);
                  }
                }}
                onPointerDown={(e) =>
                  handleUvFlashPointerDown(e, colorCapableVisible, null)
                }
                onKeyDown={(e) =>
                  handleUvFlashKeyDown(e, 'master:uv:pure', colorCapableVisible, null)
                }
                onKeyUp={(e) => handleFlashKeyUp(e, 'master:uv:pure')}
                onContextMenu={(e) => {
                  if (padMode === 'flash') e.preventDefault();
                }}
                disabled={colorCapableVisible.length === 0}
                className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 disabled:opacity-40 ${
                  sharedPureUv
                    ? 'border-violet-300 bg-[#6C16F5] text-white ring-2 ring-violet-400/60'
                    : 'border-violet-500/45 bg-violet-950/50 text-violet-200 hover:border-violet-400 hover:bg-violet-900/60'
                }`}
              >
                <Sparkles className="h-3 w-3 shrink-0" />
                <span>{t.padsMasterUvLabel}</span>
              </button>
            </div>
          </div>

          {isEditingColors ? (
            <div className="rounded-lg border border-[#00B4FF]/30 bg-[#06070A] p-3">
              <p className="mb-2.5 text-[11px] text-slate-300">
                {t.padsEditColorsHint}
              </p>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                {draftPalette.map((swatch, idx) => {
                  const displayName = getSwatchDisplayName(swatch);
                  const darkText = isLightSwatch(swatch.hex);

                  return (
                    <div
                      key={swatch.id}
                      className="flex flex-col gap-1.5 rounded-lg border border-white/10 bg-[#1A1F29] p-2"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <label
                          className="relative flex h-9 flex-1 cursor-pointer items-center justify-center rounded border border-white/20 px-1.5 font-mono-tabular text-[10px] font-semibold"
                          style={{backgroundColor: swatch.hex}}
                        >
                          <span className={darkText ? 'text-slate-950' : 'text-white'}>
                            {swatch.hex}
                          </span>
                          <input
                            type="color"
                            value={swatch.hex}
                            onChange={(e) => {
                              const nextHex = normalizeHexColor(
                                e.target.value,
                                swatch.hex,
                              );
                              setDraftPalette((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? {...item, hex: nextHex} : item,
                                ),
                              );
                            }}
                            aria-label={displayName}
                            className="sr-only"
                          />
                        </label>
                        {draftPalette.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraftPalette((prev) =>
                                prev.filter((_, i) => i !== idx),
                              )
                            }
                            aria-label={t.padsRemoveColorAria(displayName)}
                            className="flex h-9 w-8 shrink-0 items-center justify-center rounded border border-white/10 bg-[#0A0B0E] text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <input
                        type="text"
                        value={displayName}
                        maxLength={24}
                        placeholder={t.padsColorNamePlaceholder}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraftPalette((prev) =>
                            prev.map((item, i) =>
                              i === idx ? {...item, customName: val} : item,
                            ),
                          );
                        }}
                        className="h-8 w-full rounded border border-white/10 bg-[#0A0B0E] px-2 text-[11px] text-white placeholder:text-slate-500 focus:border-[#00B4FF] focus:outline-none"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAddDraftColor}
                    disabled={draftPalette.length >= 21}
                    className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#1A1F29] px-3 py-1 text-xs font-medium text-slate-200 hover:border-[#00B4FF]/45 hover:text-white disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#00B4FF] shrink-0" />
                    <span>{t.padsAddColorBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetDefaultColors}
                    className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#1A1F29] px-3 py-1 text-xs font-medium text-slate-300 hover:border-amber-500/45 hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    <span>{t.padsResetColorsBtn}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingColors(false)}
                    className="min-h-[36px] rounded-lg border border-white/10 bg-[#1A1F29] px-3 py-1 text-xs font-medium text-slate-300 hover:text-white"
                  >
                    {t.padsCancelEditColorsBtn}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveEditedColors}
                    className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
                  >
                    <Save className="h-3.5 w-3.5 shrink-0" />
                    <span>{t.padsSaveColorsBtn}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-7 xl:grid-cols-[repeat(14,minmax(0,1fr))]">
              {padPalette.map((swatch) => {
                const colorLabel = getSwatchDisplayName(swatch);
                const isSelected = sharedFixedColor === swatch.hex.toUpperCase();
                const lightText = !isLightSwatch(swatch.hex);
                const masterKeyTag = `master:${swatch.id}:${swatch.hex}`;

                return (
                  <button
                    key={swatch.id}
                    type="button"
                    onClick={() => {
                      if (padMode !== 'toggle') return;
                      if (isSelected) {
                        onTurnOffColorPadTargets(colorCapableVisible);
                      } else {
                        onApplyBatchColor(colorCapableVisible, swatch.hex);
                      }
                    }}
                    onPointerDown={(e) =>
                      handleFlashPointerDown(e, colorCapableVisible, swatch.hex)
                    }
                    onKeyDown={(e) =>
                      handleFlashKeyDown(
                        e,
                        masterKeyTag,
                        colorCapableVisible,
                        swatch.hex,
                      )
                    }
                    onKeyUp={(e) => handleFlashKeyUp(e, masterKeyTag)}
                    onContextMenu={(e) => {
                      if (padMode === 'flash') e.preventDefault();
                    }}
                    disabled={colorCapableVisible.length === 0}
                    title={colorLabel}
                    aria-label={t.padsMasterColorAria(colorLabel)}
                    className="group flex min-w-0 select-none flex-col items-center gap-1 disabled:opacity-40"
                  >
                    <span
                      className={`relative flex aspect-square max-h-11 w-full items-center justify-center rounded-lg border shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-3px_0_rgba(0,0,0,0.32)] transition-all group-hover:scale-[1.03] group-active:scale-95 ${
                        isSelected
                          ? 'border-white ring-2 ring-white ring-offset-2 ring-offset-[#12151C]'
                          : 'border-white/20 group-hover:border-white/75'
                      } ${lightText ? 'text-white' : 'text-slate-950'}`}
                      style={{
                        backgroundColor: swatch.hex,
                        boxShadow: isSelected
                          ? `0 0 16px ${swatch.hex}77, inset 0 1px 0 rgba(255,255,255,0.38)`
                          : undefined,
                      }}
                    >
                      {isSelected && <Check className="h-4 w-4 shrink-0 stroke-[2.75]" />}
                    </span>
                    <span
                      className={`max-w-full truncate text-[10px] font-medium leading-tight ${
                        isSelected ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'
                      }`}
                    >
                      {colorLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 5 Equipment Groups: Wash, Wash 2, Beams, Barras, Barra Rotativa */}
      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <h2 className="font-display text-sm font-semibold text-white">
            {t.padsGroupSectionTitle}
          </h2>
          <div className="flex items-center gap-1.5">
            {missingBuiltInGroups && (
              <button
                type="button"
                onClick={handleRestoreDefaultGroups}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-white/10 bg-[#1A1F29] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:border-white/25 hover:text-white whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3 shrink-0" />
                <span>{isPt ? 'Restaurar' : 'Restore'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setIsAddingGroup((prev) => !prev);
                setConfirmDeleteGroupId(null);
              }}
              aria-expanded={isAddingGroup}
              className={`inline-flex min-h-[30px] items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                isAddingGroup
                  ? 'border-[#00B4FF] bg-[#00B4FF]/20 text-[#7AD8FF]'
                  : 'border-[#00B4FF]/40 bg-[#121926] text-[#7AD8FF] hover:border-[#00B4FF] hover:bg-[#00B4FF]/15 hover:text-white'
              }`}
            >
              {isAddingGroup ? (
                <X className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Plus className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{isPt ? 'Novo Grupo' : 'Add Group'}</span>
            </button>
          </div>
        </div>

        {/* Inline Add Equipment Group Form */}
        {isAddingGroup && (
          <div className="rounded-xl border border-[#00B4FF]/35 bg-[#0D1320] p-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={newGroupName}
                autoFocus
                maxLength={40}
                onChange={(e) => setNewGroupName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCreateGroup();
                  } else if (e.key === 'Escape') {
                    setIsAddingGroup(false);
                  }
                }}
                placeholder={
                  isPt ? 'Nome do grupo (ex: Lasers, Frente...)' : 'Group name (e.g. Lasers, Front...)'
                }
                aria-label={isPt ? 'Nome do novo grupo' : 'New group name'}
                className="min-h-[34px] min-w-[180px] flex-1 rounded-lg border border-white/15 bg-[#060910] px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-[#00B4FF] focus:outline-none"
              />
              <button
                type="button"
                disabled={!newGroupName.trim()}
                onClick={handleCreateGroup}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#00B4FF] px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-[#38C5FF] disabled:opacity-40 whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span>{isPt ? 'Criar grupo' : 'Create'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAddingGroup(false);
                  setNewGroupName('');
                }}
                className="inline-flex min-h-[34px] items-center rounded-lg border border-white/10 bg-[#1A1F29] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-white/25 hover:text-white whitespace-nowrap"
              >
                {isPt ? 'Cancelar' : 'Cancel'}
              </button>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-medium text-slate-400">
                {isPt ? 'Ícone:' : 'Icon:'}
              </span>
              {GROUP_ICON_OPTIONS.map((opt) => {
                const selected = newGroupIcon === opt.kind;
                return (
                  <button
                    key={opt.kind}
                    type="button"
                    onClick={() => setNewGroupIcon(opt.kind)}
                    title={isPt ? opt.labelPt : opt.labelEn}
                    aria-pressed={selected}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                      selected
                        ? 'border-[#00B4FF] bg-[#00B4FF]/20 text-white'
                        : 'border-white/10 bg-[#121620] text-slate-400 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <FixtureThumbnail
                      type={opt.type}
                      model={opt.model}
                      color={selected ? '#38BDF8' : '#64748B'}
                      active={selected}
                      size="xs"
                    />
                    <span className="hidden sm:inline">
                      {isPt ? opt.labelPt : opt.labelEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {selectedMoveGroupId &&
          (() => {
            const activeDef = groupDefs.find((g) => g.id === selectedMoveGroupId);
            if (!activeDef) return null;
            const activeLabel = getPadRigGroupLabel(activeDef, {
              wash: t.padsGroupWashLabel,
              wash2: t.padsGroupWash2Label,
              beams: t.padsGroupBeamsLabel,
              bars: t.padsGroupBarsLabel,
              rotatingBar: t.padsGroupRotatingBarLabel,
            });
            return (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#00B4FF]/60 bg-[#0D1E35] px-3 py-2 text-xs text-sky-100 shadow-[0_0_20px_rgba(0,180,255,0.22)]">
                <div className="flex items-center gap-2">
                  <GripVertical className="h-4 w-4 text-[#00B4FF]" />
                  <span>
                    {isPt ? (
                      <>
                        A mover <strong className="text-white">{activeLabel}</strong> — clica noutra janela para trocar de posição ou usa as setas.
                      </>
                    ) : (
                      <>
                        Moving <strong className="text-white">{activeLabel}</strong> — click another window to swap positions or use the arrows.
                      </>
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedMoveGroupId(null)}
                  className="flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-white/20 bg-[#1A2639] px-2.5 text-[11px] font-semibold text-white hover:border-sky-300"
                >
                  <Check className="h-3.5 w-3.5 text-[#00B4FF]" />
                  <span>{isPt ? 'Concluir' : 'Done'}</span>
                </button>
              </div>
            );
          })()}

        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2 xl:grid-cols-3">
          {groupDefs.length === 0 && (
            <div className="col-span-full rounded-xl border border-dashed border-white/15 bg-[#0D0F14] px-4 py-6 text-center text-xs text-slate-400">
              {isPt
                ? 'Sem grupos ativos. Clica em "Novo Grupo" ou "Restaurar" para adicionar.'
                : 'No active groups. Click "Add Group" or "Restore" to add one.'}
            </div>
          )}
          {groupDefs.map((groupDef, groupIndex) => {
            const groupId = groupDef.id;
            const groupLabel = getPadRigGroupLabel(groupDef, {
              wash: t.padsGroupWashLabel,
              wash2: t.padsGroupWash2Label,
              beams: t.padsGroupBeamsLabel,
              bars: t.padsGroupBarsLabel,
              rotatingBar: t.padsGroupRotatingBarLabel,
            });
            const groupFixtures = rigGroups[groupId] ?? [];
            const rawSelectedIds = groupTargetIds[groupId] ?? [];
            const selectedFixtureIds = rawSelectedIds.filter((id) =>
              groupFixtures.some((fx) => fx.id === id),
            );
            const hasIndividualSelection = selectedFixtureIds.length > 0;
            const targetGroupFixtures = hasIndividualSelection
              ? groupFixtures.filter((fx) => selectedFixtureIds.includes(fx.id))
              : groupFixtures;
            const groupAllFoggers =
              targetGroupFixtures.length > 0 &&
              targetGroupFixtures.every((fx) => fx.type === 'fogger');
            const colorTargetFixtures = targetGroupFixtures.filter(
              (fx) => fx.type !== 'fogger',
            );
            const anyFoggerFlashing =
              groupAllFoggers &&
              targetGroupFixtures.some((fx) => Boolean(fixtureFlashes[fx.id]));
            const selectedNumbersLabel = selectedFixtureIds
              .map((id) => groupFixtures.findIndex((fx) => fx.id === id) + 1)
              .filter((n) => n > 0)
              .sort((a, b) => a - b)
              .join(',');
            const iconHint = iconKindToThumbnailHint(groupDef.iconKind, groupId);
            const groupOnFixtures = targetGroupFixtures.filter((f) =>
              isFixturePoweredOn(f),
            );
            const groupPoweredOn = groupOnFixtures.length > 0;

            const firstFixed =
              colorTargetFixtures.length > 0
                ? fixtureColors[colorTargetFixtures[0].id]?.toUpperCase()
                : undefined;
            const groupSharedColor =
              colorTargetFixtures.length > 0 &&
              Boolean(firstFixed) &&
              !fixtureUvs[colorTargetFixtures[0].id] &&
              colorTargetFixtures.every(
                (f) =>
                  isFixturePoweredOn(f) &&
                  !fixtureUvs[f.id] &&
                  fixtureColors[f.id]?.toUpperCase() === firstFixed,
              )
                ? firstFixed!
                : null;

            const groupSharedPureUv =
              colorTargetFixtures.length > 0 &&
              colorTargetFixtures.every(
                (f) =>
                  isFixturePoweredOn(f) &&
                  Boolean(fixtureUvs[f.id]) &&
                  !fixtureColors[f.id],
              );

            const groupAnyFixedColor = colorTargetFixtures.some(
              (f) => Boolean(fixtureColors[f.id]) || Boolean(fixtureUvs[f.id]),
            );

            const firstLiveOut = groupOnFixtures.length
              ? liveOutputMap.get(groupOnFixtures[0].id)
              : undefined;
            const groupLiveHex = firstLiveOut
              ? rgbToHex(firstLiveOut.r, firstLiveOut.g, firstLiveOut.b)
              : '#38BDF8';
            const groupDisplayColor = !groupPoweredOn
              ? '#1E293B'
              : groupSharedColor ?? (groupSharedPureUv ? '#6C16F5' : groupLiveHex);

            const groupDimmerVal =
              targetGroupFixtures.length === 0 || !groupPoweredOn
                ? 0
                : Math.round(
                    groupOnFixtures.reduce(
                      (sum, f) =>
                        sum +
                        Math.max(
                          0,
                          Math.min(100, Math.round(fixtureDimmers[f.id] ?? 100)),
                        ),
                      0,
                    ) / Math.max(1, groupOnFixtures.length),
                  );

            const isAssigning = editingGroupId === groupId;
            const isRenaming = renamingGroupId === groupId;
            const isDragged = draggedGroupId === groupId;
            const isSelectedToMove = selectedMoveGroupId === groupId;
            const isLifted = isDragged || isSelectedToMove;
            const isFollowingPointer = isDragged && isActivelyDragging;
            const activeMovingGroupId = draggedGroupId ?? selectedMoveGroupId;
            const isOtherWhileMoving =
              activeMovingGroupId !== null && activeMovingGroupId !== groupId;
            const isClickSwapTarget =
              selectedMoveGroupId !== null &&
              selectedMoveGroupId !== groupId &&
              !draggedGroupId;
            const isDragTarget =
              dragOverGroupId === groupId &&
              draggedGroupId !== null &&
              draggedGroupId !== groupId;
            const isRecentlyMoved = recentlyMovedGroupId === groupId;

            return (
              <article
                key={groupId}
                data-pad-group-id={groupId}
                onPointerDown={handleCardPointerDown(groupId, isRenaming)}
                onPointerMove={handleCardPointerMove}
                onPointerUp={handleCardPointerEnd}
                onPointerCancel={handleCardPointerEnd}
                style={
                  isFollowingPointer
                    ? {
                        transform: `translate3d(${dragOffset.x}px, ${dragOffset.y - 6}px, 0) scale(1.035) rotate(-0.9deg)`,
                        transition: 'none',
                      }
                    : undefined
                }
                className={`relative flex flex-col justify-between rounded-xl border p-3 ${
                  groupDefs.length > 1 && !isRenaming
                    ? isDragged
                      ? 'cursor-grabbing select-none'
                      : 'cursor-grab'
                    : ''
                } ${
                  isFollowingPointer ? 'pointer-events-auto' : 'transition-all duration-200'
                } ${
                  isLifted
                    ? `z-40 border-sky-300 bg-[#132038] ring-2 ring-[#00B4FF] shadow-[0_24px_56px_rgba(0,0,0,0.9),0_0_34px_rgba(0,180,255,0.55)] ${
                        isFollowingPointer ? '' : 'pad-card-moving'
                      }`
                    : isDragTarget
                      ? 'z-20 scale-[0.98] border-dashed border-sky-300 bg-[#0F2138] ring-2 ring-[#00B4FF]/85 shadow-[0_0_28px_rgba(0,180,255,0.38)]'
                      : isRecentlyMoved
                        ? 'z-20 border-emerald-400 bg-[#10221C] ring-2 ring-emerald-400/70 shadow-[0_0_26px_rgba(16,185,129,0.35)]'
                        : isOtherWhileMoving
                          ? 'border-dashed border-white/25 bg-[#0D0F14] opacity-55 hover:border-[#00B4FF]/65 hover:opacity-100'
                          : groupPoweredOn
                            ? groupSharedPureUv
                              ? 'border-violet-500/45 bg-[#141225]'
                              : 'border-[#00B4FF]/35 bg-[#12151C]'
                            : 'border-white/[0.08] bg-[#0D0F14]'
                }`}
              >
                {isLifted && (
                  <div className="pointer-events-none absolute -top-2.5 left-4 z-40 flex items-center gap-1 rounded-md border border-sky-200 bg-[#00B4FF] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-950 shadow-[0_4px_12px_rgba(0,180,255,0.45)]">
                    <GripVertical className="h-3 w-3" />
                    <span>{isPt ? 'A mover' : 'Moving'}</span>
                  </div>
                )}

                {isClickSwapTarget && (
                  <button
                    type="button"
                    onClick={() =>
                      handleReorderGroupTo(selectedMoveGroupId, groupId)
                    }
                    className="group absolute inset-0 z-30 flex cursor-pointer items-center justify-center rounded-xl bg-[#071120]/55 backdrop-blur-[1px] transition-colors hover:bg-[#0B2240]/65"
                    aria-label={
                      isPt
                        ? `Colocar aqui na posição de ${groupLabel}`
                        : `Move here to ${groupLabel}'s position`
                    }
                  >
                    <span className="flex items-center gap-1.5 rounded-lg border border-sky-300/80 bg-[#00B4FF] px-3.5 py-2 text-xs font-bold text-slate-950 shadow-[0_8px_24px_rgba(0,180,255,0.45)] transition-transform group-hover:scale-105">
                      <GripVertical className="h-3.5 w-3.5" />
                      <span>{isPt ? 'Colocar aqui' : 'Place here'}</span>
                    </span>
                  </button>
                )}

                <div>
                  {/* Top Row: Drag/Move + Group Title/Rename + Assign + Power Button */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {groupDefs.length > 1 && (
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              data-card-drag-handle="true"
                              aria-pressed={isSelectedToMove}
                              title={
                                isPt
                                  ? 'Clicar ou arrastar em qualquer zona vazia da janela para mover'
                                  : 'Click or drag any empty area of the window to move'
                              }
                              aria-label={
                                isPt
                                  ? `Mover grupo ${groupLabel}`
                                  : `Move group ${groupLabel}`
                              }
                              className={`flex h-7 w-6 cursor-grab touch-none items-center justify-center rounded border transition-colors active:cursor-grabbing ${
                                isLifted
                                  ? 'border-sky-200 bg-[#00B4FF] text-slate-950 shadow-[0_0_12px_rgba(0,180,255,0.6)]'
                                  : 'border-white/[0.08] bg-[#1A1F29] text-slate-400 hover:border-[#00B4FF]/55 hover:text-white'
                              }`}
                            >
                              <GripVertical className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveGroupBy(groupId, -1)}
                              disabled={groupIndex === 0}
                              title={isPt ? 'Mover antes' : 'Move earlier'}
                              aria-label={
                                isPt
                                  ? `Mover ${groupLabel} para antes`
                                  : `Move ${groupLabel} earlier`
                              }
                              className={`flex h-6 w-5 cursor-pointer items-center justify-center rounded border transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
                                isLifted
                                  ? 'border-sky-300/80 bg-[#00B4FF]/25 text-white hover:bg-[#00B4FF]/45'
                                  : 'border-white/[0.08] bg-[#1A1F29] text-slate-400 hover:border-[#00B4FF]/45 hover:text-white'
                              }`}
                            >
                              <ChevronLeft className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveGroupBy(groupId, 1)}
                              disabled={groupIndex === groupDefs.length - 1}
                              title={isPt ? 'Mover depois' : 'Move later'}
                              aria-label={
                                isPt
                                  ? `Mover ${groupLabel} para depois`
                                  : `Move ${groupLabel} later`
                              }
                              className={`flex h-6 w-5 cursor-pointer items-center justify-center rounded border transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
                                isLifted
                                  ? 'border-sky-300/80 bg-[#00B4FF]/25 text-white hover:bg-[#00B4FF]/45'
                                  : 'border-white/[0.08] bg-[#1A1F29] text-slate-400 hover:border-[#00B4FF]/45 hover:text-white'
                              }`}
                            >
                              <ChevronRight className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                        <FixtureThumbnail
                          fixture={groupFixtures[0]}
                          type={iconHint.type}
                          model={iconHint.model}
                          color={groupDisplayColor}
                          active={groupPoweredOn}
                          size="sm"
                        />
                        {isRenaming ? (
                          <div className="flex min-w-0 flex-1 items-center gap-1">
                            <input
                              type="text"
                              autoFocus
                              maxLength={40}
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleCommitRenameGroup(groupId);
                                } else if (e.key === 'Escape') {
                                  e.preventDefault();
                                  handleCancelRenameGroup();
                                }
                              }}
                              aria-label={
                                isPt
                                  ? `Novo nome para ${groupLabel}`
                                  : `New name for ${groupLabel}`
                              }
                              placeholder={
                                groupDef.isBuiltIn
                                  ? isPt
                                    ? 'Vazio = nome padrão'
                                    : 'Empty = default name'
                                  : isPt
                                    ? 'Nome do grupo'
                                    : 'Group name'
                              }
                              className="h-7 min-w-[90px] max-w-[190px] flex-1 rounded-md border border-[#00B4FF]/60 bg-[#06070A] px-2 text-xs font-semibold text-white outline-none focus:border-[#00B4FF]"
                            />
                            <button
                              type="button"
                              onClick={() => handleCommitRenameGroup(groupId)}
                              title={isPt ? 'Guardar nome' : 'Save name'}
                              aria-label={isPt ? 'Guardar nome' : 'Save name'}
                              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelRenameGroup}
                              title={isPt ? 'Cancelar' : 'Cancel'}
                              aria-label={isPt ? 'Cancelar' : 'Cancel'}
                              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-[#1A1F29] text-slate-300 hover:border-white/25 hover:text-white"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <h3
                              data-no-card-drag="true"
                              onDoubleClick={() =>
                                handleStartRenameGroup(groupDef, groupLabel)
                              }
                              title={
                                isPt
                                  ? 'Duplo clique para alterar o nome'
                                  : 'Double-click to rename'
                              }
                              className="truncate cursor-text font-display text-sm font-semibold text-white"
                            >
                              {groupLabel}
                            </h3>
                            <button
                              type="button"
                              onClick={() =>
                                handleStartRenameGroup(groupDef, groupLabel)
                              }
                              title={
                                isPt
                                  ? `Alterar nome de ${groupLabel}`
                                  : `Rename ${groupLabel}`
                              }
                              aria-label={
                                isPt
                                  ? `Alterar nome de ${groupLabel}`
                                  : `Rename ${groupLabel}`
                              }
                              className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-slate-500 transition-colors hover:bg-white/[0.08] hover:text-[#7AD8FF]"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <span className="font-mono-tabular shrink-0 text-[11px] text-[#00B4FF]">
                              {t.padsGroupSubtitle(
                                groupOnFixtures.length,
                                groupFixtures.length,
                              )}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingGroupId((prev) =>
                            prev === groupId ? null : groupId,
                          )
                        }
                        className={`flex min-h-[28px] items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          isAssigning
                            ? 'border-[#00B4FF] bg-[#00B4FF]/20 text-[#7AD8FF]'
                            : 'border-white/10 bg-[#1A1F29] text-slate-300 hover:border-white/25 hover:text-white'
                        }`}
                      >
                        <SlidersHorizontal className="h-3 w-3 shrink-0" />
                        <span>
                          {isAssigning
                            ? t.padsGroupAssignDoneBtn
                            : t.padsGroupAssignBtn}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onSetBatchPower(targetGroupFixtures, !groupPoweredOn)
                        }
                        disabled={targetGroupFixtures.length === 0}
                        aria-pressed={groupPoweredOn}
                        aria-label={t.padsGroupPowerAria(groupLabel)}
                        className={`flex min-h-[28px] items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap shrink-0 active:scale-[0.97] disabled:opacity-40 ${
                          groupPoweredOn
                            ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30 shadow-[0_0_12px_rgba(16,185,129,0.2)]'
                            : 'border-white/10 bg-[#1A1F29] text-slate-300 hover:border-white/30 hover:text-white'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            groupPoweredOn
                              ? 'bg-emerald-400 shadow-[0_0_6px_#10B981]'
                              : 'bg-slate-600'
                          }`}
                        />
                        <Power className="h-3 w-3 shrink-0" />
                        <span>{groupPoweredOn ? t.padsStateOn : t.padsStateOff}</span>
                      </button>

                      {confirmDeleteGroupId === groupId ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteGroup(groupId)}
                            className="flex min-h-[34px] items-center gap-1 rounded-lg border border-rose-400/70 bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-500 whitespace-nowrap"
                          >
                            <Check className="h-3 w-3 shrink-0" />
                            <span>{isPt ? 'Apagar' : 'Delete'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteGroupId(null)}
                            aria-label={isPt ? 'Cancelar' : 'Cancel'}
                            className="flex h-[34px] w-[30px] items-center justify-center rounded-lg border border-white/10 bg-[#1A1F29] text-slate-300 hover:border-white/25 hover:text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteGroupId(groupId)}
                          title={isPt ? `Eliminar grupo ${groupLabel}` : `Delete group ${groupLabel}`}
                          aria-label={isPt ? `Eliminar grupo ${groupLabel}` : `Delete group ${groupLabel}`}
                          className="flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-md border border-white/10 bg-[#1A1F29] text-slate-400 transition-colors hover:border-rose-500/50 hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Optional Fixture Assignment Selector */}
                  {isAssigning && (
                    <div className="mt-2.5 rounded-lg border border-[#00B4FF]/25 bg-[#06070A] p-2.5">
                      <p className="mb-1.5 text-[11px] text-slate-400">
                        {t.padsGroupAssignHint}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {fixtures.map((fx) => {
                          const belongsHere =
                            (groupOverrides[fx.id] ?? inferPadRigGroup(fx)) ===
                            groupId;
                          return (
                            <button
                              key={fx.id}
                              type="button"
                              onClick={() =>
                                handleToggleFixtureInPadGroup(fx, groupId)
                              }
                              className={`flex min-h-[32px] items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                                belongsHere
                                  ? 'border-[#00B4FF] bg-[#00B4FF]/20 text-white'
                                  : 'border-white/10 bg-[#1A1F29] text-slate-400 hover:border-white/30 hover:text-white'
                              }`}
                            >
                              {belongsHere && (
                                <Check className="h-3 w-3 text-[#7AD8FF] shrink-0" />
                              )}
                              <FixtureThumbnail
                                fixture={fx}
                                color={fixtureColors[fx.id] || '#38BDF8'}
                                active={belongsHere && isFixturePoweredOn(fx)}
                                size="xs"
                              />
                              <span>{fx.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Beams Optical Submenu: Gobos & Prisms windows */}
                  {groupId === 'beams' && (
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setOpticalModalMode((prev) => (prev === 'gobo' ? null : 'gobo'))
                        }
                        aria-pressed={opticalModalMode === 'gobo'}
                        className={`flex min-h-[38px] items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          opticalSummary.goboActive || opticalModalMode === 'gobo'
                            ? 'border-sky-400 bg-sky-500/20 text-white shadow-[0_0_0_1px_rgba(56,189,248,0.25)]'
                            : 'border-white/12 bg-[#1A1F29] text-slate-200 hover:border-[#00B4FF]/50 hover:text-white'
                        }`}
                      >
                        <Aperture
                          className={`h-4 w-4 shrink-0 ${
                            opticalSummary.goboActive ? 'text-sky-300' : 'text-[#00B4FF]'
                          }`}
                        />
                        <span>Gobos</span>
                        {opticalSummary.goboActive ? (
                          <span className="font-mono-tabular rounded bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                            {opticalSummary.goboOverrideCount > 0
                              ? `${opticalSummary.goboOverrideCount}×`
                              : `DMX ${effectiveBeamFx.goboValue ?? 180}`}
                          </span>
                        ) : (
                          opticalSummary.goboFixtureCount > 0 && (
                            <span className="font-mono-tabular text-[10px] text-slate-400">
                              ({opticalSummary.goboFixtureCount})
                            </span>
                          )
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setOpticalModalMode((prev) => (prev === 'prism' ? null : 'prism'))
                        }
                        aria-pressed={opticalModalMode === 'prism'}
                        className={`flex min-h-[38px] items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          opticalSummary.prismActive || opticalModalMode === 'prism'
                            ? 'border-sky-400 bg-sky-500/20 text-white shadow-[0_0_0_1px_rgba(56,189,248,0.25)]'
                            : 'border-white/12 bg-[#1A1F29] text-slate-200 hover:border-[#00B4FF]/50 hover:text-white'
                        }`}
                      >
                        <Hexagon
                          className={`h-4 w-4 shrink-0 ${
                            opticalSummary.prismActive ? 'text-sky-300' : 'text-[#00B4FF]'
                          }`}
                        />
                        <span>{isPt ? 'Prismas' : 'Prisms'}</span>
                        {opticalSummary.prismActive ? (
                          <span className="font-mono-tabular rounded bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                            {opticalSummary.prismOverrideCount > 0
                              ? `${opticalSummary.prismOverrideCount}×`
                              : `DMX ${effectiveBeamFx.prismValue ?? 200}`}
                          </span>
                        ) : (
                          opticalSummary.prismFixtureCount > 0 && (
                            <span className="font-mono-tabular text-[10px] text-slate-400">
                              ({opticalSummary.prismFixtureCount})
                            </span>
                          )
                        )}
                      </button>
                    </div>
                  )}

                  {/* Dimmer Fader + Color Controls */}
                  {groupFixtures.length === 0 ? (
                    <div className="mt-3 rounded-lg border border-dashed border-white/10 bg-[#0A0B0E] px-3 py-4 text-center text-xs text-slate-400">
                      {t.padsGroupEmptyHint}
                    </div>
                  ) : (
                    <>
                      {/* Dimmer Intensity Fader */}
                      <div className="mt-2 rounded-lg border border-white/[0.08] bg-[#0A0B0E] px-2.5 py-1.5">
                        <div className="mb-1 flex items-center justify-between gap-2 text-[10px] leading-none">
                          <span className="flex items-center gap-1.5 font-medium text-slate-300">
                            <Sun className="h-3.5 w-3.5 text-[#00B4FF] shrink-0" />
                            <span>
                              {t.padsGroupDimmerLabel} · {groupLabel}
                            </span>
                          </span>
                          <span
                            className={`console-readout min-w-[2.9rem] shrink-0 text-right font-semibold ${
                              groupDimmerVal === 0
                                ? 'text-rose-300'
                                : 'text-[#00B4FF]'
                            }`}
                          >
                            {groupDimmerVal}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={groupDimmerVal}
                          onChange={(e) =>
                            onChangeBatchFixtureDimmer(
                              targetGroupFixtures,
                              Number(e.target.value),
                            )
                          }
                          aria-label={t.padsGroupDimmerAria(groupLabel)}
                          className="console-slider block w-full cursor-pointer touch-none"
                          style={{
                            background: `linear-gradient(to right, ${
                              groupPoweredOn ? groupDisplayColor : '#00B4FF'
                            } 0%, ${
                              groupPoweredOn ? groupDisplayColor : '#00B4FF'
                            } ${groupDimmerVal}%, #1A1F29 ${groupDimmerVal}%, #1A1F29 100%)`,
                          }}
                        />
                      </div>

                      {/* Live Output Indicator Bar */}
                      <div
                        aria-hidden="true"
                        className="mt-2.5 h-1.5 w-full rounded-full transition-colors"
                        style={{
                          backgroundColor: groupDisplayColor,
                          opacity: groupPoweredOn ? 0.95 : 0.4,
                          boxShadow: groupPoweredOn
                            ? `0 0 10px ${groupDisplayColor}66`
                            : undefined,
                        }}
                      />

                      {/* Palette Header (1,2,3... Fixture Selector + UV + Auto FX) */}
                      <div className="mt-2 mb-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                        <div className="flex min-w-0 flex-wrap items-center gap-1">
                          {groupFixtures.map((fx, fxIdx) => {
                            const isPicked = selectedFixtureIds.includes(fx.id);
                            const fxOn = isFixturePoweredOn(fx);
                            return (
                              <button
                                key={fx.id}
                                type="button"
                                title={fx.name}
                                aria-pressed={isPicked}
                                aria-label={
                                  isPt
                                    ? `Selecionar ${fxIdx + 1} (${fx.name})`
                                    : `Select ${fxIdx + 1} (${fx.name})`
                                }
                                onClick={() =>
                                  setGroupTargetIds((prev) => {
                                    const current = (prev[groupId] ?? []).filter((id) =>
                                      groupFixtures.some((item) => item.id === id),
                                    );
                                    const next = current.includes(fx.id)
                                      ? current.filter((id) => id !== fx.id)
                                      : [...current, fx.id];
                                    return {...prev, [groupId]: next};
                                  })
                                }
                                className={`font-mono-tabular flex h-[22px] min-w-[22px] shrink-0 items-center justify-center rounded border px-1 text-[10px] font-bold leading-none transition-colors active:scale-95 ${
                                  isPicked
                                    ? 'border-[#00B4FF] bg-[#00B4FF]/25 text-white ring-1 ring-[#00B4FF]/60'
                                    : fxOn
                                      ? 'border-white/15 bg-[#0A0B0E] text-slate-300 hover:border-white/45 hover:text-white'
                                      : 'border-white/10 bg-[#0A0B0E]/60 text-slate-500 hover:border-white/30 hover:text-slate-300'
                                }`}
                              >
                                {fxIdx + 1}
                              </button>
                            );
                          })}
                          {hasIndividualSelection && (
                            <span className="font-mono-tabular ml-0.5 text-[10px] font-medium text-[#7AD8FF]">
                              #{selectedNumbersLabel}
                            </span>
                          )}
                        </div>

                        {!groupAllFoggers && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                if (padMode !== 'toggle') return;
                                if (groupSharedPureUv) {
                                  onTurnOffColorPadTargets(colorTargetFixtures);
                                } else {
                                  onApplyBatchUv(colorTargetFixtures, null);
                                }
                              }}
                              onPointerDown={(e) =>
                                handleUvFlashPointerDown(e, colorTargetFixtures, null)
                              }
                              onKeyDown={(e) =>
                                handleUvFlashKeyDown(
                                  e,
                                  `grp:${groupId}:uv:pure`,
                                  colorTargetFixtures,
                                  null,
                                )
                              }
                              onKeyUp={(e) =>
                                handleFlashKeyUp(e, `grp:${groupId}:uv:pure`)
                              }
                              onContextMenu={(e) => {
                                if (padMode === 'flash') e.preventDefault();
                              }}
                              className={`flex min-h-[24px] items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-all whitespace-nowrap shrink-0 ${
                                groupSharedPureUv
                                  ? 'border-violet-300 bg-[#6C16F5] text-white ring-1 ring-violet-300'
                                  : 'border-violet-500/45 bg-violet-950/50 text-violet-200 hover:border-violet-400 hover:bg-violet-900/60'
                              }`}
                            >
                              <Sparkles className="h-2.5 w-2.5 shrink-0" />
                              <span>UV</span>
                            </button>

                            {groupAnyFixedColor && (
                              <button
                                type="button"
                                onClick={() =>
                                  onApplyBatchColor(colorTargetFixtures, null)
                                }
                                className="flex min-h-[24px] items-center gap-1 rounded-md border border-white/10 bg-[#1A1F29] px-2 py-0.5 text-[10px] font-medium text-slate-300 hover:border-[#00B4FF]/45 hover:text-white whitespace-nowrap shrink-0"
                              >
                                <RotateCcw className="h-2.5 w-2.5 text-[#00B4FF] shrink-0" />
                                <span>{t.padsAutoFxBtn}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {groupAllFoggers ? (
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onSetBatchPower(targetGroupFixtures, !groupPoweredOn)
                            }
                            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                              groupPoweredOn
                                ? 'border-[#00B4FF] bg-[#00B4FF]/20 text-white shadow-[0_0_16px_rgba(0,180,255,0.22)]'
                                : 'border-white/10 bg-[#1A1F29] text-slate-300 hover:text-white'
                            }`}
                          >
                            <Power className="h-4 w-4 shrink-0" />
                            <span>
                              {groupPoweredOn ? t.padsSmokeActiveLabel : t.padsSmokeIdleLabel}
                            </span>
                          </button>
                          <button
                            type="button"
                            onPointerDown={() =>
                              targetGroupFixtures.forEach((fx) =>
                                onSetFixtureFlash(fx.id, true),
                              )
                            }
                            onPointerUp={() =>
                              targetGroupFixtures.forEach((fx) =>
                                onSetFixtureFlash(fx.id, false),
                              )
                            }
                            onPointerLeave={() =>
                              targetGroupFixtures.forEach((fx) =>
                                onSetFixtureFlash(fx.id, false),
                              )
                            }
                            onPointerCancel={() =>
                              targetGroupFixtures.forEach((fx) =>
                                onSetFixtureFlash(fx.id, false),
                              )
                            }
                            className={`flex min-h-[44px] select-none items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                              anyFoggerFlashing
                                ? 'border-amber-400 bg-amber-500 text-slate-950 shadow-[0_0_18px_rgba(245,158,11,0.45)]'
                                : 'border-white/10 bg-[#1A1F29] text-slate-200 hover:border-amber-500/50'
                            }`}
                          >
                            <Flame className="h-4 w-4 shrink-0" />
                            <span>{t.padsSmokeHoldBtn}</span>
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-7 gap-1.5">
                          {padPalette.map((swatch) => {
                            const colorLabel = getSwatchDisplayName(swatch);
                            const isSelected =
                              groupSharedColor === swatch.hex.toUpperCase();
                            const checkDark = isLightSwatch(swatch.hex);
                            const grpKeyTag = `grp:${groupId}:${swatch.id}:${swatch.hex}`;

                            return (
                              <button
                                key={swatch.id}
                                type="button"
                                onClick={() => {
                                  if (padMode !== 'toggle') return;
                                  if (isSelected) {
                                    onTurnOffColorPadTargets(colorTargetFixtures);
                                  } else {
                                    onApplyBatchColor(colorTargetFixtures, swatch.hex);
                                  }
                                }}
                                onPointerDown={(e) =>
                                  handleFlashPointerDown(
                                    e,
                                    colorTargetFixtures,
                                    swatch.hex,
                                  )
                                }
                                onKeyDown={(e) =>
                                  handleFlashKeyDown(
                                    e,
                                    grpKeyTag,
                                    colorTargetFixtures,
                                    swatch.hex,
                                  )
                                }
                                onKeyUp={(e) => handleFlashKeyUp(e, grpKeyTag)}
                                onContextMenu={(e) => {
                                  if (padMode === 'flash') e.preventDefault();
                                }}
                                title={colorLabel}
                                aria-label={t.padsSelectColorAria(
                                  colorLabel,
                                  groupLabel,
                                )}
                                className={`flex aspect-square w-full select-none items-center justify-center rounded-lg border shadow-[inset_0_1px_0_rgba(255,255,255,0.26),inset_0_-3px_0_rgba(0,0,0,0.32)] transition-all hover:scale-[1.04] active:scale-95 ${
                                  isSelected
                                    ? 'border-white ring-2 ring-white ring-offset-1 ring-offset-[#12151C]'
                                    : 'border-white/20 opacity-92 hover:opacity-100 hover:border-white/70'
                                }`}
                                style={{
                                  backgroundColor: swatch.hex,
                                  boxShadow: isSelected
                                    ? `0 0 14px ${swatch.hex}77, inset 0 1px 0 rgba(255,255,255,0.38)`
                                    : undefined,
                                }}
                              >
                                {isSelected && (
                                  <Check
                                    className={`h-4 w-4 stroke-[2.75] ${
                                      checkDark ? 'text-slate-950' : 'text-white'
                                    }`}
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Connected Fixtures Pad Grid (collapsible submenu) */}
      <section className="space-y-2">
        <button
          type="button"
          onClick={() => setIsFixturesSectionOpen((prev) => !prev)}
          aria-expanded={isFixturesSectionOpen}
          className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#12151C] px-3.5 py-2.5 text-left transition-colors hover:border-white/25 hover:bg-[#171C26]"
        >
          <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-white">
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[#00B4FF]" />
            <span className="truncate">
              {isPt ? 'Equipamentos Individuais' : 'Individual Fixtures'}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            <span className="font-mono-tabular text-[11px] font-medium text-[#00B4FF]">
              {t.padsConnectedCount(poweredOnCount, visibleFixtures.length)}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-slate-400 transition-transform ${
                isFixturesSectionOpen ? 'rotate-180 text-[#00B4FF]' : ''
              }`}
            />
          </span>
        </button>

        {isFixturesSectionOpen &&
          (visibleFixtures.length === 0 ? (
            <div className="rounded-xl border border-white/[0.08] bg-[#12151C] py-12 text-center">
              <p className="text-sm text-slate-300">{t.padsEmptyGroup}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleFixtures.map((f) => {
            const poweredOn = isFixturePoweredOn(f);
            const liveOut = liveOutputMap.get(f.id);
            const liveHex = liveOut
              ? rgbToHex(liveOut.r, liveOut.g, liveOut.b)
              : '#38BDF8';
            const fixedHex = fixtureColors[f.id]?.toUpperCase() || null;
            const isUvActive = Boolean(fixtureUvs[f.id]);
            const displayColor = !poweredOn
              ? '#1E293B'
              : fixedHex ?? (isUvActive ? '#6C16F5' : liveHex);
            const effectiveDimPct = poweredOn
              ? Math.round((liveOut?.dimmer ?? 1) * 100)
              : 0;
            const dimmerVal = Math.max(
              0,
              Math.min(100, Math.round(fixtureDimmers[f.id] ?? 100)),
            );
            const sliderFillColor =
              poweredOn && f.type !== 'fogger' ? displayColor : '#38BDF8';

            return (
              <article
                key={f.id}
                className={`flex flex-col justify-between rounded-xl border p-3 transition-colors ${
                  poweredOn
                    ? isUvActive
                      ? 'border-violet-500/45 bg-[#141225]'
                      : 'border-white/15 bg-[#12151C]'
                    : 'border-white/[0.08] bg-[#0D0F14] opacity-85'
                }`}
              >
                <div>
                  {/* Top Row: Fixture Identity (left) + Power & Horizontal Intensity Fader in Top-Right Corner */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <FixtureThumbnail
                        fixture={f}
                        color={displayColor}
                        active={poweredOn}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <h2 className="truncate text-xs font-semibold text-white">
                          {f.name}
                        </h2>
                        <div className="truncate text-[10px] text-slate-400 font-mono-tabular">
                          CH {String(f.dmxStart).padStart(3, '0')} · {f.channelCount}ch ·{' '}
                          {effectiveDimPct}%
                        </div>
                      </div>
                    </div>

                    {/* Top-Right Corner: ON/OFF Power Button + Horizontal Intensity Fader */}
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleFixturePower(f)}
                        aria-label={t.padsTogglePowerAria(f.name)}
                        className={`flex min-h-[26px] items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap shrink-0 active:scale-[0.97] ${
                          poweredOn
                            ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30 shadow-[0_0_10px_rgba(16,185,129,0.2)]'
                            : 'border-white/10 bg-[#1A1F29] text-slate-400 hover:border-white/30 hover:text-white'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            poweredOn
                              ? 'bg-emerald-400 shadow-[0_0_5px_#10B981]'
                              : 'bg-slate-600'
                          }`}
                        />
                        <Power className="h-2.5 w-2.5 shrink-0" />
                        <span>{poweredOn ? t.padsStateOn : t.padsStateOff}</span>
                      </button>

                      <div className="min-w-[112px] rounded-md border border-white/[0.08] bg-[#0A0B0E] px-1.5 py-1 sm:min-w-[120px]">
                        <div className="mb-0.5 flex items-center justify-between gap-1 text-[9px] leading-none">
                          <span className="flex items-center gap-1 font-medium text-slate-300 whitespace-nowrap">
                            <Sun className="h-2.5 w-2.5 text-[#00B4FF] shrink-0" />
                            <span>{t.padsIntensityLabel}</span>
                          </span>
                          <span
                            className={`console-readout-compact shrink-0 font-semibold ${
                              dimmerVal === 0 ? 'text-rose-300' : 'text-[#00B4FF]'
                            }`}
                          >
                            {dimmerVal}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={dimmerVal}
                          onChange={(e) =>
                            onChangeFixtureDimmer(f.id, Number(e.target.value))
                          }
                          aria-label={t.padsIntensityAria(f.name)}
                          className="console-slider block w-full cursor-pointer touch-none"
                          style={{
                            background: `linear-gradient(to right, ${sliderFillColor} 0%, ${sliderFillColor} ${dimmerVal}%, #1A1F29 ${dimmerVal}%, #1A1F29 100%)`,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Live Color Output Indicator Bar */}
                  <div
                    aria-hidden="true"
                    className="mt-2 h-1 w-full rounded-full transition-colors"
                    style={{
                      backgroundColor: poweredOn ? displayColor : '#1A1F29',
                      opacity: poweredOn ? 0.95 : 0.45,
                      boxShadow: poweredOn ? `0 0 10px ${displayColor}66` : undefined,
                    }}
                  />

                  {/* Color Pads + Dedicated UV Palette (or Smoke Burst Pads for foggers) */}
                  {f.type === 'fogger' ? (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleFixturePower(f)}
                        className={`flex min-h-[48px] items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                          poweredOn
                            ? 'border-[#00B4FF] bg-[#00B4FF]/20 text-white shadow-[0_0_16px_rgba(0,180,255,0.22)]'
                            : 'border-white/10 bg-[#1A1F29] text-slate-300 hover:text-white'
                        }`}
                      >
                        <Power className="h-4 w-4 shrink-0" />
                        <span>
                          {poweredOn ? t.padsSmokeActiveLabel : t.padsSmokeIdleLabel}
                        </span>
                      </button>
                      <button
                        type="button"
                        onPointerDown={() => onSetFixtureFlash(f.id, true)}
                        onPointerUp={() => onSetFixtureFlash(f.id, false)}
                        onPointerLeave={() => onSetFixtureFlash(f.id, false)}
                        onPointerCancel={() => onSetFixtureFlash(f.id, false)}
                        className={`flex min-h-[48px] select-none items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                          fixtureFlashes[f.id]
                            ? 'border-amber-400 bg-amber-500 text-slate-950 shadow-[0_0_18px_rgba(245,158,11,0.45)]'
                            : 'border-white/10 bg-[#1A1F29] text-slate-200 hover:border-amber-500/50'
                        }`}
                      >
                        <Flame className="h-4 w-4 shrink-0" />
                        <span>{t.padsSmokeHoldBtn}</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="mt-2.5 grid grid-cols-7 gap-1.5">
                        {padPalette.map((swatch) => {
                          const colorLabel = getSwatchDisplayName(swatch);
                          const isPadActive =
                            poweredOn &&
                            !isUvActive &&
                            fixedHex === swatch.hex.toUpperCase();
                          const checkDark = isLightSwatch(swatch.hex);
                          const fxKeyTag = `fx:${f.id}:${swatch.id}:${swatch.hex}`;

                          return (
                            <button
                              key={swatch.id}
                              type="button"
                              onClick={() => {
                                if (padMode !== 'toggle') return;
                                onToggleFixtureColorPad(f, swatch.hex);
                              }}
                              onPointerDown={(e) =>
                                handleFlashPointerDown(e, [f], swatch.hex)
                              }
                              onKeyDown={(e) =>
                                handleFlashKeyDown(e, fxKeyTag, [f], swatch.hex)
                              }
                              onKeyUp={(e) => handleFlashKeyUp(e, fxKeyTag)}
                              onContextMenu={(e) => {
                                if (padMode === 'flash') e.preventDefault();
                              }}
                              title={colorLabel}
                              aria-label={t.padsSelectColorAria(colorLabel, f.name)}
                              className={`flex aspect-square w-full select-none items-center justify-center rounded-lg border shadow-[inset_0_1px_0_rgba(255,255,255,0.26),inset_0_-3px_0_rgba(0,0,0,0.32)] transition-all hover:scale-[1.04] active:scale-95 ${
                                isPadActive
                                  ? 'border-white ring-2 ring-white ring-offset-1 ring-offset-[#12151C]'
                                  : 'border-white/20 opacity-88 hover:opacity-100 hover:border-white/70'
                              }`}
                              style={{
                                backgroundColor: swatch.hex,
                                opacity: !poweredOn && !isPadActive ? 0.45 : undefined,
                                boxShadow: isPadActive
                                  ? `0 0 14px ${swatch.hex}77, inset 0 1px 0 rgba(255,255,255,0.38)`
                                  : undefined,
                              }}
                            >
                              {isPadActive && (
                                <Check
                                  className={`h-3.5 w-3.5 stroke-[2.75] ${
                                    checkDark ? 'text-slate-950' : 'text-white'
                                  }`}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Dedicated Per-Fixture UV Blacklight Palette */}
                      <div className="mt-2 rounded-lg border border-violet-500/25 bg-[#06070A] p-1.5">
                        <div className="mb-1 flex items-center justify-between text-[9px] font-semibold uppercase tracking-wider">
                          <span className="flex items-center gap-1 text-violet-300">
                            <Sparkles className="h-3 w-3 shrink-0" />
                            <span>{t.padsUvPaletteLabel}</span>
                          </span>
                          {poweredOn && isUvActive && (
                            <span className="font-mono-tabular text-violet-200">
                              {t.padsUvBadge}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                          {UV_PALETTE.map((uvPad) => {
                            const label = uvLabels[uvPad.id];
                            const isUvPadActive =
                              poweredOn &&
                              isUvActive &&
                              ((uvPad.hex === null && !fixedHex) ||
                                (uvPad.hex !== null &&
                                  fixedHex === uvPad.hex.toUpperCase()));
                            const uvKeyTag = `uv:${f.id}:${uvPad.id}`;

                            return (
                              <button
                                key={uvPad.id}
                                type="button"
                                onClick={() => {
                                  if (padMode !== 'toggle') return;
                                  onToggleFixtureUvPad(f, uvPad.hex);
                                }}
                                onPointerDown={(e) =>
                                  handleUvFlashPointerDown(e, [f], uvPad.hex)
                                }
                                onKeyDown={(e) =>
                                  handleUvFlashKeyDown(e, uvKeyTag, [f], uvPad.hex)
                                }
                                onKeyUp={(e) => handleFlashKeyUp(e, uvKeyTag)}
                                onContextMenu={(e) => {
                                  if (padMode === 'flash') e.preventDefault();
                                }}
                                title={label}
                                aria-label={t.padsUvSelectAria(label, f.name)}
                                className={`flex min-h-[32px] min-w-0 select-none items-center justify-center gap-1 rounded-md border px-1.5 text-[10px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),inset_0_-2px_0_rgba(0,0,0,0.3)] transition-all active:scale-95 whitespace-nowrap ${
                                  isUvPadActive
                                    ? 'border-violet-200 ring-2 ring-violet-300 ring-offset-1 ring-offset-[#06070A]'
                                    : 'border-violet-400/30 opacity-85 hover:opacity-100 hover:border-violet-300/70'
                                }`}
                                style={{
                                  backgroundColor: uvPad.swatchColor,
                                  opacity:
                                    !poweredOn && !isUvPadActive ? 0.45 : undefined,
                                }}
                              >
                                {isUvPadActive && (
                                  <Check className="h-3 w-3 shrink-0 stroke-[2.75]" />
                                )}
                                <span className="truncate">{label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Footer Status & Custom Color / Clear Row */}
                {f.type !== 'fogger' && (
                  <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/[0.08] pt-2 text-[10px]">
                    <span className="truncate font-mono-tabular text-slate-400">
                      {!poweredOn
                        ? t.padsStateOff
                        : isUvActive && !fixedHex
                          ? t.padsUvPureLabel
                          : isUvActive && fixedHex
                            ? `UV + ${fixedHex}`
                            : fixedHex
                              ? t.padsFixedColorLabel(fixedHex)
                              : t.padsAutoFxLabel}
                    </span>

                    <div className="flex items-center gap-1 shrink-0">
                      <label
                        title={t.padsCustomColorAria(f.name)}
                        className="inline-flex min-h-[26px] cursor-pointer items-center gap-1 rounded border border-white/10 bg-[#1A1F29] px-2 text-[10px] font-medium text-slate-300 hover:border-[#00B4FF]/45 hover:text-white"
                      >
                        <Palette className="h-3 w-3 text-[#00B4FF]" />
                        <input
                          type="color"
                          value={fixedHex || (isUvActive ? '#6C16F5' : liveHex)}
                          onChange={(e) =>
                            onApplyBatchColor([f], e.target.value.toUpperCase())
                          }
                          aria-label={t.padsCustomColorAria(f.name)}
                          className="sr-only"
                        />
                      </label>

                      {(fixedHex || isUvActive) && (
                        <button
                          type="button"
                          onClick={() => onClearFixtureColor(f.id)}
                          className="min-h-[26px] rounded border border-white/10 bg-[#1A1F29] px-2 text-[10px] font-medium text-slate-300 hover:border-white/30 hover:text-white whitespace-nowrap shrink-0"
                        >
                          {t.padsClearColorBtn}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
            </div>
          ))}
      </section>

      {opticalModalMode &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={opticalCardRef}
            role="dialog"
            aria-modal="false"
            aria-label={
              opticalModalMode === 'gobo'
                ? isPt
                  ? 'Janela de Gobos dos Robots'
                  : 'Moving Heads Gobos Window'
                : isPt
                  ? 'Janela de Prismas dos Robots'
                  : 'Moving Heads Prisms Window'
            }
            onPointerDown={handleOpticalPointerDown}
            onPointerMove={handleOpticalPointerMove}
            onPointerUp={endOpticalDrag}
            onPointerCancel={endOpticalDrag}
            style={{
              transform: `translate3d(${resolvedOpticalPos.x}px, ${resolvedOpticalPos.y}px, 0)`,
            }}
            className={`console-panel fixed left-0 top-0 z-50 max-h-[calc(100vh-16px)] w-[min(94vw,672px)] overflow-y-auto rounded-xl border bg-[#0B101B]/95 p-4 backdrop-blur-md transition-[border-color,box-shadow] ${
              isDraggingOptical
                ? 'cursor-grabbing select-none border-sky-300/80 shadow-[0_24px_70px_rgba(0,0,0,0.9),0_0_0_1px_rgba(56,189,248,0.25)]'
                : 'cursor-grab border-sky-400/40 shadow-[0_20px_60px_rgba(0,0,0,0.82)]'
            }`}
          >
            {/* Quick switcher between Gobos & Prismas windows */}
            <div className="mb-3 flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#101624] p-1">
              <button
                type="button"
                onClick={() => setOpticalModalMode('gobo')}
                className={`flex min-h-[34px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border px-3 text-xs font-semibold transition-colors ${
                  opticalModalMode === 'gobo'
                    ? 'border-sky-400 bg-sky-500/20 text-white'
                    : 'border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <Aperture className="h-3.5 w-3.5 shrink-0" />
                <span>Gobos</span>
              </button>
              <button
                type="button"
                onClick={() => setOpticalModalMode('prism')}
                className={`flex min-h-[34px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border px-3 text-xs font-semibold transition-colors ${
                  opticalModalMode === 'prism'
                    ? 'border-sky-400 bg-sky-500/20 text-white'
                    : 'border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <Hexagon className="h-3.5 w-3.5 shrink-0" />
                <span>{isPt ? 'Prismas' : 'Prisms'}</span>
              </button>
            </div>

            <OpticalWheelPicker
              mode={opticalModalMode}
              fixtures={fixtures}
              beamFx={effectiveBeamFx}
              onChangeBeamFx={(next) => {
                onChangeBeamFx?.(next);
              }}
              rawDmxOverrides={rawDmxOverrides}
              onSetRawDmxOverride={onSetRawDmxOverride}
              onClose={() => setOpticalModalMode(null)}
              onResetPosition={handleResetOpticalPos}
              isDragging={isDraggingOptical}
              showDragGrip
            />
          </div>,
          document.body,
        )}
    </div>
  );
}
