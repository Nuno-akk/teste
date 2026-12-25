import type {
  BankScene,
  BeamFxState,
  ChaseSequence,
  ColorFxPattern,
  Fixture,
  GroupDimmerState,
  MoveFxPattern,
  ShowPreset,
} from '../types/dmx';
import type {OfflineEnergyLevel} from './offlinePresetGenerator';

export type ShowProgramEventType =
  | 'outdoor_festival'
  | 'concert_stage'
  | 'arraial_baile'
  | 'indoor_club'
  | 'wedding_gala';

export type BandMemberRole =
  | 'keyboard'
  | 'guitar'
  | 'concertina'
  | 'vocal_1'
  | 'vocal_2'
  | 'drums'
  | 'bass'
  | 'brass'
  | 'dj';

export interface BandMemberOption {
  id: BandMemberRole;
  labelPt: string;
  labelEn: string;
  stageX: number; // 0..1 left-to-right nominal stage position
  stageY: number; // 0..1 back-to-front depth (lower = backline, higher = front)
  isFront: boolean;
}

export const BAND_MEMBER_OPTIONS: BandMemberOption[] = [
  {id: 'keyboard', labelPt: 'Teclista', labelEn: 'Keyboardist', stageX: 0.22, stageY: 0.68, isFront: false},
  {id: 'concertina', labelPt: 'Concertina', labelEn: 'Concertina', stageX: 0.5, stageY: 0.64, isFront: false},
  {id: 'guitar', labelPt: 'Guitarrista', labelEn: 'Guitarist', stageX: 0.78, stageY: 0.68, isFront: false},
  {id: 'vocal_1', labelPt: 'Voz 1 (Frente)', labelEn: 'Lead Vocal 1', stageX: 0.39, stageY: 0.88, isFront: true},
  {id: 'vocal_2', labelPt: 'Voz 2 (Frente)', labelEn: 'Lead Vocal 2', stageX: 0.61, stageY: 0.88, isFront: true},
  {id: 'drums', labelPt: 'Baterista', labelEn: 'Drummer', stageX: 0.5, stageY: 0.35, isFront: false},
  {id: 'bass', labelPt: 'Baixista', labelEn: 'Bassist', stageX: 0.32, stageY: 0.52, isFront: false},
  {id: 'brass', labelPt: 'Sopros / Sax', labelEn: 'Brass / Sax', stageX: 0.68, stageY: 0.52, isFront: false},
  {id: 'dj', labelPt: 'DJ', labelEn: 'DJ', stageX: 0.5, stageY: 0.42, isFront: false},
];

export const DEFAULT_BAND_ROLES: BandMemberRole[] = [
  'keyboard',
  'guitar',
  'concertina',
  'vocal_1',
  'vocal_2',
];

export interface EventTypeOption {
  id: ShowProgramEventType;
  labelPt: string;
  labelEn: string;
  defaultBankPt: string;
  defaultBankEn: string;
}

export const EVENT_TYPE_OPTIONS: EventTypeOption[] = [
  {
    id: 'outdoor_festival',
    labelPt: 'Ar Livre / Festa',
    labelEn: 'Outdoor Event',
    defaultBankPt: 'Ar Livre — Banda',
    defaultBankEn: 'Outdoor — Band Show',
  },
  {
    id: 'arraial_baile',
    labelPt: 'Baile / Arraial',
    labelEn: 'Folk / Dance Party',
    defaultBankPt: 'Baile Exterior',
    defaultBankEn: 'Folk Party Show',
  },
  {
    id: 'concert_stage',
    labelPt: 'Concerto / Palco',
    labelEn: 'Concert Stage',
    defaultBankPt: 'Concerto Palco',
    defaultBankEn: 'Concert Show',
  },
  {
    id: 'wedding_gala',
    labelPt: 'Casamento / Gala',
    labelEn: 'Wedding / Gala',
    defaultBankPt: 'Gala / Casamento',
    defaultBankEn: 'Gala Show',
  },
  {
    id: 'indoor_club',
    labelPt: 'Interior / Sala',
    labelEn: 'Indoor / Club',
    defaultBankPt: 'Sala / Club',
    defaultBankEn: 'Indoor Show',
  },
];

export interface ShowProgramSceneDraft {
  id: string;
  name: string;
  focusLabel: string;
  rationale: string;
  focusRoles: BandMemberRole[];
  bpm: number;
  masterDimmer: number;
  fadePercent: number;
  colorTag: string;
  moveFx: ShowPreset['moveFx'];
  colorFx: ShowPreset['colorFx'];
  beamFx: BeamFxState;
  groupDimmers: GroupDimmerState;
  fixtureDimmers: Record<string, number>;
  fixtureMutes: Record<string, boolean>;
  fixtureColors: Record<string, string>;
  fixtureUvs: Record<string, boolean>;
  activeFixtureCount: number;
}

