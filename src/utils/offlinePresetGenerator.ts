import type {
  BeamFxState,
  ColorFxPattern,
  Fixture,
  MoveFxPattern,
  ShowPreset,
} from '../types/dmx';

export type OfflineEnergyLevel = 'calm' | 'medium' | 'high';

export interface OfflinePresetGeneratorInput {
  prompt: string;
  energy: OfflineEnergyLevel;
  language: 'en' | 'pt-PT';
  currentBpm: number;
  fixtures: Fixture[];
  variation?: number;
}

export interface OfflinePresetGeneratorResult {
  preset: ShowPreset;
  rationale: string;
}

function normalizePromptText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

interface ColorRule {
  pattern: RegExp;
  hex: string;
  complement: string;
  accent: string;
}

const COLOR_RULES: ColorRule[] = [
  {
    pattern: /\b(uv|ultravioleta|ultraviolet|blacklight|luz negra|neon)\b/,
    hex: '#6D28D9',
    complement: '#EC4899',
    accent: '#38BDF8',
  },
  {
    pattern: /\b(ciano|cyan|turquesa|turquoise|agua|aqua)\b/,
    hex: '#06B6D4',
    complement: '#0EA5E9',
    accent: '#FFFFFF',
  },
  {
    pattern: /\b(azul|blue|cobalto|cobalt|marinho|navy|oceano|ocean|mar|sea)\b/,
    hex: '#2563EB',
    complement: '#06B6D4',
    accent: '#93C5FD',
  },
  {
    pattern: /\b(magenta|rosa|pink|fucsia|fuchsia|coral)\b/,
    hex: '#EC4899',
    complement: '#8B5CF6',
    accent: '#F43F5E',
  },
  {
    pattern: /\b(roxo|violeta|purpura|purple|violet|indigo)\b/,
    hex: '#8B5CF6',
    complement: '#38BDF8',
    accent: '#EC4899',
  },
  {
    pattern: /\b(vermelho|red|carmesim|crimson|rubi|ruby|fogo|fire|sangue)\b/,
    hex: '#EF4444',
    complement: '#F59E0B',
    accent: '#FFFFFF',
  },
  {
    pattern: /\b(ambar|amber|dourado|ouro|gold|golden|por do sol|sunset)\b/,
    hex: '#F59E0B',
    complement: '#EA580C',
    accent: '#FEF3C7',
  },
  {
    pattern: /\b(laranja|orange|tangerina|brasa|ember)\b/,
    hex: '#EA580C',
    complement: '#F59E0B',
    accent: '#FDE68A',
  },
  {
    pattern: /\b(verde|green|esmeralda|emerald|lima|lime|menta|mint|floresta)\b/,
    hex: '#10B981',
    complement: '#06B6D4',
    accent: '#A7F3D0',
  },
  {
    pattern: /\b(amarelo|yellow|sol|sun|limao)\b/,
    hex: '#FACC15',
    complement: '#F59E0B',
    accent: '#FFFFFF',
  },
  {
    pattern: /\b(branco|white|gelo|ice|frio|cold|prata|silver|noivos|gala|casamento|wedding)\b/,
    hex: '#F8FAFC',
    complement: '#38BDF8',
    accent: '#FEF3C7',
  },
];

