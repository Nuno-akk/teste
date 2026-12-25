import type {
  BankScene,
  ChaseDirection,
  ChasePlayStatus,
  ChaseSequence,
  ChaseSpeedUnit,
  ChaseStep,
  ChaseStopBehavior,
  Fixture,
  FixtureComputedOutput,
  SceneBank,
} from '../types/dmx.ts';
import {
  computeDmxFrame,
  mapColorWheelDmxToRgb,
  resolveFixtureChannelRole,
} from './dmxEngine.ts';

export const CHASE_BPM_MIN = 30;
export const CHASE_BPM_MAX = 240;
export const CHASE_STEP_MS_MIN = 150;
export const CHASE_STEP_MS_MAX = 10000;
export const CHASE_FADE_MS_MAX = 5000;

export const DEFAULT_CHASES: ChaseSequence[] = [
  {
    id: 'chase-opening-flow',
    name: 'Abertura & Groove',
    bpm: 112,
    stepMs: 536,
    speedUnit: 'bpm',
    fadeTimeMs: 360,
    direction: 'ping_pong',
    loop: true,
    stopBehavior: 'restore',
    steps: [
      {
        id: 'ch-step-1',
        sourceType: 'scene',
        bankId: 'bank-show-1',
        sceneId: 'sc-warm-doors',
        label: 'Abertura Quente',
        colorTag: '#F59E0B',
      },
      {
        id: 'ch-step-2',
        sourceType: 'scene',
        bankId: 'bank-show-1',
        sceneId: 'sc-ocean-wave',
        label: 'Onda Oceano',
        colorTag: '#06B6D4',
      },
      {
        id: 'ch-step-3',
        sourceType: 'scene',
        bankId: 'bank-show-1',
        sceneId: 'sc-cyan-amber',
        label: 'Groove Ciano / Âmbar',
        colorTag: '#0EA5E9',
      },
      {
        id: 'ch-step-4',
        sourceType: 'scene',
        bankId: 'bank-show-1',
        sceneId: 'sc-deep-uv',
        label: 'Ambiente UV Profundo',
        colorTag: '#4F46E5',
      },
    ],
  },
  {
    id: 'chase-drop-pulse',
    name: 'Drop & Pista',
    bpm: 128,
    stepMs: 469,
    speedUnit: 'bpm',
    fadeTimeMs: 0,
    direction: 'forward',
    loop: true,
    stopBehavior: 'restore',
    steps: [
      {
        id: 'ch-drop-1',
        sourceType: 'scene',
        bankId: 'bank-club-2',
        sceneId: 'sc-festival-drop',
        label: 'Drop de Festival',
        colorTag: '#F59E0B',
      },
      {
        id: 'ch-drop-2',
        sourceType: 'scene',
        bankId: 'bank-club-2',
        sceneId: 'sc-techno-x',
        label: 'Techno Cruz X',
        colorTag: '#F43F5E',
      },
      {
        id: 'ch-drop-3',
        sourceType: 'scene',
        bankId: 'bank-club-2',
        sceneId: 'sc-diamond-split',
        label: 'Diamante Esq./Dir.',
        colorTag: '#10B981',
      },
      {
        id: 'ch-drop-4',
        sourceType: 'scene',
        bankId: 'bank-club-2',
        sceneId: 'sc-solo-spot',
        label: 'Foco Solo ao Centro',
        colorTag: '#FFFFFF',
      },
    ],
  },
  {
    id: 'chase-4m-sunset-lounge',
    name: 'Sunset Lounge · 4:00',
    bpm: 104,
    stepMs: 10000,
    speedUnit: 'ms',
    fadeTimeMs: 2200,
    direction: 'forward',
    loop: true,
    stopBehavior: 'restore',
    steps: [
      {id: 'ch-sun-01', sourceType: 'scene', bankId: 'bank-4m-sunset-lounge', sceneId: 'sc-sun-1-brisa', label: '1 · Brisa Dourada', colorTag: '#F59E0B', durationMs: 20000},
      {id: 'ch-sun-02', sourceType: 'scene', bankId: 'bank-4m-sunset-lounge', sceneId: 'sc-sun-2-coral', label: '2 · Horizonte Coral', colorTag: '#F97316', durationMs: 20000},
      {id: 'ch-sun-03', sourceType: 'scene', bankId: 'bank-4m-sunset-lounge', sceneId: 'sc-sun-3-ambar-mar', label: '3 · Âmbar & Mar', colorTag: '#06B6D4', durationMs: 16000},
      {id: 'ch-sun-04', sourceType: 'scene', bankId: 'bank-4m-sunset-lounge', sceneId: 'sc-sun-4-crepusculo', label: '4 · Crepúsculo Rosa', colorTag: '#EC4899', durationMs: 16000},
      {id: 'ch-sun-05', sourceType: 'scene', bankId: 'bank-4m-sunset-lounge', sceneId: 'sc-sun-2-coral', label: '2 · Horizonte Coral', colorTag: '#F97316', durationMs: 14000},
      {id: 'ch-sun-06', sourceType: 'scene', bankId: 'bank-4m-sunset-lounge', sceneId: 'sc-sun-3-ambar-mar', label: '3 · Âmbar & Mar', colorTag: '#06B6D4', durationMs: 12000},
      {id: 'ch-sun-07', sourceType: 'scene', bankId: 'bank-4m-sunset-lounge', sceneId: 'sc-sun-5-fogo-suave', label: '5 · Fogo Suave', colorTag: '#EF4444', durationMs: 14000},
      {id: 'ch-sun-08', sourceType: 'scene', bankId: 'bank-4m-sunset-lounge', sceneId: 'sc-sun-7-ouro-vivo', label: '7 · Ouro & Prisma', colorTag: '#FACC15', durationMs: 14000},
      {id: 'ch-sun-09', sourceType: 'scene', bankId: 'bank-4m-sunset-lounge', sceneId: 'sc-sun-4-crepusculo', label: '4 · Crepúsculo Rosa', colorTag: '#EC4899', durationMs: 14000},
      {id: 'ch-sun-10', sourceType: 'scene', bankId: 'bank-4m-sunset-lounge', sceneId: 'sc-sun-5-fogo-suave', label: '5 · Fogo Suave', colorTag: '#EF4444', durationMs: 14000},
      {id: 'ch-sun-11', sourceType: 'scene', bankId: 'bank-4m-sunset-lounge', sceneId: 'sc-sun-6-oceano', label: '6 · Bruma Azul', colorTag: '#0EA5E9', durationMs: 18000},
      {id: 'ch-sun-12', sourceType: 'scene', bankId: 'bank-4m-sunset-lounge', sceneId: 'sc-sun-1-brisa', label: '1 · Brisa Dourada', colorTag: '#F59E0B', durationMs: 16000},
      {id: 'ch-sun-13', sourceType: 'scene', bankId: 'bank-4m-sunset-lounge', sceneId: 'sc-sun-7-ouro-vivo', label: '7 · Ouro & Prisma', colorTag: '#FACC15', durationMs: 14000},
      {id: 'ch-sun-14', sourceType: 'scene', bankId: 'bank-4m-sunset-lounge', sceneId: 'sc-sun-4-crepusculo', label: '4 · Crepúsculo Rosa', colorTag: '#EC4899', durationMs: 14000},
      {id: 'ch-sun-15', sourceType: 'scene', bankId: 'bank-4m-sunset-lounge', sceneId: 'sc-sun-6-oceano', label: '6 · Bruma Azul', colorTag: '#0EA5E9', durationMs: 12000},
      {id: 'ch-sun-16', sourceType: 'scene', bankId: 'bank-4m-sunset-lounge', sceneId: 'sc-sun-8-calma-final', label: '8 · Pôr do Sol Calmo', colorTag: '#EA580C', durationMs: 12000},
    ],
  },
  {
    id: 'chase-4m-disco-groove',
    name: 'Disco Groove · 4:00',
    bpm: 122,
    stepMs: 10000,
    speedUnit: 'ms',
    fadeTimeMs: 900,
    direction: 'forward',
    loop: true,
    stopBehavior: 'restore',
    steps: [
      {id: 'ch-dsc-01', sourceType: 'scene', bankId: 'bank-4m-disco-groove', sceneId: 'sc-dsc-1-entrada', label: '1 · Entrada Disco', colorTag: '#EC4899', durationMs: 16000},
      {id: 'ch-dsc-02', sourceType: 'scene', bankId: 'bank-4m-disco-groove', sceneId: 'sc-dsc-2-magenta-ciano', label: '2 · Magenta & Ciano', colorTag: '#06B6D4', durationMs: 16000},
      {id: 'ch-dsc-03', sourceType: 'scene', bankId: 'bank-4m-disco-groove', sceneId: 'sc-dsc-3-verde-lima', label: '3 · Pista Verde & Amarelo', colorTag: '#10B981', durationMs: 14000},
      {id: 'ch-dsc-04', sourceType: 'scene', bankId: 'bank-4m-disco-groove', sceneId: 'sc-dsc-4-diamante-pop', label: '4 · Diamante Pop', colorTag: '#FACC15', durationMs: 14000},
      {id: 'ch-dsc-05', sourceType: 'scene', bankId: 'bank-4m-disco-groove', sceneId: 'sc-dsc-5-brilho-glitter', label: '5 · Glitter Estrela', colorTag: '#FFFFFF', durationMs: 12000},
      {id: 'ch-dsc-06', sourceType: 'scene', bankId: 'bank-4m-disco-groove', sceneId: 'sc-dsc-7-arco-iris', label: '7 · Refrão Arco-Íris', colorTag: '#F97316', durationMs: 12000},
      {id: 'ch-dsc-07', sourceType: 'scene', bankId: 'bank-4m-disco-groove', sceneId: 'sc-dsc-2-magenta-ciano', label: '2 · Magenta & Ciano', colorTag: '#06B6D4', durationMs: 16000},
      {id: 'ch-dsc-08', sourceType: 'scene', bankId: 'bank-4m-disco-groove', sceneId: 'sc-dsc-3-verde-lima', label: '3 · Pista Verde & Amarelo', colorTag: '#10B981', durationMs: 16000},
      {id: 'ch-dsc-09', sourceType: 'scene', bankId: 'bank-4m-disco-groove', sceneId: 'sc-dsc-4-diamante-pop', label: '4 · Diamante Pop', colorTag: '#FACC15', durationMs: 14000},
      {id: 'ch-dsc-10', sourceType: 'scene', bankId: 'bank-4m-disco-groove', sceneId: 'sc-dsc-5-brilho-glitter', label: '5 · Glitter Estrela', colorTag: '#FFFFFF', durationMs: 14000},
      {id: 'ch-dsc-11', sourceType: 'scene', bankId: 'bank-4m-disco-groove', sceneId: 'sc-dsc-6-azul-eletrico', label: '6 · Ponte Azul Elétrico', colorTag: '#2563EB', durationMs: 16000},
      {id: 'ch-dsc-12', sourceType: 'scene', bankId: 'bank-4m-disco-groove', sceneId: 'sc-dsc-1-entrada', label: '1 · Entrada Disco', colorTag: '#EC4899', durationMs: 16000},
      {id: 'ch-dsc-13', sourceType: 'scene', bankId: 'bank-4m-disco-groove', sceneId: 'sc-dsc-7-arco-iris', label: '7 · Refrão Arco-Íris', colorTag: '#F97316', durationMs: 14000},
      {id: 'ch-dsc-14', sourceType: 'scene', bankId: 'bank-4m-disco-groove', sceneId: 'sc-dsc-4-diamante-pop', label: '4 · Diamante Pop', colorTag: '#FACC15', durationMs: 14000},
      {id: 'ch-dsc-15', sourceType: 'scene', bankId: 'bank-4m-disco-groove', sceneId: 'sc-dsc-5-brilho-glitter', label: '5 · Glitter Estrela', colorTag: '#FFFFFF', durationMs: 18000},
      {id: 'ch-dsc-16', sourceType: 'scene', bankId: 'bank-4m-disco-groove', sceneId: 'sc-dsc-8-final-festa', label: '8 · Final de Festa', colorTag: '#F43F5E', durationMs: 18000},
    ],
  },
  {
    id: 'chase-4m-techno-club',
    name: 'Techno Club · 4:00',
    bpm: 132,
    stepMs: 10000,
    speedUnit: 'ms',
    fadeTimeMs: 350,
    direction: 'forward',
    loop: true,
    stopBehavior: 'restore',
    steps: [
      {id: 'ch-tec-01', sourceType: 'scene', bankId: 'bank-4m-techno-club', sceneId: 'sc-tec-1-pulso-uv', label: '1 · Pulso UV Sombrio', colorTag: '#4F46E5', durationMs: 20000},
      {id: 'ch-tec-02', sourceType: 'scene', bankId: 'bank-4m-techno-club', sceneId: 'sc-tec-2-vermelho-laser', label: '2 · Laser Vermelho', colorTag: '#EF4444', durationMs: 16000},
      {id: 'ch-tec-03', sourceType: 'scene', bankId: 'bank-4m-techno-club', sceneId: 'sc-tec-4-cruz-ciano', label: '4 · Cruz Ciano / Azul', colorTag: '#06B6D4', durationMs: 14000},
      {id: 'ch-tec-04', sourceType: 'scene', bankId: 'bank-4m-techno-club', sceneId: 'sc-tec-3-drop-branco', label: '3 · Drop Impacto Branco', colorTag: '#FFFFFF', durationMs: 12000},
      {id: 'ch-tec-05', sourceType: 'scene', bankId: 'bank-4m-techno-club', sceneId: 'sc-tec-5-acid-verde', label: '5 · Acid Verde Neon', colorTag: '#10B981', durationMs: 10000},
      {id: 'ch-tec-06', sourceType: 'scene', bankId: 'bank-4m-techno-club', sceneId: 'sc-tec-7-peak-fogo', label: '7 · Peak Vermelho & Ouro', colorTag: '#F97316', durationMs: 10000},
      {id: 'ch-tec-07', sourceType: 'scene', bankId: 'bank-4m-techno-club', sceneId: 'sc-tec-2-vermelho-laser', label: '2 · Laser Vermelho', colorTag: '#EF4444', durationMs: 12000},
      {id: 'ch-tec-08', sourceType: 'scene', bankId: 'bank-4m-techno-club', sceneId: 'sc-tec-4-cruz-ciano', label: '4 · Cruz Ciano / Azul', colorTag: '#06B6D4', durationMs: 12000},
      {id: 'ch-tec-09', sourceType: 'scene', bankId: 'bank-4m-techno-club', sceneId: 'sc-tec-6-break-indigo', label: '6 · Break Atmosférico', colorTag: '#6366F1', durationMs: 18000},
      {id: 'ch-tec-10', sourceType: 'scene', bankId: 'bank-4m-techno-club', sceneId: 'sc-tec-1-pulso-uv', label: '1 · Pulso UV Sombrio', colorTag: '#4F46E5', durationMs: 20000},
      {id: 'ch-tec-11', sourceType: 'scene', bankId: 'bank-4m-techno-club', sceneId: 'sc-tec-5-acid-verde', label: '5 · Acid Verde Neon', colorTag: '#10B981', durationMs: 14000},
      {id: 'ch-tec-12', sourceType: 'scene', bankId: 'bank-4m-techno-club', sceneId: 'sc-tec-2-vermelho-laser', label: '2 · Laser Vermelho', colorTag: '#EF4444', durationMs: 14000},
      {id: 'ch-tec-13', sourceType: 'scene', bankId: 'bank-4m-techno-club', sceneId: 'sc-tec-3-drop-branco', label: '3 · Drop Impacto Branco', colorTag: '#FFFFFF', durationMs: 12000},
      {id: 'ch-tec-14', sourceType: 'scene', bankId: 'bank-4m-techno-club', sceneId: 'sc-tec-4-cruz-ciano', label: '4 · Cruz Ciano / Azul', colorTag: '#06B6D4', durationMs: 14000},
      {id: 'ch-tec-15', sourceType: 'scene', bankId: 'bank-4m-techno-club', sceneId: 'sc-tec-7-peak-fogo', label: '7 · Peak Vermelho & Ouro', colorTag: '#F97316', durationMs: 20000},
      {id: 'ch-tec-16', sourceType: 'scene', bankId: 'bank-4m-techno-club', sceneId: 'sc-tec-8-foco-outro', label: '8 · Corte & Foco Central', colorTag: '#94A3B8', durationMs: 22000},
    ],
  },
  {
    id: 'chase-4m-galaxy-ballad',
    name: 'Galáxia & Balada · 4:00',
    bpm: 88,
    stepMs: 10000,
    speedUnit: 'ms',
    fadeTimeMs: 3200,
    direction: 'forward',
    loop: true,
    stopBehavior: 'restore',
    steps: [
      {id: 'ch-gal-01', sourceType: 'scene', bankId: 'bank-4m-galaxy-ballad', sceneId: 'sc-gal-1-estrelas', label: '1 · Céu de Estrelas', colorTag: '#38BDF8', durationMs: 20000},
      {id: 'ch-gal-02', sourceType: 'scene', bankId: 'bank-4m-galaxy-ballad', sceneId: 'sc-gal-2-violeta', label: '2 · Nebulosa Violeta', colorTag: '#8B5CF6', durationMs: 18000},
      {id: 'ch-gal-03', sourceType: 'scene', bankId: 'bank-4m-galaxy-ballad', sceneId: 'sc-gal-4-foco-voz', label: '4 · Foco Branco Quente', colorTag: '#FDE68A', durationMs: 16000},
      {id: 'ch-gal-04', sourceType: 'scene', bankId: 'bank-4m-galaxy-ballad', sceneId: 'sc-gal-3-aurora', label: '3 · Aurora Boreal', colorTag: '#10B981', durationMs: 14000},
      {id: 'ch-gal-05', sourceType: 'scene', bankId: 'bank-4m-galaxy-ballad', sceneId: 'sc-gal-5-mar-ciano', label: '5 · Mar de Ciano', colorTag: '#06B6D4', durationMs: 16000},
      {id: 'ch-gal-06', sourceType: 'scene', bankId: 'bank-4m-galaxy-ballad', sceneId: 'sc-gal-7-rosa-suave', label: '7 · Crepúsculo Lilás', colorTag: '#F472B6', durationMs: 14000},
      {id: 'ch-gal-07', sourceType: 'scene', bankId: 'bank-4m-galaxy-ballad', sceneId: 'sc-gal-6-climax-azul', label: '6 · Clímax Branco & Azul', colorTag: '#FFFFFF', durationMs: 14000},
      {id: 'ch-gal-08', sourceType: 'scene', bankId: 'bank-4m-galaxy-ballad', sceneId: 'sc-gal-3-aurora', label: '3 · Aurora Boreal', colorTag: '#10B981', durationMs: 14000},
      {id: 'ch-gal-09', sourceType: 'scene', bankId: 'bank-4m-galaxy-ballad', sceneId: 'sc-gal-2-violeta', label: '2 · Nebulosa Violeta', colorTag: '#8B5CF6', durationMs: 16000},
      {id: 'ch-gal-10', sourceType: 'scene', bankId: 'bank-4m-galaxy-ballad', sceneId: 'sc-gal-4-foco-voz', label: '4 · Foco Branco Quente', colorTag: '#FDE68A', durationMs: 14000},
      {id: 'ch-gal-11', sourceType: 'scene', bankId: 'bank-4m-galaxy-ballad', sceneId: 'sc-gal-5-mar-ciano', label: '5 · Mar de Ciano', colorTag: '#06B6D4', durationMs: 14000},
      {id: 'ch-gal-12', sourceType: 'scene', bankId: 'bank-4m-galaxy-ballad', sceneId: 'sc-gal-6-climax-azul', label: '6 · Clímax Branco & Azul', colorTag: '#FFFFFF', durationMs: 12000},
      {id: 'ch-gal-13', sourceType: 'scene', bankId: 'bank-4m-galaxy-ballad', sceneId: 'sc-gal-3-aurora', label: '3 · Aurora Boreal', colorTag: '#10B981', durationMs: 14000},
      {id: 'ch-gal-14', sourceType: 'scene', bankId: 'bank-4m-galaxy-ballad', sceneId: 'sc-gal-7-rosa-suave', label: '7 · Crepúsculo Lilás', colorTag: '#F472B6', durationMs: 14000},
      {id: 'ch-gal-15', sourceType: 'scene', bankId: 'bank-4m-galaxy-ballad', sceneId: 'sc-gal-1-estrelas', label: '1 · Céu de Estrelas', colorTag: '#38BDF8', durationMs: 14000},
      {id: 'ch-gal-16', sourceType: 'scene', bankId: 'bank-4m-galaxy-ballad', sceneId: 'sc-gal-8-silencio-azul', label: '8 · Brilho Final', colorTag: '#2563EB', durationMs: 16000},
    ],
  },
];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function bpmToStepMs(bpm: number): number {
  const safeBpm = clamp(bpm, CHASE_BPM_MIN, CHASE_BPM_MAX);
  return Math.round(60000 / safeBpm);
}

