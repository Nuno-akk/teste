import {QUICK_COLOR_SWATCHES} from '../engine/dmxEngine';
import type {Fixture} from '../types/dmx';

export interface PadPaletteSwatch {
  id: string;
  hex: string;
  en: string;
  pt: string;
  customName?: string;
}

export type BuiltInPadRigGroupId =
  | 'wash'
  | 'wash_2'
  | 'beams'
  | 'bars'
  | 'rotating_bar';

export type PadRigGroupId = BuiltInPadRigGroupId | (string & {});

export interface PadRigGroupDef {
  id: PadRigGroupId;
  label?: string;
  iconKind?:
    | 'moving_head'
    | 'led_par'
    | 'cls_bar'
    | 'wash_wall'
    | 'pixel_bar'
    | 'strobe'
    | 'blinder'
    | 'laser'
    | 'scanner'
    | 'uv_bar'
    | 'fogger';
  isBuiltIn?: boolean;
}

export const DEFAULT_PAD_RIG_GROUPS: PadRigGroupDef[] = [
  {id: 'wash', iconKind: 'led_par', isBuiltIn: true},
  {id: 'wash_2', iconKind: 'led_par', isBuiltIn: true},
  {id: 'beams', iconKind: 'moving_head', isBuiltIn: true},
  {id: 'bars', iconKind: 'pixel_bar', isBuiltIn: true},
  {id: 'rotating_bar', iconKind: 'wash_wall', isBuiltIn: true},
];

export const PAD_PALETTE_STORAGE_KEY = 'lightviana_custom_pad_palette_v1';
export const PAD_PALETTE_EVENT = 'lightviana:pad-palette-updated';
export const PAD_GROUP_STORAGE_KEY = 'lightviana_pad_rig_group_overrides_v1';
export const PAD_GROUPS_EVENT = 'lightviana:pad-rig-groups-updated';
export const PAD_GROUP_DEFS_STORAGE_KEY = 'lightviana_pad_rig_group_defs_v1';
export const PAD_GROUP_DEFS_EVENT = 'lightviana:pad-rig-group-defs-updated';

const LIVE_CONSOLE_SWATCH_LABELS: Record<string, {en: string; pt: string}> = {
  '#0EA5E9': {en: 'Sky Cyan', pt: 'Azul Celeste'},
  '#38BDF8': {en: 'Ice Blue', pt: 'Azul Gelo'},
  '#2563EB': {en: 'Royal Blue', pt: 'Azul Royal'},
  '#10B981': {en: 'Emerald', pt: 'Esmeralda'},
  '#F59E0B': {en: 'Amber', pt: 'Âmbar'},
  '#EA580C': {en: 'Orange', pt: 'Laranja'},
  '#EF4444': {en: 'Red', pt: 'Vermelho'},
  '#F43F5E': {en: 'Coral Rose', pt: 'Rosa Coral'},
  '#4F46E5': {en: 'Indigo', pt: 'Índigo'},
  '#FFFFFF': {en: 'White', pt: 'Branco'},
};

const EXTRA_PAD_COLORS: Array<{hex: string; en: string; pt: string}> = [
  {hex: '#FACC15', en: 'Yellow', pt: 'Amarelo'},
  {hex: '#06B6D4', en: 'Cyan', pt: 'Ciano'},
  {hex: '#D946EF', en: 'Magenta', pt: 'Magenta'},
  {hex: '#84CC16', en: 'Lime', pt: 'Lima'},
];

export const DEFAULT_PAD_PALETTE: PadPaletteSwatch[] = [
  ...QUICK_COLOR_SWATCHES.map((hex, index) => {
    const upper = hex.toUpperCase();
    const meta = LIVE_CONSOLE_SWATCH_LABELS[upper];
    return {
      id: `pad-def-${index + 1}`,
      hex: upper,
      en: meta?.en ?? upper,
      pt: meta?.pt ?? upper,
    };
  }),
  ...EXTRA_PAD_COLORS.filter(
    (extra) =>
      !QUICK_COLOR_SWATCHES.some((s) => s.toUpperCase() === extra.hex.toUpperCase()),
  ).map((extra, index) => ({
    id: `pad-extra-${index + 1}`,
    hex: extra.hex.toUpperCase(),
    en: extra.en,
    pt: extra.pt,
  })),
];