export interface ShowProgramDraft {
  programName: string;
  summary: string;
  eventType: ShowProgramEventType;
  bandRoles: BandMemberRole[];
  scenes: ShowProgramSceneDraft[];
  source: 'cloud' | 'offline';
}

export interface RigInventorySummary {
  total: number;
  movingHeads: number;
  ledPars: number;
  cls4Bars: number;
  washWallBars: number;
  pixelBars: number;
  blinders: number;
  foggers: number;
  uvCapable: number;
  goboCapable: number;
  prismCapable: number;
}

export function analyzeRigInventory(fixtures: Fixture[]): RigInventorySummary {
  let movingHeads = 0;
  let ledPars = 0;
  let cls4Bars = 0;
  let washWallBars = 0;
  let pixelBars = 0;
  let blinders = 0;
  let foggers = 0;
  let uvCapable = 0;
  let goboCapable = 0;
  let prismCapable = 0;

  for (const f of fixtures) {
    const label = `${f.name} ${f.model}`;
    if (f.type === 'moving_head') movingHeads += 1;
    else if (f.type === 'blinder') blinders += 1;
    else if (f.type === 'fogger') foggers += 1;
    else if (f.type === 'pixel_bar') pixelBars += 1;
    else if (/cls[\s_-]*4|kls/i.test(label)) cls4Bars += 1;
    else if (/wash[\s_-]*wall|wall[\s_-]*wash/i.test(label)) washWallBars += 1;
    else ledPars += 1;

    if (f.channelLabels?.some((lbl) => /uv|ultra|black|negra/i.test(lbl))) {
      uvCapable += 1;
    }
    if (f.channelLabels?.some((lbl) => /gobo|padrao|pattern/i.test(lbl))) {
      goboCapable += 1;
    }
    if (f.channelLabels?.some((lbl) => /prism|prisma/i.test(lbl))) {
      prismCapable += 1;
    }
  }

  return {
    total: fixtures.length,
    movingHeads,
    ledPars,
    cls4Bars,
    washWallBars,
    pixelBars,
    blinders,
    foggers,
    uvCapable,
    goboCapable,
    prismCapable,
  };
}