export function stepMsToBpm(stepMs: number): number {
  const safeMs = clamp(stepMs, CHASE_STEP_MS_MIN, CHASE_STEP_MS_MAX);
  return clamp(Math.round(60000 / safeMs), CHASE_BPM_MIN, CHASE_BPM_MAX);
}

export function resolveBaseStepDurationMs(chase: ChaseSequence): number {
  if (chase.speedUnit === 'ms') {
    return clamp(Math.round(chase.stepMs || 500), CHASE_STEP_MS_MIN, CHASE_STEP_MS_MAX);
  }
  return clamp(bpmToStepMs(chase.bpm || 120), CHASE_STEP_MS_MIN, CHASE_STEP_MS_MAX);
}

export function resolveStepDurationMs(
  chase: ChaseSequence,
  step: ChaseStep | undefined,
): number {
  if (step && typeof step.durationMs === 'number' && Number.isFinite(step.durationMs) && step.durationMs > 0) {
    return clamp(Math.round(step.durationMs), CHASE_STEP_MS_MIN, 60000);
  }
  return resolveBaseStepDurationMs(chase);
}

export function captureUniverseToDmxSnapshot(
  universe: Uint8Array,
  fixtures: Fixture[],
): Record<number, number> {
  const snapshot: Record<number, number> = {};
  const patchedRanges: Array<[number, number]> = fixtures.map((f) => [
    Math.max(1, f.dmxStart),
    Math.min(512, f.dmxStart + f.channelCount - 1),
  ]);

  const isPatchedChannel = (ch1: number) =>
    patchedRanges.some(([start, end]) => ch1 >= start && ch1 <= end);

  for (let i = 0; i < 512; i += 1) {
    const val = clamp(Math.round(universe[i] ?? 0), 0, 255);
    const ch1 = i + 1;
    if (val > 0 || isPatchedChannel(ch1)) {
      snapshot[ch1] = val;
    }
  }
  return snapshot;
}

