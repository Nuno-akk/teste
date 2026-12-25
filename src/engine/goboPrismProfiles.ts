import {Fixture} from '../types/dmx';
import {resolveFixtureChannelRole} from './dmxEngine';

export type GoboGlyphShape =
  | 'open'
  | 'dot_small'
  | 'ring'
  | 'double_ring'
  | 'dots_circle'
  | 'quad_dots'
  | 'star'
  | 'flower'
  | 'triangle'
  | 'spiral'
  | 'turbine'
  | 'cross_break'
  | 'wave_bars'
  | 'sunburst'
  | 'grid'
  | 'spin_slow'
  | 'spin_fast';

export type PrismGlyphShape =
  | 'off'
  | 'prism_3'
  | 'prism_3_spin'
  | 'prism_6'
  | 'prism_6_12'
  | 'prism_6_12_spin'
  | 'prism_8'
  | 'prism_8_spin'
  | 'prism_16'
  | 'prism_rev';

export interface FixtureGoboSlot {
  id: string;
  labelPt: string;
  labelEn: string;
  dmxValue: number;
  shape: GoboGlyphShape;
  rotating?: boolean;
}

export interface FixturePrismSlot {
  id: string;
  labelPt: string;
  labelEn: string;
  dmxValue: number;
  shape: PrismGlyphShape;
  facets: number;
  rotating?: boolean;
}

export interface FixtureOpticalProfile {
  fixtureId: string;
  fixtureName: string;
  profileLabel: string;
  isExactMatch: boolean;
  hasGobo: boolean;
  hasPrism: boolean;
  goboChannelOffset: number | null;
  goboDmxAddress: number | null;
  goboSpinChannelOffset: number | null;
  goboSpinDmxAddress: number | null;
  prismChannelOffset: number | null;
  prismDmxAddress: number | null;
  goboWheel: FixtureGoboSlot[];
  prismWheel: FixturePrismSlot[];
}

/**
 * Stairville MH-X25 LED Spot CH9 "Gobo wheel" (12CH mode)
 * Official manual: 0-7 Open, 8-15 Gobo 2, 16-23 Gobo 3, 24-31 Gobo 4,
 * 32-39 Gobo 5, 40-47 Gobo 6, 48-55 Gobo 7, 56-63 Gobo 8,
 * 64-119 Gobo shake, 128-191 CW rainbow, 192-255 CCW rainbow.
 */
const MH_X25_GOBO_WHEEL: FixtureGoboSlot[] = [
  {id: 'open', labelPt: 'Aberto', labelEn: 'Open', dmxValue: 0, shape: 'open'},
  {id: 'g1', labelPt: 'Gobo 2', labelEn: 'Gobo 2', dmxValue: 12, shape: 'star'},
  {id: 'g2', labelPt: 'Gobo 3', labelEn: 'Gobo 3', dmxValue: 20, shape: 'dots_circle'},
  {id: 'g3', labelPt: 'Gobo 4', labelEn: 'Gobo 4', dmxValue: 28, shape: 'triangle'},
  {id: 'g4', labelPt: 'Gobo 5', labelEn: 'Gobo 5', dmxValue: 36, shape: 'spiral'},
  {id: 'g5', labelPt: 'Gobo 6', labelEn: 'Gobo 6', dmxValue: 44, shape: 'turbine'},
  {id: 'g6', labelPt: 'Gobo 7', labelEn: 'Gobo 7', dmxValue: 52, shape: 'wave_bars'},
  {id: 'g7', labelPt: 'Gobo 8', labelEn: 'Gobo 8', dmxValue: 60, shape: 'flower'},
  {id: 'spin_cw', labelPt: 'Roda Normal', labelEn: 'Wheel CW', dmxValue: 155, shape: 'spin_slow', rotating: true},
  {id: 'spin_ccw', labelPt: 'Roda Inversa', labelEn: 'Wheel CCW', dmxValue: 225, shape: 'spin_fast', rotating: true},
];

