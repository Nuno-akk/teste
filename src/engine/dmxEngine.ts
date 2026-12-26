import type {
  BankScene,
  BeamFxState,
  ColorFxPattern,
  ColorFxState,
  Fixture,
  FixtureComputedOutput,
  FixtureOperatingMode,
  FlashFxState,
  GroupDimmerState,
  MoveFxPattern,
  MoveFxState,
  SceneBank,
  ShowPreset,
} from '../types/dmx.ts';

import {type AppLanguage, TRANSLATIONS} from '../i18n/translations.ts';

export const DEFAULT_GROUP_DIMMERS: GroupDimmerState = {
  beam: 100,
  wash: 100,
  fx: 100,
  smoke: 0,
};

export type FixtureChannelRole =
  | 'dimmer'
  | 'red'
  | 'green'
  | 'blue'
  | 'white'
  | 'amber'
  | 'uv'
  | 'strobe'
  | 'macro'
  | 'speed'
  | 'pan'
  | 'pan_fine'
  | 'tilt'
  | 'tilt_fine'
  | 'color_wheel'
  | 'gobo'
  | 'prism'
  | 'zoom'
  | 'unknown';

export function normalizeChannelLabel(label: string): string {
  if (typeof label !== 'string') return '';
  return label
    .trim()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/([a-z])(\d)/g, '$1 $2')
    .replace(/[_/.,-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function resolveFixtureChannelRole(label: string): FixtureChannelRole {
  const s = normalizeChannelLabel(label);
  if (!s) return 'unknown';

  const hasWord = (re: RegExp) => re.test(s);
  const isFine = hasWord(/\b(fine|fino|fina|fin|fein|lsb|16 ?bit)\b/);
  const shortColorMatch = /^(?:coloradd\s+|color\s+|colour\s+|led\s+|ch\s*\d*\s+)?([rgbwa])(?:\s+\d+)?$/.exec(
    s,
  );

  // 1. Speed channels first so "Pan/Tilt Speed" or "Program Speed" don't hijack Pan/Tilt/Dimmer
  if (
    hasWord(
      /\b(speed|velocidade|velocidad|vitesse|geschwindigkeit|velocita|snelheid|predkosc|hiz|spd|vel)\b/,
    ) ||
    s.includes('скорость')
  ) {
    return 'speed';
  }

  // 1b. Dichroic Color Wheel channels (moving heads / beams / spots)
  if (
    hasWord(
      /\b(color ?wheel|colour ?wheel|roda de cores|rueda de color|roue de couleur|farbrad|ruota colori)\b/,
    ) ||
    /^(?:color|colour|cor|farbe|colore|kleur)(?:\s+\d+)?$/.test(s)
  ) {
    return 'color_wheel';
  }

  // 2. Programs / Macros / Control / Modes
  if (
    hasWord(
      /\b(programs?|programas?|internos?|macros?|auto|automatic|automatico|function|funcao|funcoes|funcion|fonction|funktion|funzione|control|controlo|controlle|steuerung|modo|mode|effect|efeito|efecto|effet|effekt|reset|lamp|sound|som|audio|music|musica|musik|rainbow|cto|ctb|cct|kelvin)\b/,
    )
  ) {
    return 'macro';
  }

  // 3. Movement (Pan / Tilt + Fine)
  if (hasWord(/\b(pan|panoramica|schwenk|x ?axis)\b/) || s === 'x') {
    return isFine ? 'pan_fine' : 'pan';
  }
  if (hasWord(/\b(tilt|inclinacao|inclinacion|neigung|bascula|y ?axis)\b/) || s === 'y') {
    return isFine ? 'tilt_fine' : 'tilt';
  }

  // 4. Beam Optics (Gobo / Prism / Zoom / Focus / Iris / Size)
  if (hasWord(/\b(zoom|focus|foco|enfoque|fokus|scharfe|iris|frost|beam|size|tamanho|grosse|groesse)\b/)) {
    return 'zoom';
  }
  if (hasWord(/\b(gobo|gobos|pattern|padrao|patron|motiv)\b/)) {
    return 'gobo';
  }
  if (hasWord(/\b(prism|prisma|prisme)\b/)) {
    return 'prism';
  }

  // 5. Strobe / Shutter
  if (
    hasWord(
      /\b(strobe|strobo|estrob|stroboscope|stroboskop|shutter|obturador|obturateur|verschluss|otturatore|sluiter|flash)\b/,
    )
  ) {
    return 'strobe';
  }

  // 6. Dimmer / Intensity / Smoke Output
  if (
    !isFine &&
    !hasWord(/\b(curve|curva|kurve|mode|modo|offset)\b/) &&
    (hasWord(
      /\b(dimmer|dimm|dim|intensity|intensidade|intensidad|intensite|intensitat|intensita|helligkeit|brilho|brillo|luminosite|master|level|nivel|niveau|atenuador|gradateur|fog|fumo|smoke|humo|fumee|nebel|haze|neblina|nevoa|output|saida)\b/,
    ) ||
      s.includes('диммер') ||
      s.includes('яркость'))
  ) {
    return 'dimmer';
  }

  // 7. LED Color channels (any language + GDTF / FreeStyler shorthand)
  if (
    hasWord(/\b(ultraviolet|ultravioleta|ultra violet|blacklight|black light|luz negra|uv|uva|uvb|violeta|violet|morado|roxo)\b/)
  ) {
    return 'uv';
  }
  if (
    hasWord(/\b(amber|ambar|bernstein|ambra|orange|laranja|naranja)\b/) ||
    shortColorMatch?.[1] === 'a'
  ) {
    return 'amber';
  }
  if (
    hasWord(
      /\b(white|branco|branca|blanco|blanca|blanc|blanche|weiss|bianco|bianca|wit|bialy|beyaz|warm white|cool white|cold white|daylight|ww|cw|nw)\b/,
    ) ||
    shortColorMatch?.[1] === 'w' ||
    s.includes('белый')
  ) {
    return 'white';
  }
  if (
    hasWord(/\b(red|vermelho|vermelha|rojo|roja|rouge|rot|rosso|rossa|rood|czerwony|kirmizi)\b/) ||
    shortColorMatch?.[1] === 'r' ||
    s.includes('красн')
  ) {
    return 'red';
  }
  if (
    hasWord(/\b(green|verde|vert|verte|grun|gruen|groen|zielony|yesil)\b/) ||
    shortColorMatch?.[1] === 'g' ||
    s.includes('зелен')
  ) {
    return 'green';
  }
  if (
    hasWord(/\b(blue|azul|bleu|bleue|blau|blu|blauw|niebieski|mavi)\b/) ||
    shortColorMatch?.[1] === 'b' ||
    s.includes('синий') ||
    s.includes('голуб')
  ) {
    return 'blue';
  }

  return 'unknown';
}

export interface ColorWheelSlot {
  label: string;
  dmx: number;
  minDmx: number;
  maxDmx: number;
  r: number;
  g: number;
  b: number;
  isWhite?: boolean;
}

/**
 * Stairville MH-X25 LED Spot (12CH, CH6 "Roda de cores")
 * Fixed dichroic color positions (avoids 128-255 rainbow spin range).
 */
const MH_X25_COLOR_WHEEL: ColorWheelSlot[] = [
  {label: 'Open White', dmx: 0, minDmx: 0, maxDmx: 4, r: 255, g: 255, b: 255, isWhite: true},
  {label: 'Yellow', dmx: 7, minDmx: 5, maxDmx: 9, r: 255, g: 225, b: 0},
  {label: 'Pink / Magenta', dmx: 12, minDmx: 10, maxDmx: 14, r: 255, g: 45, b: 175},
  {label: 'Green', dmx: 17, minDmx: 15, maxDmx: 19, r: 0, g: 210, b: 60},
  {label: 'Orange / Amber', dmx: 22, minDmx: 20, maxDmx: 24, r: 255, g: 125, b: 30},
  {label: 'Light Blue / Cyan', dmx: 27, minDmx: 25, maxDmx: 29, r: 40, g: 195, b: 255},
  {label: 'Yellow-Green / Lime', dmx: 32, minDmx: 30, maxDmx: 34, r: 130, g: 240, b: 20},
  {label: 'Red', dmx: 37, minDmx: 35, maxDmx: 39, r: 255, g: 20, b: 20},
  {label: 'Blue', dmx: 42, minDmx: 40, maxDmx: 44, r: 25, g: 80, b: 255},
];

/**
 * YUER LIGHTING 200W Beam Light (13CH, CH8 "color")
 * Manual: 0-139 Color selection (8 colors + open), 140-197 forward scroll, 198-255 reverse scroll.
 * Exact per-slot thresholds are not listed in the manual table, so this uses the standard
 * 8-position firmware layout inside 0-79 (strictly safe inside 0-139).
 */
const BEAM_200_COLOR_WHEEL: ColorWheelSlot[] = [
  {label: 'Open White', dmx: 0, minDmx: 0, maxDmx: 9, r: 255, g: 255, b: 255, isWhite: true},
  {label: 'Red', dmx: 15, minDmx: 10, maxDmx: 19, r: 255, g: 20, b: 20},
  {label: 'Yellow', dmx: 25, minDmx: 20, maxDmx: 29, r: 255, g: 225, b: 0},
  {label: 'Blue', dmx: 35, minDmx: 30, maxDmx: 39, r: 25, g: 80, b: 255},
  {label: 'Green', dmx: 45, minDmx: 40, maxDmx: 49, r: 0, g: 210, b: 60},
  {label: 'Orange / Amber', dmx: 55, minDmx: 50, maxDmx: 59, r: 255, g: 130, b: 10},
  {label: 'Pink / Magenta', dmx: 65, minDmx: 60, maxDmx: 69, r: 255, g: 45, b: 175},
  {label: 'Cyan / Light Blue', dmx: 75, minDmx: 70, maxDmx: 79, r: 0, g: 215, b: 240},
];

type ColorWheelFixtureHint = Partial<Pick<Fixture, 'name' | 'model' | 'channelCount'>>;

export function resolveFixtureColorWheelSlots(
  fixture: ColorWheelFixtureHint,
): ColorWheelSlot[] {
  const sig = `${fixture.model ?? ''} ${fixture.name ?? ''}`.toLowerCase();
  if (/mh-?x\s*25|stairville.*x25|x25.*spot/.test(sig)) {
    return MH_X25_COLOR_WHEEL;
  }
  if (/yuer|200\s*w|beam\s*light|beam\s*200|230|sharpy|5r|7r/.test(sig)) {
    return BEAM_200_COLOR_WHEEL;
  }
  if (fixture.channelCount === 12) {
    return MH_X25_COLOR_WHEEL;
  }
  return BEAM_200_COLOR_WHEEL;
}

function perceptualColorDistanceSq(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
): number {
  const rMean = (r1 + r2) * 0.5;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db;
}

function rgbToHueDeg(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d <= 0.0001) return 0;
  let h = 0;
  if (max === r) {
    h = ((g - b) / d) % 6;
  } else if (max === g) {
    h = (b - r) / d + 2;
  } else {
    h = (r - g) / d + 4;
  }
  h *= 60;
  return h < 0 ? h + 360 : h;
}

function circularHueDistance(h1: number, h2: number): number {
  const diff = Math.abs(h1 - h2) % 360;
  return diff > 180 ? 360 - diff : diff;
}

export function mapRgbToColorWheelDmx(
  fixture: ColorWheelFixtureHint,
  r: number,
  g: number,
  b: number,
  options?: {isBlack?: boolean; isWhiteOverride?: boolean},
): number {
  const slots = resolveFixtureColorWheelSlots(fixture);
  const cr = clamp(Math.round(r), 0, 255);
  const cg = clamp(Math.round(g), 0, 255);
  const cb = clamp(Math.round(b), 0, 255);
  const max = Math.max(cr, cg, cb);
  const min = Math.min(cr, cg, cb);

  if (max <= 4) {
    return 0;
  }

  // Normalize brightness so dimmed colors still pick the intended dichroic gel
  const scale = 255 / max;
  const nr = Math.min(255, cr * scale);
  const ng = Math.min(255, cg * scale);
  const nb = Math.min(255, cb * scale);
  const saturation = (max - min) / max;

  if (options?.isWhiteOverride || saturation < 0.22) {
    const whiteSlots = slots.filter((slot) => slot.isWhite);
    if (whiteSlots.length > 0) {
      let bestWhite = whiteSlots[0];
      let bestWhiteDist = Infinity;
      for (const slot of whiteSlots) {
        const d = perceptualColorDistanceSq(nr, ng, nb, slot.r, slot.g, slot.b);
        if (d < bestWhiteDist) {
          bestWhiteDist = d;
          bestWhite = slot;
        }
      }
      return bestWhite.dmx;
    }
    return 0;
  }

  // Prefer saturated dichroic slots using circular hue distance so colors like
  // Emerald (#10B981) -> Green and Crimson Red (#EF4444) -> Red never drift to Cyan/Orange.
  const chromaticSlots = slots.filter((slot) => !slot.isWhite);
  const candidates = chromaticSlots.length > 0 ? chromaticSlots : slots;
  const targetHue = rgbToHueDeg(nr, ng, nb);

  let bestSlot = candidates[0];
  let bestHueDist = Infinity;
  let bestRgbDist = Infinity;
  for (const slot of candidates) {
    const slotHue = rgbToHueDeg(slot.r, slot.g, slot.b);
    const hd = circularHueDistance(targetHue, slotHue);
    const rd = perceptualColorDistanceSq(nr, ng, nb, slot.r, slot.g, slot.b);
    if (hd < bestHueDist - 0.5 || (Math.abs(hd - bestHueDist) <= 0.5 && rd < bestRgbDist)) {
      bestHueDist = hd;
      bestRgbDist = rd;
      bestSlot = slot;
    }
  }
  return bestSlot.dmx;
}

export function mapColorWheelDmxToRgb(
  fixture: ColorWheelFixtureHint,
  dmxValue: number,
): {r: number; g: number; b: number} {
  const slots = resolveFixtureColorWheelSlots(fixture);
  const val = clamp(Math.round(dmxValue), 0, 255);
  const exact = slots.find((slot) => val >= slot.minDmx && val <= slot.maxDmx);
  if (exact) {
    return {r: exact.r, g: exact.g, b: exact.b};
  }
  // Rainbow / spin or unmapped range: snap to nearest defined slot center
  let nearest = slots[0];
  let bestDiff = Infinity;
  for (const slot of slots) {
    const diff = Math.abs(val - slot.dmx);
    if (diff < bestDiff) {
      bestDiff = diff;
      nearest = slot;
    }
  }
  return {r: nearest.r, g: nearest.g, b: nearest.b};
}

export interface FixtureModeChannelProfile {
  modeOffset: number;
  modeLabel: string;
  autoValue: number;
  soundValue: number;
  speedOffset?: number;
  autoSpeedValue?: number;
  soundSpeedValue?: number;
}

/**
 * Resolves the DMX channel offset and safe hardware values for built-in
 * Auto (self-propelled / internal programs) and Sound-Active modes.
 */
export function resolveFixtureModeProfile(
  fixture: Fixture,
): FixtureModeChannelProfile | null {
  if (fixture.type === 'fogger') return null;
  if (!Array.isArray(fixture.channelLabels)) return null;
  const labels = fixture.channelLabels.slice(0, fixture.channelCount);
  if (labels.length === 0) return null;

  const sig = `${fixture.manufacturer ?? ''} ${fixture.model ?? ''} ${fixture.name ?? ''}`.toLowerCase();
  const findIdx = (re: RegExp) =>
    labels.findIndex((lbl) => typeof lbl === 'string' && re.test(normalizeChannelLabel(lbl)));

  // lightmaXX Platinum Line CLUB FOUR (7CH Laser): CH1 0-49 OFF, 50-99 Sound, 100-149 Auto, 150-199 Static, 200-255 Dynamic
  if (/club\s*four|lig0009204|lightmaxx.*club/.test(sig)) {
    return {
      modeOffset: 0,
      modeLabel: labels[0] || 'Mode select',
      autoValue: CLUB_FOUR_DMX_MODES.auto,
      soundValue: CLUB_FOUR_DMX_MODES.sound,
    };
  }

  // YUER LIGHTING 200W Beam Light (13CH): CH12 0-29 DMX, 30-59 Auto 1, 150-179 Voice 1
  if (/yuer|200\s*w.*beam|beam.*200/.test(sig)) {
    const modeIdx = findIdx(/\b(automatico|auto|som|sound|voice|controle por som|self)\b/);
    if (modeIdx >= 0) {
      return {
        modeOffset: modeIdx,
        modeLabel: labels[modeIdx],
        autoValue: 45,
        soundValue: 165,
      };
    }
  }

  // Stairville MH-X25 LED Spot (12CH): CH12 0-7 DMX, 8-23 Program 1, 136-151 Sound 1
  if (/mh-?x\s*25|stairville.*x25|x25.*spot/.test(sig)) {
    const modeIdx = findIdx(/\b(programas?|programs?|internos?|macros?|auto|sound|som)\b/);
    if (modeIdx >= 0) {
      return {
        modeOffset: modeIdx,
        modeLabel: labels[modeIdx],
        autoValue: 16,
        soundValue: 144,
      };
    }
  }

  // Shehds LED Par 18x18W (10CH): CH9 0-50 DMX, 51-100 Color Jump, 201-255 Sound, CH10 Speed
  if (/18\s*x\s*18|shehds/.test(sig)) {
    const modeIdx = findIdx(/\b(macros?|programs?|programas?|mode|modo|auto|sound|som)\b/);
    if (modeIdx >= 0) {
      const speedIdx = labels.findIndex((lbl, i) => {
        if (i === modeIdx) return false;
        const n = normalizeChannelLabel(lbl);
        return /\b(speed|velocidade|spd)\b/.test(n) && !/\b(pan|tilt|pt)\b/.test(n);
      });
      return {
        modeOffset: modeIdx,
        modeLabel: labels[modeIdx],
        autoValue: 75,
        soundValue: 228,
        speedOffset: speedIdx >= 0 ? speedIdx : undefined,
        autoSpeedValue: 128,
        soundSpeedValue: 0,
      };
    }
  }

  // CLS-4 Complete (11CH): CH1 Mode/Programs, CH3 Flash/Speed/Sound Sensitivity
  if (/cls[\s-]*4/.test(sig)) {
    const modeIdx = findIdx(/\b(mode|modo|programs?|programas?|auto|sound|som)\b/);
    if (modeIdx >= 0) {
      const speedIdx = labels.findIndex((lbl, i) => {
        if (i === modeIdx) return false;
        const n = normalizeChannelLabel(lbl);
        return /\b(speed|velocidade|sensitivity|sensibilidade|sound|som)\b/.test(n);
      });
      return {
        modeOffset: modeIdx,
        modeLabel: labels[modeIdx],
        autoValue: 120,
        soundValue: 245,
        speedOffset: speedIdx >= 0 ? speedIdx : undefined,
        autoSpeedValue: 128,
        soundSpeedValue: 180,
      };
    }
  }

  // Generic fallback for any other patched fixture with a program / macro / mode channel
  const genericIdx = labels.findIndex((lbl) => {
    const n = normalizeChannelLabel(lbl);
    if (!n) return false;
    if (/\b(pan|tilt|dimmer|strobe|strobo|shutter|color ?wheel|roda de cores|gobo|prism|prisma|zoom|focus|iris|reset|lamp|special|especiais|7 cores|7 color|rainbow|speed|velocidade)\b/.test(n)) {
      return false;
    }
    return /\b(programs?|programas?|macros?|auto|automatic|automatico|sound|som|audio|music|musica|voice|self|mode|modo|interno|internos)\b/.test(n);
  });

  if (genericIdx < 0) return null;

  const speedIdx = labels.findIndex((lbl, i) => {
    if (i === genericIdx) return false;
    const n = normalizeChannelLabel(lbl);
    return (
      /\b(speed|velocidade|spd|sensitivity|sensibilidade)\b/.test(n) &&
      !/\b(pan|tilt|pt)\b/.test(n)
    );
  });

  return {
    modeOffset: genericIdx,
    modeLabel: labels[genericIdx],
    autoValue: 64,
    soundValue: 240,
    speedOffset: speedIdx >= 0 ? speedIdx : undefined,
    autoSpeedValue: 128,
    soundSpeedValue: 180,
  };
}

export function getFixtureChannelLabels(
  fixture: Fixture,
  lang: AppLanguage = 'en',
): string[] {
  if (Array.isArray(fixture.channelLabels) && fixture.channelLabels.length > 0) {
    return Array.from({length: fixture.channelCount}, (_, i) => {
      return fixture.channelLabels?.[i] || `CH ${i + 1}`;
    });
  }

  const labels = TRANSLATIONS[lang].channelLabels;

  if (fixture.type === 'moving_head') {
    return Array.from(
      {length: fixture.channelCount},
      (_, i) => labels.movingHead[i] || `Aux ${i + 1}`,
    );
  }

  if (fixture.type === 'led_par' || fixture.type === 'pixel_bar') {
    if (fixture.type === 'led_par' && fixture.channelCount === 6) {
      const par6 =
        lang === 'pt-PT'
          ? ['Vermelho', 'Verde', 'Azul', 'Branco', 'Âmbar', 'UV']
          : ['Red', 'Green', 'Blue', 'White', 'Amber', 'UV'];
      return Array.from({length: 6}, (_, i) => par6[i] || `CH ${i + 1}`);
    }
    if (fixture.type === 'led_par' && fixture.channelCount >= 8) {
      const par10 =
        lang === 'pt-PT'
          ? [
              'Dimmer',
              'Vermelho',
              'Verde',
              'Azul',
              'Branco',
              'Âmbar',
              'UV',
              'Strobe',
              'Programas / Macros',
              'Velocidade Programa',
            ]
          : [
              'Dimmer',
              'Red',
              'Green',
              'Blue',
              'White',
              'Amber',
              'UV',
              'Strobe',
              'Color Macros',
              'Program Speed',
            ];
      return Array.from(
        {length: fixture.channelCount},
        (_, i) => par10[i] || labels.ledPar[i] || `Pixel CH ${i + 1}`,
      );
    }
    return Array.from(
      {length: fixture.channelCount},
      (_, i) => labels.ledPar[i] || `Pixel CH ${i + 1}`,
    );
  }

  if (fixture.type === 'blinder') {
    return Array.from(
      {length: fixture.channelCount},
      (_, i) => labels.blinder[i] || `Blinder ${i + 1}`,
    );
  }

  if (fixture.type === 'fogger') {
    return Array.from(
      {length: fixture.channelCount},
      (_, i) => labels.fogger[i] || `${lang === 'pt-PT' ? 'Fumo' : 'Smoke'} ${i + 1}`,
    );
  }

  return Array.from({length: fixture.channelCount}, (_, i) => `CH ${i + 1}`);
}

export const MOVE_FX_CATALOG: Array<{
  id: MoveFxPattern;
  label: string;
  shortDesc: string;
}> = [
  {id: 'circle', label: 'Círculo', shortDesc: 'Varredura contínua 360°'},
  {id: 'figure8', label: 'Figura 8', shortDesc: 'Laço infinito cruzado'},
  {id: 'pan_sweep', label: 'Varredura Pan', shortDesc: 'Varredura horizontal'},
  {id: 'tilt_wave', label: 'Onda Tilt', shortDesc: 'Onda vertical no público'},
  {id: 'cross', label: 'Cruz X', shortDesc: 'Feixes diagonais opostos'},
  {id: 'ballyhoo', label: 'Ballyhoo', shortDesc: 'Arco orgânico multieixo'},
  {id: 'diamond', label: 'Diamante', shortDesc: 'Geometria nítida de 4 pontos'},
  {id: 'snap_home', label: 'Centro Fixo', shortDesc: 'Foco centrado de feixe'},
];

export const COLOR_FX_CATALOG: Array<{
  id: ColorFxPattern;
  label: string;
  shortDesc: string;
  previewGradient: string;
}> = [
  {
    id: 'rainbow',
    label: 'Arco-Íris',
    shortDesc: 'Fluxo de espetro completo',
    previewGradient: 'linear-gradient(135deg, #ef4444, #f59e0b, #10b981, #0ea5e9, #8b5cf6)',
  },
  {
    id: 'dual_chase',
    label: 'Sequência Dupla',
    shortDesc: 'Alternância de duas cores',
    previewGradient: 'linear-gradient(135deg, #0ea5e9 0%, #0ea5e9 48%, #f59e0b 52%, #f59e0b 100%)',
  },
  {
    id: 'pulse_fade',
    label: 'Pulso Suave',
    shortDesc: 'Subida e descida ao ritmo',
    previewGradient: 'linear-gradient(135deg, #0284c7, #38bdf8, #0f172a)',
  },
  {
    id: 'ember',
    label: 'Brasa Quente',
    shortDesc: 'Âmbar quente e carmesim',
    previewGradient: 'linear-gradient(135deg, #dc2626, #ea580c, #facc15)',
  },
  {
    id: 'ocean',
    label: 'Deriva Oceano',
    shortDesc: 'Onda azul-mar e ciano gelo',
    previewGradient: 'linear-gradient(135deg, #0f766e, #0284c7, #67e8f9)',
  },
  {
    id: 'sparkle',
    label: 'Cintilação',
    shortDesc: 'Brilhos brancos de alto contraste',
    previewGradient: 'linear-gradient(135deg, #0ea5e9, #ffffff, #1e293b, #38bdf8)',
  },
  {
    id: 'split',
    label: 'Esq. / Dir.',
    shortDesc: 'Divisão simétrica no palco',
    previewGradient: 'linear-gradient(90deg, #06b6d4 0%, #06b6d4 50%, #f43f5e 50%, #f43f5e 100%)',
  },
  {
    id: 'static_wash',
    label: 'Wash Estático',
    shortDesc: 'Banho sólido de cor primária',
    previewGradient: 'linear-gradient(135deg, #38bdf8, #0284c7)',
  },
];

export const CLUB_FOUR_FIXTURE_ID = 'lightmaxx-club-four-1';

export const CLUB_FOUR_PATTERN_COUNT = 52;

export const CLUB_FOUR_DMX_MODES = {
  off: 0, // CH1: 0–49 Laser OFF
  sound: 75, // CH1: 50–99 Sound Active mode
  auto: 125, // CH1: 100–149 Auto mode
  static: 175, // CH1: 150–199 Static Patterns
  dynamic: 228, // CH1: 200–255 Dynamic Patterns
} as const;

export type ClubFourModeKey = keyof typeof CLUB_FOUR_DMX_MODES;

export function resolveClubFourModeKey(ch1Dmx: number): ClubFourModeKey {
  const v = clamp(Math.round(ch1Dmx), 0, 255);
  if (v < 50) return 'off';
  if (v < 100) return 'sound';
  if (v < 150) return 'auto';
  if (v < 200) return 'static';
  return 'dynamic';
}

export function getClubFourPatternIndex(ch2Dmx: number): number {
  const v = clamp(Math.round(ch2Dmx), 0, 255);
  return Math.min(CLUB_FOUR_PATTERN_COUNT, Math.floor((v / 256) * CLUB_FOUR_PATTERN_COUNT) + 1);
}

export function clubFourPatternIndexToDmx(patternIndex1Based: number): number {
  const idx = clamp(Math.round(patternIndex1Based), 1, CLUB_FOUR_PATTERN_COUNT);
  return clamp(Math.round(((idx - 0.5) / CLUB_FOUR_PATTERN_COUNT) * 255), 0, 255);
}

export function isClubFourLaserFixture(fixture: Fixture): boolean {
  const sig = `${fixture.manufacturer ?? ''} ${fixture.model ?? ''} ${fixture.name ?? ''}`.toLowerCase();
  return /club\s*four|lig0009204|lightmaxx.*club/.test(sig);
}

export function buildClubFourOverrides(
  dmxStart: number,
  values: {
    mode?: number; // CH1
    pattern?: number; // CH2
    x?: number; // CH3
    y?: number; // CH4
    scanSpeed?: number; // CH5 (0=fast, 255=slow)
    dynamicSpeed?: number; // CH6 (0=fast, 255=slow)
    staticSize?: number; // CH7 (0=small, 255=big)
  },
): Record<number, number> {
  const out: Record<number, number> = {};
  if (typeof values.mode === 'number') out[dmxStart] = clamp(Math.round(values.mode), 0, 255);
  if (typeof values.pattern === 'number') out[dmxStart + 1] = clamp(Math.round(values.pattern), 0, 255);
  if (typeof values.x === 'number') out[dmxStart + 2] = clamp(Math.round(values.x), 0, 255);
  if (typeof values.y === 'number') out[dmxStart + 3] = clamp(Math.round(values.y), 0, 255);
  if (typeof values.scanSpeed === 'number') out[dmxStart + 4] = clamp(Math.round(values.scanSpeed), 0, 255);
  if (typeof values.dynamicSpeed === 'number') out[dmxStart + 5] = clamp(Math.round(values.dynamicSpeed), 0, 255);
  if (typeof values.staticSize === 'number') out[dmxStart + 6] = clamp(Math.round(values.staticSize), 0, 255);
  return out;
}

export function remapClubFourOverrides(
  overrides: Record<number, number> | undefined,
  fromStart: number,
  toStart: number,
): Record<number, number> {
  if (!overrides || fromStart === toStart) return overrides ? {...overrides} : {};
  const next: Record<number, number> = {};
  for (const [k, v] of Object.entries(overrides)) {
    const ch = Number(k);
    if (ch >= fromStart && ch < fromStart + 7) {
      next[toStart + (ch - fromStart)] = v;
    } else {
      next[ch] = v;
    }
  }
  return next;
}

export const CLUB_FOUR_CHANNEL_LABELS = [
  'Mode select',
  'Pattern select',
  'X axis position',
  'Y axis position',
  'Scanning speed',
  'Dynamic patterns play speed',
  'Static pattern size',
];

export const CLUB_FOUR_DEFAULT_FIXTURE: Fixture = {
  id: CLUB_FOUR_FIXTURE_ID,
  name: 'Laser Club Four (7CH)',
  model: 'CLUB FOUR',
  manufacturer: 'lightmaXX',
  type: 'moving_head',
  group: 'fx',
  dmxStart: 154,
  channelCount: 7,
  channelLabels: [...CLUB_FOUR_CHANNEL_LABELS],
  xPos: 0.5,
  yPos: 0.14,
  panInvert: false,
  tiltInvert: false,
};

export const DEFAULT_FIXTURES: Fixture[] = [
  {
    id: 'imp-1796125081619-0',
    name: 'LED Par 18x18W #1',
    model: 'LED Par 18x18W',
    manufacturer: 'Shehds',
    type: 'led_par',
    group: 'wash',
    dmxStart: 1,
    channelCount: 10,
    channelLabels: [
      'Dimmer',
      'Red',
      'Green',
      'Blue',
      'White',
      'Amber',
      'UV',
      'Strobe',
      'Color Macros',
      'Program Speed',
    ],
    xPos: 0.46,
    yPos: 0.14,
    panInvert: false,
    tiltInvert: false,
  },
  {
    id: 'imp-1796125081619-1',
    name: 'LED Par 18x18W #2',
    model: 'LED Par 18x18W',
    manufacturer: 'Shehds',
    type: 'led_par',
    group: 'wash',
    dmxStart: 11,
    channelCount: 10,
    channelLabels: [
      'Dimmer',
      'Red',
      'Green',
      'Blue',
      'White',
      'Amber',
      'UV',
      'Strobe',
      'Color Macros',
      'Program Speed',
    ],
    xPos: 0.62,
    yPos: 0.14,
    panInvert: false,
    tiltInvert: false,
    manualOverride: {
      active: false,
      pan: 72,
      tilt: 0,
      dimmer: 100,
      color: '#EF4444',
    },
  },
  {
    id: 'imp-1796125081619-2',
    name: 'LED Par 18x18W #3',
    model: 'LED Par 18x18W',
    manufacturer: 'Shehds',
    type: 'led_par',
    group: 'wash',
    dmxStart: 21,
    channelCount: 10,
    channelLabels: [
      'Dimmer',
      'Red',
      'Green',
      'Blue',
      'White',
      'Amber',
      'UV',
      'Strobe',
      'Color Macros',
      'Program Speed',
    ],
    xPos: 0.78,
    yPos: 0.14,
    panInvert: false,
    tiltInvert: false,
  },
  {
    id: 'imp-1796125081619-3',
    name: 'LED Par 18x18W #4',
    model: 'LED Par 18x18W',
    manufacturer: 'Shehds',
    type: 'led_par',
    group: 'wash',
    dmxStart: 31,
    channelCount: 10,
    channelLabels: [
      'Dimmer',
      'Red',
      'Green',
      'Blue',
      'White',
      'Amber',
      'UV',
      'Strobe',
      'Color Macros',
      'Program Speed',
    ],
    xPos: 0.2,
    yPos: 0.14,
    panInvert: false,
    tiltInvert: false,
  },
  {
    id: 'imp-1796125081619-4',
    name: 'LED Par 18x18W #5',
    model: 'LED Par 18x18W',
    manufacturer: 'Shehds',
    type: 'led_par',
    group: 'wash',
    dmxStart: 41,
    channelCount: 10,
    channelLabels: [
      'Dimmer',
      'Red',
      'Green',
      'Blue',
      'White',
      'Amber',
      'UV',
      'Strobe',
      'Color Macros',
      'Program Speed',
    ],
    xPos: 0.36,
    yPos: 0.14,
    panInvert: false,
    tiltInvert: false,
  },
  {
    id: 'imp-1796125081619-5',
    name: 'LED Par 18x18W #6',
    model: 'LED Par 18x18W',
    manufacturer: 'Shehds',
    type: 'led_par',
    group: 'wash',
    dmxStart: 51,
    channelCount: 10,
    channelLabels: [
      'Dimmer',
      'Red',
      'Green',
      'Blue',
      'White',
      'Amber',
      'UV',
      'Strobe',
      'Color Macros',
      'Program Speed',
    ],
    xPos: 0.52,
    yPos: 0.14,
    panInvert: false,
    tiltInvert: false,
  },
  {
    id: 'imp-1796125081619-6',
    name: 'LED Par 18x18W #7',
    model: 'LED Par 18x18W',
    manufacturer: 'Shehds',
    type: 'led_par',
    group: 'wash',
    dmxStart: 61,
    channelCount: 10,
    channelLabels: [
      'Dimmer',
      'Red',
      'Green',
      'Blue',
      'White',
      'Amber',
      'UV',
      'Strobe',
      'Color Macros',
      'Program Speed',
    ],
    xPos: 0.68,
    yPos: 0.14,
    panInvert: false,
    tiltInvert: false,
  },
  {
    id: 'imp-1796125081619-7',
    name: 'LED Par 18x18W #8',
    model: 'LED Par 18x18W',
    manufacturer: 'Shehds',
    type: 'led_par',
    group: 'wash',
    dmxStart: 71,
    channelCount: 10,
    channelLabels: [
      'Dimmer',
      'Red',
      'Green',
      'Blue',
      'White',
      'Amber',
      'UV',
      'Strobe',
      'Color Macros',
      'Program Speed',
    ],
    xPos: 0.84,
    yPos: 0.14,
    panInvert: false,
    tiltInvert: false,
  },
  {
    id: 'imp-1796128119657-0',
    name: 'CLS-4 Complete (11CH) #1',
    model: 'CLS-4 Complete (11CH)',
    manufacturer: 'Open Fixture Library',
    type: 'led_par',
    group: 'wash',
    dmxStart: 81,
    channelCount: 11,
    channelLabels: [
      'Mode / Programs',
      'Master Dimmer',
      'Flash / Speed / Sound Sensitivity',
      'Red',
      'Green',
      'Blue',
      'White',
      'Amber',
      'UV',
      'Power Out 1',
      'Power Out 2',
    ],
    xPos: 0.84,
    yPos: 0.14,
    panInvert: false,
    tiltInvert: false,
  },
  {
    id: 'imp-1796128119657-1',
    name: 'CLS-4 Complete (11CH) #2',
    model: 'CLS-4 Complete (11CH)',
    manufacturer: 'Open Fixture Library',
    type: 'led_par',
    group: 'wash',
    dmxStart: 92,
    channelCount: 11,
    channelLabels: [
      'Mode / Programs',
      'Master Dimmer',
      'Flash / Speed / Sound Sensitivity',
      'Red',
      'Green',
      'Blue',
      'White',
      'Amber',
      'UV',
      'Power Out 1',
      'Power Out 2',
    ],
    xPos: 0.26,
    yPos: 0.14,
    panInvert: false,
    tiltInvert: false,
  },
  {
    id: 'imp-1796131359907-0',
    name: 'MH-X25 LED Spot #1',
    model: 'MH-X25 LED Spot',
    manufacturer: 'Open Fixture Library',
    type: 'moving_head',
    group: 'beam',
    dmxStart: 103,
    channelCount: 12,
    channelLabels: [
      'Pan',
      'Tilt',
      'Pan fino',
      'Tilt fino',
      'Velocidade de Pan/Tilt',
      'Roda de cores',
      'Shutter / Strobo',
      'Dimmer',
      'Roda de gobos',
      'Rotação do gobo',
      'Funções especiais',
      'Programas internos',
    ],
    xPos: 0.42,
    yPos: 0.14,
    panInvert: false,
    tiltInvert: false,
  },
  {
    id: 'imp-1796131359907-1',
    name: 'MH-X25 LED Spot #2',
    model: 'MH-X25 LED Spot',
    manufacturer: 'Open Fixture Library',
    type: 'moving_head',
    group: 'beam',
    dmxStart: 115,
    channelCount: 12,
    channelLabels: [
      'Pan',
      'Tilt',
      'Pan fino',
      'Tilt fino',
      'Velocidade de Pan/Tilt',
      'Roda de cores',
      'Shutter / Strobo',
      'Dimmer',
      'Roda de gobos',
      'Rotação do gobo',
      'Funções especiais',
      'Programas internos',
    ],
    xPos: 0.58,
    yPos: 0.14,
    panInvert: false,
    tiltInvert: true,
  },
  {
    id: 'imp-1796131790816-0',
    name: '200W Beam Light #1',
    model: '200W Beam Light',
    manufacturer: 'YUER LIGHTING',
    type: 'moving_head',
    group: 'beam',
    dmxStart: 127,
    channelCount: 13,
    channelLabels: [
      'Pan',
      'Pan fino',
      'Tilt',
      'Tilt fino',
      'Velocidade de Pan/Tilt',
      'Dimmer',
      'Strobe',
      'Roda de cores',
      'Roda de gobos',
      'Prisma',
      'Efeito de 7 cores',
      'Modo automático e controle por som',
      'Reset',
    ],
    xPos: 0.74,
    yPos: 0.14,
    panInvert: false,
    tiltInvert: false,
  },
  {
    id: 'imp-1796131790816-1',
    name: '200W Beam Light #2',
    model: '200W Beam Light',
    manufacturer: 'YUER LIGHTING',
    type: 'moving_head',
    group: 'beam',
    dmxStart: 140,
    channelCount: 13,
    channelLabels: [
      'Pan',
      'Pan fino',
      'Tilt',
      'Tilt fino',
      'Velocidade de Pan/Tilt',
      'Dimmer',
      'Strobe',
      'Roda de cores',
      'Roda de gobos',
      'Prisma',
      'Efeito de 7 cores',
      'Modo automático e controle por som',
      'Reset',
    ],
    xPos: 0.16,
    yPos: 0.14,
    panInvert: false,
    tiltInvert: false,
  },
  {
    id: 'imp-1796136213310-0',
    name: 'AF-250',
    model: 'AF-250',
    manufacturer: 'Stairville',
    type: 'fogger',
    group: 'fx',
    dmxStart: 153,
    channelCount: 1,
    channelLabels: ['Fog'],
    xPos: 0.16,
    yPos: 0.8,
    panInvert: false,
    tiltInvert: false,
  },
  CLUB_FOUR_DEFAULT_FIXTURE,
];

export const RIG_SHOW_PRESETS: ShowPreset[] = [
  {
    id: 'preset-rig-sunset-amber',
    name: 'Pôr do Sol Âmbar',
    bpm: 108,
    masterDimmer: 86,
    moveFx: {
      pattern: 'pan_sweep',
      enabled: true,
      speed: 24,
      size: 52,
      fan: 35,
      centerPan: 50,
      centerTilt: 75,
    },
    colorFx: {
      pattern: 'pulse_fade',
      enabled: true,
      speed: 28,
      fade: 90,
      shift: 45,
      colors: ['#F59E0B', '#DC2626', '#FDE68A'],
    },
    beamFx: {
      goboSpin: false,
      prism: false,
      irisPulse: false,
      uvMode: false,
      beamSpread: 68,
    },
  },
  {
    id: 'preset-rig-emerald-prism',
    name: 'Esmeralda & Prisma',
    bpm: 124,
    masterDimmer: 95,
    moveFx: {
      pattern: 'figure8',
      enabled: true,
      speed: 48,
      size: 68,
      fan: 55,
      centerPan: 50,
      centerTilt: 75,
    },
    colorFx: {
      pattern: 'dual_chase',
      enabled: true,
      speed: 50,
      fade: 65,
      shift: 52,
      colors: ['#10B981', '#06B6D4', '#ECFDF5'],
    },
    beamFx: {
      goboSpin: true,
      prism: true,
      irisPulse: false,
      uvMode: false,
      beamSpread: 44,
    },
  },
  {
    id: 'preset-rig-neon-uv',
    name: 'Neon Magenta UV',
    bpm: 126,
    masterDimmer: 94,
    moveFx: {
      pattern: 'circle',
      enabled: true,
      speed: 52,
      size: 70,
      fan: 40,
      centerPan: 50,
      centerTilt: 75,
    },
    colorFx: {
      pattern: 'dual_chase',
      enabled: true,
      speed: 56,
      fade: 55,
      shift: 60,
      colors: ['#8B5CF6', '#EC4899', '#38BDF8'],
    },
    beamFx: {
      goboSpin: true,
      prism: false,
      irisPulse: true,
      uvMode: true,
      beamSpread: 58,
    },
  },
  {
    id: 'preset-rig-crossed-beams',
    name: 'Feixes Cruzados Club',
    bpm: 130,
    masterDimmer: 100,
    moveFx: {
      pattern: 'cross',
      enabled: true,
      speed: 68,
      size: 82,
      fan: -45,
      centerPan: 50,
      centerTilt: 75,
    },
    colorFx: {
      pattern: 'split',
      enabled: true,
      speed: 64,
      fade: 25,
      shift: 50,
      colors: ['#EF4444', '#0EA5E9', '#FFFFFF'],
    },
    beamFx: {
      goboSpin: false,
      prism: true,
      irisPulse: false,
      uvMode: false,
      beamSpread: 24,
    },
  },
  {
    id: 'preset-rig-gala-white-gold',
    name: 'Gala Branco & Ouro',
    bpm: 112,
    masterDimmer: 92,
    moveFx: {
      pattern: 'tilt_wave',
      enabled: true,
      speed: 30,
      size: 46,
      fan: 60,
      centerPan: 50,
      centerTilt: 75,
    },
    colorFx: {
      pattern: 'sparkle',
      enabled: true,
      speed: 34,
      fade: 70,
      shift: 35,
      colors: ['#FEF3C7', '#F59E0B', '#FFFFFF'],
    },
    beamFx: {
      goboSpin: true,
      prism: false,
      irisPulse: false,
      uvMode: false,
      beamSpread: 52,
    },
  },
  {
    id: 'preset-rig-arena-climax',
    name: 'Clímax Arena 360°',
    bpm: 136,
    masterDimmer: 100,
    moveFx: {
      pattern: 'diamond',
      enabled: true,
      speed: 78,
      size: 88,
      fan: 85,
      centerPan: 50,
      centerTilt: 75,
    },
    colorFx: {
      pattern: 'sparkle',
      enabled: true,
      speed: 82,
      fade: 18,
      shift: 75,
      colors: ['#38BDF8', '#FFFFFF', '#F43F5E'],
    },
    beamFx: {
      goboSpin: true,
      prism: true,
      irisPulse: true,
      uvMode: false,
      beamSpread: 34,
    },
  },
  {
    id: 'preset-club-four-tunnel',
    name: 'Laser · Túnel Dinâmico',
    bpm: 128,
    masterDimmer: 100,
    groupDimmers: {beam: 85, wash: 45, fx: 100, smoke: 30},
    moveFx: {
      pattern: 'circle',
      enabled: true,
      speed: 58,
      size: 62,
      fan: 55,
      centerPan: 50,
      centerTilt: 75,
    },
    colorFx: {
      pattern: 'dual_chase',
      enabled: true,
      speed: 62,
      fade: 25,
      shift: 50,
      colors: ['#10B981', '#00E5FF', '#FACC15'],
    },
    beamFx: {
      goboSpin: true,
      prism: true,
      irisPulse: false,
      uvMode: false,
      beamSpread: 78,
    },
  },
  {
    id: 'preset-club-four-fan',
    name: 'Laser · Leque Verde/Azul',
    bpm: 120,
    masterDimmer: 95,
    groupDimmers: {beam: 70, wash: 55, fx: 100, smoke: 25},
    moveFx: {
      pattern: 'pan_sweep',
      enabled: true,
      speed: 36,
      size: 54,
      fan: 40,
      centerPan: 50,
      centerTilt: 75,
    },
    colorFx: {
      pattern: 'ocean',
      enabled: true,
      speed: 38,
      fade: 62,
      shift: 35,
      colors: ['#10B981', '#0EA5E9', '#38BDF8'],
    },
    beamFx: {
      goboSpin: false,
      prism: false,
      irisPulse: false,
      uvMode: false,
      beamSpread: 88,
    },
  },
  {
    id: 'preset-club-four-auto',
    name: 'Laser · Modo Automático',
    bpm: 124,
    masterDimmer: 100,
    groupDimmers: {beam: 60, wash: 50, fx: 100, smoke: 20},
    moveFx: {
      pattern: 'figure8',
      enabled: true,
      speed: 48,
      size: 58,
      fan: 50,
      centerPan: 50,
      centerTilt: 75,
    },
    colorFx: {
      pattern: 'rainbow',
      enabled: true,
      speed: 48,
      fade: 45,
      shift: 45,
      colors: ['#EF4444', '#10B981', '#38BDF8'],
    },
    beamFx: {
      goboSpin: true,
      prism: false,
      irisPulse: false,
      uvMode: false,
      beamSpread: 72,
    },
  },
  {
    id: 'preset-club-four-sound',
    name: 'Laser · Modo Som',
    bpm: 130,
    masterDimmer: 100,
    groupDimmers: {beam: 85, wash: 65, fx: 100, smoke: 30},
    moveFx: {
      pattern: 'diamond',
      enabled: true,
      speed: 70,
      size: 68,
      fan: 75,
      centerPan: 50,
      centerTilt: 75,
    },
    colorFx: {
      pattern: 'sparkle',
      enabled: true,
      speed: 76,
      fade: 18,
      shift: 65,
      colors: ['#EF4444', '#FACC15', '#10B981'],
    },
    beamFx: {
      goboSpin: true,
      prism: true,
      irisPulse: true,
      uvMode: false,
      beamSpread: 85,
    },
  },
];

const BASE_SHOW_PRESETS: ShowPreset[] = [
  {
    id: 'preset-drop-cyan',
    name: 'Drop Ciano / Âmbar',
    bpm: 128,
    masterDimmer: 100,
    moveFx: {
      pattern: 'figure8',
      enabled: true,
      speed: 62,
      size: 74,
      fan: 38,
      centerPan: 50,
      centerTilt: 75,
    },
    colorFx: {
      pattern: 'dual_chase',
      enabled: true,
      speed: 58,
      fade: 45,
      shift: 42,
      colors: ['#0EA5E9', '#F59E0B', '#FFFFFF'],
    },
    beamFx: {
      goboSpin: false,
      prism: false,
      irisPulse: false,
      uvMode: false,
      beamSpread: 45,
    },
  },
  {
    id: 'preset-ballyhoo',
    name: 'Festival Ballyhoo',
    bpm: 132,
    masterDimmer: 100,
    moveFx: {
      pattern: 'ballyhoo',
      enabled: true,
      speed: 70,
      size: 85,
      fan: 65,
      centerPan: 50,
      centerTilt: 75,
    },
    colorFx: {
      pattern: 'rainbow',
      enabled: true,
      speed: 66,
      fade: 72,
      shift: 55,
      colors: ['#38BDF8', '#F43F5E', '#FACC15'],
    },
    beamFx: {
      goboSpin: true,
      prism: true,
      irisPulse: false,
      uvMode: false,
      beamSpread: 60,
    },
  },
  {
    id: 'preset-warm-intro',
    name: 'Intro Quente',
    bpm: 118,
    masterDimmer: 82,
    moveFx: {
      pattern: 'tilt_wave',
      enabled: true,
      speed: 28,
      size: 48,
      fan: 25,
      centerPan: 50,
      centerTilt: 75,
    },
    colorFx: {
      pattern: 'ember',
      enabled: true,
      speed: 32,
      fade: 85,
      shift: 30,
      colors: ['#F59E0B', '#EA580C', '#FDE68A'],
    },
    beamFx: {
      goboSpin: false,
      prism: false,
      irisPulse: false,
      uvMode: false,
      beamSpread: 70,
    },
  },
  {
    id: 'preset-ocean-drift',
    name: 'Deriva Oceano',
    bpm: 122,
    masterDimmer: 92,
    moveFx: {
      pattern: 'circle',
      enabled: true,
      speed: 40,
      size: 64,
      fan: 45,
      centerPan: 50,
      centerTilt: 75,
    },
    colorFx: {
      pattern: 'ocean',
      enabled: true,
      speed: 44,
      fade: 88,
      shift: 48,
      colors: ['#06B6D4', '#0284C7', '#14B8A6'],
    },
    beamFx: {
      goboSpin: true,
      prism: false,
      irisPulse: true,
      uvMode: false,
      beamSpread: 55,
    },
  },
  {
    id: 'preset-techno-cross',
    name: 'Techno Cruz X',
    bpm: 138,
    masterDimmer: 100,
    moveFx: {
      pattern: 'cross',
      enabled: true,
      speed: 80,
      size: 80,
      fan: -60,
      centerPan: 50,
      centerTilt: 75,
    },
    colorFx: {
      pattern: 'sparkle',
      enabled: true,
      speed: 78,
      fade: 15,
      shift: 65,
      colors: ['#FFFFFF', '#0EA5E9', '#1E293B'],
    },
    beamFx: {
      goboSpin: false,
      prism: true,
      irisPulse: false,
      uvMode: false,
      beamSpread: 28,
    },
  },
  {
    id: 'preset-diamond-fan',
    name: 'Leque Diamante',
    bpm: 126,
    masterDimmer: 96,
    moveFx: {
      pattern: 'diamond',
      enabled: true,
      speed: 54,
      size: 72,
      fan: 80,
      centerPan: 50,
      centerTilt: 75,
    },
    colorFx: {
      pattern: 'split',
      enabled: true,
      speed: 50,
      fade: 30,
      shift: 50,
      colors: ['#38BDF8', '#F43F5E', '#FFFFFF'],
    },
    beamFx: {
      goboSpin: true,
      prism: false,
      irisPulse: false,
      uvMode: false,
      beamSpread: 40,
    },
  },
  {
    id: 'preset-deep-uv',
    name: 'Lounge UV Profundo',
    bpm: 120,
    masterDimmer: 88,
    moveFx: {
      pattern: 'pan_sweep',
      enabled: true,
      speed: 34,
      size: 60,
      fan: 20,
      centerPan: 50,
      centerTilt: 75,
    },
    colorFx: {
      pattern: 'pulse_fade',
      enabled: true,
      speed: 38,
      fade: 80,
      shift: 35,
      colors: ['#4F46E5', '#2563EB', '#06B6D4'],
    },
    beamFx: {
      goboSpin: false,
      prism: true,
      irisPulse: true,
      uvMode: true,
      beamSpread: 65,
    },
  },
  {
    id: 'preset-solo-center',
    name: 'Foco ao Centro',
    bpm: 124,
    masterDimmer: 100,
    moveFx: {
      pattern: 'snap_home',
      enabled: true,
      speed: 50,
      size: 20,
      fan: 0,
      centerPan: 50,
      centerTilt: 75,
    },
    colorFx: {
      pattern: 'static_wash',
      enabled: true,
      speed: 40,
      fade: 50,
      shift: 0,
      colors: ['#F8FAFC', '#F59E0B', '#38BDF8'],
    },
    beamFx: {
      goboSpin: false,
      prism: false,
      irisPulse: false,
      uvMode: false,
      beamSpread: 32,
    },
  },
];

export const DEFAULT_PRESETS: ShowPreset[] = [...RIG_SHOW_PRESETS, ...BASE_SHOW_PRESETS];

function sceneFromPreset(
  preset: ShowPreset,
  id: string,
  name: string,
  colorTag: string,
  extra?: Partial<BankScene>,
): BankScene {
  return {
    id,
    name,
    colorTag,
    fadePercent: preset.colorFx.fade,
    moveFx: {...preset.moveFx},
    colorFx: {
      ...preset.colorFx,
      colors: [...preset.colorFx.colors] as [string, string, string],
    },
    beamFx: {...preset.beamFx},
    flashFx: {
      blinder: false,
      strobe: false,
      strobeRate: 14,
      smoke: false,
      freeze: false,
      blackout: false,
    },
    bpm: preset.bpm,
    masterDimmer: preset.masterDimmer,
    groupDimmers: {...DEFAULT_GROUP_DIMMERS},
    fixtureDimmers: {},
    fixtureMutes: {},
    fixtureColors: {},
    rawDmxOverrides: {},
    ...extra,
  };
}

export const DEFAULT_BANKS: SceneBank[] = [
  {
    id: 'bank-show-1',
    name: 'Bank 1 · Abertura',
    color: '#0EA5E9',
    scenes: [
      sceneFromPreset(BASE_SHOW_PRESETS[2], 'sc-warm-doors', 'Abertura Quente', '#F59E0B', {
        groupDimmers: {beam: 45, wash: 100, fx: 0, smoke: 0},
      }),
      sceneFromPreset(BASE_SHOW_PRESETS[3], 'sc-ocean-wave', 'Onda Oceano', '#06B6D4'),
      sceneFromPreset(BASE_SHOW_PRESETS[0], 'sc-cyan-amber', 'Groove Ciano / Âmbar', '#0EA5E9'),
      sceneFromPreset(BASE_SHOW_PRESETS[6], 'sc-deep-uv', 'Ambiente UV Profundo', '#4F46E5'),
    ],
  },
  {
    id: 'bank-club-2',
    name: 'Bank 2 · Drop & Pista',
    color: '#F59E0B',
    scenes: [
      sceneFromPreset(BASE_SHOW_PRESETS[1], 'sc-festival-drop', 'Drop de Festival', '#F59E0B', {
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 35},
      }),
      sceneFromPreset(BASE_SHOW_PRESETS[4], 'sc-techno-x', 'Techno Cruz X', '#F43F5E'),
      sceneFromPreset(BASE_SHOW_PRESETS[5], 'sc-diamond-split', 'Diamante Esq./Dir.', '#10B981'),
      sceneFromPreset(BASE_SHOW_PRESETS[7], 'sc-solo-spot', 'Foco Solo ao Centro', '#FFFFFF', {
        groupDimmers: {beam: 100, wash: 25, fx: 0, smoke: 0},
      }),
    ],
  },
  {
    id: 'bank-4m-sunset-lounge',
    name: 'Bank 3 · Sunset Lounge (4m)',
    color: '#F59E0B',
    scenes: [
      {
        id: 'sc-sun-1-brisa',
        name: '1 · Brisa Dourada',
        colorTag: '#F59E0B',
        fadePercent: 88,
        bpm: 104,
        masterDimmer: 82,
        moveFx: {pattern: 'pan_sweep', enabled: true, speed: 18, size: 38, fan: 25, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'static_wash', enabled: true, speed: 20, fade: 88, shift: 15, colors: ['#F59E0B', '#FDE68A', '#EA580C']},
        beamFx: {goboSpin: false, prism: false, irisPulse: false, uvMode: false, beamSpread: 55, goboValue: 0, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 12, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 55, wash: 100, fx: 0, smoke: 0},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-sun-2-coral',
        name: '2 · Horizonte Coral',
        colorTag: '#F97316',
        fadePercent: 85,
        bpm: 104,
        masterDimmer: 86,
        moveFx: {pattern: 'tilt_wave', enabled: true, speed: 22, size: 42, fan: 40, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'pulse_fade', enabled: true, speed: 24, fade: 85, shift: 35, colors: ['#EA580C', '#F43F5E', '#F59E0B']},
        beamFx: {goboSpin: false, prism: false, irisPulse: false, uvMode: false, beamSpread: 50, goboValue: 0, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 12, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 70, wash: 100, fx: 0, smoke: 0},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-sun-3-ambar-mar',
        name: '3 · Âmbar & Mar',
        colorTag: '#06B6D4',
        fadePercent: 82,
        bpm: 104,
        masterDimmer: 88,
        moveFx: {pattern: 'circle', enabled: true, speed: 24, size: 48, fan: 45, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'split', enabled: true, speed: 28, fade: 82, shift: 50, colors: ['#F59E0B', '#06B6D4', '#EA580C']},
        beamFx: {goboSpin: true, prism: false, irisPulse: false, uvMode: false, beamSpread: 44, goboValue: 22, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 12, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 85, wash: 95, fx: 0, smoke: 0},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-sun-4-crepusculo',
        name: '4 · Crepúsculo Rosa',
        colorTag: '#EC4899',
        fadePercent: 84,
        bpm: 104,
        masterDimmer: 90,
        moveFx: {pattern: 'figure8', enabled: true, speed: 28, size: 52, fan: 55, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'dual_chase', enabled: true, speed: 30, fade: 84, shift: 55, colors: ['#EC4899', '#F59E0B', '#6366F1']},
        beamFx: {goboSpin: true, prism: true, irisPulse: false, uvMode: false, beamSpread: 48, goboValue: 33, prismValue: 114},
        flashFx: {blinder: false, strobe: false, strobeRate: 12, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 90, wash: 95, fx: 0, smoke: 15},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-sun-5-fogo-suave',
        name: '5 · Fogo Suave',
        colorTag: '#EF4444',
        fadePercent: 78,
        bpm: 104,
        masterDimmer: 94,
        moveFx: {pattern: 'diamond', enabled: true, speed: 34, size: 56, fan: 60, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'ember', enabled: true, speed: 36, fade: 78, shift: 45, colors: ['#EF4444', '#F59E0B', '#FDE68A']},
        beamFx: {goboSpin: true, prism: true, irisPulse: false, uvMode: false, beamSpread: 40, goboValue: 50, prismValue: 190},
        flashFx: {blinder: false, strobe: false, strobeRate: 12, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 25, smoke: 20},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-sun-6-oceano',
        name: '6 · Bruma Azul',
        colorTag: '#0EA5E9',
        fadePercent: 90,
        bpm: 104,
        masterDimmer: 84,
        moveFx: {pattern: 'pan_sweep', enabled: true, speed: 16, size: 46, fan: 35, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'ocean', enabled: true, speed: 20, fade: 90, shift: 60, colors: ['#0EA5E9', '#2563EB', '#06B6D4']},
        beamFx: {goboSpin: false, prism: true, irisPulse: false, uvMode: false, beamSpread: 58, goboValue: 11, prismValue: 114},
        flashFx: {blinder: false, strobe: false, strobeRate: 12, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 80, wash: 90, fx: 0, smoke: 10},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-sun-7-ouro-vivo',
        name: '7 · Ouro & Prisma',
        colorTag: '#FACC15',
        fadePercent: 80,
        bpm: 104,
        masterDimmer: 96,
        moveFx: {pattern: 'cross', enabled: true, speed: 32, size: 54, fan: 65, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'sparkle', enabled: true, speed: 38, fade: 80, shift: 50, colors: ['#FACC15', '#FFFFFF', '#F97316']},
        beamFx: {goboSpin: true, prism: true, irisPulse: false, uvMode: false, beamSpread: 38, goboValue: 28, prismValue: 145},
        flashFx: {blinder: false, strobe: false, strobeRate: 12, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 20, smoke: 15},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-sun-8-calma-final',
        name: '8 · Pôr do Sol Calmo',
        colorTag: '#EA580C',
        fadePercent: 92,
        bpm: 104,
        masterDimmer: 72,
        moveFx: {pattern: 'snap_home', enabled: true, speed: 14, size: 22, fan: 20, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'pulse_fade', enabled: true, speed: 16, fade: 92, shift: 25, colors: ['#EA580C', '#F59E0B', '#4F46E5']},
        beamFx: {goboSpin: false, prism: false, irisPulse: false, uvMode: false, beamSpread: 60, goboValue: 0, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 12, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 45, wash: 85, fx: 0, smoke: 0},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
    ],
  },
  {
    id: 'bank-4m-disco-groove',
    name: 'Bank 4 · Disco Groove (4m)',
    color: '#EC4899',
    scenes: [
      {
        id: 'sc-dsc-1-entrada',
        name: '1 · Entrada Disco',
        colorTag: '#EC4899',
        fadePercent: 60,
        bpm: 122,
        masterDimmer: 92,
        moveFx: {pattern: 'pan_sweep', enabled: true, speed: 44, size: 55, fan: 50, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'dual_chase', enabled: true, speed: 48, fade: 60, shift: 55, colors: ['#EC4899', '#06B6D4', '#FACC15']},
        beamFx: {goboSpin: false, prism: false, irisPulse: false, uvMode: false, beamSpread: 44, goboValue: 0, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 14, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 90, wash: 100, fx: 0, smoke: 0},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-dsc-2-magenta-ciano',
        name: '2 · Magenta & Ciano',
        colorTag: '#06B6D4',
        fadePercent: 48,
        bpm: 122,
        masterDimmer: 96,
        moveFx: {pattern: 'figure8', enabled: true, speed: 54, size: 62, fan: 65, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'split', enabled: true, speed: 58, fade: 48, shift: 65, colors: ['#EC4899', '#06B6D4', '#FFFFFF']},
        beamFx: {goboSpin: true, prism: false, irisPulse: false, uvMode: false, beamSpread: 38, goboValue: 17, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 14, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 20, smoke: 10},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-dsc-3-verde-lima',
        name: '3 · Pista Verde & Amarelo',
        colorTag: '#10B981',
        fadePercent: 52,
        bpm: 122,
        masterDimmer: 96,
        moveFx: {pattern: 'circle', enabled: true, speed: 56, size: 64, fan: 70, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'rainbow', enabled: true, speed: 50, fade: 52, shift: 70, colors: ['#10B981', '#FACC15', '#06B6D4']},
        beamFx: {goboSpin: true, prism: true, irisPulse: false, uvMode: false, beamSpread: 42, goboValue: 33, prismValue: 114},
        flashFx: {blinder: false, strobe: false, strobeRate: 14, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 25, smoke: 15},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-dsc-4-diamante-pop',
        name: '4 · Diamante Pop',
        colorTag: '#FACC15',
        fadePercent: 40,
        bpm: 122,
        masterDimmer: 100,
        moveFx: {pattern: 'diamond', enabled: true, speed: 64, size: 68, fan: 80, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'dual_chase', enabled: true, speed: 66, fade: 40, shift: 60, colors: ['#FACC15', '#2563EB', '#EC4899']},
        beamFx: {goboSpin: true, prism: true, irisPulse: false, uvMode: false, beamSpread: 36, goboValue: 28, prismValue: 145},
        flashFx: {blinder: false, strobe: false, strobeRate: 14, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 60, smoke: 20},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-dsc-5-brilho-glitter',
        name: '5 · Glitter Estrela',
        colorTag: '#FFFFFF',
        fadePercent: 32,
        bpm: 122,
        masterDimmer: 100,
        moveFx: {pattern: 'cross', enabled: true, speed: 68, size: 66, fan: 85, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'sparkle', enabled: true, speed: 74, fade: 32, shift: 80, colors: ['#FFFFFF', '#EC4899', '#06B6D4']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 34, goboValue: 61, prismValue: 190},
        flashFx: {blinder: false, strobe: false, strobeRate: 14, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 80, smoke: 25},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-dsc-6-azul-eletrico',
        name: '6 · Ponte Azul Elétrico',
        colorTag: '#2563EB',
        fadePercent: 72,
        bpm: 122,
        masterDimmer: 88,
        moveFx: {pattern: 'tilt_wave', enabled: true, speed: 34, size: 48, fan: 45, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'ocean', enabled: true, speed: 38, fade: 72, shift: 50, colors: ['#2563EB', '#06B6D4', '#EC4899']},
        beamFx: {goboSpin: false, prism: true, irisPulse: false, uvMode: false, beamSpread: 52, goboValue: 22, prismValue: 114},
        flashFx: {blinder: false, strobe: false, strobeRate: 14, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 90, wash: 85, fx: 0, smoke: 15},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-dsc-7-arco-iris',
        name: '7 · Refrão Arco-Íris',
        colorTag: '#F97316',
        fadePercent: 36,
        bpm: 122,
        masterDimmer: 100,
        moveFx: {pattern: 'ballyhoo', enabled: true, speed: 70, size: 70, fan: 85, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'rainbow', enabled: true, speed: 78, fade: 36, shift: 90, colors: ['#EF4444', '#FACC15', '#06B6D4']},
        beamFx: {goboSpin: true, prism: true, irisPulse: false, uvMode: false, beamSpread: 38, goboValue: 39, prismValue: 145},
        flashFx: {blinder: false, strobe: false, strobeRate: 14, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 90, smoke: 30},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-dsc-8-final-festa',
        name: '8 · Final de Festa',
        colorTag: '#F43F5E',
        fadePercent: 45,
        bpm: 122,
        masterDimmer: 100,
        moveFx: {pattern: 'circle', enabled: true, speed: 60, size: 65, fan: 75, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'pulse_fade', enabled: true, speed: 62, fade: 45, shift: 60, colors: ['#F43F5E', '#FACC15', '#FFFFFF']},
        beamFx: {goboSpin: true, prism: true, irisPulse: false, uvMode: false, beamSpread: 44, goboValue: 44, prismValue: 190},
        flashFx: {blinder: false, strobe: false, strobeRate: 14, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 75, smoke: 20},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
    ],
  },
  {
    id: 'bank-4m-techno-club',
    name: 'Bank 5 · Techno Club (4m)',
    color: '#EF4444',
    scenes: [
      {
        id: 'sc-tec-1-pulso-uv',
        name: '1 · Pulso UV Sombrio',
        colorTag: '#4F46E5',
        fadePercent: 35,
        bpm: 132,
        masterDimmer: 88,
        moveFx: {pattern: 'snap_home', enabled: true, speed: 38, size: 28, fan: 35, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'pulse_fade', enabled: true, speed: 46, fade: 35, shift: 40, colors: ['#4F46E5', '#2563EB', '#06B6D4']},
        beamFx: {goboSpin: false, prism: false, irisPulse: false, uvMode: true, beamSpread: 32, goboValue: 11, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 16, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 95, wash: 75, fx: 0, smoke: 20},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-tec-2-vermelho-laser',
        name: '2 · Laser Vermelho',
        colorTag: '#EF4444',
        fadePercent: 18,
        bpm: 132,
        masterDimmer: 98,
        moveFx: {pattern: 'cross', enabled: true, speed: 72, size: 68, fan: 90, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'dual_chase', enabled: true, speed: 78, fade: 18, shift: 75, colors: ['#EF4444', '#FFFFFF', '#EF4444']},
        beamFx: {goboSpin: true, prism: false, irisPulse: true, uvMode: false, beamSpread: 26, goboValue: 6, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 16, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 90, fx: 45, smoke: 25},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-tec-3-drop-branco',
        name: '3 · Drop Impacto Branco',
        colorTag: '#FFFFFF',
        fadePercent: 10,
        bpm: 132,
        masterDimmer: 100,
        moveFx: {pattern: 'ballyhoo', enabled: true, speed: 88, size: 78, fan: 95, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'sparkle', enabled: true, speed: 90, fade: 10, shift: 90, colors: ['#FFFFFF', '#06B6D4', '#FFFFFF']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 28, goboValue: 55, prismValue: 145},
        flashFx: {blinder: false, strobe: false, strobeRate: 18, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 35},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-tec-4-cruz-ciano',
        name: '4 · Cruz Ciano / Azul',
        colorTag: '#06B6D4',
        fadePercent: 22,
        bpm: 132,
        masterDimmer: 100,
        moveFx: {pattern: 'diamond', enabled: true, speed: 78, size: 72, fan: -85, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'split', enabled: true, speed: 82, fade: 22, shift: 80, colors: ['#06B6D4', '#2563EB', '#FFFFFF']},
        beamFx: {goboSpin: true, prism: true, irisPulse: false, uvMode: false, beamSpread: 30, goboValue: 44, prismValue: 190},
        flashFx: {blinder: false, strobe: false, strobeRate: 16, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 95, fx: 70, smoke: 25},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-tec-5-acid-verde',
        name: '5 · Acid Verde Neon',
        colorTag: '#10B981',
        fadePercent: 16,
        bpm: 132,
        masterDimmer: 100,
        moveFx: {pattern: 'figure8', enabled: true, speed: 80, size: 74, fan: 90, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'dual_chase', enabled: true, speed: 84, fade: 16, shift: 85, colors: ['#10B981', '#06B6D4', '#FACC15']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 26, goboValue: 66, prismValue: 145},
        flashFx: {blinder: false, strobe: false, strobeRate: 16, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 80, smoke: 30},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-tec-6-break-indigo',
        name: '6 · Break Atmosférico',
        colorTag: '#6366F1',
        fadePercent: 78,
        bpm: 132,
        masterDimmer: 80,
        moveFx: {pattern: 'tilt_wave', enabled: true, speed: 24, size: 46, fan: 40, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'ocean', enabled: true, speed: 26, fade: 78, shift: 45, colors: ['#4F46E5', '#EC4899', '#2563EB']},
        beamFx: {goboSpin: false, prism: true, irisPulse: false, uvMode: true, beamSpread: 48, goboValue: 17, prismValue: 114},
        flashFx: {blinder: false, strobe: false, strobeRate: 16, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 85, wash: 65, fx: 0, smoke: 30},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-tec-7-peak-fogo',
        name: '7 · Peak Vermelho & Ouro',
        colorTag: '#F97316',
        fadePercent: 14,
        bpm: 132,
        masterDimmer: 100,
        moveFx: {pattern: 'ballyhoo', enabled: true, speed: 92, size: 80, fan: 100, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'ember', enabled: true, speed: 88, fade: 14, shift: 90, colors: ['#EF4444', '#F97316', '#FFFFFF']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 24, goboValue: 39, prismValue: 145},
        flashFx: {blinder: false, strobe: false, strobeRate: 18, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 35},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-tec-8-foco-outro',
        name: '8 · Corte & Foco Central',
        colorTag: '#94A3B8',
        fadePercent: 30,
        bpm: 132,
        masterDimmer: 84,
        moveFx: {pattern: 'snap_home', enabled: true, speed: 26, size: 18, fan: 0, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'static_wash', enabled: true, speed: 30, fade: 30, shift: 0, colors: ['#FFFFFF', '#2563EB', '#4F46E5']},
        beamFx: {goboSpin: false, prism: false, irisPulse: false, uvMode: false, beamSpread: 22, goboValue: 0, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 16, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 30, fx: 0, smoke: 15},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
    ],
  },
  {
    id: 'bank-4m-galaxy-ballad',
    name: 'Bank 6 · Galáxia & Balada (4m)',
    color: '#6366F1',
    scenes: [
      {
        id: 'sc-gal-1-estrelas',
        name: '1 · Céu de Estrelas',
        colorTag: '#38BDF8',
        fadePercent: 95,
        bpm: 88,
        masterDimmer: 76,
        moveFx: {pattern: 'pan_sweep', enabled: true, speed: 12, size: 32, fan: 25, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'static_wash', enabled: true, speed: 14, fade: 95, shift: 15, colors: ['#2563EB', '#38BDF8', '#FFFFFF']},
        beamFx: {goboSpin: false, prism: true, irisPulse: false, uvMode: false, beamSpread: 46, goboValue: 22, prismValue: 114},
        flashFx: {blinder: false, strobe: false, strobeRate: 10, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 65, wash: 85, fx: 0, smoke: 10},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-gal-2-violeta',
        name: '2 · Nebulosa Violeta',
        colorTag: '#8B5CF6',
        fadePercent: 94,
        bpm: 88,
        masterDimmer: 82,
        moveFx: {pattern: 'tilt_wave', enabled: true, speed: 14, size: 38, fan: 40, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'pulse_fade', enabled: true, speed: 16, fade: 94, shift: 35, colors: ['#4F46E5', '#EC4899', '#38BDF8']},
        beamFx: {goboSpin: false, prism: true, irisPulse: false, uvMode: true, beamSpread: 54, goboValue: 33, prismValue: 114},
        flashFx: {blinder: false, strobe: false, strobeRate: 10, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 75, wash: 90, fx: 0, smoke: 15},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-gal-3-aurora',
        name: '3 · Aurora Boreal',
        colorTag: '#10B981',
        fadePercent: 92,
        bpm: 88,
        masterDimmer: 86,
        moveFx: {pattern: 'circle', enabled: true, speed: 16, size: 46, fan: 50, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'ocean', enabled: true, speed: 20, fade: 92, shift: 55, colors: ['#10B981', '#06B6D4', '#2563EB']},
        beamFx: {goboSpin: true, prism: true, irisPulse: false, uvMode: false, beamSpread: 52, goboValue: 17, prismValue: 235},
        flashFx: {blinder: false, strobe: false, strobeRate: 10, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 85, wash: 95, fx: 0, smoke: 15},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-gal-4-foco-voz',
        name: '4 · Foco Branco Quente',
        colorTag: '#FDE68A',
        fadePercent: 92,
        bpm: 88,
        masterDimmer: 88,
        moveFx: {pattern: 'snap_home', enabled: true, speed: 10, size: 16, fan: 0, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'static_wash', enabled: true, speed: 14, fade: 92, shift: 0, colors: ['#FFFFFF', '#FDE68A', '#38BDF8']},
        beamFx: {goboSpin: false, prism: false, irisPulse: false, uvMode: false, beamSpread: 38, goboValue: 0, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 10, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 45, fx: 0, smoke: 0},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-gal-5-mar-ciano',
        name: '5 · Mar de Ciano',
        colorTag: '#06B6D4',
        fadePercent: 90,
        bpm: 88,
        masterDimmer: 90,
        moveFx: {pattern: 'figure8', enabled: true, speed: 20, size: 50, fan: 55, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'pulse_fade', enabled: true, speed: 22, fade: 90, shift: 50, colors: ['#06B6D4', '#38BDF8', '#4F46E5']},
        beamFx: {goboSpin: true, prism: true, irisPulse: false, uvMode: false, beamSpread: 48, goboValue: 50, prismValue: 235},
        flashFx: {blinder: false, strobe: false, strobeRate: 10, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 90, wash: 100, fx: 0, smoke: 20},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-gal-6-climax-azul',
        name: '6 · Clímax Branco & Azul',
        colorTag: '#FFFFFF',
        fadePercent: 84,
        bpm: 88,
        masterDimmer: 98,
        moveFx: {pattern: 'diamond', enabled: true, speed: 26, size: 58, fan: 70, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'split', enabled: true, speed: 28, fade: 84, shift: 60, colors: ['#FFFFFF', '#2563EB', '#06B6D4']},
        beamFx: {goboSpin: true, prism: true, irisPulse: false, uvMode: false, beamSpread: 42, goboValue: 28, prismValue: 190},
        flashFx: {blinder: false, strobe: false, strobeRate: 10, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 25, smoke: 25},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-gal-7-rosa-suave',
        name: '7 · Crepúsculo Lilás',
        colorTag: '#F472B6',
        fadePercent: 93,
        bpm: 88,
        masterDimmer: 84,
        moveFx: {pattern: 'pan_sweep', enabled: true, speed: 15, size: 42, fan: 35, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'pulse_fade', enabled: true, speed: 18, fade: 93, shift: 40, colors: ['#EC4899', '#4F46E5', '#FDE68A']},
        beamFx: {goboSpin: false, prism: true, irisPulse: false, uvMode: false, beamSpread: 54, goboValue: 11, prismValue: 114},
        flashFx: {blinder: false, strobe: false, strobeRate: 10, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 75, wash: 90, fx: 0, smoke: 10},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: {},
      },
      {
        id: 'sc-gal-8-silencio-azul',
        name: '8 · Brilho Final',
        colorTag: '#2563EB',
        fadePercent: 96,
        bpm: 88,
        masterDimmer: 68,
        moveFx: {pattern: 'snap_home', enabled: true, speed: 10, size: 18, fan: 15, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'static_wash', enabled: true, speed: 12, fade: 96, shift: 10, colors: ['#2563EB', '#4F46E5', '#FFFFFF']},
        beamFx: {goboSpin: false, prism: false, irisPulse: false, uvMode: false, beamSpread: 58, goboValue: 0, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 10, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 50, wash: 75, fx: 0, smoke: 0},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {
          mode: CLUB_FOUR_DMX_MODES.off,
        }),
      },
    ],
  },
  {
    id: 'bank-club-four-laser',
    name: 'Bank 7 · Laser Club Four',
    color: '#10B981',
    scenes: [
      {
        id: 'sc-cf-1-off',
        name: '1 · Laser Standby (OFF)',
        colorTag: '#64748B',
        fadePercent: 20,
        bpm: 124,
        masterDimmer: 85,
        moveFx: {pattern: 'snap_home', enabled: false, speed: 20, size: 20, fan: 0, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'static_wash', enabled: true, speed: 20, fade: 80, shift: 10, colors: ['#0EA5E9', '#1E3A8A', '#0F172A']},
        beamFx: {goboSpin: false, prism: false, irisPulse: false, uvMode: false, beamSpread: 45, goboValue: 0, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 12, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 60, wash: 60, fx: 0, smoke: 0},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {
          mode: CLUB_FOUR_DMX_MODES.off,
          pattern: 0,
          x: 128,
          y: 128,
          scanSpeed: 120,
          dynamicSpeed: 120,
          staticSize: 128,
        }),
      },
      {
        id: 'sc-cf-2-tunnel',
        name: '2 · Túnel Dinâmico',
        colorTag: '#10B981',
        fadePercent: 20,
        bpm: 128,
        masterDimmer: 100,
        moveFx: {pattern: 'circle', enabled: true, speed: 58, size: 62, fan: 55, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'dual_chase', enabled: true, speed: 62, fade: 25, shift: 50, colors: ['#10B981', '#00E5FF', '#FACC15']},
        beamFx: {goboSpin: true, prism: true, irisPulse: false, uvMode: false, beamSpread: 78, goboValue: 18, prismValue: 114},
        flashFx: {blinder: false, strobe: false, strobeRate: 14, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 85, wash: 40, fx: 100, smoke: 25},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {
          mode: CLUB_FOUR_DMX_MODES.dynamic,
          pattern: 48,
          x: 128,
          y: 128,
          scanSpeed: 35,
          dynamicSpeed: 42,
          staticSize: 220,
        }),
      },
      {
        id: 'sc-cf-3-fan',
        name: '3 · Leque Verde/Azul',
        colorTag: '#0EA5E9',
        fadePercent: 45,
        bpm: 120,
        masterDimmer: 96,
        moveFx: {pattern: 'pan_sweep', enabled: true, speed: 36, size: 54, fan: 40, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'ocean', enabled: true, speed: 38, fade: 60, shift: 35, colors: ['#10B981', '#0EA5E9', '#38BDF8']},
        beamFx: {goboSpin: false, prism: false, irisPulse: false, uvMode: false, beamSpread: 88, goboValue: 0, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 12, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 65, wash: 50, fx: 100, smoke: 20},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {
          mode: CLUB_FOUR_DMX_MODES.static,
          pattern: 96,
          x: 128,
          y: 112,
          scanSpeed: 75,
          dynamicSpeed: 95,
          staticSize: 215,
        }),
      },
      {
        id: 'sc-cf-4-waves',
        name: '4 · Ondas Rápidas',
        colorTag: '#38BDF8',
        fadePercent: 18,
        bpm: 132,
        masterDimmer: 100,
        moveFx: {pattern: 'figure8', enabled: true, speed: 74, size: 70, fan: 75, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'rainbow', enabled: true, speed: 72, fade: 22, shift: 60, colors: ['#38BDF8', '#10B981', '#EF4444']},
        beamFx: {goboSpin: true, prism: false, irisPulse: true, uvMode: false, beamSpread: 92, goboValue: 44, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 16, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 90, wash: 45, fx: 100, smoke: 30},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {
          mode: CLUB_FOUR_DMX_MODES.dynamic,
          pattern: 136,
          x: 128,
          y: 128,
          scanSpeed: 18,
          dynamicSpeed: 24,
          staticSize: 235,
        }),
      },
      {
        id: 'sc-cf-5-geometry',
        name: '5 · Geometria Estática',
        colorTag: '#FACC15',
        fadePercent: 50,
        bpm: 116,
        masterDimmer: 92,
        moveFx: {pattern: 'snap_home', enabled: false, speed: 24, size: 32, fan: 25, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'split', enabled: true, speed: 30, fade: 55, shift: 30, colors: ['#FACC15', '#EF4444', '#10B981']},
        beamFx: {goboSpin: false, prism: true, irisPulse: false, uvMode: false, beamSpread: 76, goboValue: 0, prismValue: 114},
        flashFx: {blinder: false, strobe: false, strobeRate: 12, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 55, wash: 45, fx: 100, smoke: 20},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {
          mode: CLUB_FOUR_DMX_MODES.static,
          pattern: 172,
          x: 128,
          y: 128,
          scanSpeed: 110,
          dynamicSpeed: 120,
          staticSize: 195,
        }),
      },
      {
        id: 'sc-cf-6-storm',
        name: '6 · Tempestade Club',
        colorTag: '#EF4444',
        fadePercent: 10,
        bpm: 136,
        masterDimmer: 100,
        moveFx: {pattern: 'ballyhoo', enabled: true, speed: 92, size: 82, fan: 95, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'sparkle', enabled: true, speed: 90, fade: 10, shift: 80, colors: ['#EF4444', '#FACC15', '#38BDF8']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 100, goboValue: 155, prismValue: 145},
        flashFx: {blinder: false, strobe: false, strobeRate: 18, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 75, fx: 100, smoke: 45},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {
          mode: CLUB_FOUR_DMX_MODES.dynamic,
          pattern: 218,
          x: 128,
          y: 128,
          scanSpeed: 0,
          dynamicSpeed: 10,
          staticSize: 255,
        }),
      },
      {
        id: 'sc-cf-7-auto',
        name: '7 · Modo Automático',
        colorTag: '#22C55E',
        fadePercent: 25,
        bpm: 124,
        masterDimmer: 100,
        moveFx: {pattern: 'figure8', enabled: true, speed: 48, size: 58, fan: 50, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'rainbow', enabled: true, speed: 48, fade: 45, shift: 45, colors: ['#EF4444', '#10B981', '#38BDF8']},
        beamFx: {goboSpin: true, prism: false, irisPulse: false, uvMode: false, beamSpread: 72, goboValue: 0, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 14, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 70, wash: 55, fx: 100, smoke: 20},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {
          mode: CLUB_FOUR_DMX_MODES.auto,
        }),
      },
      {
        id: 'sc-cf-8-sound',
        name: '8 · Modo Som',
        colorTag: '#F59E0B',
        fadePercent: 18,
        bpm: 130,
        masterDimmer: 100,
        moveFx: {pattern: 'diamond', enabled: true, speed: 70, size: 68, fan: 75, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'sparkle', enabled: true, speed: 76, fade: 18, shift: 65, colors: ['#EF4444', '#FACC15', '#10B981']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 85, goboValue: 155, prismValue: 114},
        flashFx: {blinder: false, strobe: false, strobeRate: 16, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 85, wash: 65, fx: 100, smoke: 30},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {
          mode: CLUB_FOUR_DMX_MODES.sound,
        }),
      },
    ],
  },
  // ── 8 Banks · Música Popular Portuguesa / Festa ("Tric tric" ~143 BPM) ──
  {
    id: 'bank-festa-1-abertura',
    name: 'Festa 1 · Entrada & Aplauso',
    color: '#FACC15',
    scenes: [
      {
        id: 'sc-ft1-1-saudacao',
        name: '1 · Saudação Ouro',
        colorTag: '#FACC15',
        fadePercent: 25,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'pan_sweep', enabled: true, speed: 58, size: 62, fan: 55, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'split', enabled: true, speed: 60, fade: 25, shift: 40, colors: ['#FACC15', '#FFFFFF', '#2563EB']},
        beamFx: {goboSpin: false, prism: false, irisPulse: false, uvMode: false, beamSpread: 78, goboValue: 0, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 14, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 20},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.static, pattern: 24, x: 128, y: 120, scanSpeed: 65, dynamicSpeed: 80, staticSize: 225}),
      },
      {
        id: 'sc-ft1-2-branco-azul',
        name: '2 · Branco & Azul Real',
        colorTag: '#2563EB',
        fadePercent: 20,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'tilt_wave', enabled: true, speed: 64, size: 58, fan: 65, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'dual_chase', enabled: true, speed: 68, fade: 20, shift: 50, colors: ['#FFFFFF', '#2563EB', '#00E5FF']},
        beamFx: {goboSpin: true, prism: false, irisPulse: false, uvMode: false, beamSpread: 72, goboValue: 18, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 15, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 25},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 56, x: 128, y: 126, scanSpeed: 42, dynamicSpeed: 52, staticSize: 230}),
      },
      {
        id: 'sc-ft1-3-leque-vermelho',
        name: '3 · Leque Vermelho Vivo',
        colorTag: '#EF4444',
        fadePercent: 18,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'cross', enabled: true, speed: 68, size: 66, fan: 75, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'dual_chase', enabled: true, speed: 72, fade: 18, shift: 60, colors: ['#EF4444', '#FFFFFF', '#FACC15']},
        beamFx: {goboSpin: true, prism: true, irisPulse: false, uvMode: false, beamSpread: 82, goboValue: 44, prismValue: 114},
        flashFx: {blinder: false, strobe: false, strobeRate: 16, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 30},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 96, x: 128, y: 128, scanSpeed: 35, dynamicSpeed: 45, staticSize: 235}),
      },
      {
        id: 'sc-ft1-4-aplauso-brilho',
        name: '4 · Aplauso Geral',
        colorTag: '#FFFFFF',
        fadePercent: 14,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'diamond', enabled: true, speed: 74, size: 70, fan: 80, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'sparkle', enabled: true, speed: 78, fade: 12, shift: 65, colors: ['#FFFFFF', '#FACC15', '#EF4444']},
        beamFx: {goboSpin: false, prism: true, irisPulse: true, uvMode: false, beamSpread: 92, goboValue: 0, prismValue: 145},
        flashFx: {blinder: false, strobe: false, strobeRate: 16, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 35},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.auto}),
      },
    ],
  },
  {
    id: 'bank-festa-2-arranque',
    name: 'Festa 2 · Vermelho & Azul',
    color: '#EF4444',
    scenes: [
      {
        id: 'sc-ft2-1-vermelho-puro',
        name: '1 · Vermelho Puro',
        colorTag: '#EF4444',
        fadePercent: 15,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'circle', enabled: true, speed: 70, size: 64, fan: 60, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'pulse_fade', enabled: true, speed: 74, fade: 18, shift: 45, colors: ['#EF4444', '#FFFFFF', '#F97316']},
        beamFx: {goboSpin: true, prism: false, irisPulse: false, uvMode: false, beamSpread: 78, goboValue: 32, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 16, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 25},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 40, x: 128, y: 128, scanSpeed: 28, dynamicSpeed: 36, staticSize: 235}),
      },
      {
        id: 'sc-ft2-2-azul-eletrico',
        name: '2 · Azul Elétrico',
        colorTag: '#00B4FF',
        fadePercent: 15,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'figure8', enabled: true, speed: 72, size: 66, fan: 70, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'dual_chase', enabled: true, speed: 76, fade: 16, shift: 55, colors: ['#2563EB', '#00E5FF', '#FFFFFF']},
        beamFx: {goboSpin: true, prism: true, irisPulse: false, uvMode: false, beamSpread: 82, goboValue: 64, prismValue: 114},
        flashFx: {blinder: false, strobe: false, strobeRate: 16, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 30},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 84, x: 128, y: 128, scanSpeed: 24, dynamicSpeed: 32, staticSize: 240}),
      },
      {
        id: 'sc-ft2-3-duelo-rb',
        name: '3 · Duelo Vermelho/Azul',
        colorTag: '#EC4899',
        fadePercent: 12,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'cross', enabled: true, speed: 80, size: 72, fan: 85, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'split', enabled: true, speed: 84, fade: 10, shift: 50, colors: ['#EF4444', '#2563EB', '#FFFFFF']},
        beamFx: {goboSpin: false, prism: true, irisPulse: true, uvMode: false, beamSpread: 88, goboValue: 0, prismValue: 155},
        flashFx: {blinder: false, strobe: false, strobeRate: 18, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 35},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 132, x: 128, y: 128, scanSpeed: 18, dynamicSpeed: 26, staticSize: 245}),
      },
      {
        id: 'sc-ft2-4-pulso-branco',
        name: '4 · Corte Branco & Fumo',
        colorTag: '#FFFFFF',
        fadePercent: 10,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'ballyhoo', enabled: true, speed: 86, size: 76, fan: 90, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'sparkle', enabled: true, speed: 88, fade: 8, shift: 70, colors: ['#FFFFFF', '#EF4444', '#2563EB']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 96, goboValue: 155, prismValue: 175},
        flashFx: {blinder: false, strobe: false, strobeRate: 18, smoke: true, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 65},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.sound}),
      },
    ],
  },
  {
    id: 'bank-festa-3-refrao',
    name: 'Festa 3 · Refrão Tric Tric',
    color: '#10B981',
    scenes: [
      {
        id: 'sc-ft3-1-entrada-refrao',
        name: '1 · Arranque do Refrão',
        colorTag: '#10B981',
        fadePercent: 10,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'ballyhoo', enabled: true, speed: 86, size: 78, fan: 85, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'dual_chase', enabled: true, speed: 88, fade: 10, shift: 60, colors: ['#10B981', '#EF4444', '#FFFFFF']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 95, goboValue: 155, prismValue: 145},
        flashFx: {blinder: false, strobe: false, strobeRate: 18, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 40},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 160, x: 128, y: 128, scanSpeed: 12, dynamicSpeed: 20, staticSize: 250}),
      },
      {
        id: 'sc-ft3-2-cores-vivas',
        name: '2 · Cores Vivas Total',
        colorTag: '#FACC15',
        fadePercent: 10,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'figure8', enabled: true, speed: 88, size: 80, fan: 92, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'rainbow', enabled: true, speed: 88, fade: 12, shift: 75, colors: ['#EF4444', '#10B981', '#2563EB']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 100, goboValue: 168, prismValue: 160},
        flashFx: {blinder: false, strobe: false, strobeRate: 18, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 45},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 204, x: 128, y: 128, scanSpeed: 8, dynamicSpeed: 16, staticSize: 255}),
      },
      {
        id: 'sc-ft3-3-golpe-ouro',
        name: '3 · Golpe Branco/Amarelo',
        colorTag: '#FFFFFF',
        fadePercent: 8,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'diamond', enabled: true, speed: 92, size: 82, fan: 95, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'sparkle', enabled: true, speed: 92, fade: 6, shift: 80, colors: ['#FFFFFF', '#FACC15', '#EF4444']},
        beamFx: {goboSpin: false, prism: true, irisPulse: true, uvMode: false, beamSpread: 100, goboValue: 0, prismValue: 185},
        flashFx: {blinder: false, strobe: false, strobeRate: 20, smoke: true, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 70},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.sound}),
      },
      {
        id: 'sc-ft3-4-cruz-salto',
        name: '4 · Cruz do Salto',
        colorTag: '#EF4444',
        fadePercent: 10,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'cross', enabled: true, speed: 90, size: 80, fan: -85, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'dual_chase', enabled: true, speed: 90, fade: 8, shift: 65, colors: ['#EF4444', '#2563EB', '#10B981']},
        beamFx: {goboSpin: true, prism: true, irisPulse: false, uvMode: false, beamSpread: 96, goboValue: 182, prismValue: 150},
        flashFx: {blinder: false, strobe: false, strobeRate: 18, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 35},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 236, x: 128, y: 128, scanSpeed: 6, dynamicSpeed: 14, staticSize: 255}),
      },
    ],
  },
  {
    id: 'bank-festa-4-arraial',
    name: 'Festa 4 · Arraial Verde/Branco',
    color: '#22C55E',
    scenes: [
      {
        id: 'sc-ft4-1-esmeralda',
        name: '1 · Esmeralda & Branco',
        colorTag: '#22C55E',
        fadePercent: 20,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'pan_sweep', enabled: true, speed: 66, size: 64, fan: 60, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'dual_chase', enabled: true, speed: 70, fade: 20, shift: 50, colors: ['#22C55E', '#FFFFFF', '#FACC15']},
        beamFx: {goboSpin: true, prism: false, irisPulse: false, uvMode: false, beamSpread: 82, goboValue: 26, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 15, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 25},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.static, pattern: 72, x: 128, y: 120, scanSpeed: 50, dynamicSpeed: 65, staticSize: 230}),
      },
      {
        id: 'sc-ft4-2-bandeira',
        name: '2 · Verde, Vermelho & Ouro',
        colorTag: '#EF4444',
        fadePercent: 16,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'tilt_wave', enabled: true, speed: 74, size: 68, fan: 75, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'split', enabled: true, speed: 78, fade: 14, shift: 45, colors: ['#10B981', '#EF4444', '#FACC15']},
        beamFx: {goboSpin: true, prism: true, irisPulse: false, uvMode: false, beamSpread: 88, goboValue: 54, prismValue: 114},
        flashFx: {blinder: false, strobe: false, strobeRate: 16, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 30},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 112, x: 128, y: 128, scanSpeed: 28, dynamicSpeed: 38, staticSize: 240}),
      },
      {
        id: 'sc-ft4-3-roda-arraial',
        name: '3 · Roda de Arraial',
        colorTag: '#FACC15',
        fadePercent: 14,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'circle', enabled: true, speed: 78, size: 72, fan: 82, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'rainbow', enabled: true, speed: 76, fade: 18, shift: 60, colors: ['#22C55E', '#FACC15', '#EF4444']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 92, goboValue: 148, prismValue: 140},
        flashFx: {blinder: false, strobe: false, strobeRate: 16, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 35},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.auto}),
      },
      {
        id: 'sc-ft4-4-alegria-branca',
        name: '4 · Alegria em Branco',
        colorTag: '#FFFFFF',
        fadePercent: 12,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'diamond', enabled: true, speed: 82, size: 74, fan: 88, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'sparkle', enabled: true, speed: 84, fade: 10, shift: 65, colors: ['#FFFFFF', '#22C55E', '#EF4444']},
        beamFx: {goboSpin: false, prism: true, irisPulse: false, uvMode: false, beamSpread: 96, goboValue: 0, prismValue: 165},
        flashFx: {blinder: false, strobe: false, strobeRate: 18, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 40},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 152, x: 128, y: 128, scanSpeed: 20, dynamicSpeed: 30, staticSize: 245}),
      },
    ],
  },
  {
    id: 'bank-festa-5-canto',
    name: 'Festa 5 · Ponte & Palmas',
    color: '#2563EB',
    scenes: [
      {
        id: 'sc-ft5-1-coro-azul',
        name: '1 · Coro Azul & Branco',
        colorTag: '#2563EB',
        fadePercent: 22,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'tilt_wave', enabled: true, speed: 62, size: 56, fan: 55, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'ocean', enabled: true, speed: 64, fade: 28, shift: 45, colors: ['#2563EB', '#00E5FF', '#FFFFFF']},
        beamFx: {goboSpin: false, prism: false, irisPulse: false, uvMode: false, beamSpread: 84, goboValue: 0, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 14, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 20},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.static, pattern: 104, x: 128, y: 118, scanSpeed: 58, dynamicSpeed: 72, staticSize: 225}),
      },
      {
        id: 'sc-ft5-2-palmas-ciano',
        name: '2 · Palmas Ciano Rápido',
        colorTag: '#00E5FF',
        fadePercent: 14,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'pan_sweep', enabled: true, speed: 78, size: 68, fan: 78, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'dual_chase', enabled: true, speed: 82, fade: 12, shift: 60, colors: ['#00E5FF', '#FFFFFF', '#2563EB']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 88, goboValue: 64, prismValue: 114},
        flashFx: {blinder: false, strobe: false, strobeRate: 16, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 30},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 144, x: 128, y: 128, scanSpeed: 24, dynamicSpeed: 34, staticSize: 240}),
      },
      {
        id: 'sc-ft5-3-subida-branca',
        name: '3 · Subida Branco/Azul',
        colorTag: '#FFFFFF',
        fadePercent: 10,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'cross', enabled: true, speed: 84, size: 74, fan: 88, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'sparkle', enabled: true, speed: 86, fade: 10, shift: 70, colors: ['#FFFFFF', '#00B4FF', '#FACC15']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 96, goboValue: 155, prismValue: 155},
        flashFx: {blinder: false, strobe: false, strobeRate: 18, smoke: true, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 55},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.sound}),
      },
      {
        id: 'sc-ft5-4-ponte-verde',
        name: '4 · Ponte Azul & Verde',
        colorTag: '#10B981',
        fadePercent: 16,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'figure8', enabled: true, speed: 74, size: 68, fan: 72, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'split', enabled: true, speed: 76, fade: 16, shift: 55, colors: ['#2563EB', '#10B981', '#FFFFFF']},
        beamFx: {goboSpin: true, prism: false, irisPulse: false, uvMode: false, beamSpread: 86, goboValue: 44, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 16, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 25},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 188, x: 128, y: 128, scanSpeed: 30, dynamicSpeed: 40, staticSize: 235}),
      },
    ],
  },
  {
    id: 'bank-festa-6-pista',
    name: 'Festa 6 · Pista Colorida',
    color: '#EC4899',
    scenes: [
      {
        id: 'sc-ft6-1-magenta-ciano',
        name: '1 · Magenta & Ciano',
        colorTag: '#EC4899',
        fadePercent: 14,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'figure8', enabled: true, speed: 78, size: 72, fan: 78, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'dual_chase', enabled: true, speed: 82, fade: 14, shift: 60, colors: ['#EC4899', '#00E5FF', '#FFFFFF']},
        beamFx: {goboSpin: true, prism: true, irisPulse: false, uvMode: false, beamSpread: 88, goboValue: 148, prismValue: 114},
        flashFx: {blinder: false, strobe: false, strobeRate: 16, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 30},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 64, x: 128, y: 128, scanSpeed: 22, dynamicSpeed: 30, staticSize: 245}),
      },
      {
        id: 'sc-ft6-2-arco-iris-vivo',
        name: '2 · Arco-Íris Vivo',
        colorTag: '#10B981',
        fadePercent: 12,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'ballyhoo', enabled: true, speed: 82, size: 76, fan: 85, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'rainbow', enabled: true, speed: 86, fade: 12, shift: 75, colors: ['#EC4899', '#10B981', '#FACC15']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 96, goboValue: 168, prismValue: 150},
        flashFx: {blinder: false, strobe: false, strobeRate: 18, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 35},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.auto}),
      },
      {
        id: 'sc-ft6-3-verde-rosa',
        name: '3 · Verde Lima & Rosa',
        colorTag: '#22C55E',
        fadePercent: 14,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'diamond', enabled: true, speed: 80, size: 72, fan: 82, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'split', enabled: true, speed: 82, fade: 14, shift: 55, colors: ['#22C55E', '#EC4899', '#2563EB']},
        beamFx: {goboSpin: false, prism: true, irisPulse: true, uvMode: false, beamSpread: 92, goboValue: 0, prismValue: 140},
        flashFx: {blinder: false, strobe: false, strobeRate: 18, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 30},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 176, x: 128, y: 128, scanSpeed: 18, dynamicSpeed: 26, staticSize: 245}),
      },
      {
        id: 'sc-ft6-4-confete-luz',
        name: '4 · Confete de Luz',
        colorTag: '#FACC15',
        fadePercent: 10,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'cross', enabled: true, speed: 88, size: 78, fan: 92, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'sparkle', enabled: true, speed: 90, fade: 8, shift: 80, colors: ['#FACC15', '#EC4899', '#00E5FF']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 100, goboValue: 182, prismValue: 175},
        flashFx: {blinder: false, strobe: false, strobeRate: 18, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 40},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 224, x: 128, y: 128, scanSpeed: 10, dynamicSpeed: 18, staticSize: 255}),
      },
    ],
  },
  {
    id: 'bank-festa-7-climax',
    name: 'Festa 7 · Explosão & Fumo',
    color: '#F97316',
    scenes: [
      {
        id: 'sc-ft7-1-fogo-festa',
        name: '1 · Fogo de Festa',
        colorTag: '#F97316',
        fadePercent: 10,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'ballyhoo', enabled: true, speed: 92, size: 84, fan: 95, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'ember', enabled: true, speed: 92, fade: 10, shift: 75, colors: ['#F97316', '#EF4444', '#FACC15']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 100, goboValue: 155, prismValue: 165},
        flashFx: {blinder: false, strobe: false, strobeRate: 20, smoke: true, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 80},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 128, x: 128, y: 128, scanSpeed: 0, dynamicSpeed: 10, staticSize: 255}),
      },
      {
        id: 'sc-ft7-2-relampago',
        name: '2 · Relâmpago Branco/Azul',
        colorTag: '#FFFFFF',
        fadePercent: 6,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'cross', enabled: true, speed: 96, size: 86, fan: 100, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'sparkle', enabled: true, speed: 96, fade: 5, shift: 85, colors: ['#FFFFFF', '#2563EB', '#EF4444']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 100, goboValue: 182, prismValue: 195},
        flashFx: {blinder: false, strobe: false, strobeRate: 22, smoke: true, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 75},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.sound}),
      },
      {
        id: 'sc-ft7-3-turbina-verde',
        name: '3 · Turbina Verde/Vermelho',
        colorTag: '#10B981',
        fadePercent: 8,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'circle', enabled: true, speed: 94, size: 84, fan: -95, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'dual_chase', enabled: true, speed: 94, fade: 8, shift: 75, colors: ['#10B981', '#EF4444', '#FFFFFF']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 100, goboValue: 168, prismValue: 180},
        flashFx: {blinder: false, strobe: false, strobeRate: 20, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 55},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 244, x: 128, y: 128, scanSpeed: 0, dynamicSpeed: 8, staticSize: 255}),
      },
      {
        id: 'sc-ft7-4-apoteose',
        name: '4 · Apoteose Total',
        colorTag: '#EF4444',
        fadePercent: 8,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'diamond', enabled: true, speed: 96, size: 88, fan: 100, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'rainbow', enabled: true, speed: 96, fade: 8, shift: 90, colors: ['#EF4444', '#FACC15', '#2563EB']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 100, goboValue: 196, prismValue: 205},
        flashFx: {blinder: false, strobe: false, strobeRate: 22, smoke: true, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 85},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.sound}),
      },
    ],
  },
  {
    id: 'bank-festa-8-bis',
    name: 'Festa 8 · Bis & Despedida',
    color: '#FFFFFF',
    scenes: [
      {
        id: 'sc-ft8-1-leque-ouro',
        name: '1 · Leque Ouro & Branco',
        colorTag: '#FACC15',
        fadePercent: 22,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'pan_sweep', enabled: true, speed: 62, size: 70, fan: 72, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'split', enabled: true, speed: 66, fade: 22, shift: 45, colors: ['#FFFFFF', '#FACC15', '#2563EB']},
        beamFx: {goboSpin: false, prism: true, irisPulse: false, uvMode: false, beamSpread: 96, goboValue: 0, prismValue: 114},
        flashFx: {blinder: false, strobe: false, strobeRate: 14, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 30},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.static, pattern: 164, x: 128, y: 118, scanSpeed: 48, dynamicSpeed: 62, staticSize: 235}),
      },
      {
        id: 'sc-ft8-2-bis-vermelho',
        name: '2 · Bis Vermelho & Azul',
        colorTag: '#EF4444',
        fadePercent: 14,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'figure8', enabled: true, speed: 80, size: 76, fan: 82, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'dual_chase', enabled: true, speed: 82, fade: 14, shift: 60, colors: ['#EF4444', '#2563EB', '#FFFFFF']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 96, goboValue: 155, prismValue: 145},
        flashFx: {blinder: false, strobe: false, strobeRate: 18, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 35},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.auto}),
      },
      {
        id: 'sc-ft8-3-coro-final',
        name: '3 · Grande Coro Final',
        colorTag: '#10B981',
        fadePercent: 12,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'diamond', enabled: true, speed: 84, size: 80, fan: 90, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'rainbow', enabled: true, speed: 84, fade: 14, shift: 75, colors: ['#10B981', '#FACC15', '#EF4444']},
        beamFx: {goboSpin: true, prism: true, irisPulse: true, uvMode: false, beamSpread: 100, goboValue: 175, prismValue: 165},
        flashFx: {blinder: false, strobe: false, strobeRate: 18, smoke: true, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 65},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.sound}),
      },
      {
        id: 'sc-ft8-4-despedida-branca',
        name: '4 · Luzes Altas Despedida',
        colorTag: '#FFFFFF',
        fadePercent: 30,
        bpm: 143,
        masterDimmer: 100,
        moveFx: {pattern: 'snap_home', enabled: false, speed: 30, size: 30, fan: 40, centerPan: 50, centerTilt: 75},
        colorFx: {pattern: 'static_wash', enabled: true, speed: 20, fade: 60, shift: 20, colors: ['#FFFFFF', '#FACC15', '#2563EB']},
        beamFx: {goboSpin: false, prism: false, irisPulse: false, uvMode: false, beamSpread: 100, goboValue: 0, prismValue: 0},
        flashFx: {blinder: false, strobe: false, strobeRate: 12, smoke: false, freeze: false, blackout: false},
        groupDimmers: {beam: 100, wash: 100, fx: 100, smoke: 15},
        fixtureDimmers: {},
        fixtureMutes: {},
        fixtureColors: {},
        rawDmxOverrides: buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.static, pattern: 200, x: 128, y: 112, scanSpeed: 100, dynamicSpeed: 120, staticSize: 240}),
      },
    ],
  },
];