export function findSceneForStep(
  step: ChaseStep,
  banks: SceneBank[],
): {bank: SceneBank; scene: BankScene} | null {
  if (step.sourceType !== 'scene' || !step.sceneId) return null;
  if (step.bankId) {
    const preferredBank = banks.find((b) => b.id === step.bankId);
    const match = preferredBank?.scenes.find((s) => s.id === step.sceneId);
    if (preferredBank && match) {
      return {bank: preferredBank, scene: match};
    }
  }
  for (const bank of banks) {
    const match = bank.scenes.find((s) => s.id === step.sceneId);
    if (match) {
      return {bank, scene: match};
    }
  }
  return null;
}

export function deriveFixtureOutputsFromUniverse(
  fixtures: Fixture[],
  universe: Uint8Array,
  timeSec: number,
): FixtureComputedOutput[] {
  return fixtures.map((fixture) => {
    const ch = fixture.dmxStart - 1;
    const readOffset = (offset: number): number => {
      const idx = ch + offset;
      if (idx < 0 || idx >= 512) return 0;
      return clamp(universe[idx] ?? 0, 0, 255);
    };

    let panNorm = 0;
    let tiltNorm = 0;
    let r = 0;
    let g = 0;
    let b = 0;
    let w = 0;
    let amber = 0;
    let uv = 0;
    let dimmer = 1;
    let hasExplicitDimmer = false;
    let prismActive = false;
    let prismDmx = 0;
    let beamWidth = 0.72;
    let goboAngle = 0;
    let goboDmx = 0;
    let goboSpinDmx = 0;
    let sawGoboWheel = false;
    let strobeOpen = true;
    let smokeIntensity = 0;

    if (fixture.channelLabels && fixture.channelLabels.length > 0) {
      const count = Math.min(fixture.channelCount, fixture.channelLabels.length);
      for (let offset = 0; offset < count; offset += 1) {
        const val = readOffset(offset);
        const role = resolveFixtureChannelRole(fixture.channelLabels[offset] || '');
        switch (role) {
          case 'pan':
            panNorm = (val / 255) * 2 - 1;
            break;
          case 'tilt':
            tiltNorm = (val / 255) * 2 - 1;
            break;
          case 'dimmer':
            hasExplicitDimmer = true;
            dimmer = val / 255;
            if (fixture.type === 'fogger') {
              smokeIntensity = val / 255;
            }
            break;
          case 'red':
            r = val;
            break;
          case 'green':
            g = val;
            break;
          case 'blue':
            b = val;
            break;
          case 'white':
            w = val;
            break;
          case 'amber':
            amber = val;
            break;
          case 'uv':
            uv = val;
            break;
          case 'color_wheel': {
            const cwRgb = mapColorWheelDmxToRgb(fixture, val);
            r = cwRgb.r;
            g = cwRgb.g;
            b = cwRgb.b;
            break;
          }
          case 'prism':
            prismDmx = val;
            prismActive = val > 4;
            break;
          case 'zoom':
            beamWidth = 0.35 + (val / 255) * 1.05;
            break;
          case 'gobo': {
            const lbl = fixture.channelLabels[offset] || '';
            const isSpinLbl =
              /(rot|spin|rotação|rotacao|rotat|dreh|giro)/i.test(lbl) && /(gobo)/i.test(lbl);
            if (isSpinLbl || sawGoboWheel) {
              goboSpinDmx = val;
            } else {
              sawGoboWheel = true;
              goboDmx = val;
            }
            break;
          }
          case 'strobe':
            if (val >= 20) {
              const rateHz = clamp((val / 255) * 25, 1, 25);
              strobeOpen = Math.sin(timeSec * rateHz * Math.PI * 2) > 0.08;
            }
            break;
          default:
            break;
        }
      }
    } else if (fixture.type === 'moving_head') {
      panNorm = (readOffset(0) / 255) * 2 - 1;
      tiltNorm = (readOffset(2) / 255) * 2 - 1;
      hasExplicitDimmer = true;
      dimmer = readOffset(4) / 255;
      r = readOffset(6);
      g = readOffset(7);
      b = readOffset(8);
      w = readOffset(9);
      goboDmx = readOffset(10);
      prismDmx = readOffset(11);
      prismActive = prismDmx > 4;
      beamWidth = 0.35 + (readOffset(12) / 255) * 1.05;
    } else if (fixture.type === 'led_par' && fixture.channelCount === 6) {
      r = readOffset(0);
      g = readOffset(1);
      b = readOffset(2);
      w = readOffset(3);
      amber = readOffset(4);
      uv = readOffset(5);
      hasExplicitDimmer = true;
      dimmer = Math.max(r, g, b, w, amber, uv) / 255;
    } else if (fixture.type === 'led_par' || fixture.type === 'pixel_bar') {
      hasExplicitDimmer = true;
      dimmer = readOffset(0) / 255;
      r = readOffset(1);
      g = readOffset(2);
      b = readOffset(3);
      w = readOffset(4);
      if (fixture.channelCount >= 8) {
        amber = readOffset(5);
        uv = readOffset(6);
      }
    } else if (fixture.type === 'blinder') {
      hasExplicitDimmer = true;
      dimmer = Math.max(readOffset(0), readOffset(1)) / 255;
      r = 255;
      g = 216;
      b = 158;
      w = 255;
    } else if (fixture.type === 'fogger') {
      hasExplicitDimmer = true;
      smokeIntensity = readOffset(0) / 255;
      dimmer = smokeIntensity;
    }

    if (amber > 0) {
      r = Math.min(255, Math.max(r, amber));
      g = Math.min(255, Math.max(g, Math.round(amber * 0.52)));
    }
    if (uv > 0) {
      r = Math.min(255, Math.max(r, Math.round(uv * 0.42)));
      b = Math.min(255, Math.max(b, uv));
    }

    if (!hasExplicitDimmer) {
      dimmer = Math.max(r, g, b, w) / 255;
    }

    goboAngle =
      goboSpinDmx > 10
        ? timeSec * (goboSpinDmx >= 190 ? -1 : 1) * (0.9 + (goboSpinDmx / 255) * 3.0)
        : goboDmx >= 128
          ? timeSec * (1.1 + ((goboDmx - 128) / 127) * 3.2)
          : 0;

    const prismAngle = !prismActive
      ? 0
      : prismDmx >= 225
        ? -timeSec * 2.4
        : prismDmx >= 140
          ? timeSec * (0.85 + ((prismDmx - 140) / 85) * 2.2)
          : 0;

    return {
      fixtureId: fixture.id,
      panNorm: clamp(panNorm, -1, 1),
      tiltNorm: clamp(tiltNorm, -1, 1),
      panDeg: Math.round(clamp(panNorm, -1, 1) * 270),
      tiltDeg: Math.round(clamp(tiltNorm, -1, 1) * 135),
      r,
      g,
      b,
      w,
      dimmer: clamp(dimmer, 0, 1),
      strobeOpen,
      goboAngle,
      goboDmx,
      goboSpinDmx,
      prismActive,
      prismDmx,
      prismAngle,
      beamWidth,
      smokeIntensity,
    };
  });
}