/**
 * YUER LIGHTING 200W Beam Light CH9 "Pattern"
 * Manual: 0-71 fixed pattern (12 patterns + open), 72-143 pattern dither,
 * 144-199 forward spin (slow->fast), 200-255 reverse spin (slow->fast).
 */
const BEAM_200_GOBO_WHEEL: FixtureGoboSlot[] = [
  {id: 'open', labelPt: 'Aberto', labelEn: 'Open', dmxValue: 0, shape: 'open'},
  {id: 'b1', labelPt: 'Ponto Fino', labelEn: 'Pin Spot', dmxValue: 6, shape: 'dot_small'},
  {id: 'b2', labelPt: 'Anel Túnel', labelEn: 'Tunnel Ring', dmxValue: 11, shape: 'ring'},
  {id: 'b3', labelPt: 'Anel Duplo', labelEn: 'Double Ring', dmxValue: 17, shape: 'double_ring'},
  {id: 'b4', labelPt: '4 Pontos', labelEn: 'Quad Dots', dmxValue: 22, shape: 'quad_dots'},
  {id: 'b5', labelPt: 'Estrela 5', labelEn: '5-Point Star', dmxValue: 28, shape: 'star'},
  {id: 'b6', labelPt: 'Flor', labelEn: 'Flower', dmxValue: 33, shape: 'flower'},
  {id: 'b7', labelPt: 'Turbina', labelEn: 'Turbine', dmxValue: 39, shape: 'turbine'},
  {id: 'b8', labelPt: 'Cruz Aberta', labelEn: 'Broken Cross', dmxValue: 44, shape: 'cross_break'},
  {id: 'b9', labelPt: 'Espiral', labelEn: 'Spiral', dmxValue: 50, shape: 'spiral'},
  {id: 'b10', labelPt: 'Triângulo', labelEn: 'Triangle', dmxValue: 55, shape: 'triangle'},
  {id: 'b11', labelPt: 'Raios Sol', labelEn: 'Sunburst', dmxValue: 61, shape: 'sunburst'},
  {id: 'b12', labelPt: 'Grelha', labelEn: 'Grid', dmxValue: 66, shape: 'grid'},
  {id: 'spin_slow', labelPt: 'Roda Lenta', labelEn: 'Wheel Slow', dmxValue: 155, shape: 'spin_slow', rotating: true},
  {id: 'spin_fast', labelPt: 'Roda Rápida', labelEn: 'Wheel Fast', dmxValue: 192, shape: 'spin_fast', rotating: true},
  {id: 'spin_rev', labelPt: 'Roda Inversa', labelEn: 'Wheel Reverse', dmxValue: 230, shape: 'spin_fast', rotating: true},
];

const GENERIC_SPOT_GOBO_WHEEL: FixtureGoboSlot[] = [
  {id: 'open', labelPt: 'Aberto', labelEn: 'Open', dmxValue: 0, shape: 'open'},
  {id: 'g1', labelPt: 'Anel', labelEn: 'Tunnel Ring', dmxValue: 18, shape: 'ring'},
  {id: 'g2', labelPt: 'Estrela', labelEn: 'Star', dmxValue: 36, shape: 'star'},
  {id: 'g3', labelPt: 'Pontos', labelEn: 'Dot Circle', dmxValue: 54, shape: 'dots_circle'},
  {id: 'g4', labelPt: 'Triângulo', labelEn: 'Triangle', dmxValue: 72, shape: 'triangle'},
  {id: 'g5', labelPt: 'Espiral', labelEn: 'Spiral', dmxValue: 90, shape: 'spiral'},
  {id: 'g6', labelPt: 'Flor', labelEn: 'Flower', dmxValue: 108, shape: 'flower'},
  {id: 'g7', labelPt: 'Turbina', labelEn: 'Turbine', dmxValue: 122, shape: 'turbine'},
  {id: 'spin_slow', labelPt: 'Rot. Lenta', labelEn: 'Slow Spin', dmxValue: 160, shape: 'spin_slow', rotating: true},
  {id: 'spin_fast', labelPt: 'Rot. Rápida', labelEn: 'Fast Spin', dmxValue: 225, shape: 'spin_fast', rotating: true},
];