export const TRIC_TRIC_BANK_IDS: readonly string[] = [
  'bank-festa-1-abertura',
  'bank-festa-2-arranque',
  'bank-festa-3-refrao',
  'bank-festa-4-arraial',
  'bank-festa-5-canto',
  'bank-festa-6-pista',
  'bank-festa-7-climax',
  'bank-festa-8-bis',
];

/** Curated lightmaXX CLUB FOUR (7CH) DMX effects (base address 154) woven into the default show banks */
export const CLUB_FOUR_SCENE_OVERRIDES: Record<string, Record<number, number>> = {
  // Bank 2 · Drop & Pista
  'sc-festival-drop': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 162, x: 128, y: 128, scanSpeed: 20, dynamicSpeed: 28, staticSize: 235}),
  'sc-techno-x': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 88, x: 128, y: 128, scanSpeed: 25, dynamicSpeed: 35, staticSize: 225}),
  'sc-diamond-split': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.static, pattern: 132, x: 128, y: 118, scanSpeed: 70, dynamicSpeed: 90, staticSize: 215}),
  // Bank 3 · Sunset Lounge (4m) — calm static patterns & soft OFF intro/outro
  'sc-sun-1-brisa': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.off}),
  'sc-sun-2-coral': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.static, pattern: 24, x: 128, y: 115, scanSpeed: 165, dynamicSpeed: 185, staticSize: 180}),
  'sc-sun-3-ambar-mar': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.static, pattern: 68, x: 128, y: 122, scanSpeed: 150, dynamicSpeed: 170, staticSize: 200}),
  'sc-sun-4-crepusculo': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 108, x: 128, y: 128, scanSpeed: 145, dynamicSpeed: 165, staticSize: 190}),
  'sc-sun-5-fogo-suave': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.static, pattern: 144, x: 128, y: 118, scanSpeed: 155, dynamicSpeed: 175, staticSize: 210}),
  'sc-sun-6-oceano': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 192, x: 128, y: 128, scanSpeed: 135, dynamicSpeed: 155, staticSize: 205}),
  'sc-sun-7-ouro-vivo': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.auto}),
  'sc-sun-8-calma-final': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.off}),
  // Bank 4 · Disco Groove (4m) — lively fans, dynamic sweeps & sound peaks
  'sc-dsc-1-entrada': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.static, pattern: 40, x: 128, y: 120, scanSpeed: 95, dynamicSpeed: 110, staticSize: 205}),
  'sc-dsc-2-magenta-ciano': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 74, x: 128, y: 128, scanSpeed: 55, dynamicSpeed: 65, staticSize: 225}),
  'sc-dsc-3-verde-lima': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 116, x: 128, y: 122, scanSpeed: 48, dynamicSpeed: 58, staticSize: 230}),
  'sc-dsc-4-diamante-pop': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.static, pattern: 156, x: 128, y: 128, scanSpeed: 60, dynamicSpeed: 75, staticSize: 220}),
  'sc-dsc-5-brilho-glitter': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.sound}),
  'sc-dsc-6-azul-eletrico': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 204, x: 128, y: 128, scanSpeed: 40, dynamicSpeed: 50, staticSize: 235}),
  'sc-dsc-7-arco-iris': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.auto}),
  'sc-dsc-8-final-festa': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 240, x: 128, y: 128, scanSpeed: 28, dynamicSpeed: 36, staticSize: 245}),
  // Bank 5 · Techno Club (4m) — fast sharp scanning & peak storm
  'sc-tec-1-pulso-uv': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.static, pattern: 12, x: 128, y: 128, scanSpeed: 65, dynamicSpeed: 80, staticSize: 210}),
  'sc-tec-2-vermelho-laser': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 52, x: 128, y: 128, scanSpeed: 10, dynamicSpeed: 18, staticSize: 255}),
  'sc-tec-3-drop-branco': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 128, x: 128, y: 128, scanSpeed: 0, dynamicSpeed: 12, staticSize: 255}),
  'sc-tec-4-cruz-ciano': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 84, x: 128, y: 128, scanSpeed: 22, dynamicSpeed: 30, staticSize: 235}),
  'sc-tec-5-acid-verde': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 168, x: 128, y: 120, scanSpeed: 16, dynamicSpeed: 22, staticSize: 245}),
  'sc-tec-6-break-indigo': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.static, pattern: 196, x: 128, y: 128, scanSpeed: 120, dynamicSpeed: 140, staticSize: 180}),
  'sc-tec-7-peak-fogo': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.sound}),
  'sc-tec-8-foco-outro': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.off}),
  // Bank 6 · Galáxia & Balada (4m) — wide slow aurora patterns
  'sc-gal-1-estrelas': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.static, pattern: 30, x: 128, y: 112, scanSpeed: 190, dynamicSpeed: 210, staticSize: 195}),
  'sc-gal-2-violeta': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.static, pattern: 92, x: 128, y: 118, scanSpeed: 175, dynamicSpeed: 195, staticSize: 205}),
  'sc-gal-3-aurora': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 148, x: 128, y: 122, scanSpeed: 155, dynamicSpeed: 175, staticSize: 220}),
  'sc-gal-4-foco-voz': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.off}),
  'sc-gal-5-mar-ciano': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.dynamic, pattern: 184, x: 128, y: 128, scanSpeed: 140, dynamicSpeed: 160, staticSize: 230}),
  'sc-gal-6-climax-azul': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.auto}),
  'sc-gal-7-rosa-suave': buildClubFourOverrides(154, {mode: CLUB_FOUR_DMX_MODES.static, pattern: 222, x: 128, y: 118, scanSpeed: 180, dynamicSpeed: 200, staticSize: 200}),
};