export function evaluateChaseStepFrame(
  step: ChaseStep,
  fixtures: Fixture[],
  banks: SceneBank[],
  timeSec: number,
  beamCenter?: {centerPan: number; centerTilt: number},
): {universe: Uint8Array; outputs: FixtureComputedOutput[]; scene: BankScene | null} {
  const matched = findSceneForStep(step, banks);
  if (matched) {
    const {scene} = matched;
    const sceneManuals = scene.fixtureManualOverrides || {};
    const effectiveFixtures =
      Object.keys(sceneManuals).length > 0
        ? fixtures.map((f) => {
            const mo = sceneManuals[f.id];
            if (mo && mo.active) {
              return {...f, manualOverride: {...mo}};
            }
            if (f.manualOverride?.active) {
              return {...f, manualOverride: {...f.manualOverride, active: false}};
            }
            return f;
          })
        : fixtures.some((f) => f.manualOverride?.active)
          ? fixtures.map((f) =>
              f.manualOverride?.active
                ? {...f, manualOverride: {...f.manualOverride, active: false}}
                : f,
            )
          : fixtures;

    const effectiveMoveFx = beamCenter
      ? {
          ...scene.moveFx,
          centerPan: beamCenter.centerPan,
          centerTilt: beamCenter.centerTilt,
        }
      : scene.moveFx;

    const frame = computeDmxFrame({
      fixtures: effectiveFixtures,
      moveFx: effectiveMoveFx,
      colorFx: scene.colorFx,
      flashFx: {...scene.flashFx, blackout: false, freeze: false},
      beamFx: scene.beamFx,
      bpm: scene.bpm,
      masterDimmer: scene.masterDimmer,
      timeSec,
      audioEnergy: 0,
      audioPulseActive: false,
      groupDimmers: scene.groupDimmers,
      fixtureDimmers: scene.fixtureDimmers,
      fixtureMutes: scene.fixtureMutes,
      fixtureColors: scene.fixtureColors,
      fixtureUvs: scene.fixtureUvs,
      rawDmxOverrides: scene.rawDmxOverrides,
    });
    return {...frame, scene};
  }

  const universe = new Uint8Array(512);
  if (step.dmxSnapshot) {
    for (const [chKey, val] of Object.entries(step.dmxSnapshot)) {
      const ch = Number(chKey);
      if (Number.isFinite(ch) && ch >= 1 && ch <= 512 && typeof val === 'number') {
        universe[ch - 1] = clamp(Math.round(val), 0, 255);
      }
    }
  }
  const outputs = deriveFixtureOutputsFromUniverse(fixtures, universe, timeSec);
  return {universe, outputs, scene: null};
}