export function formatRigInventoryPtEn(
  inv: RigInventorySummary,
  lang: 'en' | 'pt-PT',
): string {
  const parts: string[] = [];
  if (inv.ledPars > 0) parts.push(`${inv.ledPars} LED Par`);
  if (inv.cls4Bars > 0) parts.push(`${inv.cls4Bars} CLS-4`);
  if (inv.washWallBars > 0) {
    parts.push(
      lang === 'pt-PT' ? `${inv.washWallBars} Barra Wash Wall` : `${inv.washWallBars} Wash Wall`,
    );
  }
  if (inv.pixelBars > 0) {
    parts.push(lang === 'pt-PT' ? `${inv.pixelBars} Pixel Bar` : `${inv.pixelBars} Pixel Bar`);
  }
  if (inv.movingHeads > 0) {
    parts.push(`${inv.movingHeads} Moving Head${inv.movingHeads === 1 ? '' : 's'}`);
  }
  if (inv.blinders > 0) {
    parts.push(`${inv.blinders} Blinder${inv.blinders === 1 ? '' : 's'}`);
  }
  if (inv.foggers > 0) {
    parts.push(lang === 'pt-PT' ? `${inv.foggers} Fumo` : `${inv.foggers} Fogger`);
  }
  return parts.length > 0
    ? parts.join(' · ')
    : lang === 'pt-PT'
      ? `${inv.total} equipamentos`
      : `${inv.total} fixtures`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function isCls4(f: Fixture): boolean {
  return /cls[\s_-]*4|kls/i.test(`${f.name} ${f.model}`);
}

function isWashWall(f: Fixture): boolean {
  if (f.type === 'pixel_bar') return true;
  if (isCls4(f)) return false;
  return /wash[\s_-]*wall|wall[\s_-]*wash/i.test(`${f.name} ${f.model}`);
}

function hasUvChannel(f: Fixture): boolean {
  return Boolean(f.channelLabels?.some((lbl) => /uv|ultra|black|negra/i.test(lbl)));
}

/**
 * Assigns explicit per-fixture dimmer, color, mute, and UV values so EVERY
 * patched fixture in the user's rig participates purposefully according to its
 * physical Stage coordinates (`xPos`/`yPos`), fixture type, and the band roles
 * spotlighted in this scene.
 */
export function buildPerFixtureAssignmentsForScene(params: {
  fixtures: Fixture[];
  colors: [string, string, string];
  focusRoles: BandMemberRole[];
  eventType: ShowProgramEventType;
  uvMode: boolean;
  blinderLevel: number; // 0..100
  beamLevel: number; // 0..100
  washLevel: number; // 0..100
  backBarLevel: number; // 0..100
  frontFillColor?: string;
  spotlightBoost?: boolean;
}): {
  fixtureDimmers: Record<string, number>;
  fixtureMutes: Record<string, boolean>;
  fixtureColors: Record<string, string>;
  fixtureUvs: Record<string, boolean>;
  activeFixtureCount: number;
} {
  const {
    fixtures,
    colors,
    focusRoles,
    eventType,
    uvMode,
    blinderLevel,
    beamLevel,
    washLevel,
    backBarLevel,
    frontFillColor,
    spotlightBoost = false,
  } = params;

  const isOutdoor =
    eventType === 'outdoor_festival' ||
    eventType === 'arraial_baile' ||
    eventType === 'concert_stage';
  const outdoorFloorBoost = isOutdoor ? 10 : 0;

  const roleMap = new Map(BAND_MEMBER_OPTIONS.map((r) => [r.id, r]));
  const targets = focusRoles
    .map((id) => roleMap.get(id))
    .filter((r): r is BandMemberOption => Boolean(r));
  const frontTargets = targets.filter((t) => t.isFront);

  const fixtureDimmers: Record<string, number> = {};
  const fixtureMutes: Record<string, boolean> = {};
  const fixtureColors: Record<string, string> = {};
  const fixtureUvs: Record<string, boolean> = {};
  let activeFixtureCount = 0;

  const [primary, secondary, accent] = colors;
  const warmVocalHex = frontFillColor || '#FEF3C7';

  for (let idx = 0; idx < fixtures.length; idx += 1) {
    const f = fixtures[idx];
    const x = f.xPos;

    if (f.type === 'fogger') {
      const dim = isOutdoor ? clamp(Math.min(75, backBarLevel), 0, 100) : clamp(backBarLevel * 0.6, 0, 100);
      fixtureDimmers[f.id] = dim;
      fixtureMutes[f.id] = dim === 0;
      if (dim > 0) activeFixtureCount += 1;
      continue;
    }

    if (f.type === 'blinder') {
      const dim = clamp(blinderLevel, 0, 100);
      fixtureDimmers[f.id] = dim;
      fixtureMutes[f.id] = dim <= 2;
      fixtureColors[f.id] = '#FFFBEB';
      if (dim > 2) activeFixtureCount += 1;
      continue;
    }

    if (f.type === 'moving_head') {
      const dim = clamp(beamLevel + (isOutdoor ? 8 : 0), 25, 100);
      fixtureDimmers[f.id] = dim;
      fixtureMutes[f.id] = false;
      fixtureColors[f.id] = idx % 2 === 0 ? primary : secondary;
      if (uvMode && hasUvChannel(f)) fixtureUvs[f.id] = true;
      activeFixtureCount += 1;
      continue;
    }

    // Distance in X to the closest highlighted band member
    const minRoleDist =
      targets.length > 0
        ? Math.min(...targets.map((t) => Math.abs(x - t.stageX)))
        : 0.5;
    const nearFocus = minRoleDist <= 0.19;
    const midFocus = minRoleDist <= 0.34;

    if (isCls4(f)) {
      // CLS-4 4x PAR 56 tripod bars are ideal for front/side key fill on vocalists & band
      const hasFrontFocus = frontTargets.length > 0;
      const dim = clamp(
        hasFrontFocus
          ? Math.max(82, washLevel + outdoorFloorBoost)
          : Math.max(66, washLevel * 0.92 + outdoorFloorBoost),
        35,
        100,
      );
      fixtureDimmers[f.id] = dim;
      fixtureMutes[f.id] = false;
      fixtureColors[f.id] = hasFrontFocus ? warmVocalHex : x < 0.5 ? primary : secondary;
      activeFixtureCount += 1;
      continue;
    }

    if (isWashWall(f)) {
      // Wash Wall 18x18W & Pixel Bars paint the stage backdrop evenly
      const dim = clamp(backBarLevel + outdoorFloorBoost, 35, 100);
      fixtureDimmers[f.id] = dim;
      fixtureMutes[f.id] = false;
      fixtureColors[f.id] = x < 0.38 ? primary : x > 0.62 ? secondary : accent;
      if (uvMode && hasUvChannel(f)) fixtureUvs[f.id] = true;
      activeFixtureCount += 1;
      continue;
    }

    // Standard LED Par cans (e.g. LED Par 18x18W #1..#8)
    let dim: number;
    let color: string;
    if (spotlightBoost && targets.length > 0) {
      if (nearFocus) {
        dim = 100;
        color = targets.some((t) => t.isFront && Math.abs(x - t.stageX) <= 0.19)
          ? warmVocalHex
          : accent;
      } else if (midFocus) {
        dim = clamp(Math.max(58, washLevel * 0.72 + outdoorFloorBoost), 35, 100);
        color = primary;
      } else {
        dim = clamp(Math.max(40, washLevel * 0.5 + outdoorFloorBoost), 25, 85);
        color = secondary;
      }
    } else {
      dim = clamp(washLevel + outdoorFloorBoost, 40, 100);
      const isCenterFront = Math.abs(x - 0.5) <= 0.22;
      if (frontTargets.length > 0 && isCenterFront && f.yPos >= 0.3) {
        color = warmVocalHex;
      } else {
        color = idx % 3 === 0 ? primary : idx % 3 === 1 ? secondary : accent;
      }
    }

    fixtureDimmers[f.id] = dim;
    fixtureMutes[f.id] = false;
    fixtureColors[f.id] = color;
    if (uvMode && hasUvChannel(f)) fixtureUvs[f.id] = true;
    activeFixtureCount += 1;
  }

  return {
    fixtureDimmers,
    fixtureMutes,
    fixtureColors,
    fixtureUvs,
    activeFixtureCount,
  };
}

interface SceneBlueprint {
  key: string;
  namePt: string;
  nameEn: string;
  focusLabelPt: string;
  focusLabelEn: string;
  rationalePt: string;
  rationaleEn: string;
  focusRoles: BandMemberRole[];
  bpmOffset: number;
  masterDimmer: number;
  fadePercent: number;
  movePattern: MoveFxPattern;
  moveSpeed: number;
  moveSize: number;
  moveFan: number;
  centerTilt: number;
  colorPattern: ColorFxPattern;
  colorSpeed: number;
  colorFade: number;
  colorShift: number;
  colors: [string, string, string];
  beamSpread: number;
  goboSpin: boolean;
  prism: boolean;
  irisPulse: boolean;
  uvMode: boolean;
  washLevel: number;
  beamLevel: number;
  backBarLevel: number;
  blinderLevel: number;
  smokeLevel: number;
  frontFillColor?: string;
  spotlightBoost?: boolean;
  requiresRole?: BandMemberRole;
}

export function generateOfflineShowProgram(params: {
  fixtures: Fixture[];
  eventType: ShowProgramEventType;
  bandRoles: BandMemberRole[];
  energy: OfflineEnergyLevel;
  currentBpm: number;
  language: 'en' | 'pt-PT';
  notes?: string;
}): ShowProgramDraft {
  const {
    fixtures,
    eventType,
    bandRoles,
    energy,
    currentBpm,
    language,
    notes = '',
  } = params;
  const isPt = language === 'pt-PT';
  const inv = analyzeRigInventory(fixtures);
  const roleSet = new Set<BandMemberRole>(
    bandRoles.length > 0 ? bandRoles : DEFAULT_BAND_ROLES,
  );
  const activeRoles = Array.from(roleSet);
  const isOutdoor =
    eventType === 'outdoor_festival' ||
    eventType === 'arraial_baile' ||
    eventType === 'concert_stage';
  const baseBpm = clamp(currentBpm || 120, 76, 150);
  const speedBias = energy === 'calm' ? -14 : energy === 'high' ? 14 : 0;

  const blueprints: SceneBlueprint[] = [
    {
      key: 'opening',
      namePt: '1. Abertura Ar Livre',
      nameEn: '1. Outdoor Opening',
      focusLabelPt: 'Banda completa + 2 Vozes',
      focusLabelEn: 'Full band + front vocals',
      rationalePt:
        'Banho âmbar quente e azul profundo com foco frontal limpo nas vozes para destacar a entrada no exterior.',
      rationaleEn:
        'Warm amber and deep blue wash with crisp front vocal fill to welcome the outdoor crowd.',
      focusRoles: activeRoles,
      bpmOffset: -8,
      masterDimmer: 92,
      fadePercent: 65,
      movePattern: 'tilt_wave',
      moveSpeed: 28,
      moveSize: 52,
      moveFan: 40,
      centerTilt: 75,
      colorPattern: 'pulse_fade',
      colorSpeed: 26,
      colorFade: 75,
      colorShift: 35,
      colors: ['#F59E0B', '#0EA5E9', '#FEF3C7'],
      beamSpread: 64,
      goboSpin: false,
      prism: false,
      irisPulse: false,
      uvMode: false,
      washLevel: 90,
      beamLevel: 76,
      backBarLevel: 86,
      blinderLevel: 0,
      smokeLevel: 25,
      frontFillColor: '#FEF3C7',
    },
    {
      key: 'vocals',
      namePt: '2. Destaque 2 Vozes',
      nameEn: '2. Front Vocals Duet',
      focusLabelPt: 'Voz 1 & Voz 2 à frente',
      focusLabelEn: 'Front vocalists 1 & 2',
      rationalePt:
        'Luz frontal branca quente (CLS-4 e PARs centrais) nas duas vozes com fundo azul-violeta sem encandear os cantores.',
      rationaleEn:
        'Warm white front key on both vocalists paired with low-glare cool backdrop wash so faces pop clearly.',
      focusRoles: activeRoles.filter((r) => r === 'vocal_1' || r === 'vocal_2'),
      bpmOffset: -12,
      masterDimmer: 94,
      fadePercent: 70,
      movePattern: 'pan_sweep',
      moveSpeed: 22,
      moveSize: 38,
      moveFan: 25,
      centerTilt: 75,
      colorPattern: 'split',
      colorSpeed: 22,
      colorFade: 80,
      colorShift: 28,
      colors: ['#FEF3C7', '#38BDF8', '#8B5CF6'],
      beamSpread: 54,
      goboSpin: false,
      prism: false,
      irisPulse: false,
      uvMode: false,
      washLevel: 82,
      beamLevel: 65,
      backBarLevel: 72,
      blinderLevel: 0,
      smokeLevel: 15,
      frontFillColor: '#FFFBEB',
      spotlightBoost: true,
    },
    {
      key: 'concertina',
      namePt: '3. Solo Concertina',
      nameEn: '3. Concertina Spotlight',
      focusLabelPt: 'Concertina + Vozes',
      focusLabelEn: 'Concertina + Vocals',
      rationalePt:
        'Paleta dourada, verde esmeralda e coral alegre com destaque central na concertina e barras Wash Wall abertas para o público.',
      rationaleEn:
        'Festive gold, emerald, and warm coral highlighting center-stage concertina with wide backdrop bars.',
      focusRoles: ['concertina', 'vocal_1', 'vocal_2'],
      bpmOffset: 0,
      masterDimmer: 96,
      fadePercent: 45,
      movePattern: 'figure8',
      moveSpeed: 44,
      moveSize: 60,
      moveFan: 45,
      centerTilt: 75,
      colorPattern: 'dual_chase',
      colorSpeed: 46,
      colorFade: 45,
      colorShift: 45,
      colors: ['#F59E0B', '#10B981', '#FDE68A'],
      beamSpread: 52,
      goboSpin: inv.goboCapable > 0,
      prism: false,
      irisPulse: false,
      uvMode: false,
      washLevel: 92,
      beamLevel: 82,
      backBarLevel: 90,
      blinderLevel: 0,
      smokeLevel: 25,
      frontFillColor: '#FEF3C7',
      spotlightBoost: true,
      requiresRole: 'concertina',
    },
    {
      key: 'keyboard',
      namePt: '4. Teclista & Atmosfera',
      nameEn: '4. Keyboard Atmosphere',
      focusLabelPt: 'Teclista (esq.) + Profundidade',
      focusLabelEn: 'Keyboardist + Depth',
      rationalePt:
        'Ambiente ciano, azul cobalto e branco gelo reforçando o lado do teclista com feixes suaves a dar profundidade no exterior.',
      rationaleEn:
        'Cool cyan and cobalt atmosphere accenting the keyboard position with slow atmospheric beams.',
      focusRoles: ['keyboard'],
      bpmOffset: -6,
      masterDimmer: 92,
      fadePercent: 60,
      movePattern: 'circle',
      moveSpeed: 32,
      moveSize: 58,
      moveFan: 50,
      centerTilt: 75,
      colorPattern: 'ocean',
      colorSpeed: 34,
      colorFade: 70,
      colorShift: 40,
      colors: ['#06B6D4', '#2563EB', '#E0F2FE'],
      beamSpread: 46,
      goboSpin: inv.goboCapable > 0,
      prism: inv.prismCapable > 0,
      irisPulse: false,
      uvMode: false,
      washLevel: 84,
      beamLevel: 86,
      backBarLevel: 88,
      blinderLevel: 0,
      smokeLevel: 40,
      frontFillColor: '#E0F2FE',
      spotlightBoost: true,
      requiresRole: 'keyboard',
    },
    {
      key: 'guitar',
      namePt: '5. Solo de Guitarra',
      nameEn: '5. Guitar Solo',
      focusLabelPt: 'Guitarrista (dir.) + Impacto',
      focusLabelEn: 'Guitarist + High Contrast',
      rationalePt:
        'Contraste forte em vermelho carmesim e âmbar no lado da guitarra com moving heads em cruz X e feixe focado.',
      rationaleEn:
        'High-contrast crimson and amber on the guitarist with X-cross moving beams and sharp focus.',
      focusRoles: ['guitar'],
      bpmOffset: 6,
      masterDimmer: 98,
      fadePercent: 25,
      movePattern: 'cross',
      moveSpeed: 64,
      moveSize: 74,
      moveFan: -55,
      centerTilt: 75,
      colorPattern: 'sparkle',
      colorSpeed: 62,
      colorFade: 24,
      colorShift: 60,
      colors: ['#EF4444', '#F59E0B', '#FFFFFF'],
      beamSpread: 30,
      goboSpin: inv.goboCapable > 0,
      prism: inv.prismCapable > 0,
      irisPulse: true,
      uvMode: false,
      washLevel: 94,
      beamLevel: 98,
      backBarLevel: 92,
      blinderLevel: 35,
      smokeLevel: 50,
      frontFillColor: '#FDE68A',
      spotlightBoost: true,
      requiresRole: 'guitar',
    },
    {
      key: 'baile',
      namePt: '6. Baile & Festa Popular',
      nameEn: '6. Dance & Party Groove',
      focusLabelPt: 'Toda a banda em festa',
      focusLabelEn: 'Full band party groove',
      rationalePt:
        'Todas as luzes em modo festa alegre (magenta, dourado e ciano) com varredura rápida para animar a pista ao ar livre.',
      rationaleEn:
        'All fixtures active in upbeat magenta, gold, and cyan dual-chase to energize the outdoor dance floor.',
      focusRoles: activeRoles,
      bpmOffset: 4,
      masterDimmer: 100,
      fadePercent: 30,
      movePattern: 'ballyhoo',
      moveSpeed: 58,
      moveSize: 76,
      moveFan: 60,
      centerTilt: 75,
      colorPattern: 'rainbow',
      colorSpeed: 56,
      colorFade: 38,
      colorShift: 55,
      colors: ['#EC4899', '#FACC15', '#06B6D4'],
      beamSpread: 44,
      goboSpin: inv.goboCapable > 0,
      prism: inv.prismCapable > 0,
      irisPulse: false,
      uvMode: false,
      washLevel: 100,
      beamLevel: 96,
      backBarLevel: 100,
      blinderLevel: 20,
      smokeLevel: 45,
      frontFillColor: '#FEF3C7',
    },
    {
      key: 'ballad',
      namePt: '7. Balada / Lento',
      nameEn: '7. Slow Ballad',
      focusLabelPt: 'Vozes suaves + Banda quente',
      focusLabelEn: 'Soft vocals + Warm stage',
      rationalePt:
        'Transição calma em rosa suave, âmbar e violeta com luz frontal discreta nas duas vozes e movimentos lentos em oito.',
      rationaleEn:
        'Gentle pulse fade in rose, amber, and soft violet with smooth front vocal illumination and slow figure-8 beams.',
      focusRoles: ['vocal_1', 'vocal_2', 'concertina', 'keyboard'],
      bpmOffset: -22,
      masterDimmer: 86,
      fadePercent: 85,
      movePattern: 'figure8',
      moveSpeed: 20,
      moveSize: 44,
      moveFan: 30,
      centerTilt: 75,
      colorPattern: 'ember',
      colorSpeed: 22,
      colorFade: 88,
      colorShift: 32,
      colors: ['#FB7185', '#F59E0B', '#8B5CF6'],
      beamSpread: 68,
      goboSpin: false,
      prism: false,
      irisPulse: false,
      uvMode: inv.uvCapable > 0 && energy === 'calm',
      washLevel: 76,
      beamLevel: 68,
      backBarLevel: 74,
      blinderLevel: 0,
      smokeLevel: 20,
      frontFillColor: '#FFFBEB',
    },
    {
      key: 'finale',
      namePt: '8. Clímax / Final Show',
      nameEn: '8. Grand Finale',
      focusLabelPt: '100% do Rig ao máximo',
      focusLabelEn: '100% Full Rig Climax',
      rationalePt:
        'Potência máxima em todas as luzes (PARs, barras Wash Wall, CLS-4, Moving Heads e Blinders) em dourado, vermelho e branco frio.',
      rationaleEn:
        'Full output across every fixture in gold, crimson, and ice white with diamond beams, gobo spin, and 3x prism.',
      focusRoles: activeRoles,
      bpmOffset: 10,
      masterDimmer: 100,
      fadePercent: 18,
      movePattern: 'diamond',
      moveSpeed: 76,
      moveSize: 88,
      moveFan: 78,
      centerTilt: 75,
      colorPattern: 'dual_chase',
      colorSpeed: 74,
      colorFade: 22,
      colorShift: 68,
      colors: ['#FACC15', '#EF4444', '#F8FAFC'],
      beamSpread: 34,
      goboSpin: inv.goboCapable > 0,
      prism: inv.prismCapable > 0,
      irisPulse: true,
      uvMode: false,
      washLevel: 100,
      beamLevel: 100,
      backBarLevel: 100,
      blinderLevel: 85,
      smokeLevel: 65,
      frontFillColor: '#FFFFFF',
    },
  ];

  // Keep scenes relevant to selected band roles
  const selectedBlueprints = blueprints.filter(
    (bp) => !bp.requiresRole || roleSet.has(bp.requiresRole),
  );

  // If user added drums, bass, brass, or dj, add a compact extra scene if space allows
  if (roleSet.has('drums') || roleSet.has('bass') || roleSet.has('dj')) {
    const extraRoles: BandMemberRole[] = [];
    if (roleSet.has('drums')) extraRoles.push('drums');
    if (roleSet.has('bass')) extraRoles.push('bass');
    if (roleSet.has('dj')) extraRoles.push('dj');
    selectedBlueprints.splice(Math.min(5, selectedBlueprints.length - 1), 0, {
      key: 'rhythm',
      namePt: 'Secção Rítmica / Groove',
      nameEn: 'Rhythm Section Groove',
      focusLabelPt: 'Base rítmica + Backline',
      focusLabelEn: 'Rhythm section + Backline',
      rationalePt:
        'Contraste em roxo neon, ciano elétrico e magenta para dar impacto à base rítmica e ao fundo de palco.',
      rationaleEn:
        'Electric violet, cyan, and magenta accenting the backline rhythm section with punchy sweeps.',
      focusRoles: extraRoles,
      bpmOffset: 2,
      masterDimmer: 98,
      fadePercent: 25,
      movePattern: 'cross',
      moveSpeed: 60,
      moveSize: 70,
      moveFan: -45,
      centerTilt: 75,
      colorPattern: 'sparkle',
      colorSpeed: 58,
      colorFade: 28,
      colorShift: 52,
      colors: ['#8B5CF6', '#06B6D4', '#EC4899'],
      beamSpread: 32,
      goboSpin: inv.goboCapable > 0,
      prism: inv.prismCapable > 0,
      irisPulse: true,
      uvMode: inv.uvCapable > 0,
      washLevel: 92,
      beamLevel: 95,
      backBarLevel: 94,
      blinderLevel: 30,
      smokeLevel: 45,
    });
  }

  const stamp = Date.now();
  const scenes: ShowProgramSceneDraft[] = selectedBlueprints.map((bp, idx) => {
    const effectiveFocusRoles =
      bp.focusRoles.length > 0 ? bp.focusRoles : activeRoles;
    const assigned = buildPerFixtureAssignmentsForScene({
      fixtures,
      colors: bp.colors,
      focusRoles: effectiveFocusRoles,
      eventType,
      uvMode: bp.uvMode,
      blinderLevel: bp.blinderLevel,
      beamLevel: bp.beamLevel,
      washLevel: bp.washLevel,
      backBarLevel: bp.backBarLevel,
      frontFillColor: bp.frontFillColor,
      spotlightBoost: bp.spotlightBoost,
    });

    const isWedding = eventType === 'wedding_gala';
    const sceneColors: [string, string, string] = isWedding && bp.key === 'baile'
      ? ['#F59E0B', '#EC4899', '#FFFBEB']
      : bp.colors;

    return {
      id: `prog-${stamp}-${idx}`,
      name: isPt ? bp.namePt : bp.nameEn,
      focusLabel: isPt ? bp.focusLabelPt : bp.focusLabelEn,
      rationale: isPt ? bp.rationalePt : bp.rationaleEn,
      focusRoles: effectiveFocusRoles,
      bpm: clamp(baseBpm + bp.bpmOffset, 68, 160),
      masterDimmer: clamp(bp.masterDimmer + (isOutdoor ? 4 : 0), 65, 100),
      fadePercent: bp.fadePercent,
      colorTag: sceneColors[0],
      moveFx: {
        enabled: inv.movingHeads > 0 || bp.movePattern !== 'snap_home',
        pattern: bp.movePattern,
        speed: clamp(bp.moveSpeed + speedBias, 10, 100),
        size: clamp(bp.moveSize + (energy === 'high' ? 8 : energy === 'calm' ? -8 : 0), 20, 100),
        fan: bp.moveFan,
        centerPan: 50,
        centerTilt: bp.centerTilt,
      },
      colorFx: {
        enabled: true,
        pattern: bp.colorPattern,
        speed: clamp(bp.colorSpeed + speedBias, 10, 100),
        fade: bp.colorFade,
        shift: bp.colorShift,
        colors: sceneColors,
      },
      beamFx: {
        goboSpin: bp.goboSpin,
        prism: bp.prism,
        irisPulse: bp.irisPulse,
        uvMode: bp.uvMode,
        beamSpread: bp.beamSpread,
      },
      groupDimmers: {
        beam: clamp(bp.beamLevel + (isOutdoor ? 6 : 0), 30, 100),
        wash: clamp(bp.washLevel + (isOutdoor ? 6 : 0), 40, 100),
        fx: clamp(Math.max(bp.backBarLevel, bp.blinderLevel), 0, 100),
        smoke: bp.smokeLevel,
      },
      fixtureDimmers: assigned.fixtureDimmers,
      fixtureMutes: assigned.fixtureMutes,
      fixtureColors: assigned.fixtureColors,
      fixtureUvs: assigned.fixtureUvs,
      activeFixtureCount: assigned.activeFixtureCount,
    };
  });

  const eventMeta =
    EVENT_TYPE_OPTIONS.find((e) => e.id === eventType) || EVENT_TYPE_OPTIONS[0];
  const rigLabel = formatRigInventoryPtEn(inv, language);
  const rolesText = activeRoles
    .map((id) => {
      const m = BAND_MEMBER_OPTIONS.find((o) => o.id === id);
      return m ? (isPt ? m.labelPt : m.labelEn) : id;
    })
    .join(', ');

  const summary = isPt
    ? `Programa de ${scenes.length} cenas otimizado para ${eventMeta.labelPt.toLowerCase()} usando ${rigLabel}. Foco dedicado a: ${rolesText}.${notes.trim() ? ` Notas: ${notes.trim().slice(0, 120)}` : ''}`
    : `${scenes.length}-scene show program tailored for ${eventMeta.labelEn.toLowerCase()} using ${rigLabel}. Dedicated focus for: ${rolesText}.${notes.trim() ? ` Notes: ${notes.trim().slice(0, 120)}` : ''}`;

  return {
    programName: isPt ? eventMeta.defaultBankPt : eventMeta.defaultBankEn,
    summary,
    eventType,
    bandRoles: activeRoles,
    scenes,
    source: 'offline',
  };
}

export function programSceneToShowPreset(scene: ShowProgramSceneDraft): ShowPreset {
  return {
    id: `preview-${scene.id}`,
    name: scene.name.slice(0, 32),
    bpm: scene.bpm,
    masterDimmer: scene.masterDimmer,
    moveFx: {...scene.moveFx},
    colorFx: {
      ...scene.colorFx,
      colors: [...scene.colorFx.colors] as [string, string, string],
    },
    beamFx: {...scene.beamFx},
    groupDimmers: {...scene.groupDimmers},
    fixtureDimmers: {...scene.fixtureDimmers},
    fixtureMutes: {...scene.fixtureMutes},
    fixtureColors: {...scene.fixtureColors},
    fixtureUvs: {...scene.fixtureUvs},
    isCustom: true,
  };
}

export function programSceneToBankScene(scene: ShowProgramSceneDraft, idx: number): BankScene {
  return {
    id: `sc-prog-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    name: scene.name.slice(0, 32),
    colorTag: scene.colorTag || scene.colorFx.colors[0] || '#0EA5E9',
    fadePercent: clamp(scene.fadePercent, 0, 100),
    moveFx: {...scene.moveFx},
    colorFx: {
      ...scene.colorFx,
      colors: [...scene.colorFx.colors] as [string, string, string],
    },
    beamFx: {...scene.beamFx},
    flashFx: {
      blinder: false,
      strobe: false,
      wow: false,
      strobeRate: 12,
      smoke: false,
      freeze: false,
      blackout: false,
    },
    bpm: clamp(scene.bpm, 40, 220),
    masterDimmer: clamp(scene.masterDimmer, 10, 100),
    groupDimmers: {...scene.groupDimmers},
    fixtureDimmers: {...scene.fixtureDimmers},
    fixtureMutes: {...scene.fixtureMutes},
    fixtureColors: {...scene.fixtureColors},
    fixtureUvs: {...scene.fixtureUvs},
    rawDmxOverrides: {},
  };
}

export function buildChaseFromSavedScenes(
  name: string,
  bankId: string,
  scenes: BankScene[],
  bpm: number,
): ChaseSequence {
  const stamp = Date.now();
  return {
    id: `chase-prog-${stamp}`,
    name: name.slice(0, 36),
    bpm: clamp(bpm || 120, 40, 200),
    stepMs: 6500,
    speedUnit: 'ms',
    fadeTimeMs: 1200,
    direction: 'forward',
    loop: true,
    stopBehavior: 'restore',
    steps: scenes.map((sc, idx) => ({
      id: `cstep-prog-${stamp}-${idx}`,
      sourceType: 'scene',
      bankId,
      sceneId: sc.id,
      label: sc.name,
      colorTag: sc.colorTag,
      durationMs: 6500,
    })),
  };
}