/**
 * YUER LIGHTING 200W Beam Light CH10 "Prism motor operation" (6+12 prism)
 * Manual: 0-99 off, 100-127 on (fixed), 128-255 rotation from fast to slow.
 */
const BEAM_YUER_6_12_PRISM_WHEEL: FixturePrismSlot[] = [
  {id: 'off', labelPt: 'Sem Prisma', labelEn: 'No Prism', dmxValue: 0, shape: 'off', facets: 1},
  {id: 'p6_12_fix', labelPt: '6+12 Fixo', labelEn: '6+12 Fixed', dmxValue: 114, shape: 'prism_6_12', facets: 18},
  {id: 'p6_12_fast', labelPt: '6+12 Rápido', labelEn: '6+12 Fast', dmxValue: 145, shape: 'prism_6_12_spin', facets: 18, rotating: true},
  {id: 'p6_12_med', labelPt: '6+12 Médio', labelEn: '6+12 Medium', dmxValue: 190, shape: 'prism_6_12_spin', facets: 18, rotating: true},
  {id: 'p6_12_slow', labelPt: '6+12 Lento', labelEn: '6+12 Slow', dmxValue: 235, shape: 'prism_6_12_spin', facets: 18, rotating: true},
];

const BEAM_8_PRISM_WHEEL: FixturePrismSlot[] = [
  {id: 'off', labelPt: 'Sem Prisma', labelEn: 'No Prism', dmxValue: 0, shape: 'off', facets: 1},
  {id: 'p8_fix', labelPt: '8 Facetas Fixo', labelEn: '8-Facet Fixed', dmxValue: 96, shape: 'prism_8', facets: 8},
  {id: 'p8_slow', labelPt: '8 Fac. Lento', labelEn: '8-Facet Slow', dmxValue: 155, shape: 'prism_8_spin', facets: 8, rotating: true},
  {id: 'p8_fast', labelPt: '8 Fac. Rápido', labelEn: '8-Facet Fast', dmxValue: 205, shape: 'prism_8_spin', facets: 8, rotating: true},
  {id: 'p8_rev', labelPt: '8 Fac. Inverso', labelEn: '8-Facet Reverse', dmxValue: 240, shape: 'prism_rev', facets: 8, rotating: true},
];

const BEAM_16_PRISM_WHEEL: FixturePrismSlot[] = [
  {id: 'off', labelPt: 'Sem Prisma', labelEn: 'No Prism', dmxValue: 0, shape: 'off', facets: 1},
  {id: 'p8_fix', labelPt: '8 Facetas Fixo', labelEn: '8-Facet Fixed', dmxValue: 80, shape: 'prism_8', facets: 8},
  {id: 'p16_fix', labelPt: '16 Facetas', labelEn: '16-Facet', dmxValue: 135, shape: 'prism_16', facets: 16},
  {id: 'p8_spin', labelPt: 'Rot. Lenta', labelEn: 'Slow Spin', dmxValue: 185, shape: 'prism_8_spin', facets: 8, rotating: true},
  {id: 'p_fast', labelPt: 'Rot. Rápida', labelEn: 'Fast Spin', dmxValue: 235, shape: 'prism_rev', facets: 16, rotating: true},
];

const SPOT_3_PRISM_WHEEL: FixturePrismSlot[] = [
  {id: 'off', labelPt: 'Sem Prisma', labelEn: 'No Prism', dmxValue: 0, shape: 'off', facets: 1},
  {id: 'p3_fix', labelPt: '3 Facetas Fixo', labelEn: '3-Facet Fixed', dmxValue: 90, shape: 'prism_3', facets: 3},
  {id: 'p3_slow', labelPt: '3 Fac. Lento', labelEn: '3-Facet Slow', dmxValue: 155, shape: 'prism_3_spin', facets: 3, rotating: true},
  {id: 'p3_fast', labelPt: '3 Fac. Rápido', labelEn: '3-Facet Fast', dmxValue: 210, shape: 'prism_3_spin', facets: 3, rotating: true},
  {id: 'p6_alt', labelPt: '6 Fac. / Reverso', labelEn: '6-Facet / Rev', dmxValue: 245, shape: 'prism_6', facets: 6, rotating: true},
];