export function interpolateDmxFrames(
  fromUniverse: Uint8Array,
  fromOutputs: FixtureComputedOutput[],
  toUniverse: Uint8Array,
  toOutputs: FixtureComputedOutput[],
  fadeFactor: number,
  blackout: boolean,
): {universe: Uint8Array; outputs: FixtureComputedOutput[]} {
  const t = clamp(fadeFactor, 0, 1);
  const universe = new Uint8Array(512);

  if (blackout) {
    return {
      universe,
      outputs: toOutputs.map((out) => ({
        ...out,
        r: 0,
        g: 0,
        b: 0,
        w: 0,
        dimmer: 0,
        smokeIntensity: 0,
        prismActive: false,
      })),
    };
  }

  if (t >= 1) {
    universe.set(toUniverse);
    return {universe, outputs: toOutputs};
  }

  if (t <= 0) {
    universe.set(fromUniverse);
    return {universe, outputs: fromOutputs};
  }

  for (let i = 0; i < 512; i += 1) {
    const a = fromUniverse[i] ?? 0;
    const b = toUniverse[i] ?? 0;
    universe[i] = clamp(Math.round(lerp(a, b, t)), 0, 255);
  }

  const fromById = new Map<string, FixtureComputedOutput>();
  for (const out of fromOutputs) {
    fromById.set(out.fixtureId, out);
  }

  const outputs: FixtureComputedOutput[] = toOutputs.map((toOut) => {
    const fromOut = fromById.get(toOut.fixtureId);
    if (!fromOut) return toOut;
    const panNorm = lerp(fromOut.panNorm, toOut.panNorm, t);
    const tiltNorm = lerp(fromOut.tiltNorm, toOut.tiltNorm, t);
    return {
      fixtureId: toOut.fixtureId,
      panNorm,
      tiltNorm,
      panDeg: Math.round(panNorm * 270),
      tiltDeg: Math.round(tiltNorm * 135),
      r: Math.round(lerp(fromOut.r, toOut.r, t)),
      g: Math.round(lerp(fromOut.g, toOut.g, t)),
      b: Math.round(lerp(fromOut.b, toOut.b, t)),
      w: Math.round(lerp(fromOut.w, toOut.w, t)),
      dimmer: lerp(fromOut.dimmer, toOut.dimmer, t),
      strobeOpen: t >= 0.5 ? toOut.strobeOpen : fromOut.strobeOpen,
      goboAngle: lerp(fromOut.goboAngle, toOut.goboAngle, t),
      goboDmx: t >= 0.5 ? toOut.goboDmx : fromOut.goboDmx,
      goboSpinDmx: t >= 0.5 ? toOut.goboSpinDmx : fromOut.goboSpinDmx,
      prismActive: t >= 0.5 ? toOut.prismActive : fromOut.prismActive,
      prismDmx: t >= 0.5 ? toOut.prismDmx : fromOut.prismDmx,
      prismAngle: lerp(fromOut.prismAngle ?? 0, toOut.prismAngle ?? 0, t),
      beamWidth: lerp(fromOut.beamWidth, toOut.beamWidth, t),
      smokeIntensity: lerp(fromOut.smokeIntensity, toOut.smokeIntensity, t),
    };
  });

  return {universe, outputs};
}

