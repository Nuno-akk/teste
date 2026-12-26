import {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Copy,
  FlipHorizontal,
  Maximize2,
  Minimize2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {isClubFourLaserFixture} from '../engine/dmxEngine';
import {
  findClosestGoboSlot,
  findClosestPrismSlot,
  type FixtureGoboSlot,
  type FixturePrismSlot,
  resolveFixtureOpticalProfile,
} from '../engine/goboPrismProfiles';
import {useLanguage} from '../i18n/LanguageContext';
import {Fixture, FixtureComputedOutput} from '../types/dmx';
import {
  loadStageProps,
  type PlacedStageProp,
  saveStageProps,
  STAGE_PROP_MAP,
  type StageBandPreset,
  type StagePropKind,
} from '../types/stageProps';
import {
  drawGoboProjection,
  drawPrismFloorRing,
  getPrismRayLayout,
} from '../utils/canvasOptics';
import {getConsoleSliderStyle} from '../utils/faderColor';
import {
  computePhotorealAmbient,
  drawPhotorealHazeOverlay,
  drawPhotorealStageEnvironment,
  drawPhotorealTrussClampAndGlow,
  drawPhotorealVolumetricBeam,
  type PhotorealAmbient,
} from '../utils/realisticStageRenderer';
import {drawRealisticStageEnvironment, drawStageProp} from '../utils/stagePropRenderer';
import {GoboPatternGlyph, PrismPatternGlyph} from './OpticalPatternGlyph';
import {StagePropMenu} from './StagePropMenu';

export type StageVisualizerSize = 'minimized' | 'compact' | 'expanded';
export type StageVisualStyle = 'classic' | 'realistic';

export const STAGE_VISUAL_STYLE_KEY = 'lightviana_stage_visual_style_v1';
export const STAGE_SYNC_EVENT = 'lightviana-stage-sync';

export function loadStageVisualStyle(): StageVisualStyle {
  if (typeof window === 'undefined') return 'realistic';
  try {
    const saved = window.localStorage.getItem(STAGE_VISUAL_STYLE_KEY);
    return saved === 'classic' || saved === 'realistic' ? saved : 'realistic';
  } catch {
    return 'realistic';
  }
}

function isCls4BarFixture(fixture: Fixture): boolean {
  return /cls[\s_-]*4|kls/i.test(`${fixture.name} ${fixture.model}`);
}

function isWashWallBarFixture(fixture: Fixture): boolean {
  if (fixture.type === 'pixel_bar') return true;
  if (isCls4BarFixture(fixture)) return false;
  return /wash[\s_-]*wall|wall[\s_-]*wash/i.test(
    `${fixture.name} ${fixture.model}`,
  );
}

interface StageVisualizerProps {
  fixtures: Fixture[];
  outputsRef: React.MutableRefObject<FixtureComputedOutput[]>;
  selectedFixtureId: string | null;
  onSelectFixture: (id: string | null) => void;
  onUpdateFixturePosition?: (
    fixtureId: string,
    xPos: number,
    yPos: number,
    commit?: boolean,
  ) => void;
  blackout: boolean;
  freeze: boolean;
  smokeActive: boolean;
  bpm: number;
  beatProgressRef: React.MutableRefObject<number>;
  audioEnergyRef: React.MutableRefObject<number>;
  onJumpToLiveEdit: (fixtureId: string) => void;
  heightClass?: string;
  expandedHeightClass?: string;
  defaultSize?: StageVisualizerSize;
  viewSize?: StageVisualizerSize;
  onChangeViewSize?: (size: StageVisualizerSize) => void;
  resizable?: boolean;
  heightPx?: number;
  defaultHeightPx?: number;
  minHeightPx?: number;
  maxHeightPx?: number;
  onChangeHeightPx?: (px: number) => void;
  onClose?: () => void;
  className?: string;
}

interface HazeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
}