function isGoboRotationLabel(label: string): boolean {
  return /(rot|spin|rotação|rotacao|rotat|dreh|giro)/i.test(label) && /(gobo)/i.test(label);
}

/**
 * Automatically detects a fixture's Gobo wheel, Gobo rotation, and Prism channels
 * and assigns matching optical projection patterns — works automatically for
 * currently installed robots AND any new moving head added later.
 */
export function resolveFixtureOpticalProfile(fixture: Fixture): FixtureOpticalProfile {
  const labels = fixture.channelLabels?.slice(0, fixture.channelCount) ?? [];
  let goboChannelOffset: number | null = null;
  let goboSpinChannelOffset: number | null = null;
  let prismChannelOffset: number | null = null;

  if (labels.length > 0) {
    labels.forEach((lbl, idx) => {
      const role = resolveFixtureChannelRole(lbl);
      if (role === 'gobo') {
        if (isGoboRotationLabel(lbl)) {
          if (goboSpinChannelOffset === null) goboSpinChannelOffset = idx;
        } else if (goboChannelOffset === null) {
          goboChannelOffset = idx;
        } else if (goboSpinChannelOffset === null) {
          goboSpinChannelOffset = idx;
        }
      } else if (role === 'prism' && prismChannelOffset === null) {
        prismChannelOffset = idx;
      }
    });
  } else if (fixture.type === 'moving_head') {
    // Fallback for generic moving heads patched without explicit channel labels
    if (fixture.channelCount >= 11) goboChannelOffset = 10;
    if (fixture.channelCount >= 12) prismChannelOffset = 11;
  }

  const descriptor = `${fixture.manufacturer || ''} ${fixture.model || ''} ${fixture.name || ''}`.toLowerCase();
  const hasGobo = goboChannelOffset !== null;
  const hasPrism = prismChannelOffset !== null;

  let profileLabel = 'Moving Head Auto';
  let isExactMatch = false;
  let goboWheel: FixtureGoboSlot[] = hasGobo ? GENERIC_SPOT_GOBO_WHEEL : [];
  let prismWheel: FixturePrismSlot[] = hasPrism ? SPOT_3_PRISM_WHEEL : [];

  if (/mh[\s-]?x25/.test(descriptor)) {
    profileLabel = 'MH-X25 LED Spot';
    isExactMatch = true;
    goboWheel = hasGobo ? MH_X25_GOBO_WHEEL : [];
    prismWheel = hasPrism ? SPOT_3_PRISM_WHEEL : [];
  } else if (/(yuer.*200|200\s*w.*beam|beam.*200)/.test(descriptor)) {
    profileLabel = 'YUER 200W Beam (6+12)';
    isExactMatch = true;
    goboWheel = hasGobo ? BEAM_200_GOBO_WHEEL : [];
    prismWheel = hasPrism ? BEAM_YUER_6_12_PRISM_WHEEL : [];
  } else if (/(230w?|260w?|295w?|350w?|sharpy|5r|7r|10r).*beam|beam.*(230|260|295|350|5r|7r|10r)/.test(descriptor)) {
    profileLabel = 'Beam Series (8-Facet)';
    isExactMatch = true;
    goboWheel = hasGobo ? BEAM_200_GOBO_WHEEL : [];
    prismWheel = hasPrism
      ? /(295|350|10r|16\s*f|dual)/.test(descriptor)
        ? BEAM_16_PRISM_WHEEL
        : BEAM_8_PRISM_WHEEL
      : [];
  } else if (/beam/.test(descriptor)) {
    profileLabel = 'Beam Auto (8-Facet)';
    goboWheel = hasGobo ? BEAM_200_GOBO_WHEEL : [];
    prismWheel = hasPrism ? BEAM_8_PRISM_WHEEL : [];
  } else if (/spot|profile|gobo/.test(descriptor)) {
    profileLabel = 'LED Spot Auto';
    goboWheel = hasGobo ? GENERIC_SPOT_GOBO_WHEEL : [];
    prismWheel = hasPrism ? SPOT_3_PRISM_WHEEL : [];
  } else if (fixture.type === 'moving_head') {
    profileLabel = fixture.model || 'Robot Auto';
    goboWheel = hasGobo ? GENERIC_SPOT_GOBO_WHEEL : [];
    prismWheel = hasPrism ? SPOT_3_PRISM_WHEEL : [];
  }

  return {
    fixtureId: fixture.id,
    fixtureName: fixture.name,
    profileLabel,
    isExactMatch,
    hasGobo,
    hasPrism,
    goboChannelOffset,
    goboDmxAddress: goboChannelOffset !== null ? fixture.dmxStart + goboChannelOffset : null,
    goboSpinChannelOffset,
    goboSpinDmxAddress:
      goboSpinChannelOffset !== null ? fixture.dmxStart + goboSpinChannelOffset : null,
    prismChannelOffset,
    prismDmxAddress: prismChannelOffset !== null ? fixture.dmxStart + prismChannelOffset : null,
    goboWheel,
    prismWheel,
  };
}