export interface ChaseEngineState {
  chaseId: string | null;
  status: ChasePlayStatus;
  activeStepIndex: number;
  previousStepIndex: number | null;
  pingPongDir: 1 | -1;
  stepsCompletedInRun: number;
  stepElapsedMs: number;
  lastTickMs: number | null;
  fromUniverse: Uint8Array;
  fromOutputs: FixtureComputedOutput[];
  lastRenderedUniverse: Uint8Array;
  lastRenderedOutputs: FixtureComputedOutput[];
}

export function createInitialChaseEngineState(): ChaseEngineState {
  return {
    chaseId: null,
    status: 'stopped',
    activeStepIndex: 0,
    previousStepIndex: null,
    pingPongDir: 1,
    stepsCompletedInRun: 0,
    stepElapsedMs: 0,
    lastTickMs: null,
    fromUniverse: new Uint8Array(512),
    fromOutputs: [],
    lastRenderedUniverse: new Uint8Array(512),
    lastRenderedOutputs: [],
  };
}

export interface NextStepResolution {
  nextIndex: number;
  nextPingPongDir: 1 | -1;
  finished: boolean;
}

export function computeNextChaseStepIndex(
  currentIndex: number,
  totalSteps: number,
  direction: ChaseDirection,
  loop: boolean,
  pingPongDir: 1 | -1,
  stepsCompletedInRun: number,
  randomFn: () => number = Math.random,
): NextStepResolution {
  if (totalSteps <= 0) {
    return {nextIndex: 0, nextPingPongDir: 1, finished: true};
  }
  if (totalSteps === 1) {
    if (!loop) {
      return {nextIndex: 0, nextPingPongDir: pingPongDir, finished: true};
    }
    return {nextIndex: 0, nextPingPongDir: pingPongDir, finished: false};
  }

  switch (direction) {
    case 'forward': {
      const next = currentIndex + 1;
      if (next >= totalSteps) {
        if (!loop) {
          return {nextIndex: currentIndex, nextPingPongDir: 1, finished: true};
        }
        return {nextIndex: 0, nextPingPongDir: 1, finished: false};
      }
      return {nextIndex: next, nextPingPongDir: 1, finished: false};
    }
    case 'backward': {
      const next = currentIndex - 1;
      if (next < 0) {
        if (!loop) {
          return {nextIndex: currentIndex, nextPingPongDir: -1, finished: true};
        }
        return {nextIndex: totalSteps - 1, nextPingPongDir: -1, finished: false};
      }
      return {nextIndex: next, nextPingPongDir: -1, finished: false};
    }
    case 'ping_pong': {
      if (pingPongDir === 1) {
        if (currentIndex + 1 < totalSteps) {
          return {nextIndex: currentIndex + 1, nextPingPongDir: 1, finished: false};
        }
        return {
          nextIndex: Math.max(0, totalSteps - 2),
          nextPingPongDir: -1,
          finished: false,
        };
      }
      // moving backward (-1)
      if (currentIndex - 1 >= 0) {
        return {nextIndex: currentIndex - 1, nextPingPongDir: -1, finished: false};
      }
      if (!loop) {
        return {nextIndex: 0, nextPingPongDir: 1, finished: true};
      }
      return {
        nextIndex: Math.min(totalSteps - 1, 1),
        nextPingPongDir: 1,
        finished: false,
      };
    }
    case 'random': {
      if (!loop && stepsCompletedInRun + 1 >= totalSteps) {
        return {nextIndex: currentIndex, nextPingPongDir: 1, finished: true};
      }
      let candidate = Math.floor(randomFn() * totalSteps);
      if (candidate === currentIndex) {
        candidate = (currentIndex + 1 + Math.floor(randomFn() * (totalSteps - 1))) % totalSteps;
      }
      return {nextIndex: candidate, nextPingPongDir: 1, finished: false};
    }
  }
}

