import type {CSSProperties} from 'react';

export type FaderAccent = 'sky' | 'amber' | 'emerald' | 'rose' | 'indigo' | 'white';

export interface FaderColorOptions {
  label?: string;
  accent?: FaderAccent;
  color?: string;
}

export interface FaderColorResult {
  r: number;
  g: number;
  b: number;
  baseR: number;
  baseG: number;
  baseB: number;
  rgb: string;
  baseRgb: string;
  rgba: (alpha: number) => string;
  baseRgba: (alpha: number) => string;
  ratio: number;
  pct: number;
}

const ACCENT_RGB_MAP: Record<FaderAccent, {r: number; g: number; b: number}> = {
  sky: {r: 14, g: 165, b: 233},
  amber: {r: 245, g: 158, b: 11},
  emerald: {r: 16, g: 185, b: 129},
  rose: {r: 244, g: 63, b: 94},
  indigo: {r: 129, g: 140, b: 248},
  white: {r: 248, g: 250, b: 252},
};

function parseColorString(color: string): {r: number; g: number; b: number} | null {
  const trimmed = color.trim();
  const hexMatch = /^#([0-9a-fA-F]{6})$/.exec(trimmed);
  if (hexMatch) {
    const num = parseInt(hexMatch[1], 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    if (r + g + b < 24) return null; // avoid pitch-black invisible fader tracks
    return {r, g, b};
  }
  const rgbMatch = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i.exec(
    trimmed,
  );
  if (rgbMatch) {
    const r = Math.min(255, Number(rgbMatch[1]));
    const g = Math.min(255, Number(rgbMatch[2]));
    const b = Math.min(255, Number(rgbMatch[3]));
    if (r + g + b < 24) return null;
    return {r, g, b};
  }
  return null;
}

export function resolveFaderBaseRgb(
  label?: string,
  accent: FaderAccent = 'sky',
  explicitColor?: string,
): {r: number; g: number; b: number} {
  if (explicitColor) {
    const parsed = parseColorString(explicitColor);
    if (parsed) return parsed;
  }

  const raw = (label ?? '').trim();
  if (raw) {
    const normalized = raw
      .replace(/ß/g, 'ss')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/([a-z])(\d)/g, '$1 $2')
      .replace(/[_/.,-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const shortColorMatch = /^(?:coloradd\s+|color\s+|colour\s+|led\s+|ch\s*\d*\s+)?([rgbwa])(?:\s+\d+)?$/.exec(
      normalized,
    );

    // Dedicated LED / emitter channel colors first
    if (/\b(ultraviolet|ultravioleta|ultra violet|blacklight|luz negra|uv|uva|uvb)\b/.test(normalized)) {
      return {r: 168, g: 85, b: 247}; // UV Violet
    }
    if (
      /\b(amber|ambar|bernstein|ambra)\b/.test(normalized) ||
      shortColorMatch?.[1] === 'a' ||
      normalized.includes('amber')
    ) {
      return {r: 245, g: 158, b: 11}; // Amber
    }
    if (
      /\b(red|vermelho|vermelha|rojo|roja|rouge|rot|rosso|rossa|rood|czerwony|kirmizi)\b/.test(
        normalized,
      ) ||
      shortColorMatch?.[1] === 'r'
    ) {
      return {r: 239, g: 68, b: 68}; // Red
    }
    if (
      /\b(green|verde|vert|verte|grun|gruen|groen|zielony|yesil)\b/.test(normalized) ||
      shortColorMatch?.[1] === 'g'
    ) {
      return {r: 34, g: 197, b: 94}; // Green
    }
    if (
      /\b(blue|azul|bleu|bleue|blau|blu|blauw|niebieski|mavi)\b/.test(normalized) ||
      shortColorMatch?.[1] === 'b'
    ) {
      return {r: 59, g: 130, b: 246}; // Blue
    }
    if (
      /\b(white|branco|branca|blanco|blanca|blanc|blanche|weiss|bianco|bianca|wit|bialy|beyaz|ww|cw|nw)\b/.test(
        normalized,
      ) ||
      shortColorMatch?.[1] === 'w'
    ) {
      return {r: 248, g: 250, b: 252}; // White
    }
    if (/\b(cyan|ciano|cian)\b/.test(normalized)) {
      return {r: 6, g: 182, b: 212}; // Cyan
    }
    if (/\b(magenta|pink|rosa)\b/.test(normalized)) {
      return {r: 236, g: 72, b: 153}; // Magenta
    }
    if (/\b(yellow|amarelo|amarela|amarillo|jaune|gelb|giallo|geel)\b/.test(normalized)) {
      return {r: 234, g: 179, b: 8}; // Yellow
    }
    if (/\b(lime|lima)\b/.test(normalized)) {
      return {r: 132, g: 204, b: 22}; // Lime
    }

    // Functional lighting console channels
    if (/\bwarm\b/.test(normalized)) {
      return {r: 245, g: 158, b: 11}; // Warm Blinder / Warm White -> Amber
    }
    if (/\b(dimmer|dimm|intensity|intensidade|intensidad|intensite|intensitat|intensita|helligkeit|atenuador|gradateur|master|dim)\b/.test(normalized)) {
      return {r: 248, g: 250, b: 252}; // Dimmer -> White
    }
    if (/\b(strobe|strobo|estrob|stroboscope|stroboskop|shutter|obturador|obturateur|verschluss|otturatore|sluiter|flash)\b/.test(normalized)) {
      return {r: 244, g: 63, b: 94}; // Strobe / Shutter -> Rose
    }
    if (/\b(pan|tilt|schwenk|neigung)\b/.test(normalized)) {
      return {r: 14, g: 165, b: 233}; // Pan / Tilt -> Sky Blue
    }
    if (/\b(wash|zoom|focus|foco|enfoque|fokus|scharfe)\b/.test(normalized)) {
      return {r: 16, g: 185, b: 129}; // Wash / Optics -> Emerald
    }
    if (/\b(smoke|fumo|haze|fog|humo|fumee|nebel|fan|ventoinha)\b/.test(normalized)) {
      return {r: 129, g: 140, b: 248}; // Smoke / Haze -> Indigo
    }
    if (/\b(macro|program|programa|auto|function|funcao|funcion|fonction|funktion)\b/.test(normalized)) {
      return {r: 168, g: 85, b: 247}; // Macro / Program -> Violet
    }
    if (/\b(gobo|prism|prisma|prisme)\b/.test(normalized)) {
      return {r: 56, g: 189, b: 248}; // Gobo / Prism -> Cyan-Sky
    }
  }

  return ACCENT_RGB_MAP[accent];
}

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

export function getFaderLevelColor(
  value: number,
  min = 0,
  max = 100,
  options?: FaderColorOptions,
): FaderColorResult {
  const clamped = Math.max(min, Math.min(max, value));
  const ratio =
    max > min ? Math.max(0, Math.min(1, (clamped - min) / (max - min))) : 0;
  const pct = ratio * 100;

  const base = resolveFaderBaseRgb(options?.label, options?.accent, options?.color);

  // Off state at 0 -> dark slate; as fader rises, only its corresponding color intensifies
  const darkAnchor = {r: 28, g: 36, b: 50};
  const intensity = ratio > 0.005 ? 0.3 + 0.7 * ratio : 0;

  const r = ratio > 0.005 ? lerpChannel(darkAnchor.r, base.r, intensity) : 100;
  const g = ratio > 0.005 ? lerpChannel(darkAnchor.g, base.g, intensity) : 116;
  const b = ratio > 0.005 ? lerpChannel(darkAnchor.b, base.b, intensity) : 139;

  return {
    r,
    g,
    b,
    baseR: base.r,
    baseG: base.g,
    baseB: base.b,
    rgb: `rgb(${r}, ${g}, ${b})`,
    baseRgb: `rgb(${base.r}, ${base.g}, ${base.b})`,
    rgba: (alpha: number) => `rgba(${r}, ${g}, ${b}, ${alpha})`,
    baseRgba: (alpha: number) => `rgba(${base.r}, ${base.g}, ${base.b}, ${alpha})`,
    ratio,
    pct,
  };
}

export function getConsoleSliderStyle(
  value: number,
  min = 0,
  max = 100,
  options?: FaderColorOptions,
): CSSProperties {
  const color = getFaderLevelColor(value, min, max, options);
  return {
    '--slider-color': color.rgb,
    '--slider-pct': `${color.pct}%`,
    '--slider-glow':
      color.ratio > 0.02
        ? color.rgba(0.18 + color.ratio * 0.42)
        : 'transparent',
  } as CSSProperties;
}