/**
 * Returns default global gobo & prism wheels merged from the user's current rig
 * so the "Todos os Robots" view always reflects installed projectors.
 */
export function getDefaultGlobalWheels(profiles: FixtureOpticalProfile[]): {
  goboWheel: FixtureGoboSlot[];
  prismWheel: FixturePrismSlot[];
} {
  const longestGobo = profiles.reduce<FixtureGoboSlot[]>(
    (best, p) => (p.goboWheel.length > best.length ? p.goboWheel : best),
    GENERIC_SPOT_GOBO_WHEEL,
  );
  const longestPrism = profiles.reduce<FixturePrismSlot[]>(
    (best, p) => (p.prismWheel.length > best.length ? p.prismWheel : best),
    BEAM_8_PRISM_WHEEL,
  );
  return {goboWheel: longestGobo, prismWheel: longestPrism};
}

/**
 * Maps a raw 0..255 DMX value to the closest gobo wheel slot for a projector.
 * Values <= 4 always resolve to the Open slot (when present).
 */
export function findClosestGoboSlot(
  slots: FixtureGoboSlot[],
  dmxValue: number,
): FixtureGoboSlot | null {
  if (slots.length === 0) return null;
  if (dmxValue <= 4) {
    return slots.find((s) => s.shape === 'open' || s.dmxValue === 0) ?? slots[0];
  }
  const nonZero = slots.filter((s) => s.shape !== 'open' && s.dmxValue > 0);
  const candidates = nonZero.length > 0 ? nonZero : slots;
  return candidates.reduce((best, slot) =>
    Math.abs(slot.dmxValue - dmxValue) < Math.abs(best.dmxValue - dmxValue) ? slot : best,
  );
}

/**
 * Maps a raw 0..255 DMX value to the closest prism slot for a projector.
 * Values <= 4 always resolve to the Off slot (when present).
 */
export function findClosestPrismSlot(
  slots: FixturePrismSlot[],
  dmxValue: number,
): FixturePrismSlot | null {
  if (slots.length === 0) return null;
  if (dmxValue <= 4) {
    return slots.find((s) => s.shape === 'off' || s.dmxValue === 0) ?? slots[0];
  }
  const nonZero = slots.filter((s) => s.shape !== 'off' && s.dmxValue > 0);
  const candidates = nonZero.length > 0 ? nonZero : slots;
  return candidates.reduce((best, slot) =>
    Math.abs(slot.dmxValue - dmxValue) < Math.abs(best.dmxValue - dmxValue) ? slot : best,
  );
}