export function getStartStepIndexForDirection(
  totalSteps: number,
  direction: ChaseDirection,
): {startIndex: number; pingPongDir: 1 | -1} {
  if (totalSteps <= 0) return {startIndex: 0, pingPongDir: 1};
  if (direction === 'backward') {
    return {startIndex: totalSteps - 1, pingPongDir: -1};
  }
  return {startIndex: 0, pingPongDir: 1};
}

export interface ChaseTickOutcome {
  stepChanged: boolean;
  finished: boolean;
  fadeProgress: number;
  stepProgress: number;
  universe: Uint8Array;
  outputs: FixtureComputedOutput[];
  activeStep: ChaseStep;
  activeSceneId: string | null;
}

/**
 * Advances the Chase state using monotonic wall clock `nowMs` (zero cumulative drift)
 * and renders linearly interpolated DMX values + fixture visualizer outputs.
 */
export function advanceAndEvaluateChaseTick(
  engine: ChaseEngineState,
  chase: ChaseSequence,
  fixtures: Fixture[],
  banks: SceneBank[],
  nowMs: number,
  activeTimeSec: number,
  blackout: boolean,
  randomFn: () => number = Math.random,
  beamCenter?: {centerPan: number; centerTilt: number},
): ChaseTickOutcome | null {
  if (chase.steps.length === 0) return null;

  if (engine.activeStepIndex >= chase.steps.length || engine.activeStepIndex < 0) {
    engine.activeStepIndex = 0;
  }

  let stepChanged = false;
  let finished = false;

  if (engine.status === 'playing') {
    if (engine.lastTickMs === null) {
      engine.lastTickMs = nowMs;
    }
    // Protect against computer hibernation jumps while preserving exact frame timing otherwise
    const rawDelta = Math.max(0, nowMs - engine.lastTickMs);
    const deltaMs = rawDelta > 2000 ? 33 : rawDelta;
    engine.lastTickMs = nowMs;
    engine.stepElapsedMs += deltaMs;

    // Carry over sub-frame remainder cleanly so the sequencer never drifts over time
    let guard = 0;
    while (guard < 8) {
      guard += 1;
      const currentStep = chase.steps[engine.activeStepIndex];
      const stepDurationMs = resolveStepDurationMs(chase, currentStep);
      if (engine.stepElapsedMs < stepDurationMs) {
        break;
      }

      const overflowMs = engine.stepElapsedMs - stepDurationMs;
      const resolution = computeNextChaseStepIndex(
        engine.activeStepIndex,
        chase.steps.length,
        chase.direction,
        chase.loop,
        engine.pingPongDir,
        engine.stepsCompletedInRun,
        randomFn,
      );

      if (resolution.finished) {
        finished = true;
        engine.stepElapsedMs = stepDurationMs;
        break;
      }

      // Freeze current blended output as starting point for bumpless fade into the next step
      if (engine.lastRenderedUniverse.length === 512) {
        engine.fromUniverse = new Uint8Array(engine.lastRenderedUniverse);
      }
      if (engine.lastRenderedOutputs.length > 0) {
        engine.fromOutputs = engine.lastRenderedOutputs;
      } else {
        const prevEval = evaluateChaseStepFrame(
          currentStep,
          fixtures,
          banks,
          activeTimeSec,
          beamCenter,
        );
        engine.fromUniverse = prevEval.universe;
        engine.fromOutputs = prevEval.outputs;
      }

      engine.previousStepIndex = engine.activeStepIndex;
      engine.activeStepIndex = resolution.nextIndex;
      engine.pingPongDir = resolution.nextPingPongDir;
      engine.stepsCompletedInRun += 1;
      engine.stepElapsedMs = overflowMs;
      stepChanged = true;
    }
  } else {
    // When paused, keep lastTickMs reset so resuming starts with 0 delta
    engine.lastTickMs = null;
  }

  const targetStep = chase.steps[engine.activeStepIndex] ?? chase.steps[0];
  const stepDurationMs = resolveStepDurationMs(chase, targetStep);
  const fadeMs = clamp(chase.fadeTimeMs, 0, CHASE_FADE_MS_MAX);
  const effectiveFadeMs = Math.min(fadeMs, stepDurationMs);

  const fadeProgress =
    effectiveFadeMs <= 0 ? 1 : clamp(engine.stepElapsedMs / effectiveFadeMs, 0, 1);
  const stepProgress = clamp(engine.stepElapsedMs / Math.max(1, stepDurationMs), 0, 1);

  const targetFrame = evaluateChaseStepFrame(
    targetStep,
    fixtures,
    banks,
    activeTimeSec,
    beamCenter,
  );
  const blended = interpolateDmxFrames(
    engine.fromUniverse,
    engine.fromOutputs,
    targetFrame.universe,
    targetFrame.outputs,
    fadeProgress,
    blackout,
  );

  engine.lastRenderedUniverse = blended.universe;
  engine.lastRenderedOutputs = blended.outputs;

  return {
    stepChanged,
    finished,
    fadeProgress,
    stepProgress,
    universe: blended.universe,
    outputs: blended.outputs,
    activeStep: targetStep,
    activeSceneId: targetStep.sourceType === 'scene' ? targetStep.sceneId ?? null : null,
  };
}