export function StageVisualizer({
  fixtures,
  outputsRef,
  selectedFixtureId,
  onSelectFixture,
  onUpdateFixturePosition,
  blackout,
  freeze,
  smokeActive,
  bpm,
  beatProgressRef,
  audioEnergyRef,
  onJumpToLiveEdit,
  heightClass = 'h-[64px] sm:h-[74px]',
  expandedHeightClass = 'h-[260px] sm:h-[320px]',
  defaultSize = 'compact',
  viewSize: controlledViewSize,
  onChangeViewSize,
  resizable = true,
  heightPx: controlledHeightPx,
  defaultHeightPx = 220,
  minHeightPx = 60,
  maxHeightPx = 380,
  onChangeHeightPx,
  onClose,
  className = '',
}: StageVisualizerProps) {
  const {language, t} = useLanguage();
  const isPt = language === 'pt-PT';
  const [stageStyle, setStageStyle] = useState<StageVisualStyle>(loadStageVisualStyle);
  const stageStyleRef = useRef<StageVisualStyle>(stageStyle);
  stageStyleRef.current = stageStyle;
  const handleSelectStageStyle = (next: StageVisualStyle) => {
    setStageStyle(next);
    try {
      window.localStorage.setItem(STAGE_VISUAL_STYLE_KEY, next);
      window.dispatchEvent(new Event(STAGE_SYNC_EVENT));
    } catch {
      // Ignore storage quota issues
    }
  };
  useEffect(() => {
    const syncStageFromStorage = () => {
      setStageStyle(loadStageVisualStyle());
      setStageProps(loadStageProps());
    };
    window.addEventListener(STAGE_SYNC_EVENT, syncStageFromStorage);
    window.addEventListener('storage', syncStageFromStorage);
    return () => {
      window.removeEventListener(STAGE_SYNC_EVENT, syncStageFromStorage);
      window.removeEventListener('storage', syncStageFromStorage);
    };
  }, []);
  const [internalViewSize, setInternalViewSize] =
    useState<StageVisualizerSize>(defaultSize);
  const [internalHeightPx, setInternalHeightPx] = useState<number>(defaultHeightPx);
  const viewSize = controlledViewSize ?? internalViewSize;
  const setViewSize = (next: StageVisualizerSize) => {
    if (onChangeViewSize) {
      onChangeViewSize(next);
    } else {
      setInternalViewSize(next);
    }
  };
  const clampHeight = (val: number) =>
    Math.max(minHeightPx, Math.min(maxHeightPx, Math.round(val)));
  const currentHeightPx = clampHeight(controlledHeightPx ?? internalHeightPx);
  const setHeightPx = (next: number) => {
    const clamped = clampHeight(next);
    if (onChangeHeightPx) {
      onChangeHeightPx(clamped);
    } else {
      setInternalHeightPx(clamped);
    }
  };
  const dragResizeRef = useRef<{startY: number; startHeight: number} | null>(null);
  const [isResizing, setIsResizing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const beatMeterFillRef = useRef<HTMLDivElement | null>(null);
  const smokeDensityRef = useRef(0.24);
  const opticalProfiles = useMemo(
    () => fixtures.map(resolveFixtureOpticalProfile),
    [fixtures],
  );
  const opticalProfileById = useMemo(
    () => new Map(opticalProfiles.map((p) => [p.fixtureId, p])),
    [opticalProfiles],
  );
  interface ActiveOpticChip {
    fixtureId: string;
    fixtureName: string;
    goboSlot: FixtureGoboSlot | null;
    goboDmx: number;
    prismSlot: FixturePrismSlot | null;
    prismDmx: number;
    colorHex: string;
  }
  const [activeOptics, setActiveOptics] = useState<ActiveOpticChip[]>([]);
  const lastOpticsSigRef = useRef('');
  const lastOpticsPollRef = useRef(0);

  // Interactive realistic stage props (musicians, instruments, stands)
  const [stageProps, setStageProps] = useState<PlacedStageProp[]>(() =>
    typeof window !== 'undefined' ? loadStageProps() : [],
  );
  const [selectedPropId, setSelectedPropId] = useState<string | null>(null);
  const [showPropMenu, setShowPropMenu] = useState(false);
  const stagePropsRef = useRef<PlacedStageProp[]>(stageProps);
  stagePropsRef.current = stageProps;
  const dragPropRef = useRef<{
    id: string;
    pointerId: number;
    offsetX: number;
    offsetY: number;
    moved: boolean;
  } | null>(null);
  const dragFixtureRef = useRef<{
    id: string;
    pointerId: number;
    offsetX: number;
    offsetY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  } | null>(null);
  const [draggingFixtureState, setDraggingFixtureState] = useState<{
    id: string;
    x: number;
    y: number;
    snappedTruss: boolean;
  } | null>(null);
  const draggingFixtureRef = useRef<{
    id: string;
    x: number;
    y: number;
    snappedTruss: boolean;
  } | null>(null);
  draggingFixtureRef.current = draggingFixtureState;
  const suppressClickRef = useRef(false);

  const emitStageSync = () => {
    try {
      window.dispatchEvent(new Event(STAGE_SYNC_EVENT));
    } catch {
      // Ignore event dispatch errors
    }
  };

  const updateStageProps = (updater: (prev: PlacedStageProp[]) => PlacedStageProp[]) => {
    const next = updater(stagePropsRef.current);
    stagePropsRef.current = next;
    saveStageProps(next);
    setStageProps(next);
    emitStageSync();
  };

  const handleAddStageProp = (kind: StagePropKind) => {
    const meta = STAGE_PROP_MAP.get(kind);
    const id = `prop-${kind}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    // Slightly stagger each newly added item around center stage so multiple clicks stay visible
    const count = stagePropsRef.current.length;
    const jitterX = ((count % 5) - 2) * 0.055;
    const jitterY = ((count % 3) - 1) * 0.025;
    const newProp: PlacedStageProp = {
      id,
      kind,
      x: Math.max(0.1, Math.min(0.9, 0.5 + jitterX)),
      y: Math.max(0.76, Math.min(0.94, 0.87 + jitterY)),
      scale: meta?.defaultScale ?? 1,
      flipX: false,
    };
    updateStageProps((prev) => [...prev, newProp]);
    setSelectedPropId(id);
    onSelectFixture(null);
  };

  const handleApplyStagePreset = (preset: StageBandPreset) => {
    const base = Date.now().toString(36);
    const next = preset.props.map((p, i) => ({
      ...p,
      id: `preset-${preset.id}-${base}-${i}`,
    }));
    updateStageProps(() => next);
    setSelectedPropId(null);
  };

  const handleRemoveStageProp = (id: string) => {
    updateStageProps((prev) => prev.filter((p) => p.id !== id));
    setSelectedPropId((curr) => (curr === id ? null : curr));
  };

  const handleClearStageProps = () => {
    updateStageProps(() => []);
    setSelectedPropId(null);
  };

  useEffect(() => {
    if (!selectedPropId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        const next = stagePropsRef.current.filter((p) => p.id !== selectedPropId);
        stagePropsRef.current = next;
        saveStageProps(next);
        setStageProps(next);
        emitStageSync();
        setSelectedPropId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedPropId]);

  const particlesRef = useRef<HazeParticle[]>(
    Array.from({length: 28}, () => ({
      x: Math.random(),
      y: 0.25 + Math.random() * 0.72,
      vx: (Math.random() - 0.5) * 0.0005,
      vy: -0.00015 - Math.random() * 0.00035,
      radius: 0.08 + Math.random() * 0.14,
      alpha: 0.03 + Math.random() * 0.05,
    })),
  );

  useEffect(() => {
    let rafId = 0;

    const updateBeatMeter = () => {
      const fill = beatMeterFillRef.current;
      if (fill) {
        const beatProg = beatProgressRef.current;
        const audioLvl = audioEnergyRef.current;
        const pct = Math.max(0, Math.min(100, (1 - beatProg) * 100));
        fill.style.width = `${pct.toFixed(1)}%`;
        fill.style.backgroundColor = audioLvl > 0.1 ? '#F59E0B' : '#00B4FF';
      }
    };

    const resize = (canvas: HTMLCanvasElement) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(320, Math.floor(rect.width * dpr));
      const targetH = Math.max(64, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    const render = () => {
      updateBeatMeter();

      const canvas = canvasRef.current;
      if (!canvas || viewSize === 'minimized') {
        rafId = requestAnimationFrame(render);
        return;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      resize(canvas);
      const w = canvas.width;
      const h = canvas.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const compactScale = Math.max(0.56, Math.min(1.15, h / (185 * dpr)));
      const outputs = outputsRef.current;

      // Poll active gobos/prisms at ~10Hz to keep the crisp SVG lens strip in sync with 0 frame churn
      const nowMs = performance.now();
      if (nowMs - lastOpticsPollRef.current > 100) {
        lastOpticsPollRef.current = nowMs;
        const nextChips: ActiveOpticChip[] = [];
        let sig = '';
        fixtures.forEach((fixture, idx) => {
          if (fixture.type !== 'moving_head') return;
          const out = outputs[idx];
          const profile = opticalProfileById.get(fixture.id);
          if (!out || !profile) return;
          const goboDmx = Math.round(out.goboDmx ?? 0);
          const prismDmx = Math.round(out.prismDmx ?? (out.prismActive ? 200 : 0));
          const goboSlot =
            profile.hasGobo && goboDmx > 4
              ? findClosestGoboSlot(profile.goboWheel, goboDmx)
              : null;
          const prismSlot =
            profile.hasPrism && prismDmx > 4
              ? findClosestPrismSlot(profile.prismWheel, prismDmx)
              : null;
          const hasActiveGobo = Boolean(goboSlot && goboSlot.shape !== 'open');
          const hasActivePrism = Boolean(prismSlot && prismSlot.shape !== 'off');
          if (!hasActiveGobo && !hasActivePrism) return;
          const colorHex = `rgb(${out.r}, ${out.g}, ${out.b})`;
          sig += `${fixture.id}:${hasActiveGobo ? goboSlot!.id : '-'}:${goboDmx}:${hasActivePrism ? prismSlot!.id : '-'}:${prismDmx}|`;
          nextChips.push({
            fixtureId: fixture.id,
            fixtureName: fixture.name,
            goboSlot: hasActiveGobo ? goboSlot : null,
            goboDmx,
            prismSlot: hasActivePrism ? prismSlot : null,
            prismDmx,
            colorHex,
          });
        });
        if (sig !== lastOpticsSigRef.current) {
          lastOpticsSigRef.current = sig;
          setActiveOptics(nextChips);
        }
      }

      // Smooth smoke density transition
      const targetSmoke = smokeActive ? 0.92 : 0.22;
      smokeDensityRef.current += (targetSmoke - smokeDensityRef.current) * 0.04;
      const haze = smokeDensityRef.current;

      // Compute average live light color for realistic deck reflections & prop rim-lighting
      let ambR = 0;
      let ambG = 0;
      let ambB = 0;
      let ambW = 0;
      let maxDim = 0;
      for (let i = 0; i < fixtures.length; i += 1) {
        const o = outputs[i];
        if (!o || o.dimmer <= 0.02) continue;
        ambR += o.r * o.dimmer;
        ambG += o.g * o.dimmer;
        ambB += o.b * o.dimmer;
        ambW += o.dimmer;
        if (o.dimmer > maxDim) maxDim = o.dimmer;
      }
      const ambientR = ambW > 0.01 ? Math.round(ambR / ambW) : 56;
      const ambientG = ambW > 0.01 ? Math.round(ambG / ambW) : 130;
      const ambientB = ambW > 0.01 ? Math.round(ambB / ambW) : 210;
      const ambientIntensity = blackout ? 0 : Math.min(1, maxDim);

      const isRealisticStyle = stageStyleRef.current === 'realistic';
      let photorealAmbient: PhotorealAmbient | null = null;

      // 1-3. Concert backdrop, glossy floor deck, truss towers, and metallic box truss
      ctx.globalCompositeOperation = 'source-over';
      if (isRealisticStyle) {
        photorealAmbient = computePhotorealAmbient(fixtures, outputs, blackout);
        drawPhotorealStageEnvironment(
          ctx,
          w,
          h,
          dpr,
          photorealAmbient,
          fixtures,
          outputs,
          blackout,
        );
      } else {
        drawRealisticStageEnvironment(
          ctx,
          w,
          h,
          dpr,
          compactScale,
          ambientR,
          ambientG,
          ambientB,
          ambientIntensity,
        );
      }

      // 4. Volumetric Light Beams (Additive Blending with richer core + atmospheric scatter)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const beamOriginOffset = Math.max(1.8 * dpr, 3.6 * dpr * compactScale);
      const parTopHalf = Math.max(3 * dpr, 6 * dpr * compactScale);

      const computeMovingHeadTarget = (
        fixture: Fixture,
        fx: number,
        fy: number,
        panNorm: number,
        tiltNorm: number,
      ) => {
        // Blend smoothly between downward truss aiming and upward floor aiming
        const floorFactor = Math.max(0, Math.min(1, (fixture.yPos - 0.35) / 0.38));
        // Gentle inward bias toward center stage when placed on left/right wings
        const centerPull = Math.min(0.68, Math.abs(fixture.xPos - 0.5) * 1.15);
        const neutralX = fx + (w * 0.5 - fx) * centerPull;
        const targetX = neutralX + panNorm * (w * 0.34);

        const trussTargetY = h * (0.76 + tiltNorm * 0.18);
        const floorTargetY = h * (0.28 + tiltNorm * 0.2);
        const targetY = trussTargetY + (floorTargetY - trussTargetY) * floorFactor;

        return {targetX, targetY};
      };

      const computeStageWashAim = (
        fixture: Fixture,
        fx: number,
        fy: number,
        reach: number,
      ) => {
        const isFloor = fixture.yPos >= 0.62;
        const isSide = fixture.xPos < 0.22 || fixture.xPos > 0.78;
        const aimCenterX = w * 0.5;
        const aimCenterY = isFloor ? h * 0.34 : isSide ? h * 0.64 : h * 0.88;

        // Pull toward center stage more strongly when placed on side towers or floor
        const inwardStrength = isSide ? 0.62 : isFloor ? 0.38 : 0.28;
        const rawTx = fx + (aimCenterX - fx) * inwardStrength;
        const rawTy = isFloor ? Math.min(fy - h * 0.18, aimCenterY) : Math.max(fy + h * 0.18, aimCenterY);

        const vx = rawTx - fx;
        const vy = rawTy - fy;
        const len = Math.max(1, Math.hypot(vx, vy));
        const angle = Math.atan2(vy, vx);
        const endX = fx + (vx / len) * reach;
        const endY = fy + (vy / len) * reach;
        return {endX, endY, angle, len: reach};
      };

      fixtures.forEach((fixture, idx) => {
        const out = outputs[idx];
        if (!out) return;

        const fx = fixture.xPos * w;
        const fy = fixture.yPos * h;
        const dim = out.dimmer;
        if (dim <= 0.01) return;

        const colStr = `${out.r}, ${out.g}, ${out.b}`;
        const whiteBlend = out.w > 0 ? 0.35 : 0;
        const beamAlphaBase = dim * (0.24 + haze * 0.36);

        if (fixture.type === 'moving_head' && isClubFourLaserFixture(fixture)) {
          const {targetX, targetY} = computeMovingHeadTarget(
            fixture,
            fx,
            fy,
            out.panNorm,
            out.tiltNorm,
          );
          const laserColors: Array<[number, number, number]> = [
            [255, 42, 42], // Red 100mW
            [16, 245, 118], // Green 50mW
            [40, 185, 255], // Blue 50mW
            [255, 224, 36], // Yellow Mix 150mW
          ];
          const housingW = Math.max(28 * dpr, 56 * dpr * compactScale);
          const apertureOffsets = [-0.36, -0.12, 0.12, 0.36];
          const fanCount = 5;
          const sizeFactor = Math.max(0.35, Math.min(1.5, out.beamWidth));
          const patSeed = ((out.goboDmx ?? 0) / 255) * Math.PI * 2;
          const rayBaseLen = Math.hypot(targetX - fx, targetY - fy) * 1.15;
          const baseAngle = Math.atan2(targetY - fy, targetX - fx);

          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          for (let a = 0; a < 4; a += 1) {
            const ax = fx + apertureOffsets[a] * housingW;
            const ay = fy + 2 * dpr;
            const [lr, lg, lb] = laserColors[a];
            const apertureSpread = (0.14 + 0.16 * sizeFactor);
            for (let f = 0; f < fanCount; f += 1) {
              const tFan = (f / (fanCount - 1)) - 0.5;
              const wobble = Math.sin(patSeed + a * 1.3 + f * 0.9) * 0.08 * sizeFactor;
              const rAngle = baseAngle + tFan * apertureSpread * 2 + wobble;
              const ex = ax + Math.cos(rAngle) * rayBaseLen;
              const ey = ay + Math.sin(rAngle) * rayBaseLen;
              const grad = ctx.createLinearGradient(ax, ay, ex, ey);
              grad.addColorStop(0, `rgba(${lr}, ${lg}, ${lb}, ${Math.min(1, dim * 0.95)})`);
              grad.addColorStop(0.5, `rgba(${lr}, ${lg}, ${lb}, ${dim * (0.45 + haze * 0.3)})`);
              grad.addColorStop(1, `rgba(${lr}, ${lg}, ${lb}, 0)`);
              ctx.strokeStyle = grad;
              ctx.lineWidth = Math.max(1 * dpr, (1.6 + haze * 1.2) * dpr);
              ctx.beginPath();
              ctx.moveTo(ax, ay);
              ctx.lineTo(ex, ey);
              ctx.stroke();
            }
          }
          ctx.restore();
        } else if (fixture.type === 'moving_head') {
          const {targetX, targetY} = computeMovingHeadTarget(
            fixture,
            fx,
            fy,
            out.panNorm,
            out.tiltNorm,
          );
          const dx = targetX - fx;
          const dy = targetY - fy;
          const dist = Math.max(12 * dpr, Math.hypot(dx, dy));
          const angle = Math.atan2(dy, dx);

          const profile = opticalProfileById.get(fixture.id);
          const goboDmx = out.goboDmx ?? 0;
          const prismDmx = out.prismDmx ?? (out.prismActive ? 200 : 0);
          const goboSlot =
            profile?.hasGobo && goboDmx > 4
              ? findClosestGoboSlot(profile.goboWheel, goboDmx)
              : null;
          const prismSlot =
            profile?.hasPrism && prismDmx > 4
              ? findClosestPrismSlot(profile.prismWheel, prismDmx)
              : null;
          const hasGoboPattern = Boolean(goboSlot && goboSlot.shape !== 'open');
          const hasPrismSplit = Boolean(prismSlot && prismSlot.shape !== 'off');
          const prismAngle = out.prismAngle ?? 0;

          const rayLayout = getPrismRayLayout(
            hasPrismSplit ? prismSlot!.shape : null,
            prismAngle,
          );
          const baseSpread = (11 + out.beamWidth * 24) * (w / 1000);
          const rayAlphaScale =
            rayLayout.length > 6 ? 0.56 : rayLayout.length > 3 ? 0.72 : rayLayout.length > 1 ? 0.85 : 1;

          for (let ray = 0; ray < rayLayout.length; ray += 1) {
            const spec = rayLayout[ray];
            const rAngle = angle + spec.angleOffset;
            const rDist = dist * spec.distFactor;
            const rx = fx + Math.cos(rAngle) * rDist;
            const ry = fy + Math.sin(rAngle) * rDist;
            const spreadHalf = baseSpread * spec.spreadFactor;

            const perpX = -Math.sin(rAngle);
            const perpY = Math.cos(rAngle);

            if (isRealisticStyle) {
              drawPhotorealVolumetricBeam(
                ctx,
                fx,
                fy,
                rx,
                ry,
                beamOriginOffset * 1.15,
                spreadHalf * 1.18,
                out.r,
                out.g,
                out.b,
                dim,
                haze,
                rayAlphaScale,
                hasGoboPattern,
                whiteBlend,
                h,
                idx,
                out.goboAngle,
              );
            } else {
              const beamGrad = ctx.createLinearGradient(fx, fy, rx, ry);
              beamGrad.addColorStop(
                0,
                `rgba(${Math.min(255, out.r + 90)}, ${Math.min(255, out.g + 90)}, ${Math.min(255, out.b + 90)}, ${Math.min(0.92, beamAlphaBase * 1.65 * rayAlphaScale)})`,
              );
              beamGrad.addColorStop(
                0.22,
                `rgba(${Math.min(255, out.r + 35)}, ${Math.min(255, out.g + 35)}, ${Math.min(255, out.b + 35)}, ${Math.min(0.75, beamAlphaBase * 0.92 * rayAlphaScale)})`,
              );
              beamGrad.addColorStop(
                0.68,
                `rgba(${colStr}, ${beamAlphaBase * 0.36 * rayAlphaScale})`,
              );
              beamGrad.addColorStop(1, `rgba(${colStr}, 0)`);

              ctx.fillStyle = beamGrad;
              ctx.beginPath();
              ctx.moveTo(fx + perpX * beamOriginOffset, fy + perpY * beamOriginOffset);
              ctx.lineTo(fx - perpX * beamOriginOffset, fy - perpY * beamOriginOffset);
              ctx.lineTo(rx - perpX * spreadHalf, ry - perpY * spreadHalf);
              ctx.lineTo(rx + perpX * spreadHalf, ry + perpY * spreadHalf);
              ctx.closePath();
              ctx.fill();

              // Hot narrow inner beam core for authentic moving-head beam look
              const coreHalf = spreadHalf * 0.34;
              const coreGrad = ctx.createLinearGradient(fx, fy, rx, ry);
              coreGrad.addColorStop(
                0,
                `rgba(255, 255, 255, ${Math.min(0.55, dim * 0.5 * rayAlphaScale)})`,
              );
              coreGrad.addColorStop(
                0.5,
                `rgba(${Math.min(255, out.r + 80)}, ${Math.min(255, out.g + 80)}, ${Math.min(255, out.b + 80)}, ${dim * 0.16 * rayAlphaScale})`,
              );
              coreGrad.addColorStop(1, 'rgba(255,255,255,0)');
              ctx.fillStyle = coreGrad;
              ctx.beginPath();
              ctx.moveTo(fx + perpX * (beamOriginOffset * 0.5), fy + perpY * (beamOriginOffset * 0.5));
              ctx.lineTo(fx - perpX * (beamOriginOffset * 0.5), fy - perpY * (beamOriginOffset * 0.5));
              ctx.lineTo(rx - perpX * coreHalf, ry - perpY * coreHalf);
              ctx.lineTo(rx + perpX * coreHalf, ry + perpY * coreHalf);
              ctx.closePath();
              ctx.fill();

              // Stage floor hotspot pool
              const spotRadius = spreadHalf * 1.1;
              const spotGrad = ctx.createRadialGradient(rx, ry, 1, rx, ry, spotRadius);
              spotGrad.addColorStop(
                0,
                `rgba(255, 255, 255, ${dim * (0.45 + whiteBlend) * (hasGoboPattern ? 0.55 : 1) * rayAlphaScale})`,
              );
              spotGrad.addColorStop(0.35, `rgba(${colStr}, ${dim * 0.55 * rayAlphaScale})`);
              spotGrad.addColorStop(1, `rgba(${colStr}, 0)`);

              ctx.fillStyle = spotGrad;
              ctx.beginPath();
              ctx.ellipse(rx, ry, spotRadius, spotRadius * 0.36, 0, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Prism facet halo ring & spots projected on stage floor
          if (hasPrismSplit && prismSlot) {
            const prismRingR = Math.max(
              14 * dpr * compactScale,
              baseSpread * (prismSlot.facets >= 16 ? 1.85 : prismSlot.facets >= 8 ? 1.65 : 1.35),
            );
            drawPrismFloorRing(
              ctx,
              prismSlot.shape,
              targetX,
              targetY,
              prismRingR,
              prismAngle,
              out.r,
              out.g,
              out.b,
              dim,
              isRealisticStyle ? 0.27 : 0.36,
            );
          }

          // Actual selected Gobo drawing projected onto the stage floor pool
          if (hasGoboPattern && goboSlot) {
            const goboRadius = hasPrismSplit
              ? Math.max(8 * dpr * compactScale, baseSpread * (isRealisticStyle ? 0.92 : 0.72))
              : Math.max(11 * dpr * compactScale, baseSpread * (isRealisticStyle ? 1.32 : 1.05));
            drawGoboProjection(
              ctx,
              goboSlot.shape,
              targetX,
              targetY,
              goboRadius,
              out.goboAngle,
              out.r,
              out.g,
              out.b,
              isRealisticStyle ? Math.min(1, dim * 1.05) : dim * 0.92,
              dpr,
              isRealisticStyle ? 0.27 : 0.38,
            );
          }
        } else if (fixture.type === 'led_par' && isCls4BarFixture(fixture)) {
          const barW = Math.max(38 * dpr, w * 0.088);
          const offsets = [-0.39, -0.13, 0.13, 0.39];
          const reach = Math.max(h * 0.5, Math.min(w * 0.4, h * 0.72));
          const aim = computeStageWashAim(fixture, fx, fy, reach);
          const perpX = -Math.sin(aim.angle);
          const perpY = Math.cos(aim.angle);
          const coneStartHalf = Math.max(2.4 * dpr, 4.2 * dpr * compactScale);
          const coneEndHalf = w * 0.058;
          offsets.forEach((off, i) => {
            const ox = fx + off * barW;
            const oy = fy;
            // Subtle fan across the 4 PAR 56 cans
            const fanAngle = aim.angle + (i - 1.5) * 0.055;
            const ex = ox + Math.cos(fanAngle) * reach;
            const ey = oy + Math.sin(fanAngle) * reach;
            const px = -Math.sin(fanAngle);
            const py = Math.cos(fanAngle);
            const parGrad = ctx.createLinearGradient(ox, oy, ex, ey);
            parGrad.addColorStop(
              0,
              `rgba(${Math.min(255, out.r + 55)}, ${Math.min(255, out.g + 55)}, ${Math.min(255, out.b + 55)}, ${dim * (0.36 + haze * 0.22)})`,
            );
            parGrad.addColorStop(0.55, `rgba(${colStr}, ${dim * (0.14 + haze * 0.1)})`);
            parGrad.addColorStop(1, `rgba(${colStr}, 0)`);
            ctx.fillStyle = parGrad;
            ctx.beginPath();
            ctx.moveTo(ox + px * coneStartHalf, oy + py * coneStartHalf);
            ctx.lineTo(ox - px * coneStartHalf, oy - py * coneStartHalf);
            ctx.lineTo(ex - px * coneEndHalf, ey - py * coneEndHalf);
            ctx.lineTo(ex + px * coneEndHalf, ey + py * coneEndHalf);
            ctx.closePath();
            ctx.fill();
          });
          // Slight center blend pool
          const blendGrad = ctx.createLinearGradient(fx, fy, aim.endX, aim.endY);
          blendGrad.addColorStop(0, `rgba(${colStr}, ${dim * 0.14})`);
          blendGrad.addColorStop(1, `rgba(${colStr}, 0)`);
          ctx.fillStyle = blendGrad;
          ctx.beginPath();
          ctx.moveTo(fx + perpX * (barW * 0.4), fy + perpY * (barW * 0.4));
          ctx.lineTo(fx - perpX * (barW * 0.4), fy - perpY * (barW * 0.4));
          ctx.lineTo(aim.endX - perpX * (w * 0.13), aim.endY - perpY * (w * 0.13));
          ctx.lineTo(aim.endX + perpX * (w * 0.13), aim.endY + perpY * (w * 0.13));
          ctx.closePath();
          ctx.fill();
        } else if (isWashWallBarFixture(fixture)) {
          const is18x18 = fixture.type !== 'pixel_bar';
          const isSideTower =
            (fixture.xPos < 0.16 || fixture.xPos > 0.84) &&
            fixture.yPos > 0.22 &&
            fixture.yPos < 0.7;
          const reach = isSideTower ? w * 0.36 : is18x18 ? h * 0.62 : h * 0.5;
          const aim = computeStageWashAim(fixture, fx, fy, reach);
          const perpX = -Math.sin(aim.angle);
          const perpY = Math.cos(aim.angle);
          const barHalfStart = Math.max(14 * dpr, w * (is18x18 ? 0.042 : 0.045));
          const barHalfEnd = Math.max(26 * dpr, w * (is18x18 ? 0.115 : 0.11));
          const barGrad = ctx.createLinearGradient(fx, fy, aim.endX, aim.endY);
          barGrad.addColorStop(
            0,
            `rgba(${Math.min(255, out.r + 35)}, ${Math.min(255, out.g + 35)}, ${Math.min(255, out.b + 35)}, ${dim * (0.56 + haze * 0.22)})`,
          );
          barGrad.addColorStop(0.55, `rgba(${colStr}, ${dim * (0.22 + haze * 0.12)})`);
          barGrad.addColorStop(1, `rgba(${colStr}, 0)`);
          ctx.fillStyle = barGrad;
          ctx.beginPath();
          ctx.moveTo(fx + perpX * barHalfStart, fy + perpY * barHalfStart);
          ctx.lineTo(fx - perpX * barHalfStart, fy - perpY * barHalfStart);
          ctx.lineTo(aim.endX - perpX * barHalfEnd, aim.endY - perpY * barHalfEnd);
          ctx.lineTo(aim.endX + perpX * barHalfEnd, aim.endY + perpY * barHalfEnd);
          ctx.closePath();
          ctx.fill();
        } else if (fixture.type === 'led_par') {
          const reach = Math.max(h * 0.54, Math.min(w * 0.42, h * 0.78));
          const aim = computeStageWashAim(fixture, fx, fy, reach);
          if (isRealisticStyle) {
            drawPhotorealVolumetricBeam(
              ctx,
              fx,
              fy,
              aim.endX,
              Math.min(h * 0.9, aim.endY),
              parTopHalf,
              w * 0.125,
              out.r,
              out.g,
              out.b,
              dim * 0.85,
              haze,
              0.9,
              true,
              whiteBlend,
              h,
              idx,
              0,
            );
          } else {
            const perpX = -Math.sin(aim.angle);
            const perpY = Math.cos(aim.angle);
            const washHalf = w * 0.14;
            const parGrad = ctx.createLinearGradient(fx, fy, aim.endX, aim.endY);
            parGrad.addColorStop(0, `rgba(${colStr}, ${dim * (0.44 + haze * 0.25)})`);
            parGrad.addColorStop(0.55, `rgba(${colStr}, ${dim * (0.2 + haze * 0.15)})`);
            parGrad.addColorStop(1, `rgba(${colStr}, 0)`);
            ctx.fillStyle = parGrad;
            ctx.beginPath();
            ctx.moveTo(fx + perpX * parTopHalf, fy + perpY * parTopHalf);
            ctx.lineTo(fx - perpX * parTopHalf, fy - perpY * parTopHalf);
            ctx.lineTo(aim.endX - perpX * washHalf, aim.endY - perpY * washHalf);
            ctx.lineTo(aim.endX + perpX * washHalf, aim.endY + perpY * washHalf);
            ctx.closePath();
            ctx.fill();
          }
        } else if (fixture.type === 'blinder') {
          const blinderRad = Math.min(w * 0.34, h * 0.95);
          const bGrad = ctx.createRadialGradient(fx, fy, 2, fx, fy, blinderRad);
          bGrad.addColorStop(
            0,
            `rgba(${Math.min(255, out.r + 70)}, ${Math.min(255, out.g + 70)}, ${Math.min(255, out.b + 70)}, ${dim * 0.95})`,
          );
          bGrad.addColorStop(0.28, `rgba(${colStr}, ${dim * 0.62})`);
          bGrad.addColorStop(1, `rgba(${colStr}, 0)`);
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.arc(fx, fy, blinderRad, 0, Math.PI * 2);
          ctx.fill();

          // Directional forward blinder wash aimed toward central stage
          const aim = computeStageWashAim(fixture, fx, fy, Math.min(w * 0.4, h * 0.72));
          const perpX = -Math.sin(aim.angle);
          const perpY = Math.cos(aim.angle);
          const coneGrad = ctx.createLinearGradient(fx, fy, aim.endX, aim.endY);
          coneGrad.addColorStop(
            0,
            `rgba(${Math.min(255, out.r + 60)}, ${Math.min(255, out.g + 55)}, ${Math.min(255, out.b + 35)}, ${dim * 0.42})`,
          );
          coneGrad.addColorStop(1, `rgba(${colStr}, 0)`);
          ctx.fillStyle = coneGrad;
          ctx.beginPath();
          ctx.moveTo(fx + perpX * 8 * dpr, fy + perpY * 8 * dpr);
          ctx.lineTo(fx - perpX * 8 * dpr, fy - perpY * 8 * dpr);
          ctx.lineTo(aim.endX - perpX * w * 0.16, aim.endY - perpY * w * 0.16);
          ctx.lineTo(aim.endX + perpX * w * 0.16, aim.endY + perpY * w * 0.16);
          ctx.closePath();
          ctx.fill();
        }
      });

      // 5. Volumetric Haze: real drifting concert smoke photo in Option 2, soft particles in Option 1
      if (isRealisticStyle && photorealAmbient) {
        drawPhotorealHazeOverlay(ctx, w, h, photorealAmbient, haze, blackout);
      } else {
        particlesRef.current.forEach((p) => {
          p.x += p.vx;
          p.y += p.vy * (smokeActive ? 2.1 : 0.9);
          if (p.y < 0.16) p.y = 0.92;
          if (p.x < 0) p.x = 1;
          if (p.x > 1) p.x = 0;

          const px = p.x * w;
          const py = p.y * h;
          const pr = p.radius * Math.min(w, h);
          const hGrad = ctx.createRadialGradient(px, py, 1, px, py, pr);
          const hAlpha = p.alpha * haze * (blackout ? 0.15 : 0.7);
          hGrad.addColorStop(0, `rgba(186, 210, 238, ${hAlpha})`);
          hGrad.addColorStop(1, 'rgba(186, 210, 238, 0)');
          ctx.fillStyle = hGrad;
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      ctx.restore();

      // 5b. Depth-sorted realistic Stage Props (musicians, instruments, stands) with live rim-lighting
      const propsToDraw = [...stagePropsRef.current].sort((a, b) => a.y - b.y);
      const basePropH = Math.max(26 * dpr, Math.min(h * 0.44, 118 * dpr));
      for (const prop of propsToDraw) {
        const px = prop.x * w;
        const py = prop.y * h;
        // Sample closest lit fixture color for realistic backlight rim hue
        let bestR = ambientR;
        let bestG = ambientG;
        let bestB = ambientB;
        let bestWeight = 0;
        for (let i = 0; i < fixtures.length; i += 1) {
          const o = outputs[i];
          if (!o || o.dimmer <= 0.04) continue;
          const distX = Math.abs(fixtures[i].xPos - prop.x);
          const weight = o.dimmer / (0.18 + distX);
          if (weight > bestWeight) {
            bestWeight = weight;
            bestR = o.r;
            bestG = o.g;
            bestB = o.b;
          }
        }
        drawStageProp(
          ctx,
          prop.kind,
          px,
          py,
          basePropH * prop.scale,
          Boolean(prop.flipX),
          prop.id === selectedPropId,
          {r: bestR, g: bestG, b: bestB, intensity: ambientIntensity},
          dpr,
        );
      }

      // 6. Realistic Fixture Hardware Icons on Truss / Floor
      fixtures.forEach((fixture, idx) => {
        const out = outputs[idx];
        const fx = fixture.xPos * w;
        const fy = fixture.yPos * h;
        const isSelected = fixture.id === selectedFixtureId;
        const dim = out?.dimmer ?? 0;

        ctx.save();
        if (fixture.type === 'led_par' && isCls4BarFixture(fixture)) {
          // CLS-4: 4 x PAR 56 cans on horizontal T-bar mounted on a telescopic tripod stand
          const barW = Math.max(38 * dpr, w * 0.088);
          const barH = Math.max(3.5 * dpr, 5.2 * dpr * compactScale);
          const floorY = Math.max(fy + Math.max(24 * dpr, h * 0.18), h * 0.88);
          const clampedFloorY = Math.min(h - 4 * dpr, floorY);
          const poleTopY = fy + barH * 0.5;
          const tripodHubY = Math.max(poleTopY + 8 * dpr, clampedFloorY - Math.max(14 * dpr, h * 0.14));
          const legSpanX = Math.max(11 * dpr, barW * 0.34);

          // Subtle ground shadow under tripod feet
          ctx.fillStyle = 'rgba(0,0,0,0.48)';
          ctx.beginPath();
          ctx.ellipse(fx, clampedFloorY, legSpanX * 1.15, Math.max(2.5 * dpr, h * 0.018), 0, 0, Math.PI * 2);
          ctx.fill();

          // Telescopic vertical tripod pole
          ctx.strokeStyle = isSelected ? '#38BDF8' : '#64748B';
          ctx.lineWidth = Math.max(1.6, 2.4 * dpr * compactScale);
          ctx.beginPath();
          ctx.moveTo(fx, poleTopY);
          ctx.lineTo(fx, clampedFloorY - 2 * dpr);
          ctx.stroke();

          // Tripod height-locking collar
          ctx.fillStyle = '#0F172A';
          ctx.strokeStyle = isSelected ? '#38BDF8' : '#94A3B8';
          ctx.lineWidth = Math.max(0.8, dpr * 0.8);
          const collarY = poleTopY + (tripodHubY - poleTopY) * 0.45;
          ctx.fillRect(fx - 3 * dpr, collarY - 2.5 * dpr, 6 * dpr, 5 * dpr);
          ctx.strokeRect(fx - 3 * dpr, collarY - 2.5 * dpr, 6 * dpr, 5 * dpr);

          // 3 splayed tripod legs resting on the stage floor
          ctx.strokeStyle = isSelected ? '#38BDF8' : '#94A3B8';
          ctx.lineWidth = Math.max(1.4, 2 * dpr * compactScale);
          ctx.beginPath();
          ctx.moveTo(fx, tripodHubY);
          ctx.lineTo(fx - legSpanX, clampedFloorY);
          ctx.moveTo(fx, tripodHubY);
          ctx.lineTo(fx + legSpanX, clampedFloorY);
          ctx.moveTo(fx, tripodHubY);
          ctx.lineTo(fx, clampedFloorY + 1.5 * dpr);
          ctx.stroke();

          // Horizontal T-bar power/DMX crossbeam
          ctx.fillStyle = '#0B111C';
          ctx.strokeStyle = isSelected ? '#38BDF8' : 'rgba(148,163,184,0.58)';
          ctx.lineWidth = isSelected ? 1.8 * dpr : dpr;
          ctx.beginPath();
          ctx.roundRect(fx - barW / 2, fy - barH / 2, barW, barH, 1.8 * dpr);
          ctx.fill();
          ctx.stroke();

          // 4 individual PAR 56 cans angled toward the central stage
          const aim = computeStageWashAim(fixture, fx, fy, h * 0.5);
          const offsets = [-0.39, -0.13, 0.13, 0.39];
          const canLen = Math.max(6.2 * dpr, 10.5 * dpr * compactScale);
          const canW = Math.max(4.6 * dpr, 7.6 * dpr * compactScale);

          offsets.forEach((off, i) => {
            const ox = fx + off * barW;
            const oy = fy;
            const fanAngle = aim.angle + (i - 1.5) * 0.055;

            // Mounting bracket stub
            ctx.strokeStyle = '#64748B';
            ctx.lineWidth = Math.max(1, 1.3 * dpr * compactScale);
            ctx.beginPath();
            ctx.moveTo(ox, fy + barH * 0.35);
            ctx.lineTo(ox, fy + barH * 0.95);
            ctx.stroke();

            // PAR 56 cylindrical can housing
            ctx.save();
            ctx.translate(ox, oy);
            ctx.rotate(fanAngle);
            ctx.fillStyle = '#0F172A';
            ctx.strokeStyle = isSelected ? '#38BDF8' : 'rgba(203,213,225,0.52)';
            ctx.lineWidth = isSelected ? 1.3 * dpr : dpr * 0.85;
            ctx.beginPath();
            ctx.roundRect(-canLen * 0.42, -canW * 0.5, canLen, canW, 1.6 * dpr);
            ctx.fill();
            ctx.stroke();

            // Glowing front PAR 56 lens
            ctx.fillStyle =
              out && dim > 0.02
                ? `rgba(${Math.min(255, out.r + 95)}, ${Math.min(255, out.g + 95)}, ${Math.min(255, out.b + 95)}, ${Math.max(0.45, dim)})`
                : '#1E293B';
            ctx.beginPath();
            ctx.ellipse(canLen * 0.54, 0, canW * 0.24, canW * 0.42, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          });
        } else if (isWashWallBarFixture(fixture)) {
          const is18x18 = fixture.type !== 'pixel_bar';
          const isSideTower =
            (fixture.xPos < 0.16 || fixture.xPos > 0.84) &&
            fixture.yPos > 0.22 &&
            fixture.yPos < 0.7;
          const bw = Math.max(30 * dpr, w * (is18x18 ? 0.082 : 0.092));
          const bh = Math.max(
            is18x18 ? 7.5 * dpr : 6 * dpr,
            (is18x18 ? 11.5 : 10) * dpr * compactScale,
          );
          ctx.save();
          ctx.translate(fx, fy);
          if (isSideTower) ctx.rotate(Math.PI / 2);

          // Side mounting end-brackets
          ctx.fillStyle = '#334155';
          ctx.fillRect(-bw / 2 - 2 * dpr, -bh / 2 + 1 * dpr, 2.2 * dpr, bh - 2 * dpr);
          ctx.fillRect(bw / 2 - 0.2 * dpr, -bh / 2 + 1 * dpr, 2.2 * dpr, bh - 2 * dpr);

          // Extruded aluminum bar body
          ctx.fillStyle = '#0B111C';
          ctx.strokeStyle = isSelected ? '#38BDF8' : 'rgba(148,163,184,0.48)';
          ctx.lineWidth = isSelected ? 1.8 * dpr : dpr;
          ctx.beginPath();
          ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 2 * dpr);
          ctx.fill();
          ctx.stroke();

          if (is18x18) {
            // 18x18W RGBWA+UV Wash Wall Bar: 2 rows x 9 LED diodes = 18 LEDs
            const cols = 9;
            const rows = 2;
            const padX = 2.4 * dpr * compactScale;
            const padY = 1.6 * dpr * compactScale;
            const cellW = (bw - padX * 2) / cols;
            const cellH = (bh - padY * 2) / rows;
            const ledR = Math.max(1 * dpr, Math.min(cellW, cellH) * 0.36);
            for (let r = 0; r < rows; r += 1) {
              for (let c = 0; c < cols; c += 1) {
                const lx = -bw / 2 + padX + (c + 0.5) * cellW;
                const ly = -bh / 2 + padY + (r + 0.5) * cellH;
                ctx.beginPath();
                ctx.arc(lx, ly, ledR, 0, Math.PI * 2);
                ctx.fillStyle =
                  out && dim > 0.02
                    ? `rgba(${Math.min(255, out.r + 75)}, ${Math.min(255, out.g + 75)}, ${Math.min(255, out.b + 75)}, ${Math.max(0.38, dim)})`
                    : '#1E293B';
                ctx.fill();
              }
            }
          } else {
            const cells = 8;
            const pad = 2 * dpr * compactScale;
            const cellW = (bw - pad * 2) / cells;
            for (let c = 0; c < cells; c += 1) {
              const cx = -bw / 2 + pad + c * cellW;
              ctx.fillStyle =
                out && dim > 0.02
                  ? `rgba(${Math.min(255, out.r + 35)}, ${Math.min(255, out.g + 35)}, ${Math.min(255, out.b + 35)}, ${Math.max(0.3, dim)})`
                  : '#1E293B';
              ctx.fillRect(
                cx + 0.6 * dpr,
                -bh / 2 + pad * 0.7,
                Math.max(1, cellW - 1.2 * dpr),
                Math.max(2, bh - pad * 1.4),
              );
            }
          }
          ctx.restore();
        } else if (fixture.type === 'moving_head' && isClubFourLaserFixture(fixture)) {
          const housingW = Math.max(28 * dpr, 56 * dpr * compactScale);
          const housingH = Math.max(7 * dpr, 12 * dpr * compactScale);
          const apertureOffsets = [-0.36, -0.12, 0.12, 0.36];
          const apertureColors = ['#EF4444', '#10B981', '#38BDF8', '#FACC15'];

          ctx.fillStyle = '#0B1220';
          ctx.strokeStyle = isSelected ? '#34D399' : 'rgba(148,163,184,0.6)';
          ctx.lineWidth = isSelected ? 1.8 * dpr : dpr;
          ctx.beginPath();
          ctx.roundRect(fx - housingW * 0.5, fy - housingH * 0.65, housingW, housingH, 2 * dpr);
          ctx.fill();
          ctx.stroke();

          for (let a = 0; a < 4; a += 1) {
            const ax = fx + apertureOffsets[a] * housingW;
            const ay = fy - housingH * 0.15;
            ctx.fillStyle = out && dim > 0.04 ? apertureColors[a] : '#1E293B';
            ctx.beginPath();
            ctx.roundRect(
              ax - housingH * 0.28,
              ay - housingH * 0.2,
              housingH * 0.56,
              housingH * 0.42,
              1 * dpr,
            );
            ctx.fill();
          }
        } else if (fixture.type === 'moving_head') {
          const baseW = Math.max(7 * dpr, 13 * dpr * compactScale);
          const baseH = Math.max(3.5 * dpr, 5.5 * dpr * compactScale);
          const {targetX, targetY} = computeMovingHeadTarget(
            fixture,
            fx,
            fy,
            out?.panNorm ?? 0,
            out?.tiltNorm ?? 0,
          );
          const headAngle = Math.atan2(targetY - fy, targetX - fx);

          // Truss clamp & base block
          ctx.fillStyle = '#0F172A';
          ctx.strokeStyle = isSelected ? '#38BDF8' : 'rgba(148,163,184,0.45)';
          ctx.lineWidth = isSelected ? 1.8 * dpr : dpr;
          ctx.beginPath();
          ctx.roundRect(fx - baseW * 0.5, fy - baseH * 1.2, baseW, baseH, 1.5 * dpr);
          ctx.fill();
          ctx.stroke();

          // Yoke bracket arms
          ctx.strokeStyle = isSelected ? '#38BDF8' : '#64748B';
          ctx.lineWidth = Math.max(1.2, 2 * dpr * compactScale);
          ctx.beginPath();
          ctx.moveTo(fx - baseW * 0.34, fy - baseH * 0.3);
          ctx.lineTo(fx - baseW * 0.34, fy + baseH * 0.9);
          ctx.moveTo(fx + baseW * 0.34, fy - baseH * 0.3);
          ctx.lineTo(fx + baseW * 0.34, fy + baseH * 0.9);
          ctx.stroke();

          // Tilting moving-head barrel pointed along the live beam angle
          ctx.save();
          ctx.translate(fx, fy + baseH * 0.35);
          ctx.rotate(headAngle);
          const barrelL = Math.max(7 * dpr, 13 * dpr * compactScale);
          const barrelW = Math.max(5 * dpr, 8.8 * dpr * compactScale);
          ctx.fillStyle = '#0B1220';
          ctx.strokeStyle = isSelected ? '#38BDF8' : 'rgba(203,213,225,0.48)';
          ctx.lineWidth = isSelected ? 1.6 * dpr : dpr * 0.9;
          ctx.beginPath();
          ctx.roundRect(-barrelL * 0.35, -barrelW * 0.5, barrelL, barrelW, 2 * dpr);
          ctx.fill();
          ctx.stroke();
          // Glowing front lens
          if (out && dim > 0.02) {
            const lensR = barrelW * 0.42;
            ctx.fillStyle = `rgba(${Math.min(255, out.r + 120)}, ${Math.min(255, out.g + 120)}, ${Math.min(255, out.b + 120)}, ${Math.max(0.45, dim)})`;
            ctx.beginPath();
            ctx.ellipse(barrelL * 0.62, 0, lensR * 0.45, lensR, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (fixture.type === 'blinder') {
          const bw = Math.max(10 * dpr, 18 * dpr * compactScale);
          const bh = Math.max(8 * dpr, 13 * dpr * compactScale);
          ctx.fillStyle = '#0B111C';
          ctx.strokeStyle = isSelected ? '#38BDF8' : 'rgba(148,163,184,0.42)';
          ctx.lineWidth = isSelected ? 1.8 * dpr : dpr;
          ctx.beginPath();
          ctx.roundRect(fx - bw / 2, fy - bh / 2, bw, bh, 2 * dpr);
          ctx.fill();
          ctx.stroke();
          // 2x2 DWE warm lamp cells
          for (const [ox, oy] of [
            [-0.24, -0.22],
            [0.24, -0.22],
            [-0.24, 0.22],
            [0.24, 0.22],
          ]) {
            ctx.beginPath();
            ctx.arc(fx + ox * bw, fy + oy * bh, Math.max(1.5, bh * 0.17), 0, Math.PI * 2);
            ctx.fillStyle =
              out && dim > 0.02
                ? `rgba(${Math.min(255, out.r + 90)}, ${Math.min(255, out.g + 75)}, ${Math.min(255, out.b + 40)}, ${Math.max(0.35, dim)})`
                : '#1E293B';
            ctx.fill();
          }
        } else {
          // Ribbed LED PAR Can
          const r = Math.max(3.8 * dpr, 6.8 * dpr * compactScale);
          ctx.fillStyle = '#0B111C';
          ctx.strokeStyle = isSelected ? '#38BDF8' : 'rgba(148,163,184,0.45)';
          ctx.lineWidth = isSelected ? 1.8 * dpr : 1.1 * dpr;
          ctx.beginPath();
          ctx.arc(fx, fy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Yoke bracket hint
          ctx.strokeStyle = 'rgba(148,163,184,0.35)';
          ctx.beginPath();
          ctx.moveTo(fx - r * 1.15, fy - r * 0.15);
          ctx.lineTo(fx + r * 1.15, fy - r * 0.15);
          ctx.stroke();

          if (out && dim > 0.02) {
            ctx.fillStyle = `rgba(${Math.min(255, out.r + 65)}, ${Math.min(255, out.g + 65)}, ${Math.min(255, out.b + 65)}, ${Math.max(0.38, dim)})`;
            ctx.beginPath();
            ctx.arc(fx, fy, r * 0.62, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Crisp lens flare halo on high-output fixtures
        if (out && dim > (isRealisticStyle ? 0.12 : 0.45) && fixture.type !== 'fogger') {
          if (isRealisticStyle) {
            drawPhotorealTrussClampAndGlow(
              ctx,
              fx,
              fy,
              out.r,
              out.g,
              out.b,
              dim,
              dpr,
              compactScale,
            );
          } else {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const flareR = Math.max(8 * dpr, 16 * dpr * compactScale) * dim;
            const fGrad = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, flareR);
            fGrad.addColorStop(0, `rgba(255,255,255,${dim * 0.42})`);
            fGrad.addColorStop(0.35, `rgba(${out.r},${out.g},${out.b},${dim * 0.24})`);
            fGrad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = fGrad;
            ctx.beginPath();
            ctx.arc(fx, fy, flareR, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
        ctx.restore();
      });

      // 7. Live Alignment Guides & Coordinate Badge While Dragging a Fixture
      const activeDragFx = draggingFixtureRef.current;
      if (activeDragFx) {
        const fxObj = fixtures.find((f) => f.id === activeDragFx.id);
        const fxX = activeDragFx.x * w;
        const fxY = activeDragFx.y * h;
        const midX = w * 0.5;
        const trussLineY = h * 0.14;

        ctx.save();
        // Vertical L/R center split guide
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = Math.max(1, dpr);
        ctx.setLineDash([4 * dpr, 4 * dpr]);
        ctx.beginPath();
        ctx.moveTo(midX, 0);
        ctx.lineTo(midX, h);
        ctx.stroke();

        // Horizontal truss snap guide
        if (activeDragFx.snappedTruss) {
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
          ctx.beginPath();
          ctx.moveTo(0, trussLineY);
          ctx.lineTo(w, trussLineY);
          ctx.stroke();
        }
        ctx.setLineDash([]);

        // Coordinate readout pill next to fixture
        const label = `${fxObj?.name ?? 'Fixture'}  X:${Math.round(activeDragFx.x * 100)}% Y:${Math.round(activeDragFx.y * 100)}%${activeDragFx.x >= 0.5 ? ' (R)' : ' (L)'}`;
        ctx.font = `600 ${Math.max(10, Math.round(11 * dpr))}px ui-monospace, SFMono-Regular, monospace`;
        const tw = ctx.measureText(label).width;
        const pillW = tw + 12 * dpr;
        const pillH = 20 * dpr;
        let pillX = fxX - pillW / 2;
        if (pillX < 6 * dpr) pillX = 6 * dpr;
        if (pillX + pillW > w - 6 * dpr) pillX = w - pillW - 6 * dpr;
        const pillY = fxY > h * 0.3 ? fxY - pillH - 12 * dpr : fxY + 14 * dpr;

        ctx.fillStyle = 'rgba(8, 12, 20, 0.92)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
        ctx.lineWidth = dpr;
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, 5 * dpr);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#E0F2FE';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, pillX + 6 * dpr, pillY + pillH / 2 + 0.5 * dpr);
        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [
    fixtures,
    outputsRef,
    selectedFixtureId,
    blackout,
    smokeActive,
    beatProgressRef,
    audioEnergyRef,
    viewSize,
    opticalProfileById,
    selectedPropId,
  ]);

  const hitTestProp = (nx: number, ny: number, rectW: number, rectH: number): PlacedStageProp | null => {
    const propsTopFirst = [...stagePropsRef.current].sort((a, b) => b.y - a.y);
    const basePropH = Math.max(26, Math.min(rectH * 0.44, 118));
    for (const prop of propsTopFirst) {
      const px = prop.x * rectW;
      const py = prop.y * rectH;
      const s = basePropH * prop.scale;
      const halfW =
        (prop.kind === 'drums' || prop.kind === 'drummer' || prop.kind === 'dj_booth'
          ? s * 0.6
          : prop.kind === 'keyboard' || prop.kind === 'keyboardist'
            ? s * 0.48
            : s * 0.34);
      const topY =
        prop.kind === 'stage_monitor'
          ? py - s * 0.36
          : prop.kind === 'concertina'
            ? py - s * 0.56
            : prop.kind === 'dj_booth'
              ? py - s * 0.85
              : py - s * 1.04;
      const cx = nx * rectW;
      const cy = ny * rectH;
      if (cx >= px - halfW && cx <= px + halfW && cy >= topY && cy <= py + 8) {
        return prop;
      }
    }
    return null;
  };

  const hitTestFixture = (
    nx: number,
    ny: number,
    rectW: number,
    rectH: number,
  ): Fixture | null => {
    const cx = nx * rectW;
    const cy = ny * rectH;
    let closest: Fixture | null = null;
    let bestDist = Infinity;
    for (const f of fixtures) {
      const fx = f.xPos * rectW;
      const fy = f.yPos * rectH;
      if (isWashWallBarFixture(f) || isCls4BarFixture(f)) {
        const isSideTower =
          isWashWallBarFixture(f) &&
          (f.xPos < 0.16 || f.xPos > 0.84) &&
          f.yPos > 0.22 &&
          f.yPos < 0.7;
        const halfW = isSideTower ? 18 : Math.max(24, rectW * 0.052);
        const halfH = isSideTower
          ? Math.max(24, rectW * 0.052)
          : isCls4BarFixture(f)
            ? 20
            : 16;
        if (Math.abs(cx - fx) <= halfW && Math.abs(cy - fy) <= halfH) {
          const d = Math.hypot(cx - fx, cy - fy);
          if (d < bestDist) {
            bestDist = d;
            closest = f;
          }
        }
      } else {
        const d = Math.hypot(cx - fx, cy - fy);
        if (d <= 20 && d < bestDist) {
          bestDist = d;
          closest = f;
        }
      }
    }
    return closest;
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    // 1. Prioritize hitting lighting fixtures so truss/floor equipment is always movable
    const hitFx = hitTestFixture(nx, ny, rect.width, rect.height);
    if (hitFx) {
      setSelectedPropId(null);
      onSelectFixture(hitFx.id);
      if (onUpdateFixturePosition) {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        dragFixtureRef.current = {
          id: hitFx.id,
          pointerId: e.pointerId,
          offsetX: hitFx.xPos - nx,
          offsetY: hitFx.yPos - ny,
          lastX: hitFx.xPos,
          lastY: hitFx.yPos,
          moved: false,
        };
      }
      return;
    }

    // 2. Otherwise check placed stage props (musicians, instruments, stands)
    const hitProp = hitTestProp(nx, ny, rect.width, rect.height);
    if (hitProp) {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setSelectedPropId(hitProp.id);
      onSelectFixture(null);
      dragPropRef.current = {
        id: hitProp.id,
        pointerId: e.pointerId,
        offsetX: hitProp.x - nx,
        offsetY: hitProp.y - ny,
        moved: false,
      };
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const fxDrag = dragFixtureRef.current;
    if (fxDrag && fxDrag.pointerId === e.pointerId) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      const rawX = Math.max(0.04, Math.min(0.96, nx + fxDrag.offsetX));
      let rawY = Math.max(0.08, Math.min(0.92, ny + fxDrag.offsetY));
      const snappedTruss = Math.abs(rawY - 0.14) < 0.042;
      if (snappedTruss) rawY = 0.14;
      fxDrag.moved = true;
      fxDrag.lastX = rawX;
      fxDrag.lastY = rawY;
      setDraggingFixtureState({id: fxDrag.id, x: rawX, y: rawY, snappedTruss});
      onUpdateFixturePosition?.(fxDrag.id, rawX, rawY, false);
      return;
    }

    const drag = dragPropRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    drag.moved = true;
    const nextX = Math.max(0.04, Math.min(0.96, nx + drag.offsetX));
    const nextY = Math.max(0.64, Math.min(0.98, ny + drag.offsetY));
    const nextProps = stagePropsRef.current.map((p) =>
      p.id === drag.id ? {...p, x: nextX, y: nextY} : p,
    );
    stagePropsRef.current = nextProps;
    setStageProps(nextProps);
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const fxDrag = dragFixtureRef.current;
    if (fxDrag && fxDrag.pointerId === e.pointerId) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      if (fxDrag.moved) {
        suppressClickRef.current = true;
        onUpdateFixturePosition?.(fxDrag.id, fxDrag.lastX, fxDrag.lastY, true);
      }
      dragFixtureRef.current = null;
      setDraggingFixtureState(null);
      return;
    }

    const drag = dragPropRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (drag.moved) {
      suppressClickRef.current = true;
      saveStageProps(stagePropsRef.current);
      emitStageSync();
    }
    dragPropRef.current = null;
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    const hitProp = hitTestProp(nx, ny, rect.width, rect.height);
    if (hitProp) {
      setSelectedPropId(hitProp.id);
      onSelectFixture(null);
      return;
    }

    let closestId: string | null = null;
    let minDist = 0.085;
    fixtures.forEach((f) => {
      const d = Math.hypot(f.xPos - nx, (f.yPos - ny) * 0.72);
      if (d < minDist) {
        minDist = d;
        closestId = f.id;
      }
    });
    if (closestId) setSelectedPropId(null);
    else setSelectedPropId(null);
    onSelectFixture(closestId);
  };

  const selectedFixture = fixtures.find((f) => f.id === selectedFixtureId) || null;
  const selectedOutput = selectedFixture
    ? outputsRef.current.find((o) => o.fixtureId === selectedFixture.id)
    : null;

  const isMinimized = viewSize === 'minimized';
  const isExpanded = viewSize === 'expanded';
  const isStretched = className.includes('h-full') && !isMinimized;
  const useCustomPxHeight = resizable && !isStretched;
  const effectiveHeightPx = isExpanded
    ? Math.max(currentHeightPx, Math.min(maxHeightPx, 320))
    : currentHeightPx;
  const activeCanvasHeight = isExpanded ? expandedHeightClass : heightClass;

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!useCustomPxHeight) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragResizeRef.current = {
      startY: e.clientY,
      startHeight: effectiveHeightPx,
    };
    setIsResizing(true);
  };

  const handleResizePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragResizeRef.current;
    if (!drag) return;
    const deltaY = e.clientY - drag.startY;
    const next = clampHeight(drag.startHeight + deltaY);
    if (isExpanded) setViewSize('compact');
    setHeightPx(next);
  };

  const handleResizePointerUp = () => {
    dragResizeRef.current = null;
    setIsResizing(false);
  };

  return (
    <section
      aria-label={t.stageAriaLabel}
      className={`flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#12151C] shadow-[0_8px_24px_rgba(0,0,0,0.4)] ${
        isMinimized ? '' : className
      }`}
    >
      {/* Compact Console Header Bar (Matches Live Console Panels) */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 ${
          isMinimized ? '' : 'border-b border-white/[0.06]'
        }`}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
              blackout
                ? 'bg-rose-500 shadow-[0_0_6px_#ef4444]'
                : freeze
                  ? 'bg-sky-400 shadow-[0_0_6px_#38bdf8]'
                  : 'bg-[#00B4FF] shadow-[0_0_6px_#00B4FF]'
            }`}
          />
          <h2 className="font-display text-xs font-semibold tracking-tight text-white whitespace-nowrap">
            {t.stageLiveTitle}
          </h2>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="font-mono-tabular text-[11px] text-slate-300 whitespace-nowrap">
            {t.stageFixturesCount(fixtures.length)}
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="font-mono-tabular text-[11px] text-slate-300 whitespace-nowrap">
            {bpm.toFixed(0)} BPM
          </span>
          {freeze && (
            <>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="text-[11px] font-semibold text-sky-400 whitespace-nowrap">
                {t.stageFrozen}
              </span>
            </>
          )}
          {blackout && (
            <>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="text-[11px] font-semibold text-rose-400 whitespace-nowrap">
                {t.stageBlackout}
              </span>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Interactive Live Stage Height Slider */}
          {useCustomPxHeight && (
            <label className="flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#0A0B0E] px-2 py-0.5 text-[11px] text-slate-300">
              <span className="hidden sm:inline font-medium text-slate-400 whitespace-nowrap">
                {t.stageSizeLabel}
              </span>
              <input
                type="range"
                min={minHeightPx}
                max={maxHeightPx}
                step={4}
                value={effectiveHeightPx}
                aria-label={t.stageSizeLabel}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (isMinimized || isExpanded) setViewSize('compact');
                  setHeightPx(val);
                }}
                style={getConsoleSliderStyle(
                  effectiveHeightPx,
                  minHeightPx,
                  maxHeightPx,
                  {accent: 'sky'},
                )}
                className="console-slider h-4 w-16 sm:w-24"
              />
              <span className="font-mono-tabular min-w-[44px] text-right text-[11px] font-semibold text-[#7AD8FF] whitespace-nowrap">
                {effectiveHeightPx}px
              </span>
            </label>
          )}

          {/* Stage Visual Style Toggle: Opção 1 (Clássico) / Opção 2 (Realista) */}
          <div
            role="group"
            aria-label={isPt ? 'Estilo do palco ao vivo' : 'Live stage style'}
            className="inline-flex h-6 shrink-0 items-center rounded-md border border-white/[0.08] bg-[#0A0B0E] p-0.5"
          >
            <button
              type="button"
              onClick={() => handleSelectStageStyle('classic')}
              aria-pressed={stageStyle === 'classic'}
              title={isPt ? 'Opção 1 — Palco Clássico' : 'Option 1 — Classic Stage'}
              className={`h-full rounded px-2 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                stageStyle === 'classic'
                  ? 'bg-[#00B4FF] text-slate-950 shadow-[0_0_8px_rgba(0,180,255,0.35)]'
                  : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              {isPt ? 'Opção 1' : 'Option 1'}
            </button>
            <button
              type="button"
              onClick={() => handleSelectStageStyle('realistic')}
              aria-pressed={stageStyle === 'realistic'}
              title={isPt ? 'Opção 2 — Palco Realista (3D Truss & Haze)' : 'Option 2 — Realistic Stage (3D Truss & Haze)'}
              className={`h-full rounded px-2 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                stageStyle === 'realistic'
                  ? 'bg-amber-400 text-slate-950 shadow-[0_0_8px_rgba(251,191,36,0.38)]'
                  : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              {isPt ? 'Opção 2' : 'Option 2'}
            </button>
          </div>

          {/* Stage Props / Band Assembly Menu Button */}
          <button
            type="button"
            onClick={() => setShowPropMenu((prev) => !prev)}
            title={
              isPt
                ? 'Montar palco (músicos, instrumentos, concertina, micros e tripés)'
                : 'Stage setup (musicians, instruments, stands)'
            }
            aria-label="Stage Setup"
            aria-pressed={showPropMenu}
            className={`flex h-6 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
              showPropMenu
                ? 'border-sky-400/80 bg-sky-500/20 text-sky-200'
                : 'border-white/[0.08] bg-[#1A1F29] text-slate-200 hover:border-sky-400/45 hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5 shrink-0" />
            <span>Stage Setup</span>
          </button>

          {/* 60fps Live Beat / Audio Micro Meter */}
          <div
            aria-hidden="true"
            className="hidden h-1.5 w-12 overflow-hidden rounded-full border border-white/[0.06] bg-[#0A0B0E] md:block"
          >
            <div
              ref={beatMeterFillRef}
              className="h-full w-0 bg-[#00B4FF]"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              if (useCustomPxHeight) {
                if (isMinimized) {
                  setViewSize('compact');
                } else if (effectiveHeightPx >= 300) {
                  setViewSize('compact');
                  setHeightPx(defaultHeightPx);
                } else {
                  setViewSize('compact');
                  setHeightPx(320);
                }
              } else {
                setViewSize(isExpanded ? 'compact' : 'expanded');
              }
            }}
            title={
              (useCustomPxHeight ? effectiveHeightPx >= 300 : isExpanded)
                ? t.stageCompactBtn
                : t.stageExpandBtn
            }
            aria-label={
              (useCustomPxHeight ? effectiveHeightPx >= 300 : isExpanded)
                ? t.stageCompactBtn
                : t.stageExpandBtn
            }
            className="flex h-6 w-6 items-center justify-center rounded-md border border-white/[0.08] bg-[#1A1F29] text-slate-300 transition-colors hover:border-white/20 hover:text-white"
          >
            {(useCustomPxHeight ? effectiveHeightPx >= 300 : isExpanded) ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setViewSize(isMinimized ? 'compact' : 'minimized')}
            title={isMinimized ? t.stageRestoreBtn : t.stageMinimizeBtn}
            aria-label={isMinimized ? t.stageRestoreBtn : t.stageMinimizeBtn}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-white/[0.08] bg-[#1A1F29] text-slate-300 transition-colors hover:border-white/20 hover:text-white"
          >
            {isMinimized ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" />
            )}
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title={isPt ? 'Fechar Live Stage' : 'Close Live Stage'}
              aria-label={isPt ? 'Fechar Live Stage' : 'Close Live Stage'}
              className="flex h-6 w-6 items-center justify-center rounded-md border border-white/[0.08] bg-[#1A1F29] text-slate-300 transition-colors hover:border-rose-500/55 hover:bg-rose-500/20 hover:text-rose-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Stage Viewport */}
      {!isMinimized && (
        <div
          className={
            isStretched
              ? 'relative flex flex-1 flex-col bg-[#05070C]'
              : 'relative bg-[#05070C]'
          }
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerUp}
            onClick={handleCanvasClick}
            style={
              useCustomPxHeight
                ? {height: `${effectiveHeightPx}px`}
                : undefined
            }
            className={`block w-full touch-none cursor-grab active:cursor-grabbing ${
              isStretched
                ? `flex-1 ${activeCanvasHeight}`
                : useCustomPxHeight
                  ? ''
                  : activeCanvasHeight
            }`}
            aria-label={t.stageAriaLabel}
          />
        </div>
      )}

      {/* Tactile Bottom Resize Handle */}
      {!isMinimized && useCustomPxHeight && (
        <div
          role="slider"
          tabIndex={0}
          aria-label={t.stageDragResizeTitle}
          aria-valuemin={minHeightPx}
          aria-valuemax={maxHeightPx}
          aria-valuenow={effectiveHeightPx}
          title={t.stageDragResizeTitle}
          onPointerDown={handleResizePointerDown}
          onPointerMove={handleResizePointerMove}
          onPointerUp={handleResizePointerUp}
          onPointerCancel={handleResizePointerUp}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setHeightPx(effectiveHeightPx + 12);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setHeightPx(effectiveHeightPx - 12);
            }
          }}
          className={`group flex h-2.5 w-full cursor-ns-resize touch-none items-center justify-center border-t border-white/[0.06] transition-colors ${
            isResizing ? 'bg-[#00B4FF]/15' : 'bg-[#0B0F17] hover:bg-[#161E2E]'
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-[2px] w-12 rounded-full transition-colors ${
              isResizing
                ? 'bg-[#00B4FF]'
                : 'bg-slate-600 group-hover:bg-[#38BDF8]'
            }`}
          />
        </div>
      )}

      {/* Crisp Live Active Gobos & Prisms Strip (Shown Only When Active, Zero Canvas Occlusion) */}
      {!isMinimized && activeOptics.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-white/[0.06] bg-[#080C14] px-2.5 py-1.5">
          <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            {isPt ? 'Ótica Ativa' : 'Active Optics'}
          </span>
          {activeOptics.map((chip) => {
            const isSel = chip.fixtureId === selectedFixtureId;
            return (
              <button
                key={chip.fixtureId}
                type="button"
                onClick={() => onSelectFixture(chip.fixtureId)}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] transition-colors ${
                  isSel
                    ? 'border-sky-400/80 bg-sky-500/15 text-white'
                    : 'border-white/[0.08] bg-[#101624] text-slate-200 hover:border-sky-400/45'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{backgroundColor: chip.colorHex}}
                />
                <span className="font-semibold text-white whitespace-nowrap">
                  {chip.fixtureName}
                </span>
                {chip.goboSlot && (
                  <span className="flex items-center gap-1 border-l border-white/10 pl-1.5 text-sky-200 whitespace-nowrap">
                    <GoboPatternGlyph shape={chip.goboSlot.shape} active sizeClass="h-5 w-5" />
                    <span>{isPt ? chip.goboSlot.labelPt : chip.goboSlot.labelEn}</span>
                    <span className="font-mono-tabular text-[10px] text-slate-400">
                      {chip.goboDmx}
                    </span>
                  </span>
                )}
                {chip.prismSlot && (
                  <span className="flex items-center gap-1 border-l border-white/10 pl-1.5 text-cyan-200 whitespace-nowrap">
                    <PrismPatternGlyph shape={chip.prismSlot.shape} active sizeClass="h-5 w-5" />
                    <span>{isPt ? chip.prismSlot.labelPt : chip.prismSlot.labelEn}</span>
                    <span className="font-mono-tabular text-[10px] text-slate-400">
                      {chip.prismDmx}
                    </span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Selected Stage Prop Editor Bar (Resize, Flip, Layer, Duplicate, Delete) */}
      {selectedPropId && (() => {
        const selProp = stageProps.find((p) => p.id === selectedPropId);
        if (!selProp) return null;
        const meta = STAGE_PROP_MAP.get(selProp.kind);
        return (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] bg-[#0B101B] px-3 py-1.5 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-slate-200">
              <span className="font-semibold text-white">
                {meta ? (isPt ? meta.labelPt : meta.labelEn) : selProp.kind}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                <span>{isPt ? 'Tamanho' : 'Size'}</span>
                <input
                  type="range"
                  min={0.5}
                  max={1.85}
                  step={0.05}
                  value={selProp.scale}
                  onChange={(e) => {
                    const nextScale = Number(e.target.value);
                    updateStageProps((prev) =>
                      prev.map((p) => (p.id === selProp.id ? {...p, scale: nextScale} : p)),
                    );
                  }}
                  style={getConsoleSliderStyle(selProp.scale, 0.5, 1.85, {accent: 'sky'})}
                  className="console-slider h-4 w-20"
                />
                <span className="font-mono-tabular w-9 text-right text-sky-300">
                  {Math.round(selProp.scale * 100)}%
                </span>
              </label>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                title={isPt ? 'Espelhar' : 'Flip'}
                onClick={() =>
                  updateStageProps((prev) =>
                    prev.map((p) => (p.id === selProp.id ? {...p, flipX: !p.flipX} : p)),
                  )
                }
                className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-[#151D2E] text-slate-300 hover:border-sky-400/50 hover:text-white"
              >
                <FlipHorizontal className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title={isPt ? 'Enviar para trás' : 'Send back'}
                onClick={() =>
                  updateStageProps((prev) =>
                    prev.map((p) =>
                      p.id === selProp.id ? {...p, y: Math.max(0.64, p.y - 0.04)} : p,
                    ),
                  )
                }
                className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-[#151D2E] text-slate-300 hover:border-sky-400/50 hover:text-white"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title={isPt ? 'Trazer para a frente' : 'Bring forward'}
                onClick={() =>
                  updateStageProps((prev) =>
                    prev.map((p) =>
                      p.id === selProp.id ? {...p, y: Math.min(0.98, p.y + 0.04)} : p,
                    ),
                  )
                }
                className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-[#151D2E] text-slate-300 hover:border-sky-400/50 hover:text-white"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title={isPt ? 'Duplicar' : 'Duplicate'}
                onClick={() => {
                  const id = `prop-${selProp.kind}-${Date.now().toString(36)}`;
                  updateStageProps((prev) => [
                    ...prev,
                    {
                      ...selProp,
                      id,
                      x: Math.min(0.94, selProp.x + 0.07),
                    },
                  ]);
                  setSelectedPropId(id);
                }}
                className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-[#151D2E] text-slate-300 hover:border-sky-400/50 hover:text-white"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title={isPt ? 'Remover' : 'Remove'}
                onClick={() => {
                  updateStageProps((prev) => prev.filter((p) => p.id !== selProp.id));
                  setSelectedPropId(null);
                }}
                className="flex h-7 w-7 items-center justify-center rounded border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:border-rose-400/60 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedPropId(null)}
                className="rounded px-2 py-1 text-xs text-slate-400 transition-colors hover:text-white"
              >
                {t.stageClose}
              </button>
            </div>
          </div>
        );
      })()}

      {/* Selected Fixture Footer Readout (Never Covers Compact Canvas) */}
      {selectedFixture && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] bg-[#0B101B] px-3 py-1.5 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-slate-300">
            <span className="font-semibold text-white">{selectedFixture.name}</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="font-mono-tabular text-sky-400">
              {t.stageChannelPrefix} {String(selectedFixture.dmxStart).padStart(3, '0')}–
              {String(selectedFixture.dmxStart + selectedFixture.channelCount - 1).padStart(3, '0')}
            </span>
            {selectedOutput && (
              <>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span className="font-mono-tabular">
                  Pan {selectedOutput.panDeg}° / Tilt {selectedOutput.tiltDeg}°
                </span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span className="font-mono-tabular">
                  Dim {Math.round(selectedOutput.dimmer * 100)}%
                </span>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onUpdateFixturePosition && (
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-white/10 bg-[#121824] px-2 py-0.5 text-[11px]">
                <label className="flex items-center gap-1 text-slate-300">
                  <span className="font-semibold text-sky-300">X</span>
                  <input
                    type="range"
                    min={4}
                    max={96}
                    step={1}
                    value={Math.round(selectedFixture.xPos * 100)}
                    onChange={(e) =>
                      onUpdateFixturePosition(
                        selectedFixture.id,
                        Number(e.target.value) / 100,
                        selectedFixture.yPos,
                        true,
                      )
                    }
                    style={getConsoleSliderStyle(Math.round(selectedFixture.xPos * 100), 4, 96, {
                      accent: 'sky',
                    })}
                    className="console-slider h-3.5 w-16"
                  />
                  <span className="font-mono-tabular w-8 text-right text-slate-200">
                    {Math.round(selectedFixture.xPos * 100)}%
                  </span>
                </label>
                <label className="flex items-center gap-1 text-slate-300">
                  <span className="font-semibold text-sky-300">Y</span>
                  <input
                    type="range"
                    min={8}
                    max={92}
                    step={1}
                    value={Math.round(selectedFixture.yPos * 100)}
                    onChange={(e) =>
                      onUpdateFixturePosition(
                        selectedFixture.id,
                        selectedFixture.xPos,
                        Number(e.target.value) / 100,
                        true,
                      )
                    }
                    style={getConsoleSliderStyle(Math.round(selectedFixture.yPos * 100), 8, 92, {
                      accent: 'sky',
                    })}
                    className="console-slider h-3.5 w-14"
                  />
                  <span className="font-mono-tabular w-8 text-right text-slate-200">
                    {Math.round(selectedFixture.yPos * 100)}%
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateFixturePosition(selectedFixture.id, selectedFixture.xPos, 0.14, true)
                  }
                  className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                    Math.abs(selectedFixture.yPos - 0.14) < 0.03
                      ? 'bg-sky-500/25 text-sky-200'
                      : 'text-slate-400 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Truss
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateFixturePosition(selectedFixture.id, selectedFixture.xPos, 0.8, true)
                  }
                  className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                    Math.abs(selectedFixture.yPos - 0.8) < 0.06
                      ? 'bg-sky-500/25 text-sky-200'
                      : 'text-slate-400 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {isPt ? 'Chão' : 'Floor'}
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => onJumpToLiveEdit(selectedFixture.id)}
              className="rounded bg-sky-500/15 px-2.5 py-1 text-xs font-medium text-sky-300 transition-colors hover:bg-sky-500/25 whitespace-nowrap shrink-0"
            >
              {t.stageEditFixture}
            </button>
            <button
              type="button"
              onClick={() => onSelectFixture(null)}
              className="rounded px-2 py-1 text-xs text-slate-400 transition-colors hover:text-white"
            >
              {t.stageClose}
            </button>
          </div>
        </div>
      )}

      {showPropMenu && (
        <StagePropMenu
          placedProps={stageProps}
          selectedPropId={selectedPropId}
          onSelectProp={(id) => {
            setSelectedPropId(id);
            if (id) onSelectFixture(null);
          }}
          onAddProp={handleAddStageProp}
          onRemoveProp={handleRemoveStageProp}
          onApplyPreset={handleApplyStagePreset}
          onClearAll={handleClearStageProps}
          onClose={() => setShowPropMenu(false)}
        />
      )}
    </section>
  );
}