function extractColors(
  norm: string,
  energy: OfflineEnergyLevel,
  variation: number,
): [string, string, string] {
  const matched: string[] = [];
  const matchedRules: ColorRule[] = [];

  for (const rule of COLOR_RULES) {
    if (rule.pattern.test(norm)) {
      if (!matched.includes(rule.hex)) {
        matched.push(rule.hex);
      }
      matchedRules.push(rule);
    }
  }

  if (matched.length >= 3) {
    const offset = variation % matched.length;
    const rotated = matched.map((_, idx) => matched[(idx + offset) % matched.length]);
    return [rotated[0], rotated[1], rotated[2]];
  }

  if (matched.length === 2) {
    const third = matchedRules[0]?.accent || '#FFFFFF';
    if (variation % 2 === 1) {
      return [matched[1], matched[0], third];
    }
    return [matched[0], matched[1], third];
  }

  if (matched.length === 1) {
    const rule = matchedRules[0];
    if (variation % 2 === 1) {
      return [rule.complement, rule.hex, rule.accent];
    }
    return [rule.hex, rule.complement, rule.accent];
  }

  // Fallback mood palettes based on context/energy + variation
  if (/\b(techno|rave|club|eletronica|house|drop|pista|disco)\b/.test(norm)) {
    const clubPalettes: Array<[string, string, string]> = [
      ['#0EA5E9', '#EC4899', '#FFFFFF'],
      ['#EF4444', '#06B6D4', '#FFFFFF'],
      ['#8B5CF6', '#22D3EE', '#F43F5E'],
    ];
    return clubPalettes[variation % clubPalettes.length];
  }

  if (/\b(casamento|wedding|jantar|dinner|lounge|romantic|romantico|valsa|gala)\b/.test(norm)) {
    const warmPalettes: Array<[string, string, string]> = [
      ['#F59E0B', '#FEF3C7', '#FFFFFF'],
      ['#FB7185', '#F59E0B', '#FFFBEB'],
      ['#0EA5E9', '#E0F2FE', '#F8FAFC'],
    ];
    return warmPalettes[variation % warmPalettes.length];
  }

  const fallbackByEnergy: Record<OfflineEnergyLevel, Array<[string, string, string]>> = {
    calm: [
      ['#F59E0B', '#EA580C', '#FDE68A'],
      ['#06B6D4', '#2563EB', '#A5F3FC'],
      ['#8B5CF6', '#38BDF8', '#E0E7FF'],
    ],
    medium: [
      ['#0EA5E9', '#F59E0B', '#FFFFFF'],
      ['#10B981', '#06B6D4', '#FFFFFF'],
      ['#8B5CF6', '#EC4899', '#38BDF8'],
    ],
    high: [
      ['#38BDF8', '#F43F5E', '#FFFFFF'],
      ['#EF4444', '#FACC15', '#FFFFFF'],
      ['#06B6D4', '#EC4899', '#FACC15'],
    ],
  };

  const list = fallbackByEnergy[energy];
  return list[variation % list.length];
}

function selectMovePattern(
  norm: string,
  energy: OfflineEnergyLevel,
  variation: number,
): MoveFxPattern {
  if (/\b(cruz|cross|x-cross|xcross)\b/.test(norm)) return 'cross';
  if (/\b(diamante|diamond)\b/.test(norm)) return 'diamond';
  if (/\b(ballyhoo|hipnotico|caotico|aleatorio)\b/.test(norm)) return 'ballyhoo';
  if (/\b(figura ?8|figure ?8|oito|infinito)\b/.test(norm)) return 'figure8';
  if (/\b(circulo|circle|roda|360)\b/.test(norm)) return 'circle';
  if (/\b(pan|varredura|sweep|horizontal)\b/.test(norm)) return 'pan_sweep';
  if (/\b(tilt|onda|wave|vertical)\b/.test(norm)) return 'tilt_wave';
  if (/\b(centro|center|fixo|parado|static|spot|solo)\b/.test(norm)) return 'snap_home';

  const byEnergy: Record<OfflineEnergyLevel, MoveFxPattern[]> = {
    calm: ['tilt_wave', 'pan_sweep', 'figure8', 'circle'],
    medium: ['figure8', 'circle', 'ballyhoo', 'pan_sweep'],
    high: ['cross', 'diamond', 'ballyhoo', 'figure8'],
  };
  const choices = byEnergy[energy];
  return choices[variation % choices.length];
}

function selectColorPattern(
  norm: string,
  energy: OfflineEnergyLevel,
  variation: number,
): ColorFxPattern {
  if (/\b(arco.?iris|rainbow|festival|carnaval|colorido|multicolor)\b/.test(norm)) {
    return 'rainbow';
  }
  if (/\b(brilho|sparkle|cintil|flash|strobe|estrob|estrela|disco)\b/.test(norm)) {
    return 'sparkle';
  }
  if (/\b(divis|split|esq|dir|left|right|simetric)\b/.test(norm)) {
    return 'split';
  }
  if (/\b(brasa|ember|fogo|fire|fogueira|lento quente)\b/.test(norm)) {
    return 'ember';
  }
  if (/\b(oceano|ocean|mar|sea|agua)\b/.test(norm)) {
    return 'ocean';
  }
  if (/\b(estatico|static|solido|solid|fixo|wash unico)\b/.test(norm)) {
    return 'static_wash';
  }
  if (/\b(pulso|pulse|suave|respir|fade|transicao)\b/.test(norm)) {
    return 'pulse_fade';
  }
  if (/\b(sequencia|chase|alternad|dual)\b/.test(norm)) {
    return 'dual_chase';
  }

  const byEnergy: Record<OfflineEnergyLevel, ColorFxPattern[]> = {
    calm: ['pulse_fade', 'ocean', 'ember', 'static_wash'],
    medium: ['dual_chase', 'pulse_fade', 'split', 'rainbow'],
    high: ['sparkle', 'dual_chase', 'split', 'rainbow'],
  };
  const choices = byEnergy[energy];
  return choices[variation % choices.length];
}

