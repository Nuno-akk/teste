export type StagePropCategory = 'musicians' | 'instruments' | 'gear';

export type StagePropKind =
  // Musicians
  | 'vocalist'
  | 'guitarist'
  | 'bassist'
  | 'drummer'
  | 'keyboardist'
  | 'concertina_player'
  // Instruments
  | 'guitar_electric'
  | 'guitar_acoustic'
  | 'bass'
  | 'drums'
  | 'keyboard'
  | 'concertina'
  // Stage gear & stands
  | 'mic_stand'
  | 'mic_wireless'
  | 'guitar_stand'
  | 'stage_monitor'
  | 'dj_booth'
  | 'pa_speaker';

export interface StagePropCatalogItem {
  kind: StagePropKind;
  category: StagePropCategory;
  labelPt: string;
  labelEn: string;
  defaultScale: number;
  /** Base visual width relative to stage height fraction */
  baseWidthRatio: number;
  /** Base visual height relative to stage height fraction */
  baseHeightRatio: number;
}

export interface PlacedStageProp {
  id: string;
  kind: StagePropKind;
  /** Normalized horizontal center on stage (0.04..0.96) */
  x: number;
  /** Normalized floor anchor Y on stage (0.64..0.98) */
  y: number;
  /** User scale multiplier (0.5..1.85) */
  scale: number;
  flipX?: boolean;
}

export const STAGE_PROPS_STORAGE_KEY = 'lightviana_stage_props_v1';

export const STAGE_PROP_CATALOG: StagePropCatalogItem[] = [
  // Musicians
  {
    kind: 'vocalist',
    category: 'musicians',
    labelPt: 'Vocalista',
    labelEn: 'Vocalist',
    defaultScale: 1,
    baseWidthRatio: 0.16,
    baseHeightRatio: 0.34,
  },
  {
    kind: 'guitarist',
    category: 'musicians',
    labelPt: 'Guitarrista',
    labelEn: 'Guitarist',
    defaultScale: 1,
    baseWidthRatio: 0.2,
    baseHeightRatio: 0.34,
  },
  {
    kind: 'bassist',
    category: 'musicians',
    labelPt: 'Baixista',
    labelEn: 'Bassist',
    defaultScale: 1,
    baseWidthRatio: 0.2,
    baseHeightRatio: 0.35,
  },
  {
    kind: 'drummer',
    category: 'musicians',
    labelPt: 'Baterista',
    labelEn: 'Drummer',
    defaultScale: 1.05,
    baseWidthRatio: 0.34,
    baseHeightRatio: 0.32,
  },
  {
    kind: 'keyboardist',
    category: 'musicians',
    labelPt: 'Teclista',
    labelEn: 'Keyboardist',
    defaultScale: 1,
    baseWidthRatio: 0.25,
    baseHeightRatio: 0.33,
  },
  {
    kind: 'concertina_player',
    category: 'musicians',
    labelPt: 'Concertinista',
    labelEn: 'Concertina Player',
    defaultScale: 1,
    baseWidthRatio: 0.2,
    baseHeightRatio: 0.34,
  },
  // Instruments
  {
    kind: 'guitar_electric',
    category: 'instruments',
    labelPt: 'Guitarra Elétrica',
    labelEn: 'Electric Guitar',
    defaultScale: 0.95,
    baseWidthRatio: 0.11,
    baseHeightRatio: 0.24,
  },
  {
    kind: 'guitar_acoustic',
    category: 'instruments',
    labelPt: 'Guitarra Acústica',
    labelEn: 'Acoustic Guitar',
    defaultScale: 0.95,
    baseWidthRatio: 0.12,
    baseHeightRatio: 0.24,
  },
  {
    kind: 'bass',
    category: 'instruments',
    labelPt: 'Baixo Elétrico',
    labelEn: 'Electric Bass',
    defaultScale: 0.95,
    baseWidthRatio: 0.11,
    baseHeightRatio: 0.26,
  },
  {
    kind: 'drums',
    category: 'instruments',
    labelPt: 'Bateria',
    labelEn: 'Drum Kit',
    defaultScale: 1.05,
    baseWidthRatio: 0.34,
    baseHeightRatio: 0.27,
  },
  {
    kind: 'keyboard',
    category: 'instruments',
    labelPt: 'Teclados',
    labelEn: 'Keyboards',
    defaultScale: 1,
    baseWidthRatio: 0.24,
    baseHeightRatio: 0.22,
  },
  {
    kind: 'concertina',
    category: 'instruments',
    labelPt: 'Concertina',
    labelEn: 'Concertina',
    defaultScale: 1,
    baseWidthRatio: 0.17,
    baseHeightRatio: 0.14,
  },
  // Gear & Stands
  {
    kind: 'mic_stand',
    category: 'gear',
    labelPt: 'Micro em Tripé',
    labelEn: 'Mic Stand',
    defaultScale: 1,
    baseWidthRatio: 0.09,
    baseHeightRatio: 0.28,
  },
  {
    kind: 'mic_wireless',
    category: 'gear',
    labelPt: 'Microfone',
    labelEn: 'Microphone',
    defaultScale: 0.95,
    baseWidthRatio: 0.08,
    baseHeightRatio: 0.18,
  },
  {
    kind: 'guitar_stand',
    category: 'gear',
    labelPt: 'Tripé Guitarra',
    labelEn: 'Guitar Stand',
    defaultScale: 0.95,
    baseWidthRatio: 0.1,
    baseHeightRatio: 0.17,
  },
  {
    kind: 'stage_monitor',
    category: 'gear',
    labelPt: 'Monitor Palco',
    labelEn: 'Stage Monitor',
    defaultScale: 0.95,
    baseWidthRatio: 0.14,
    baseHeightRatio: 0.1,
  },
  {
    kind: 'dj_booth',
    category: 'gear',
    labelPt: 'Cabine DJ',
    labelEn: 'DJ Booth',
    defaultScale: 1.05,
    baseWidthRatio: 0.34,
    baseHeightRatio: 0.22,
  },
  {
    kind: 'pa_speaker',
    category: 'gear',
    labelPt: 'Tripé Som / PA',
    labelEn: 'PA Speaker Stand',
    defaultScale: 1,
    baseWidthRatio: 0.15,
    baseHeightRatio: 0.34,
  },
];