for (const bank of DEFAULT_BANKS) {
  for (const scene of bank.scenes) {
    const cf = CLUB_FOUR_SCENE_OVERRIDES[scene.id];
    if (cf) {
      scene.rawDmxOverrides = {...scene.rawDmxOverrides, ...cf};
    }
  }
}

export const QUICK_COLOR_SWATCHES = [
  '#0EA5E9', // Sky Cyan
  '#38BDF8', // Ice Blue
  '#2563EB', // Royal Blue
  '#10B981', // Emerald
  '#F59E0B', // Warm Amber
  '#EA580C', // Sunset Orange
  '#EF4444', // Crimson Red
  '#F43F5E', // Coral Rose
  '#4F46E5', // Deep Indigo / UV
  '#FFFFFF', // Pure White
];

export function hexToRgb(hex: string): {r: number; g: number; b: number} {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function hslToRgb(h: number, s: number, l: number): {r: number; g: number; b: number} {
  const hue = ((h % 1) + 1) % 1;
  if (s === 0) {
    const v = Math.round(l * 255);
    return {r: v, g: v, b: v};
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return {
    r: Math.round(hue2rgb(hue + 1 / 3) * 255),
    g: Math.round(hue2rgb(hue) * 255),
    b: Math.round(hue2rgb(hue - 1 / 3) * 255),
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function deriveLedParAuxChannels(
  r: number,
  g: number,
  b: number,
  w: number,
  options: {
    blinderActive?: boolean;
    emberActive?: boolean;
    uvMode?: boolean;
    uvIntensity?: number;
    fixtureUvActive?: boolean;
    hasCustomHex?: boolean;
    isFlashing?: boolean;
  } = {},
): {white: number; amber: number; uv: number} {
  const {
    blinderActive,
    emberActive,
    uvMode,
    uvIntensity = 100,
    fixtureUvActive,
    hasCustomHex,
    isFlashing,
  } = options;
  const white =
    w > 0
      ? w
      : r > 190 && g > 190 && b > 190
        ? Math.min(r, g, b)
        : 0;
  const amber = blinderActive
    ? 180
    : emberActive && !hasCustomHex && !isFlashing
      ? Math.round(clamp(r * 0.72 + g * 0.25, 0, 255))
      : r > 100 && g > 30 && b < 95 && r >= g
        ? Math.round(clamp(Math.min(r, g * 1.45) * 0.85, 0, 255))
        : 0;
  const uvMaxByte = Math.round(clamp(uvIntensity / 100, 0, 1) * 255);
  const uv =
    isFlashing || blinderActive
      ? 0
      : fixtureUvActive
        ? 255
        : uvMode && !hasCustomHex
          ? uvMaxByte
          : b > 120 && r > 35 && g < 85
            ? Math.round(clamp((Math.min(b, r * 1.8) - g) * 0.75, 0, 255))
            : 0;
  return {white, amber, uv};
}

export interface DmxComputeInput {
  fixtures: Fixture[];
  moveFx: MoveFxState;
  colorFx: ColorFxState;
  flashFx: FlashFxState;
  beamFx: BeamFxState;
  bpm: number;
  masterDimmer: number; // 0..100
  timeSec: number;
  audioEnergy: number; // 0..1
  audioPulseActive: boolean;
  groupDimmers?: GroupDimmerState;
  fixtureDimmers?: Record<string, number>;
  fixtureMutes?: Record<string, boolean>;
  fixtureFlashes?: Record<string, boolean>;
  fixtureColors?: Record<string, string>;
  fixtureUvs?: Record<string, boolean>;
  fixtureModes?: Record<string, FixtureOperatingMode>;
  rawDmxOverrides?: Record<number, number>;
}

export interface DmxFrameResult {
  universe: Uint8Array;
  outputs: FixtureComputedOutput[];
}

export function computeDmxFrame(input: DmxComputeInput): DmxFrameResult {
  const {
    fixtures,
    moveFx,
    colorFx,
    flashFx,
    beamFx,
    bpm,
    masterDimmer,
    timeSec,
    audioEnergy,
    audioPulseActive,
    groupDimmers,
    fixtureDimmers,
    fixtureMutes,
    fixtureFlashes,
    fixtureColors,
    fixtureUvs,
    fixtureModes,
    rawDmxOverrides,
  } = input;

  const universe = new Uint8Array(512);
  const outputs: FixtureComputedOutput[] = [];

  const beatFreq = bpm / 60;
  const moveSpeedMul = 0.15 + (moveFx.speed / 100) * 1.45;
  const colorSpeedMul = 0.15 + (colorFx.speed / 100) * 1.65;

  const movePhaseBase = timeSec * beatFreq * moveSpeedMul * Math.PI * 0.5;
  const colorPhaseBase = timeSec * beatFreq * colorSpeedMul * 0.45;

  const sizeScale = moveFx.size / 100;
  const fanRad = (moveFx.fan / 100) * Math.PI * 0.85;
  const shiftFactor = colorFx.shift / 100;
  const fadeSmooth = colorFx.fade / 100;

  const c1 = hexToRgb(colorFx.colors[0] || '#0EA5E9');
  const c2 = hexToRgb(colorFx.colors[1] || '#F59E0B');
  const c3 = hexToRgb(colorFx.colors[2] || '#FFFFFF');

  const masterScale = flashFx.blackout ? 0 : clamp(masterDimmer / 100, 0, 1);
  const wowActive = Boolean(flashFx.wow) && !flashFx.blackout;
  const wowRamp = wowActive ? ((timeSec * beatFreq) / 4) % 1 : 0;
  const wowFreqHz = 2 + wowRamp * wowRamp * 20;
  const wowWave = wowActive
    ? Math.sin(timeSec * wowFreqHz * Math.PI * 2) > (wowRamp > 0.72 ? -0.15 : 0.05)
    : true;
  const strobeWave = flashFx.strobe
    ? Math.sin(timeSec * flashFx.strobeRate * Math.PI * 2) > 0.08
    : wowActive
      ? wowWave
      : true;

  const irisRateScale = 0.4 + ((beamFx.irisSpeed ?? 60) / 100) * 1.4;
  const irisFactor = beamFx.irisPulse
    ? 0.55 + 0.45 * Math.sin(timeSec * beatFreq * irisRateScale * Math.PI)
    : 1;
  const baseBeamWidth = (0.35 + (beamFx.beamSpread / 100) * 1.05) * irisFactor;

  const xs = fixtures.map((f) => f.xPos);
  const minX = xs.length > 0 ? Math.min(...xs) : 0;
  const maxX = xs.length > 0 ? Math.max(...xs) : 1;
  const spanX = maxX - minX;

  const beamFixtures = fixtures.filter((f) => f.type === 'moving_head');
  const totalBeamFixtures = Math.max(1, beamFixtures.length);
  const beamXs = beamFixtures.map((f) => f.xPos);
  const beamMinX = beamXs.length > 0 ? Math.min(...beamXs) : 0;
  const beamMaxX = beamXs.length > 0 ? Math.max(...beamXs) : 1;
  const beamSpanX = beamMaxX - beamMinX;
  let beamIndex = 0;

  fixtures.forEach((fixture, idx) => {
    const normIdx =
      spanX > 0.01
        ? clamp((fixture.xPos - minX) / spanX, 0, 1)
        : fixtures.length > 1
          ? idx / (fixtures.length - 1)
          : 0;

    // 1. Movement computation
    let panNorm = (moveFx.centerPan - 50) / 50; // -1..1
    let tiltNorm = (moveFx.centerTilt - 50) / 50; // -1..1

    if (fixture.type === 'moving_head') {
      const fNorm =
        beamSpanX > 0.01
          ? clamp((fixture.xPos - beamMinX) / beamSpanX, 0, 1) - 0.5
          : totalBeamFixtures > 1
            ? beamIndex / (totalBeamFixtures - 1) - 0.5
            : 0;
      const phase = movePhaseBase + fNorm * fanRad * 2;
      beamIndex += 1;

      if (moveFx.enabled) {
        let dx = 0;
        let dy = 0;
        switch (moveFx.pattern) {
          case 'circle':
            dx = Math.cos(phase);
            dy = Math.sin(phase);
            break;
          case 'figure8':
            dx = Math.sin(phase);
            dy = Math.sin(phase * 2) * 0.72;
            break;
          case 'pan_sweep':
            dx = Math.sin(phase);
            dy = 0;
            break;
          case 'tilt_wave':
            dx = 0;
            dy = Math.sin(phase);
            break;
          case 'cross': {
            const dir = idx % 2 === 0 ? 1 : -1;
            dx = Math.sin(phase) * dir;
            dy = Math.cos(phase) * 0.85;
            break;
          }
          case 'ballyhoo':
            dx = Math.sin(phase * 1.0) * 0.7 + Math.cos(phase * 1.7) * 0.35;
            dy = Math.cos(phase * 1.3) * 0.65 + Math.sin(phase * 0.7) * 0.35;
            break;
          case 'diamond': {
            const t = ((phase / (Math.PI * 2)) % 1 + 1) % 1;
            if (t < 0.25) {
              const p = t / 0.25;
              dx = lerp(0, 1, p);
              dy = lerp(-1, 0, p);
            } else if (t < 0.5) {
              const p = (t - 0.25) / 0.25;
              dx = lerp(1, 0, p);
              dy = lerp(0, 1, p);
            } else if (t < 0.75) {
              const p = (t - 0.5) / 0.25;
              dx = lerp(0, -1, p);
              dy = lerp(1, 0, p);
            } else {
              const p = (t - 0.75) / 0.25;
              dx = lerp(-1, 0, p);
              dy = lerp(0, -1, p);
            }
            break;
          }
          case 'snap_home':
            dx = 0;
            dy = 0;
            break;
        }
        panNorm += dx * sizeScale * 0.88;
        tiltNorm += dy * sizeScale * 0.72;
      }

      if (fixture.panInvert) {
        panNorm = -panNorm;
      }
      if (fixture.tiltInvert) {
        tiltNorm = -tiltNorm;
      }
    }

    panNorm = clamp(panNorm, -1, 1);
    tiltNorm = clamp(tiltNorm, -1, 1);

    // 2. Color computation
    let r = c1.r;
    let g = c1.g;
    let b = c1.b;
    let w = 0;
    let dimmer = 1;

    if (colorFx.enabled) {
      const cPhase = colorPhaseBase + normIdx * shiftFactor;
      const frac = ((cPhase % 1) + 1) % 1;

      switch (colorFx.pattern) {
        case 'rainbow': {
          const rgb = hslToRgb(frac, 0.92, 0.54);
          r = rgb.r;
          g = rgb.g;
          b = rgb.b;
          break;
        }
        case 'dual_chase': {
          const wave = Math.sin(cPhase * Math.PI * 2);
          const mix =
            fadeSmooth > 0.15
              ? clamp((wave + 1) * 0.5, 0, 1)
              : wave >= 0
                ? 1
                : 0;
          r = Math.round(lerp(c1.r, c2.r, mix));
          g = Math.round(lerp(c1.g, c2.g, mix));
          b = Math.round(lerp(c1.b, c2.b, mix));
          break;
        }
        case 'pulse_fade': {
          const pulse = Math.pow(0.5 + 0.5 * Math.sin(cPhase * Math.PI * 2), 1.8);
          dimmer = 0.18 + 0.82 * pulse;
          r = Math.round(lerp(c2.r, c1.r, pulse));
          g = Math.round(lerp(c2.g, c1.g, pulse));
          b = Math.round(lerp(c2.b, c1.b, pulse));
          break;
        }
        case 'ember': {
          const flicker =
            0.5 +
            0.35 * Math.sin(cPhase * Math.PI * 4) +
            0.15 * Math.cos(timeSec * 11 + idx * 2.1);
          const m = clamp(flicker, 0, 1);
          r = Math.round(lerp(220, 255, m));
          g = Math.round(lerp(38, 175, m));
          b = Math.round(lerp(10, 45, m));
          dimmer = 0.55 + 0.45 * m;
          break;
        }
        case 'ocean': {
          const wave = 0.5 + 0.5 * Math.sin(cPhase * Math.PI * 2);
          r = Math.round(lerp(6, 56, wave));
          g = Math.round(lerp(120, 210, wave));
          b = Math.round(lerp(185, 248, wave));
          break;
        }
        case 'sparkle': {
          const trig = Math.sin(cPhase * Math.PI * 6 + idx * 1.9);
          if (trig > 0.78) {
            r = 255;
            g = 255;
            b = 255;
            w = 220;
            dimmer = 1;
          } else {
            r = c1.r;
            g = c1.g;
            b = c1.b;
            dimmer = 0.35 + 0.3 * clamp((trig + 1) * 0.5, 0, 1);
          }
          break;
        }
        case 'split': {
          const isRight = fixture.xPos >= 0.5;
          const flip = Math.floor(colorPhaseBase * 2) % 2 === 1;
          const useSecond = flip ? !isRight : isRight;
          const target = useSecond ? c2 : c1;
          r = target.r;
          g = target.g;
          b = target.b;
          break;
        }
        case 'static_wash': {
          r = c1.r;
          g = c1.g;
          b = c1.b;
          break;
        }
      }
    } else {
      dimmer = 0;
      r = 0;
      g = 0;
      b = 0;
      w = 0;
    }

    // Per-fixture Color & UV Blacklight override (keeps Move FX active)
    const customHex = fixtureColors?.[fixture.id];
    const isFixtureUv = Boolean(fixtureUvs?.[fixture.id]);
    if (customHex) {
      const customRgb = hexToRgb(customHex);
      r = customRgb.r;
      g = customRgb.g;
      b = customRgb.b;
      w = r === 255 && g === 255 && b === 255 ? 255 : 0;
      dimmer = 1;
    } else if (isFixtureUv) {
      r = 108;
      g = 22;
      b = 245;
      w = 0;
      dimmer = 1;
    } else if (beamFx.uvMode) {
      r = Math.round(r * 0.25 + 62);
      g = Math.round(g * 0.1 + 12);
      b = Math.min(255, Math.round(b * 0.45 + 195));
    }

    // Audio energy modulation when Audio Sync is active
    if (audioPulseActive) {
      const boost = 0.42 + audioEnergy * 0.58;
      dimmer = clamp(dimmer * boost, 0.12, 1);
    }

    // Manual Fixture Override (from Live Edit)
    if (fixture.manualOverride?.active) {
      const mo = fixture.manualOverride;
      panNorm = clamp((mo.pan - 50) / 50, -1, 1);
      tiltNorm = clamp((mo.tilt - 50) / 50, -1, 1);
      dimmer = clamp(mo.dimmer / 100, 0, 1);
      const rgb = hexToRgb(mo.color);
      r = rgb.r;
      g = rgb.g;
      b = rgb.b;
    }

    // Blinder & Fogger special behavior
    if (fixture.type === 'blinder') {
      if (flashFx.blinder && !flashFx.blackout) {
        r = 255;
        g = 216;
        b = 158;
        w = 255;
        dimmer = 1;
      } else if (customHex && !flashFx.blackout) {
        dimmer = 1;
      } else {
        dimmer = 0;
      }
    } else if (flashFx.blinder && !flashFx.blackout) {
      r = Math.round(lerp(r, 255, 0.65));
      g = Math.round(lerp(g, 224, 0.65));
      b = Math.round(lerp(b, 175, 0.65));
      w = 255;
      dimmer = 1;
    }

    // Per-fixture and Group Dimmer / Mute / Flash controls
    const groupScale = groupDimmers ? clamp(groupDimmers[fixture.group] / 100, 0, 1) : 1;
    const fixtureDimScale = clamp((fixtureDimmers?.[fixture.id] ?? 100) / 100, 0, 1);
    const isMuted = Boolean(fixtureMutes?.[fixture.id]);
    const isFlashing = Boolean(fixtureFlashes?.[fixture.id]);

    let smokeIntensity = 0;
    if (fixture.type === 'fogger') {
      const smokeFader = clamp((groupDimmers?.smoke ?? 0) / 100, 0, 1);
      const baseSmoke = Math.max(flashFx.smoke ? 1 : 0, smokeFader);
      smokeIntensity = flashFx.blackout
        ? 0
        : isFlashing
          ? 1
          : isMuted
            ? 0
            : baseSmoke * fixtureDimScale;
      dimmer = smokeIntensity;
    }

    // Apply master dimmer, group dimmer, fixture dimmer, mute, flash, and strobe
    let finalDimmer =
      fixture.type === 'fogger'
        ? smokeIntensity
        : dimmer * masterScale * groupScale * fixtureDimScale;

    if (isMuted) {
      finalDimmer = 0;
    }

    if (isFlashing && !flashFx.blackout && fixture.type !== 'fogger') {
      r = 255;
      g = 255;
      b = 255;
      w = 255;
      finalDimmer = 1;
    }

    if (wowActive && fixture.type !== 'fogger') {
      const wowWhiteMix = 0.25 + wowRamp * 0.65;
      r = Math.round(lerp(r, 255, wowWhiteMix));
      g = Math.round(lerp(g, 255, wowWhiteMix));
      b = Math.round(lerp(b, 255, wowWhiteMix));
      w = Math.round(255 * wowWhiteMix);
      finalDimmer = Math.max(finalDimmer, 0.35 + wowRamp * 0.65);
    }

    const baseDimmer = flashFx.blackout ? 0 : finalDimmer;
    const visualDimmer =
      (flashFx.strobe || wowActive) && !flashFx.blackout && fixture.type !== 'fogger'
        ? strobeWave
          ? baseDimmer
          : 0
        : baseDimmer;
    finalDimmer = visualDimmer;

    if (flashFx.blackout) {
      r = 0;
      g = 0;
      b = 0;
      w = 0;
      smokeIntensity = 0;
    }

    // Write actual 512 DMX channels (strictly all 0s while blackout is active)
    const ch = fixture.dmxStart - 1; // 0-indexed
    const isClubFour = isClubFourLaserFixture(fixture);
    let snappedColorWheelRgb: {r: number; g: number; b: number} | null = null;
    if (!flashFx.blackout && ch >= 0 && ch < 512) {
      if (isClubFour) {
        const opMode = fixtureModes?.[fixture.id] ?? 'dmx';
        const isLaserDynamic =
          moveFx.enabled || beamFx.goboSpin || beamFx.prism;
        const laserAutoOn = finalDimmer > 0.02;
        const ch1Default =
          opMode === 'auto'
            ? CLUB_FOUR_DMX_MODES.auto
            : opMode === 'sound'
              ? CLUB_FOUR_DMX_MODES.sound
              : !laserAutoOn
                ? CLUB_FOUR_DMX_MODES.off
                : isLaserDynamic
                  ? CLUB_FOUR_DMX_MODES.dynamic
                  : CLUB_FOUR_DMX_MODES.static;
        const patternByte = clamp(
          Math.round(
            beamFx.goboSpin
              ? (beamFx.goboValue ?? 120)
              : ((timeSec * 8) % 255),
          ),
          0,
          255,
        );
        const panByte = Math.round(((panNorm + 1) * 0.5) * 255);
        const tiltByte = Math.round(((tiltNorm + 1) * 0.5) * 255);
        // CH5 & CH6 are inverted in lightmaXX CLUB FOUR manual: 0 = speedy, 255 = slow
        const invSpeed = clamp(Math.round(255 - (moveFx.speed / 100) * 235), 0, 255);
        const sizeByte = clamp(Math.round((beamFx.beamSpread / 100) * 255), 0, 255);

        universe[ch] = ch1Default; // CH1 Mode select
        if (ch + 1 < 512) universe[ch + 1] = patternByte; // CH2 Pattern select (52 patterns)
        if (ch + 2 < 512) universe[ch + 2] = panByte; // CH3 X axis position
        if (ch + 3 < 512) universe[ch + 3] = tiltByte; // CH4 Y axis position
        if (ch + 4 < 512) universe[ch + 4] = invSpeed; // CH5 Scanning speed (0=fast, 255=slow)
        if (ch + 5 < 512) universe[ch + 5] = invSpeed; // CH6 Dynamic play speed (0=fast, 255=slow)
        if (ch + 6 < 512) universe[ch + 6] = sizeByte; // CH7 Static pattern size (0=small, 255=big)
      } else if (fixture.type === 'moving_head') {
        const isActiveMovingHead =
          moveFx.enabled || baseDimmer > 0 || Boolean(fixture.manualOverride?.active);
        const panByte = isActiveMovingHead ? Math.round(((panNorm + 1) * 0.5) * 255) : 0;
        const panFineByte = isActiveMovingHead ? (panByte * 17) & 255 : 0;
        const tiltByte = isActiveMovingHead ? Math.round(((tiltNorm + 1) * 0.5) * 255) : 0;
        const tiltFineByte = isActiveMovingHead ? (tiltByte * 17) & 255 : 0;
        const zoomByte = isActiveMovingHead ? Math.round((beamFx.beamSpread / 100) * 255) : 0;
        if (fixture.channelLabels && fixture.channelLabels.length > 0) {
          const roles = fixture.channelLabels
            .slice(0, fixture.channelCount)
            .map((lbl) => resolveFixtureChannelRole(lbl));
          const hasDimmerCh = roles.includes('dimmer');
          const hasStrobeCh = roles.includes('strobe');
          const dmxDimmer = hasStrobeCh ? baseDimmer : finalDimmer;
          const pureUvOnly = isFixtureUv && !customHex && roles.includes('uv');
          const colorScale = dmxDimmer <= 0 ? 0 : hasDimmerCh ? 1 : dmxDimmer;
          const {
            white: derivedW,
            amber: derivedAmber,
            uv: derivedUv,
          } = deriveLedParAuxChannels(r, g, b, w, {
            blinderActive: flashFx.blinder && !flashFx.blackout,
            emberActive: colorFx.pattern === 'ember' && !flashFx.blackout,
            uvMode: beamFx.uvMode && !flashFx.blackout,
            uvIntensity: beamFx.uvIntensity,
            fixtureUvActive: isFixtureUv && !flashFx.blackout,
            hasCustomHex: Boolean(customHex),
            isFlashing: isFlashing && !flashFx.blackout,
          });

          for (let offset = 0; offset < roles.length && ch + offset < 512; offset += 1) {
            const role = roles[offset];
            switch (role) {
              case 'pan':
                universe[ch + offset] = panByte;
                break;
              case 'pan_fine':
                universe[ch + offset] = panFineByte;
                break;
              case 'tilt':
                universe[ch + offset] = tiltByte;
                break;
              case 'tilt_fine':
                universe[ch + offset] = tiltFineByte;
                break;
              case 'dimmer':
                universe[ch + offset] = Math.round(dmxDimmer * 255);
                break;
              case 'strobe':
                universe[ch + offset] =
                  (flashFx.strobe || wowActive) && !flashFx.blackout
                    ? Math.max(
                        20,
                        Math.round(
                          ((wowActive ? Math.min(25, wowFreqHz) : flashFx.strobeRate) / 25) * 255,
                        ),
                      )
                    : 0;
                break;
              case 'red':
                universe[ch + offset] = pureUvOnly ? 0 : Math.round(r * colorScale);
                break;
              case 'green':
                universe[ch + offset] = pureUvOnly ? 0 : Math.round(g * colorScale);
                break;
              case 'blue':
                universe[ch + offset] = pureUvOnly ? 0 : Math.round(b * colorScale);
                break;
              case 'white':
                universe[ch + offset] = pureUvOnly ? 0 : Math.round(derivedW * colorScale);
                break;
              case 'amber':
                universe[ch + offset] = pureUvOnly ? 0 : Math.round(derivedAmber * colorScale);
                break;
              case 'uv':
                universe[ch + offset] = Math.round(derivedUv * colorScale);
                break;
              case 'color_wheel': {
                const isExplicitWhite = r > 240 && g > 240 && b > 240;
                const cwDmx = mapRgbToColorWheelDmx(fixture, r, g, b, {
                  isBlack: dmxDimmer <= 0,
                  isWhiteOverride: isExplicitWhite,
                });
                universe[ch + offset] = cwDmx;
                if (dmxDimmer > 0) {
                  snappedColorWheelRgb = mapColorWheelDmxToRgb(fixture, cwDmx);
                }
                break;
              }
              case 'gobo':
                universe[ch + offset] =
                  beamFx.goboSpin && !flashFx.blackout
                    ? clamp(Math.round(beamFx.goboValue ?? 180), 0, 255)
                    : 0;
                break;
              case 'prism':
                universe[ch + offset] =
                  beamFx.prism && !flashFx.blackout
                    ? clamp(Math.round(beamFx.prismValue ?? 200), 0, 255)
                    : 0;
                break;
              case 'zoom':
                universe[ch + offset] = zoomByte;
                break;
              case 'macro':
              case 'speed':
                universe[ch + offset] = 0;
                break;
              default:
                break;
            }
          }
        } else {
          universe[ch] = panByte; // CH1 Pan
          if (ch + 1 < 512) universe[ch + 1] = panFineByte; // CH2 Pan Fine
          if (ch + 2 < 512) universe[ch + 2] = tiltByte; // CH3 Tilt
          if (ch + 3 < 512) universe[ch + 3] = tiltFineByte; // CH4 Tilt Fine
          if (ch + 4 < 512) universe[ch + 4] = Math.round(finalDimmer * 255); // CH5 Dimmer
          if (ch + 5 < 512) universe[ch + 5] = (flashFx.strobe || wowActive) && !flashFx.blackout ? Math.round(((wowActive ? Math.min(25, wowFreqHz) : flashFx.strobeRate) / 25) * 255) : 0; // CH6 Shutter
          if (ch + 6 < 512) universe[ch + 6] = Math.round(r * finalDimmer); // CH7 R
          if (ch + 7 < 512) universe[ch + 7] = Math.round(g * finalDimmer); // CH8 G
          if (ch + 8 < 512) universe[ch + 8] = Math.round(b * finalDimmer); // CH9 B
          if (ch + 9 < 512) universe[ch + 9] = Math.round(w * finalDimmer); // CH10 W
          if (ch + 10 < 512)
            universe[ch + 10] =
              beamFx.goboSpin && !flashFx.blackout
                ? clamp(Math.round(beamFx.goboValue ?? 180), 0, 255)
                : 0; // CH11 Gobo
          if (ch + 11 < 512)
            universe[ch + 11] =
              beamFx.prism && !flashFx.blackout
                ? clamp(Math.round(beamFx.prismValue ?? 200), 0, 255)
                : 0; // CH12 Prism
          if (ch + 12 < 512) universe[ch + 12] = zoomByte; // CH13 Zoom/Focus
        }
      } else if (fixture.type === 'led_par' || fixture.type === 'pixel_bar') {
        const {
          white: derivedW,
          amber: derivedAmber,
          uv: derivedUv,
        } = deriveLedParAuxChannels(r, g, b, w, {
          blinderActive: flashFx.blinder && !flashFx.blackout,
          emberActive: colorFx.pattern === 'ember' && !flashFx.blackout,
          uvMode: beamFx.uvMode && !flashFx.blackout,
          uvIntensity: beamFx.uvIntensity,
          fixtureUvActive: isFixtureUv && !flashFx.blackout,
          hasCustomHex: Boolean(customHex),
          isFlashing: isFlashing && !flashFx.blackout,
        });

        if (fixture.channelLabels && fixture.channelLabels.length > 0) {
          const roles = fixture.channelLabels
            .slice(0, fixture.channelCount)
            .map((lbl) => resolveFixtureChannelRole(lbl));
          const hasDimmerCh = roles.includes('dimmer');
          const hasStrobeCh = roles.includes('strobe');
          const dmxDimmer = hasStrobeCh ? baseDimmer : finalDimmer;
          const pureUvOnly = isFixtureUv && !customHex && roles.includes('uv');
          const colorScale = dmxDimmer <= 0 ? 0 : hasDimmerCh ? 1 : dmxDimmer;

          for (let offset = 0; offset < roles.length && ch + offset < 512; offset += 1) {
            const role = roles[offset];
            switch (role) {
              case 'dimmer':
                universe[ch + offset] = Math.round(dmxDimmer * 255);
                break;
              case 'red':
                universe[ch + offset] = pureUvOnly ? 0 : Math.round(r * colorScale);
                break;
              case 'green':
                universe[ch + offset] = pureUvOnly ? 0 : Math.round(g * colorScale);
                break;
              case 'blue':
                universe[ch + offset] = pureUvOnly ? 0 : Math.round(b * colorScale);
                break;
              case 'white':
                universe[ch + offset] = pureUvOnly ? 0 : Math.round(derivedW * colorScale);
                break;
              case 'amber':
                universe[ch + offset] = pureUvOnly ? 0 : Math.round(derivedAmber * colorScale);
                break;
              case 'uv':
                universe[ch + offset] = Math.round(derivedUv * colorScale);
                break;
              case 'strobe':
                universe[ch + offset] =
                  (flashFx.strobe || wowActive) && !flashFx.blackout
                    ? Math.max(
                        20,
                        Math.round(
                          ((wowActive ? Math.min(25, wowFreqHz) : flashFx.strobeRate) / 25) * 255,
                        ),
                      )
                    : 0;
                break;
              case 'color_wheel':
                universe[ch + offset] = mapRgbToColorWheelDmx(fixture, r, g, b, {
                  isBlack: dmxDimmer <= 0,
                });
                break;
              case 'macro':
              case 'speed':
                universe[ch + offset] = 0;
                break;
              default:
                break;
            }
          }
        } else if (fixture.type === 'led_par' && fixture.channelCount === 6) {
          // 6CH Mode A fallback: Red, Green, Blue, White, Amber, UV
          const pureUvOnly = isFixtureUv && !customHex;
          const colorScale = finalDimmer;
          universe[ch] = pureUvOnly ? 0 : Math.round(r * colorScale);
          if (ch + 1 < 512) universe[ch + 1] = pureUvOnly ? 0 : Math.round(g * colorScale);
          if (ch + 2 < 512) universe[ch + 2] = pureUvOnly ? 0 : Math.round(b * colorScale);
          if (ch + 3 < 512) universe[ch + 3] = pureUvOnly ? 0 : Math.round(derivedW * colorScale);
          if (ch + 4 < 512) universe[ch + 4] = pureUvOnly ? 0 : Math.round(derivedAmber * colorScale);
          if (ch + 5 < 512) universe[ch + 5] = Math.round(derivedUv * colorScale);
        } else if (fixture.type === 'led_par' && fixture.channelCount >= 8) {
          // 10CH Mode D fallback: Dimmer, Red, Green, Blue, White, Amber, UV, Strobe, Macros, Speed
          const pureUvOnly = isFixtureUv && !customHex;
          universe[ch] = Math.round(baseDimmer * 255);
          if (ch + 1 < 512) universe[ch + 1] = pureUvOnly ? 0 : r;
          if (ch + 2 < 512) universe[ch + 2] = pureUvOnly ? 0 : g;
          if (ch + 3 < 512) universe[ch + 3] = pureUvOnly ? 0 : b;
          if (ch + 4 < 512) universe[ch + 4] = pureUvOnly ? 0 : derivedW;
          if (ch + 5 < 512) universe[ch + 5] = pureUvOnly ? 0 : derivedAmber;
          if (ch + 6 < 512) universe[ch + 6] = derivedUv;
          if (ch + 7 < 512) {
            universe[ch + 7] =
              (flashFx.strobe || wowActive) && !flashFx.blackout
                ? Math.max(
                    20,
                    Math.round(
                      ((wowActive ? Math.min(25, wowFreqHz) : flashFx.strobeRate) / 25) * 255,
                    ),
                  )
                : 0;
          }
          if (ch + 8 < 512) universe[ch + 8] = 0;
          if (ch + 9 < 512) universe[ch + 9] = 0;
        } else {
          const dmxDimmer = fixture.channelCount >= 6 ? baseDimmer : finalDimmer;
          universe[ch] = Math.round(dmxDimmer * 255); // Dimmer
          if (ch + 1 < 512) universe[ch + 1] = r;
          if (ch + 2 < 512) universe[ch + 2] = g;
          if (ch + 3 < 512) universe[ch + 3] = b;
          if (ch + 4 < 512) universe[ch + 4] = derivedW;
          if (ch + 5 < 512) {
            universe[ch + 5] =
              (flashFx.strobe || wowActive) && !flashFx.blackout
                ? Math.max(
                    20,
                    Math.round(
                      ((wowActive ? Math.min(25, wowFreqHz) : flashFx.strobeRate) / 25) * 255,
                    ),
                  )
                : 0;
          }
        }
      } else if (fixture.type === 'blinder') {
        if (fixture.channelLabels && fixture.channelLabels.length > 0) {
          const roles = fixture.channelLabels
            .slice(0, fixture.channelCount)
            .map((lbl) => resolveFixtureChannelRole(lbl));
          const hasDimmerCh = roles.includes('dimmer');
          const hasStrobeCh = roles.includes('strobe');
          const dmxDimmer = hasStrobeCh ? baseDimmer : finalDimmer;
          const colorScale = dmxDimmer <= 0 ? 0 : hasDimmerCh ? 1 : dmxDimmer;
          const {
            white: derivedW,
            amber: derivedAmber,
            uv: derivedUv,
          } = deriveLedParAuxChannels(r, g, b, w, {
            blinderActive: flashFx.blinder && !flashFx.blackout,
            fixtureUvActive: isFixtureUv && !flashFx.blackout,
            hasCustomHex: Boolean(customHex),
            isFlashing: isFlashing && !flashFx.blackout,
          });
          roles.forEach((role, offset) => {
            if (ch + offset >= 512) return;
            if (role === 'dimmer') {
              universe[ch + offset] = Math.round(dmxDimmer * 255);
            } else if (role === 'red') {
              universe[ch + offset] = Math.round(r * colorScale);
            } else if (role === 'green') {
              universe[ch + offset] = Math.round(g * colorScale);
            } else if (role === 'blue') {
              universe[ch + offset] = Math.round(b * colorScale);
            } else if (role === 'white') {
              universe[ch + offset] =
                derivedW > 0 ? Math.round(derivedW * colorScale) : Math.round(dmxDimmer * 255);
            } else if (role === 'amber') {
              universe[ch + offset] =
                derivedAmber > 0
                  ? Math.round(derivedAmber * colorScale)
                  : Math.round(dmxDimmer * 255);
            } else if (role === 'uv') {
              universe[ch + offset] = Math.round(derivedUv * colorScale);
            } else if (role === 'strobe') {
              universe[ch + offset] =
                (flashFx.strobe || wowActive) && !flashFx.blackout
                  ? Math.max(
                      20,
                      Math.round(
                        ((wowActive ? Math.min(25, wowFreqHz) : flashFx.strobeRate) / 25) * 255,
                      ),
                    )
                  : 0;
            } else if (role === 'macro' || role === 'speed') {
              universe[ch + offset] = 0;
            }
          });
        } else {
          universe[ch] = Math.round(finalDimmer * 255);
          if (ch + 1 < 512) universe[ch + 1] = Math.round(finalDimmer * 255);
        }
      } else if (fixture.type === 'fogger') {
        if (fixture.channelLabels && fixture.channelLabels.length > 0) {
          fixture.channelLabels.slice(0, fixture.channelCount).forEach((lbl, offset) => {
            if (ch + offset >= 512) return;
            const role = resolveFixtureChannelRole(lbl);
            if (role === 'dimmer') {
              universe[ch + offset] = Math.round(smokeIntensity * 255);
            } else if (role === 'speed') {
              universe[ch + offset] = Math.round(smokeIntensity * 200);
            }
          });
        } else {
          universe[ch] = Math.round(smokeIntensity * 255);
          if (ch + 1 < 512) universe[ch + 1] = Math.round(smokeIntensity * 200);
        }
      }

      // Per-fixture built-in Auto / Sound mode override (writes hardware mode & speed channels)
      const opMode = fixtureModes?.[fixture.id] ?? 'dmx';
      const modeProfile = resolveFixtureModeProfile(fixture);
      if (modeProfile) {
        const modeCh = ch + modeProfile.modeOffset;
        if (opMode !== 'dmx') {
          if (modeCh < 512) {
            universe[modeCh] =
              opMode === 'auto' ? modeProfile.autoValue : modeProfile.soundValue;
          }
          if (typeof modeProfile.speedOffset === 'number') {
            const speedCh = ch + modeProfile.speedOffset;
            const speedVal =
              opMode === 'auto'
                ? modeProfile.autoSpeedValue
                : modeProfile.soundSpeedValue;
            if (speedCh < 512 && typeof speedVal === 'number') {
              universe[speedCh] = speedVal;
            }
          }
        } else if (!isClubFour) {
          // Ensure Auto/Sound mode channel (and associated speed channel) always return to 0 in DMX mode
          if (modeCh < 512) {
            universe[modeCh] = 0;
          }
          if (typeof modeProfile.speedOffset === 'number') {
            const speedCh = ch + modeProfile.speedOffset;
            if (speedCh < 512) {
              universe[speedCh] = 0;
            }
          }
        }
      }
    }

    // Apply raw DMX channel fader overrides (HTP/LTP override per channel)
    let outPanNorm = panNorm;
    let outTiltNorm = tiltNorm;
    let outR = snappedColorWheelRgb ? snappedColorWheelRgb.r : r;
    let outG = snappedColorWheelRgb ? snappedColorWheelRgb.g : g;
    let outB = snappedColorWheelRgb ? snappedColorWheelRgb.b : b;
    let outW = w;
    let outDimmer = finalDimmer;
    let outGoboDmx =
      beamFx.goboSpin && !flashFx.blackout
        ? clamp(Math.round(beamFx.goboValue ?? 180), 0, 255)
        : 0;
    let outGoboSpinDmx = 0;
    let outPrism = beamFx.prism;
    let outPrismDmx =
      beamFx.prism && !flashFx.blackout
        ? clamp(Math.round(beamFx.prismValue ?? 200), 0, 255)
        : 0;
    let outBeamWidth = baseBeamWidth;
    let outSmoke = smokeIntensity;

    if (!flashFx.blackout && (rawDmxOverrides || isClubFour)) {
      const hasOverride = (offset: number): number | undefined => {
        if (!rawDmxOverrides) return undefined;
        const channel1 = fixture.dmxStart + offset;
        const val = rawDmxOverrides[channel1];
        return typeof val === 'number' ? clamp(Math.round(val), 0, 255) : undefined;
      };

      if (isClubFour) {
        const effCh1 = hasOverride(0) ?? (ch >= 0 && ch < 512 ? universe[ch] : 0);
        const effCh2 = hasOverride(1) ?? (ch + 1 < 512 ? universe[ch + 1] : 0);
        const effCh3 = hasOverride(2) ?? (ch + 2 < 512 ? universe[ch + 2] : 128);
        const effCh4 = hasOverride(3) ?? (ch + 3 < 512 ? universe[ch + 3] : 128);
        const effCh5 = hasOverride(4) ?? (ch + 4 < 512 ? universe[ch + 4] : 100);
        const effCh6 = hasOverride(5) ?? (ch + 5 < 512 ? universe[ch + 5] : 100);
        const effCh7 = hasOverride(6) ?? (ch + 6 < 512 ? universe[ch + 6] : 180);

        const modeKey = resolveClubFourModeKey(effCh1);
        outPanNorm = (effCh3 / 255) * 2 - 1;
        outTiltNorm = (effCh4 / 255) * 2 - 1;
        outGoboDmx = effCh2;
        outBeamWidth = 0.25 + (effCh7 / 255) * 1.15;

        if (modeKey === 'off') {
          outDimmer = 0;
        } else {
          outDimmer = Math.max(0.35, finalDimmer);
          const scanRate = 0.6 + ((255 - effCh5) / 255) * 3.8;
          const dynRate = 0.5 + ((255 - effCh6) / 255) * 3.4;
          if (modeKey === 'dynamic' || modeKey === 'auto' || modeKey === 'sound') {
            const amp = modeKey === 'sound' ? 0.36 : 0.28;
            outPanNorm = clamp(
              outPanNorm + Math.sin(timeSec * dynRate) * amp,
              -1,
              1,
            );
            outTiltNorm = clamp(
              outTiltNorm + Math.cos(timeSec * scanRate * 0.7) * (amp * 0.6),
              -1,
              1,
            );
          }
          // 4-way RGBY palette (Green 50mW / Blue 50mW / Red 100mW / Yellow Mix 150mW)
          const pIdx = getClubFourPatternIndex(effCh2);
          const palIdx =
            modeKey === 'auto'
              ? Math.floor(timeSec * 0.9) % 4
              : modeKey === 'sound'
                ? Math.floor(timeSec * 2.1 + audioEnergy * 4) % 4
                : pIdx % 4;
          const laserColors = [
            {r: 16, g: 245, b: 120}, // Green 50mW
            {r: 40, g: 185, b: 255}, // Blue 50mW
            {r: 255, g: 48, b: 48}, // Red 100mW
            {r: 255, g: 224, b: 36}, // Yellow Mix 150mW
          ];
          const c = laserColors[palIdx];
          outR = c.r;
          outG = c.g;
          outB = c.b;
          outW = 0;
        }
      } else if (fixture.type === 'moving_head') {
        if (fixture.channelLabels && fixture.channelLabels.length > 0) {
          let sawGoboWheel = false;
          fixture.channelLabels.slice(0, fixture.channelCount).forEach((lbl, offset) => {
            const ov = hasOverride(offset);
            if (ov === undefined) {
              if (resolveFixtureChannelRole(lbl) === 'gobo') sawGoboWheel = true;
              return;
            }
            const role = resolveFixtureChannelRole(lbl);
            if (role === 'pan') outPanNorm = (ov / 255) * 2 - 1;
            else if (role === 'tilt') outTiltNorm = (ov / 255) * 2 - 1;
            else if (role === 'dimmer') outDimmer = ov / 255;
            else if (role === 'red') outR = ov;
            else if (role === 'green') outG = ov;
            else if (role === 'blue') outB = ov;
            else if (role === 'white') outW = ov;
            else if (role === 'color_wheel') {
              const cwRgb = mapColorWheelDmxToRgb(fixture, ov);
              outR = cwRgb.r;
              outG = cwRgb.g;
              outB = cwRgb.b;
            } else if (role === 'gobo') {
              const isSpinLbl =
                /(rot|spin|rotação|rotacao|rotat|dreh|giro)/i.test(lbl) &&
                /(gobo)/i.test(lbl);
              if (isSpinLbl || sawGoboWheel) {
                outGoboSpinDmx = ov;
              } else {
                sawGoboWheel = true;
                outGoboDmx = ov;
              }
            } else if (role === 'prism') {
              outPrismDmx = ov;
              outPrism = ov > 4;
            } else if (role === 'zoom') outBeamWidth = 0.35 + (ov / 255) * 1.05;
          });
        } else {
          const panO = hasOverride(0);
          const tiltO = hasOverride(2);
          const dimO = hasOverride(4);
          const rO = hasOverride(6);
          const gO = hasOverride(7);
          const bO = hasOverride(8);
          const wO = hasOverride(9);
          const goboO = hasOverride(10);
          const prismO = hasOverride(11);
          const zoomO = hasOverride(12);

          if (panO !== undefined) outPanNorm = (panO / 255) * 2 - 1;
          if (tiltO !== undefined) outTiltNorm = (tiltO / 255) * 2 - 1;
          if (dimO !== undefined) outDimmer = dimO / 255;
          if (rO !== undefined) outR = rO;
          if (gO !== undefined) outG = gO;
          if (bO !== undefined) outB = bO;
          if (wO !== undefined) outW = wO;
          if (goboO !== undefined) outGoboDmx = goboO;
          if (prismO !== undefined) {
            outPrismDmx = prismO;
            outPrism = prismO > 4;
          }
          if (zoomO !== undefined) outBeamWidth = 0.35 + (zoomO / 255) * 1.05;
        }
      } else if (fixture.type === 'led_par' || fixture.type === 'pixel_bar') {
        if (fixture.channelLabels && fixture.channelLabels.length > 0) {
          let ovAmber: number | undefined;
          let ovUv: number | undefined;
          fixture.channelLabels.slice(0, fixture.channelCount).forEach((lbl, offset) => {
            const ov = hasOverride(offset);
            if (ov === undefined) return;
            const role = resolveFixtureChannelRole(lbl);
            if (role === 'dimmer') outDimmer = ov / 255;
            else if (role === 'red') outR = ov;
            else if (role === 'green') outG = ov;
            else if (role === 'blue') outB = ov;
            else if (role === 'white') outW = ov;
            else if (role === 'amber') ovAmber = ov;
            else if (role === 'uv') ovUv = ov;
          });
          if (ovAmber !== undefined) {
            outR = Math.min(255, Math.max(outR, ovAmber));
            outG = Math.min(255, Math.max(outG, Math.round(ovAmber * 0.52)));
          }
          if (ovUv !== undefined) {
            outR = Math.min(255, Math.max(outR, Math.round(ovUv * 0.42)));
            outB = Math.min(255, Math.max(outB, ovUv));
          }
        } else if (fixture.type === 'led_par' && fixture.channelCount === 6) {
          const rO = hasOverride(0);
          const gO = hasOverride(1);
          const bO = hasOverride(2);
          const wO = hasOverride(3);
          const aO = hasOverride(4);
          const uvO = hasOverride(5);
          if (rO !== undefined) outR = rO;
          if (gO !== undefined) outG = gO;
          if (bO !== undefined) outB = bO;
          if (wO !== undefined) outW = wO;
          if (aO !== undefined) {
            outR = Math.min(255, Math.max(outR, aO));
            outG = Math.min(255, Math.max(outG, Math.round(aO * 0.52)));
          }
          if (uvO !== undefined) {
            outR = Math.min(255, Math.max(outR, Math.round(uvO * 0.42)));
            outB = Math.min(255, Math.max(outB, uvO));
          }
        } else {
          const dimO = hasOverride(0);
          const rO = hasOverride(1);
          const gO = hasOverride(2);
          const bO = hasOverride(3);
          const wO = hasOverride(4);
          const aO = fixture.channelCount >= 8 ? hasOverride(5) : undefined;
          const uvO = fixture.channelCount >= 8 ? hasOverride(6) : undefined;
          if (dimO !== undefined) outDimmer = dimO / 255;
          if (rO !== undefined) outR = rO;
          if (gO !== undefined) outG = gO;
          if (bO !== undefined) outB = bO;
          if (wO !== undefined) outW = wO;
          if (aO !== undefined) {
            outR = Math.min(255, Math.max(outR, aO));
            outG = Math.min(255, Math.max(outG, Math.round(aO * 0.52)));
          }
          if (uvO !== undefined) {
            outR = Math.min(255, Math.max(outR, Math.round(uvO * 0.42)));
            outB = Math.min(255, Math.max(outB, uvO));
          }
        }
      } else if (fixture.type === 'blinder') {
        const dimO = hasOverride(0);
        if (dimO !== undefined) outDimmer = dimO / 255;
      } else if (fixture.type === 'fogger') {
        const fogO = hasOverride(0);
        if (fogO !== undefined) {
          outSmoke = fogO / 255;
          outDimmer = outSmoke;
        }
      }
    }

    const effectiveGoboDmx = flashFx.blackout ? 0 : outGoboDmx;
    const effectivePrismDmx = flashFx.blackout ? 0 : outPrismDmx;

    const computedGoboAngle =
      flashFx.blackout
        ? 0
        : outGoboSpinDmx > 10
          ? timeSec * (outGoboSpinDmx >= 190 ? -1 : 1) * (0.9 + (outGoboSpinDmx / 255) * 3.0)
          : effectiveGoboDmx >= 128
            ? timeSec * (1.1 + ((effectiveGoboDmx - 128) / 127) * 3.2)
            : 0;

    const computedPrismAngle =
      flashFx.blackout || !outPrism
        ? 0
        : effectivePrismDmx >= 225
          ? -timeSec * 2.4
          : effectivePrismDmx >= 140
            ? timeSec * (0.85 + ((effectivePrismDmx - 140) / 85) * 2.2)
            : 0;

    outputs.push({
      fixtureId: fixture.id,
      panNorm: outPanNorm,
      tiltNorm: outTiltNorm,
      panDeg: Math.round(outPanNorm * 270),
      tiltDeg: Math.round(outTiltNorm * 135),
      r: outR,
      g: outG,
      b: outB,
      w: outW,
      dimmer: outDimmer,
      strobeOpen: strobeWave,
      goboAngle: computedGoboAngle,
      goboDmx: effectiveGoboDmx,
      goboSpinDmx: flashFx.blackout ? 0 : outGoboSpinDmx,
      prismActive: outPrism && !flashFx.blackout,
      prismDmx: effectivePrismDmx,
      prismAngle: computedPrismAngle,
      beamWidth: outBeamWidth,
      smokeIntensity: outSmoke,
    });
  });

  if (rawDmxOverrides && !flashFx.blackout) {
    for (const [chKey, val] of Object.entries(rawDmxOverrides)) {
      const chNum = Number(chKey);
      if (Number.isFinite(chNum) && chNum >= 1 && chNum <= 512 && typeof val === 'number') {
        universe[chNum - 1] = clamp(Math.round(val), 0, 255);
      }
    }
  }

  return {universe, outputs};
}