function isPlainObj(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

const VALID_DIRECTIONS = new Set<ChaseDirection>([
  'forward',
  'backward',
  'ping_pong',
  'random',
]);

const VALID_SPEED_UNITS = new Set<ChaseSpeedUnit>(['bpm', 'ms']);
const VALID_STOP_BEHAVIORS = new Set<ChaseStopBehavior>(['restore', 'blackout']);

export function normalizeChasesList(raw: unknown): ChaseSequence[] {
  if (!Array.isArray(raw)) return [];
  const normalized: ChaseSequence[] = [];
  for (const item of raw) {
    if (!isPlainObj(item) || typeof item.id !== 'string' || typeof item.name !== 'string') {
      continue;
    }
    const rawSteps = Array.isArray(item.steps) ? item.steps : [];
    const steps: ChaseStep[] = [];
    for (const s of rawSteps) {
      if (!isPlainObj(s) || typeof s.id !== 'string') continue;
      const sourceType = s.sourceType === 'dmx_snapshot' ? 'dmx_snapshot' : 'scene';
      let dmxSnapshot: Record<number, number> | undefined;
      if (isPlainObj(s.dmxSnapshot)) {
        dmxSnapshot = {};
        for (const [k, v] of Object.entries(s.dmxSnapshot)) {
          const ch = Number(k);
          if (
            Number.isFinite(ch) &&
            ch >= 1 &&
            ch <= 512 &&
            typeof v === 'number' &&
            Number.isFinite(v)
          ) {
            dmxSnapshot[ch] = clamp(Math.round(v), 0, 255);
          }
        }
      }
      steps.push({
        id: s.id,
        sourceType,
        ...(typeof s.bankId === 'string' ? {bankId: s.bankId} : {}),
        ...(typeof s.sceneId === 'string' ? {sceneId: s.sceneId} : {}),
        label: typeof s.label === 'string' && s.label.trim() ? s.label : 'Step',
        colorTag: typeof s.colorTag === 'string' && s.colorTag ? s.colorTag : '#0EA5E9',
        ...(typeof s.durationMs === 'number' &&
        Number.isFinite(s.durationMs) &&
        s.durationMs > 0
          ? {durationMs: clamp(Math.round(s.durationMs), CHASE_STEP_MS_MIN, 60000)}
          : {}),
        ...(dmxSnapshot ? {dmxSnapshot} : {}),
      });
    }

    const bpm =
      typeof item.bpm === 'number' && Number.isFinite(item.bpm)
        ? clamp(Math.round(item.bpm), CHASE_BPM_MIN, CHASE_BPM_MAX)
        : 120;
    const stepMs =
      typeof item.stepMs === 'number' && Number.isFinite(item.stepMs)
        ? clamp(Math.round(item.stepMs), CHASE_STEP_MS_MIN, CHASE_STEP_MS_MAX)
        : bpmToStepMs(bpm);
    const speedUnit: ChaseSpeedUnit = VALID_SPEED_UNITS.has(
      item.speedUnit as ChaseSpeedUnit,
    )
      ? (item.speedUnit as ChaseSpeedUnit)
      : 'bpm';
    const fadeTimeMs =
      typeof item.fadeTimeMs === 'number' && Number.isFinite(item.fadeTimeMs)
        ? clamp(Math.round(item.fadeTimeMs), 0, CHASE_FADE_MS_MAX)
        : 0;
    const direction: ChaseDirection = VALID_DIRECTIONS.has(
      item.direction as ChaseDirection,
    )
      ? (item.direction as ChaseDirection)
      : 'forward';
    const stopBehavior: ChaseStopBehavior = VALID_STOP_BEHAVIORS.has(
      item.stopBehavior as ChaseStopBehavior,
    )
      ? (item.stopBehavior as ChaseStopBehavior)
      : 'restore';

    normalized.push({
      id: item.id,
      name: item.name,
      steps,
      bpm,
      stepMs,
      speedUnit,
      fadeTimeMs,
      direction,
      loop: typeof item.loop === 'boolean' ? item.loop : true,
      stopBehavior,
    });
  }
  return normalized;
}