function buildPresetName(
  rawPrompt: string,
  language: 'en' | 'pt-PT',
  movePattern: MoveFxPattern,
  energy: OfflineEnergyLevel,
): string {
  const cleaned = rawPrompt
    .replace(/[^\p{L}\p{N}\s/&+-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length >= 3) {
    const words = cleaned.split(' ').slice(0, 4);
    let candidate = words
      .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
      .join(' ');
    if (candidate.length > 28) {
      candidate = words.slice(0, 3).join(' ');
    }
    if (candidate.length > 28) {
      candidate = `${candidate.slice(0, 26).trim()}…`;
    }
    if (candidate.length >= 3) return candidate;
  }

  if (language === 'pt-PT') {
    const fallbackNames: Record<OfflineEnergyLevel, string> = {
      calm: `Ambiente ${movePattern === 'tilt_wave' ? 'Suave' : 'Lounge'}`,
      medium: 'Groove Offline',
      high: 'Drop Energia',
    };
    return fallbackNames[energy];
  }
  return energy === 'high' ? 'Offline High Drop' : 'Offline Custom Look';
}

export function generateOfflinePreset(
  input: OfflinePresetGeneratorInput,
): OfflinePresetGeneratorResult {
  const {prompt, energy, language, currentBpm, fixtures, variation = 0} = input;
  const norm = normalizePromptText(prompt);

  // Inspect patched equipment capabilities
  const movingHeads = fixtures.filter((f) => f.type === 'moving_head');
  const washCount = fixtures.filter((f) => f.group === 'wash').length;
  const hasGoboCapable = fixtures.some((f) =>
    f.channelLabels?.some((lbl) => /gobo|padrao|pattern/i.test(lbl)),
  );
  const hasPrismCapable = fixtures.some((f) =>
    f.channelLabels?.some((lbl) => /prism|prisma/i.test(lbl)),
  );
  const hasUvCapable = fixtures.some((f) =>
    f.channelLabels?.some((lbl) => /uv|ultra|black|negra/i.test(lbl)),
  );

  // BPM detection or energy curve
  const bpmMatch = /\b(6\d|7\d|8\d|9\d|1\d\d|200)\s*bpm\b/i.exec(prompt);
  const baseBpmByEnergy: Record<OfflineEnergyLevel, number> = {
    calm: clamp(Math.min(currentBpm, 112), 86, 114),
    medium: clamp(currentBpm, 116, 130),
    high: clamp(Math.max(currentBpm, 130), 126, 145),
  };
  const bpm = bpmMatch
    ? clamp(Number(bpmMatch[1]), 60, 200)
    : clamp(baseBpmByEnergy[energy] + ((variation % 3) - 1) * 2, 60, 200);

  const movePattern = selectMovePattern(norm, energy, variation);
  const colorPattern = selectColorPattern(norm, energy, variation);
  const colors = extractColors(norm, energy, variation);

  // Movement tuning scaled to energy + rig
  const moveSpeed =
    energy === 'calm'
      ? 24 + (variation % 3) * 4
      : energy === 'medium'
        ? 48 + (variation % 3) * 6
        : 72 + (variation % 3) * 7;

  const moveSize =
    movePattern === 'snap_home'
      ? 18
      : energy === 'calm'
        ? 45 + (variation % 2) * 8
        : energy === 'medium'
          ? 66 + (variation % 3) * 5
          : 82 + (variation % 2) * 8;

  const fan =
    movePattern === 'cross'
      ? -55
      : movePattern === 'snap_home'
        ? 0
        : energy === 'calm'
          ? 30
          : energy === 'medium'
            ? 50
            : 75;

  // Color timing
  const colorSpeed =
    energy === 'calm' ? 28 + (variation % 3) * 4 : energy === 'medium' ? 52 : 76;
  const colorFade =
    colorPattern === 'sparkle' || colorPattern === 'split'
      ? 20
      : energy === 'calm'
        ? 85
        : energy === 'medium'
          ? 55
          : 30;
  const colorShift = energy === 'calm' ? 35 : energy === 'medium' ? 50 : 68;

  // Optics / Beam FX tuned to hardware capabilities & prompt
  const asksUv = /\b(uv|ultravioleta|ultraviolet|blacklight|luz negra)\b/.test(norm);
  const asksNoGobo = /\b(sem gobo|no gobo)\b/.test(norm);
  const asksGobo = !asksNoGobo && (/\b(gobo|gobos)\b/.test(norm) || (hasGoboCapable && energy !== 'calm'));
  const asksNoPrism = /\b(sem prisma|no prism)\b/.test(norm);
  const asksPrism =
    !asksNoPrism &&
    (/\b(prisma|prism|3 faces|3-facet)\b/.test(norm) ||
      (hasPrismCapable && energy === 'high' && variation % 2 === 0));
  const asksIris =
    /\b(iris|pulso de feixe|beam pulse)\b/.test(norm) ||
    (movingHeads.length > 0 && energy === 'high' && variation % 2 === 1);

  let beamSpread = energy === 'calm' ? 66 : energy === 'medium' ? 46 : 28;
  if (/\b(fino|estreito|tight|narrow|beam|laser)\b/.test(norm)) {
    beamSpread = 24;
  } else if (/\b(largo|aberto|wide|wash|amplo)\b/.test(norm)) {
    beamSpread = 72;
  }

  const beamFx: BeamFxState = {
    goboSpin: Boolean(asksGobo && (movingHeads.length > 0 || fixtures.length === 0)),
    prism: Boolean(asksPrism && (movingHeads.length > 0 || fixtures.length === 0)),
    irisPulse: Boolean(asksIris && (movingHeads.length > 0 || fixtures.length === 0)),
    uvMode: Boolean(asksUv && (hasUvCapable || fixtures.length === 0)),
    beamSpread: clamp(beamSpread, 15, 95),
  };

  const masterDimmer = energy === 'calm' ? 84 : energy === 'medium' ? 95 : 100;
  const name = buildPresetName(prompt, language, movePattern, energy);

  const preset: ShowPreset = {
    id: `offline-ai-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name,
    bpm,
    masterDimmer,
    moveFx: {
      enabled: movingHeads.length > 0 || movePattern !== 'snap_home',
      pattern: movePattern,
      speed: clamp(moveSpeed, 5, 100),
      size: clamp(moveSize, 10, 100),
      fan: clamp(fan, -100, 100),
      centerPan: 50,
      centerTilt: 75,
    },
    colorFx: {
      enabled: true,
      pattern: colorPattern,
      speed: clamp(colorSpeed, 5, 100),
      fade: clamp(colorFade, 0, 100),
      shift: clamp(colorShift, 0, 100),
      colors,
    },
    beamFx,
    isCustom: true,
  };

  const rigParts: string[] = [];
  if (washCount > 0) rigParts.push(`${washCount} Wash`);
  if (movingHeads.length > 0) rigParts.push(`${movingHeads.length} Beam/Spot`);
  const rigLabel = rigParts.length > 0 ? rigParts.join(' + ') : `${fixtures.length} DMX`;

  const opticsActive: string[] = [];
  if (beamFx.goboSpin) opticsActive.push('Gobo');
  if (beamFx.prism) opticsActive.push(language === 'pt-PT' ? 'Prisma' : 'Prism');
  if (beamFx.uvMode) opticsActive.push('UV');
  if (beamFx.irisPulse) opticsActive.push('Íris');

  const rationale =
    language === 'pt-PT'
      ? `Gerado em modo offline para ${rigLabel}: movimento ${movePattern} a ${bpm} BPM com paleta ${colors.join(' / ')}${opticsActive.length > 0 ? ` e ótica ${opticsActive.join(' + ')}` : ''}.`
      : `Generated offline for ${rigLabel}: ${movePattern} motion at ${bpm} BPM with ${colors.join(' / ')} palette${opticsActive.length > 0 ? ` and ${opticsActive.join(' + ')} optics` : ''}.`;

  return {preset, rationale};
}