export function normalizeHexColor(value: string, fallback = '#FFFFFF'): string {
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) {
    return `#${trimmed.toUpperCase()}`;
  }
  return fallback;
}

export function sanitizePadPalette(raw: unknown): PadPaletteSwatch[] {
  if (!Array.isArray(raw)) return DEFAULT_PAD_PALETTE.map((s) => ({...s}));
  const cleaned: PadPaletteSwatch[] = [];
  raw.forEach((item, index) => {
    if (!item || typeof item !== 'object') return;
    const obj = item as Partial<PadPaletteSwatch>;
    const hex = typeof obj.hex === 'string' ? normalizeHexColor(obj.hex, '') : '';
    if (!hex) return;
    const id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : `pad-custom-${index + 1}-${hex.slice(1)}`;
    const en = typeof obj.en === 'string' && obj.en.trim() ? obj.en.trim() : hex;
    const pt = typeof obj.pt === 'string' && obj.pt.trim() ? obj.pt.trim() : en;
    const customName =
      typeof obj.customName === 'string' && obj.customName.trim()
        ? obj.customName.trim()
        : undefined;
    cleaned.push({
      id,
      hex,
      en,
      pt,
      ...(customName ? {customName} : {}),
    });
  });
  return cleaned.length > 0 ? cleaned : DEFAULT_PAD_PALETTE.map((s) => ({...s}));
}

export function loadSavedPadPalette(): PadPaletteSwatch[] {
  try {
    const raw = window.localStorage.getItem(PAD_PALETTE_STORAGE_KEY);
    if (raw) {
      return sanitizePadPalette(JSON.parse(raw));
    }
    const baked = (window as unknown as {__LIGHTVIANA_SAVED_PAD_PALETTE__?: unknown})
      .__LIGHTVIANA_SAVED_PAD_PALETTE__;
    if (Array.isArray(baked) && baked.length > 0) {
      return sanitizePadPalette(baked);
    }
  } catch {
    // Ignore storage failures
  }
  return DEFAULT_PAD_PALETTE.map((s) => ({...s}));
}

export function savePadPalette(palette: PadPaletteSwatch[]): PadPaletteSwatch[] {
  const clean = sanitizePadPalette(palette);
  try {
    window.localStorage.setItem(PAD_PALETTE_STORAGE_KEY, JSON.stringify(clean));
    window.dispatchEvent(new Event(PAD_PALETTE_EVENT));
  } catch {
    // Ignore storage failures
  }
  return clean;
}

export function resetSavedPadPalette(): PadPaletteSwatch[] {
  try {
    window.localStorage.removeItem(PAD_PALETTE_STORAGE_KEY);
    window.dispatchEvent(new Event(PAD_PALETTE_EVENT));
  } catch {
    // Ignore storage failures
  }
  return DEFAULT_PAD_PALETTE.map((s) => ({...s}));
}

export function sanitizePadRigGroups(raw: unknown): Record<string, PadRigGroupId> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: Record<string, PadRigGroupId> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 80) {
      clean[k] = v.trim();
    }
  }
  return clean;
}

const VALID_ICON_KINDS = new Set<NonNullable<PadRigGroupDef['iconKind']>>([
  'moving_head',
  'led_par',
  'cls_bar',
  'wash_wall',
  'pixel_bar',
  'strobe',
  'blinder',
  'laser',
  'scanner',
  'uv_bar',
  'fogger',
]);