export const STAGE_PROP_MAP = new Map<StagePropKind, StagePropCatalogItem>(
  STAGE_PROP_CATALOG.map((item) => [item.kind, item]),
);

export const DEFAULT_STAGE_PROPS: PlacedStageProp[] = [
  {id: 'default-dj-booth', kind: 'dj_booth', x: 0.5, y: 0.78, scale: 1.0},
];

export interface StageBandPreset {
  id: string;
  labelPt: string;
  labelEn: string;
  props: Omit<PlacedStageProp, 'id'>[];
}

export const STAGE_BAND_PRESETS: StageBandPreset[] = [
  {
    id: 'banda_baile',
    labelPt: 'Banda Baile',
    labelEn: 'Live Band',
    props: [
      {kind: 'pa_speaker', x: 0.08, y: 0.84, scale: 1.05},
      {kind: 'pa_speaker', x: 0.92, y: 0.84, scale: 1.05, flipX: true},
      {kind: 'drummer', x: 0.5, y: 0.78, scale: 1.05},
      {kind: 'keyboardist', x: 0.28, y: 0.82, scale: 0.98},
      {kind: 'concertina_player', x: 0.72, y: 0.83, scale: 0.98, flipX: true},
      {kind: 'guitarist', x: 0.19, y: 0.89, scale: 0.96},
      {kind: 'bassist', x: 0.81, y: 0.89, scale: 0.96, flipX: true},
      {kind: 'vocalist', x: 0.44, y: 0.91, scale: 1.02},
      {kind: 'mic_stand', x: 0.56, y: 0.91, scale: 0.95},
      {kind: 'stage_monitor', x: 0.33, y: 0.95, scale: 0.88},
      {kind: 'stage_monitor', x: 0.67, y: 0.95, scale: 0.88},
    ],
  },
  {
    id: 'duo_folk',
    labelPt: 'Duo / Concertina',
    labelEn: 'Acoustic Duo',
    props: [
      {kind: 'pa_speaker', x: 0.1, y: 0.83, scale: 1.0},
      {kind: 'pa_speaker', x: 0.9, y: 0.83, scale: 1.0, flipX: true},
      {kind: 'concertina_player', x: 0.39, y: 0.87, scale: 1.06},
      {kind: 'guitarist', x: 0.61, y: 0.87, scale: 1.06, flipX: true},
      {kind: 'mic_stand', x: 0.45, y: 0.9, scale: 0.96},
      {kind: 'mic_stand', x: 0.55, y: 0.9, scale: 0.96},
      {kind: 'stage_monitor', x: 0.38, y: 0.95, scale: 0.9},
      {kind: 'stage_monitor', x: 0.62, y: 0.95, scale: 0.9},
    ],
  },
  {
    id: 'dj_set',
    labelPt: 'DJ Set',
    labelEn: 'DJ Set',
    props: [
      {kind: 'pa_speaker', x: 0.12, y: 0.84, scale: 1.08},
      {kind: 'pa_speaker', x: 0.88, y: 0.84, scale: 1.08, flipX: true},
      {kind: 'dj_booth', x: 0.5, y: 0.8, scale: 1.08},
      {kind: 'stage_monitor', x: 0.32, y: 0.93, scale: 0.88},
      {kind: 'stage_monitor', x: 0.68, y: 0.93, scale: 0.88},
    ],
  },
];

export function loadStageProps(): PlacedStageProp[] {
  try {
    const raw = window.localStorage.getItem(STAGE_PROPS_STORAGE_KEY);
    if (!raw) return DEFAULT_STAGE_PROPS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_STAGE_PROPS;
    return parsed
      .filter(
        (p): p is PlacedStageProp =>
          p &&
          typeof p === 'object' &&
          typeof p.id === 'string' &&
          typeof p.kind === 'string' &&
          STAGE_PROP_MAP.has(p.kind as StagePropKind) &&
          typeof p.x === 'number' &&
          typeof p.y === 'number' &&
          typeof p.scale === 'number',
      )
      .map((p) => ({
        ...p,
        x: Math.max(0.04, Math.min(0.96, p.x)),
        y: Math.max(0.64, Math.min(0.98, p.y)),
        scale: Math.max(0.5, Math.min(1.85, p.scale)),
        flipX: Boolean(p.flipX),
      }));
  } catch {
    return DEFAULT_STAGE_PROPS;
  }
}

export function saveStageProps(props: PlacedStageProp[]) {
  try {
    window.localStorage.setItem(STAGE_PROPS_STORAGE_KEY, JSON.stringify(props));
  } catch {
    // Ignore storage write errors
  }
}