export function sanitizePadRigGroupDefs(raw: unknown): PadRigGroupDef[] {
  if (!Array.isArray(raw)) return DEFAULT_PAD_RIG_GROUPS.map((g) => ({...g}));
  const seen = new Set<string>();
  const clean: PadRigGroupDef[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<PadRigGroupDef>;
    const id = typeof obj.id === 'string' ? obj.id.trim() : '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const label =
      typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim() : undefined;
    const iconKind =
      typeof obj.iconKind === 'string' &&
      VALID_ICON_KINDS.has(obj.iconKind as NonNullable<PadRigGroupDef['iconKind']>)
        ? (obj.iconKind as NonNullable<PadRigGroupDef['iconKind']>)
        : undefined;
    const isBuiltIn = Boolean(obj.isBuiltIn);
    clean.push({
      id,
      ...(label ? {label} : {}),
      ...(iconKind ? {iconKind} : {}),
      ...(isBuiltIn ? {isBuiltIn: true} : {}),
    });
  }
  return clean;
}

export function loadSavedPadRigGroupDefs(): PadRigGroupDef[] {
  try {
    const raw = window.localStorage.getItem(PAD_GROUP_DEFS_STORAGE_KEY);
    if (raw) {
      return sanitizePadRigGroupDefs(JSON.parse(raw));
    }
  } catch {
    // Ignore storage failures
  }
  return DEFAULT_PAD_RIG_GROUPS.map((g) => ({...g}));
}

export function savePadRigGroupDefs(defs: PadRigGroupDef[]): PadRigGroupDef[] {
  const clean = sanitizePadRigGroupDefs(defs);
  try {
    window.localStorage.setItem(PAD_GROUP_DEFS_STORAGE_KEY, JSON.stringify(clean));
    window.dispatchEvent(new Event(PAD_GROUP_DEFS_EVENT));
  } catch {
    // Ignore storage failures
  }
  return clean;
}

export function resetSavedPadRigGroupDefs(): PadRigGroupDef[] {
  try {
    window.localStorage.removeItem(PAD_GROUP_DEFS_STORAGE_KEY);
    window.dispatchEvent(new Event(PAD_GROUP_DEFS_EVENT));
  } catch {
    // Ignore storage failures
  }
  return DEFAULT_PAD_RIG_GROUPS.map((g) => ({...g}));
}

export function loadSavedPadRigGroups(): Record<string, PadRigGroupId> {
  try {
    const raw = window.localStorage.getItem(PAD_GROUP_STORAGE_KEY);
    if (raw) {
      return sanitizePadRigGroups(JSON.parse(raw));
    }
    const baked = (window as unknown as {__LIGHTVIANA_SAVED_PAD_GROUPS__?: unknown})
      .__LIGHTVIANA_SAVED_PAD_GROUPS__;
    if (baked && typeof baked === 'object' && !Array.isArray(baked)) {
      return sanitizePadRigGroups(baked);
    }
  } catch {
    // Ignore storage failures
  }
  return {};
}

export function savePadRigGroups(
  groups: Record<string, PadRigGroupId>,
): Record<string, PadRigGroupId> {
  const clean = sanitizePadRigGroups(groups);
  try {
    window.localStorage.setItem(PAD_GROUP_STORAGE_KEY, JSON.stringify(clean));
    window.dispatchEvent(new Event(PAD_GROUPS_EVENT));
  } catch {
    // Ignore storage failures
  }
  return clean;
}

export function resetSavedPadRigGroups(): Record<string, PadRigGroupId> {
  try {
    window.localStorage.removeItem(PAD_GROUP_STORAGE_KEY);
    window.dispatchEvent(new Event(PAD_GROUPS_EVENT));
  } catch {
    // Ignore storage failures
  }
  return {};
}

export function isLightSwatch(hex: string): boolean {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return r * 0.299 + g * 0.587 + b * 0.114 > 165;
}

export const PAD_RIG_GROUP_ICON_OPTIONS: Array<{
  kind: NonNullable<PadRigGroupDef['iconKind']>;
  type: Fixture['type'];
  model: string;
  labelPt: string;
  labelEn: string;
}> = [
  {kind: 'moving_head', type: 'moving_head', model: 'moving head', labelPt: 'Robot', labelEn: 'Moving Head'},
  {kind: 'led_par', type: 'led_par', model: 'led par', labelPt: 'PAR LED', labelEn: 'LED PAR'},
  {kind: 'cls_bar', type: 'led_par', model: 'cls-4 bar', labelPt: 'CLS-4', labelEn: 'CLS-4 Bar'},
  {kind: 'wash_wall', type: 'pixel_bar', model: 'wash wall 18x18', labelPt: 'Wash Wall', labelEn: 'Wash Wall'},
  {kind: 'pixel_bar', type: 'pixel_bar', model: 'pixel bar', labelPt: 'Barra LED', labelEn: 'Pixel Bar'},
  {kind: 'strobe', type: 'blinder', model: 'strobe', labelPt: 'Strobe', labelEn: 'Strobe'},
  {kind: 'blinder', type: 'blinder', model: 'blinder', labelPt: 'Blinder', labelEn: 'Blinder'},
  {kind: 'laser', type: 'moving_head', model: 'laser', labelPt: 'Laser', labelEn: 'Laser'},
  {kind: 'scanner', type: 'moving_head', model: 'scanner', labelPt: 'Scanner', labelEn: 'Scanner'},
  {kind: 'uv_bar', type: 'pixel_bar', model: 'uv bar', labelPt: 'UV Bar', labelEn: 'UV Bar'},
  {kind: 'fogger', type: 'fogger', model: 'fogger', labelPt: 'Fumo / Smoke', labelEn: 'Smoke'},
];

export function iconKindToThumbnailHint(
  iconKind: PadRigGroupDef['iconKind'] | undefined,
  groupId: PadRigGroupId,
): {type: Fixture['type']; model: string} {
  if (iconKind) {
    const found = PAD_RIG_GROUP_ICON_OPTIONS.find((opt) => opt.kind === iconKind);
    if (found) return {type: found.type, model: found.model};
    if (iconKind === 'fogger') return {type: 'fogger', model: 'fogger'};
  }
  if (groupId === 'beams') return {type: 'moving_head', model: 'moving head'};
  if (groupId === 'rotating_bar') return {type: 'pixel_bar', model: 'wash wall'};
  if (groupId === 'bars') return {type: 'pixel_bar', model: 'pixel bar'};
  if (groupId === 'smoke') return {type: 'fogger', model: 'fogger'};
  return {type: 'led_par', model: 'led par'};
}

export function inferPadRigGroup(f: Fixture): PadRigGroupId | null {
  if (f.type === 'fogger' || f.type === 'blinder') return null;
  const text = `${f.name} ${f.model} ${f.manufacturer || ''}`.toLowerCase();
  const hasPanTiltOrRotate =
    Array.isArray(f.channelLabels) &&
    f.channelLabels.some((lbl) => /\b(pan|tilt|rotat)\b/i.test(lbl));

  const isBarKeyword = /\b(bar|bars|barra|barras|strip|batten|linear)\b/i.test(text);
  const isRotatingKeyword =
    /(rotat|rotativ|tilt\s*bar|moving\s*bar|beam\s*bar|spider|swivel)/i.test(text);

  if (
    isRotatingKeyword ||
    (f.type === 'pixel_bar' && hasPanTiltOrRotate) ||
    (f.type === 'moving_head' && isBarKeyword)
  ) {
    return 'rotating_bar';
  }
  if (f.type === 'pixel_bar' || isBarKeyword) {
    return 'bars';
  }
  if (/\bwash[\s_-]*2\b/i.test(text)) {
    return 'wash_2';
  }
  if (f.group === 'beam' || f.type === 'moving_head') {
    return 'beams';
  }
  if (f.group === 'wash' || f.type === 'led_par') {
    return 'wash';
  }
  return null;
}

export interface PadRigGroupBuiltInLabels {
  wash: string;
  wash2: string;
  beams: string;
  bars: string;
  rotatingBar: string;
}

export function getPadRigGroupLabel(
  def: PadRigGroupDef,
  labels: PadRigGroupBuiltInLabels,
): string {
  if (def.label) return def.label;
  switch (def.id) {
    case 'wash':
      return labels.wash;
    case 'wash_2':
      return labels.wash2;
    case 'beams':
      return labels.beams;
    case 'bars':
      return labels.bars;
    case 'rotating_bar':
      return labels.rotatingBar;
    default:
      return def.id;
  }
}
