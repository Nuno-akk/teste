import {MidiTargetId} from '../types/dmx';

export type JamjumBankId = 'A' | 'B' | 'C';
export type JamjumVelocityCurve = 'soft' | 'normal' | 'hard' | 'fixed';
export type JamjumTriggerMode = 'momentary' | 'toggle' | 'trigger';
export type JamjumActionType =
  | 'none'
  | 'fx_trigger'
  | 'color'
  | 'preset'
  | 'scene'
  | 'group_toggle';

export interface JamjumPadConfig {
  id: string; // e.g. "A-0".."C-15"
  bank: JamjumBankId;
  index: number; // 0 = bottom-left (Pad 1), 15 = top-right (Pad 16)
  label: string;
  color: string; // RGB LED hex
  midiMessageType: 'note' | 'cc';
  midiChannel: number; // 0 = Any, 1..16
  midiNumber: number; // 0..127
  triggerMode: JamjumTriggerMode;
  actionType: JamjumActionType;
  actionValue: string;
}

export interface JamjumControllerState {
  activeBank: JamjumBankId;
  velocityCurve: JamjumVelocityCurve;
  selectedDeviceId: string; // 'auto' | 'all' | port.id
  outputDeviceId: string; // 'auto' | 'none' | port.id
  sendLedFeedback: boolean;
  pads: JamjumPadConfig[];
}

export const JAMJUM_STORAGE_KEY = 'lightviana_jamjum_p1_mini_v1';

export const JAMJUM_BANKS: JamjumBankId[] = ['A', 'B', 'C'];

export const JAMJUM_VELOCITY_CURVES: Array<{
  id: JamjumVelocityCurve;
  labelEn: string;
  labelPt: string;
}> = [
  {id: 'soft', labelEn: 'Soft', labelPt: 'Suave'},
  {id: 'normal', labelEn: 'Normal', labelPt: 'Normal'},
  {id: 'hard', labelEn: 'Hard', labelPt: 'Forte'},
  {id: 'fixed', labelEn: 'Full 127', labelPt: 'Fixo 127'},
];

export const JAMJUM_LED_SWATCHES = [
  '#FFFFFF', // Pure White
  '#FDE68A', // Warm White
  '#FF3B30', // Red
  '#FF7A00', // Orange
  '#F59E0B', // Amber
  '#FACC15', // Yellow
  '#84CC16', // Lime
  '#10B981', // Emerald
  '#06B6D4', // Cyan
  '#00B4FF', // Stage Sky
  '#3B82F6', // Royal Blue
  '#6366F1', // Indigo
  '#8B5CF6', // Violet
  '#C026D3', // UV Purple
  '#EC4899', // Magenta
  '#F43F5E', // Rose
];

export interface JamjumFxOption {
  id: Extract<
    MidiTargetId,
    | 'fx_strobe'
    | 'fx_blinder'
    | 'fx_smoke'
    | 'fx_blackout'
    | 'fx_freeze'
    | 'fx_tap_bpm'
    | 'fx_move_toggle'
    | 'fx_color_toggle'
    | 'fx_gobo_spin'
    | 'fx_prism'
    | 'fx_iris_pulse'
    | 'fx_uv_mode'
  >;
  labelEn: string;
  labelPt: string;
  shortLabel: string;
  defaultColor: string;
  defaultMode: JamjumTriggerMode;
}

export const JAMJUM_FX_OPTIONS: JamjumFxOption[] = [
  {
    id: 'fx_strobe',
    labelEn: 'Strobe Flash',
    labelPt: 'Flash Strobe',
    shortLabel: 'STROBE',
    defaultColor: '#FFFFFF',
    defaultMode: 'momentary',
  },
  {
    id: 'fx_blinder',
    labelEn: 'Audience Blinder',
    labelPt: 'Blinder',
    shortLabel: 'BLINDER',
    defaultColor: '#FDE68A',
    defaultMode: 'momentary',
  },
  {
    id: 'fx_smoke',
    labelEn: 'Smoke Jet',
    labelPt: 'Jato de Fumo',
    shortLabel: 'SMOKE',
    defaultColor: '#6366F1',
    defaultMode: 'momentary',
  },
  {
    id: 'fx_blackout',
    labelEn: 'Blackout',
    labelPt: 'Blackout',
    shortLabel: 'BLKOUT',
    defaultColor: '#FF3B30',
    defaultMode: 'toggle',
  },
  {
    id: 'fx_freeze',
    labelEn: 'Freeze Output',
    labelPt: 'Congelar (Freeze)',
    shortLabel: 'FREEZE',
    defaultColor: '#06B6D4',
    defaultMode: 'toggle',
  },
  {
    id: 'fx_tap_bpm',
    labelEn: 'Tap BPM',
    labelPt: 'Tap BPM',
    shortLabel: 'TAP BPM',
    defaultColor: '#F59E0B',
    defaultMode: 'trigger',
  },
  {
    id: 'fx_move_toggle',
    labelEn: 'Move FX On/Off',
    labelPt: 'Move FX On/Off',
    shortLabel: 'MOVE FX',
    defaultColor: '#00B4FF',
    defaultMode: 'toggle',
  },
  {
    id: 'fx_color_toggle',
    labelEn: 'Color FX On/Off',
    labelPt: 'Color FX On/Off',
    shortLabel: 'CLR FX',
    defaultColor: '#8B5CF6',
    defaultMode: 'toggle',
  },
  {
    id: 'fx_gobo_spin',
    labelEn: 'Gobo Spin',
    labelPt: 'Rodar Gobo',
    shortLabel: 'GOBO',
    defaultColor: '#10B981',
    defaultMode: 'toggle',
  },
  {
    id: 'fx_prism',
    labelEn: '3-Facet Prism',
    labelPt: 'Prisma 3 Faces',
    shortLabel: 'PRISM',
    defaultColor: '#06B6D4',
    defaultMode: 'toggle',
  },
  {
    id: 'fx_iris_pulse',
    labelEn: 'Iris Pulse',
    labelPt: 'Pulso Iris',
    shortLabel: 'IRIS',
    defaultColor: '#84CC16',
    defaultMode: 'toggle',
  },
  {
    id: 'fx_uv_mode',
    labelEn: 'UV Wash',
    labelPt: 'UV Wash',
    shortLabel: 'UV',
    defaultColor: '#C026D3',
    defaultMode: 'toggle',
  },
];

export const JAMJUM_GROUP_OPTIONS: Array<{
  id: 'beam' | 'wash' | 'fx' | 'smoke';
  labelEn: string;
  labelPt: string;
  shortLabel: string;
  defaultColor: string;
}> = [
  {id: 'beam', labelEn: 'Beams Group', labelPt: 'Grupo Beams', shortLabel: 'BEAMS', defaultColor: '#00B4FF'},
  {id: 'wash', labelEn: 'Wash / LED Pars', labelPt: 'Grupo Wash / Pars', shortLabel: 'WASH', defaultColor: '#10B981'},
  {id: 'fx', labelEn: 'FX / Bars', labelPt: 'Grupo FX / Barras', shortLabel: 'FX BARS', defaultColor: '#F59E0B'},
  {id: 'smoke', labelEn: 'Smoke / Haze', labelPt: 'Grupo Fumo / Haze', shortLabel: 'HAZE', defaultColor: '#6366F1'},
];

// Physical visual order for 4x4 drum matrix (top row first: Pad 13..16, bottom row last: Pad 1..4)
export const JAMJUM_DISPLAY_ORDER: number[] = [
  12, 13, 14, 15,
  8, 9, 10, 11,
  4, 5, 6, 7,
  0, 1, 2, 3,
];

// Keyboard bindings mapped to the 4x4 grid (Z..V bottom, 1..4 top)
export const JAMJUM_KEY_TO_PAD_INDEX: Record<string, number> = {
  z: 0,
  x: 1,
  c: 2,
  v: 3,
  a: 4,
  s: 5,
  d: 6,
  f: 7,
  q: 8,
  w: 9,
  e: 10,
  r: 11,
  '1': 12,
  '2': 13,
  '3': 14,
  '4': 15,
};

export const JAMJUM_PAD_KEY_LABELS: Record<number, string> = {
  0: 'Z',
  1: 'X',
  2: 'C',
  3: 'V',
  4: 'A',
  5: 'S',
  6: 'D',
  7: 'F',
  8: 'Q',
  9: 'W',
  10: 'E',
  11: 'R',
  12: '1',
  13: '2',
  14: '3',
  15: '4',
};

export function createDefaultBankPads(bank: JamjumBankId): JamjumPadConfig[] {
  const baseNote = bank === 'A' ? 36 : bank === 'B' ? 52 : 68;

  if (bank === 'A') {
    const defs: Array<Partial<JamjumPadConfig>> = [
      // Row 1 (bottom, Pad 1..4): Groups
      {label: 'BEAMS', color: '#00B4FF', triggerMode: 'toggle', actionType: 'group_toggle', actionValue: 'beam'},
      {label: 'WASH', color: '#10B981', triggerMode: 'toggle', actionType: 'group_toggle', actionValue: 'wash'},
      {label: 'FX BARS', color: '#F59E0B', triggerMode: 'toggle', actionType: 'group_toggle', actionValue: 'fx'},
      {label: 'HAZE', color: '#6366F1', triggerMode: 'toggle', actionType: 'group_toggle', actionValue: 'smoke'},
      // Row 2 (Pad 5..8): Optics
      {label: 'GOBO', color: '#10B981', triggerMode: 'toggle', actionType: 'fx_trigger', actionValue: 'fx_gobo_spin'},
      {label: 'PRISM', color: '#06B6D4', triggerMode: 'toggle', actionType: 'fx_trigger', actionValue: 'fx_prism'},
      {label: 'IRIS', color: '#84CC16', triggerMode: 'toggle', actionType: 'fx_trigger', actionValue: 'fx_iris_pulse'},
      {label: 'UV WASH', color: '#C026D3', triggerMode: 'toggle', actionType: 'fx_trigger', actionValue: 'fx_uv_mode'},
      // Row 3 (Pad 9..12): Engines & Tempo
      {label: 'FREEZE', color: '#06B6D4', triggerMode: 'toggle', actionType: 'fx_trigger', actionValue: 'fx_freeze'},
      {label: 'TAP BPM', color: '#F59E0B', triggerMode: 'trigger', actionType: 'fx_trigger', actionValue: 'fx_tap_bpm'},
      {label: 'MOVE FX', color: '#00B4FF', triggerMode: 'toggle', actionType: 'fx_trigger', actionValue: 'fx_move_toggle'},
      {label: 'CLR FX', color: '#8B5CF6', triggerMode: 'toggle', actionType: 'fx_trigger', actionValue: 'fx_color_toggle'},
      // Row 4 (top, Pad 13..16): Performance Flashes
      {label: 'STROBE', color: '#FFFFFF', triggerMode: 'momentary', actionType: 'fx_trigger', actionValue: 'fx_strobe'},
      {label: 'BLINDER', color: '#FDE68A', triggerMode: 'momentary', actionType: 'fx_trigger', actionValue: 'fx_blinder'},
      {label: 'SMOKE', color: '#6366F1', triggerMode: 'momentary', actionType: 'fx_trigger', actionValue: 'fx_smoke'},
      {label: 'BLKOUT', color: '#FF3B30', triggerMode: 'toggle', actionType: 'fx_trigger', actionValue: 'fx_blackout'},
    ];
    return defs.map((d, index) => ({
      id: `${bank}-${index}`,
      bank,
      index,
      label: d.label ?? `PAD ${index + 1}`,
      color: d.color ?? '#00B4FF',
      midiMessageType: 'note',
      midiChannel: 0,
      midiNumber: baseNote + index,
      triggerMode: d.triggerMode ?? 'trigger',
      actionType: d.actionType ?? 'none',
      actionValue: d.actionValue ?? '',
    }));
  }

  if (bank === 'B') {
    const colorNames: Array<[string, string]> = [
      ['VERMELHO', '#FF3B30'],
      ['LARANJA', '#FF7A00'],
      ['ÂMBAR', '#F59E0B'],
      ['QUENTE', '#FDE68A'],
      ['AMARELO', '#FACC15'],
      ['LIMA', '#84CC16'],
      ['VERDE', '#22C55E'],
      ['ESMERALDA', '#10B981'],
      ['CIANO', '#06B6D4'],
      ['GELO', '#00B4FF'],
      ['AZUL', '#3B82F6'],
      ['ÍNDIGO', '#6366F1'],
      ['VIOLETA', '#8B5CF6'],
      ['UV', '#C026D3'],
      ['MAGENTA', '#EC4899'],
      ['BRANCO', '#FFFFFF'],
    ];
    return colorNames.map(([label, color], index) => ({
      id: `${bank}-${index}`,
      bank,
      index,
      label,
      color,
      midiMessageType: 'note',
      midiChannel: 0,
      midiNumber: baseNote + index,
      triggerMode: 'trigger',
      actionType: 'color',
      actionValue: color,
    }));
  }

  // Bank C: 16 customizable Scene / Preset slots
  return Array.from({length: 16}, (_, index) => ({
    id: `${bank}-${index}`,
    bank,
    index,
    label: `CENA ${String(index + 1).padStart(2, '0')}`,
    color: JAMJUM_LED_SWATCHES[(index + 8) % JAMJUM_LED_SWATCHES.length],
    midiMessageType: 'note',
    midiChannel: 0,
    midiNumber: baseNote + index,
    triggerMode: 'trigger',
    actionType: 'none',
    actionValue: '',
  }));
}

export function createDefaultJamjumState(): JamjumControllerState {
  return {
    activeBank: 'A',
    velocityCurve: 'normal',
    selectedDeviceId: 'auto',
    outputDeviceId: 'auto',
    sendLedFeedback: false,
    pads: [
      ...createDefaultBankPads('A'),
      ...createDefaultBankPads('B'),
      ...createDefaultBankPads('C'),
    ],
  };
}

export function sanitizeJamjumState(raw: unknown): JamjumControllerState {
  const fallback = createDefaultJamjumState();
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Partial<JamjumControllerState>;

  const activeBank: JamjumBankId =
    obj.activeBank === 'A' || obj.activeBank === 'B' || obj.activeBank === 'C'
      ? obj.activeBank
      : 'A';
  const velocityCurve: JamjumVelocityCurve =
    obj.velocityCurve === 'soft' ||
    obj.velocityCurve === 'normal' ||
    obj.velocityCurve === 'hard' ||
    obj.velocityCurve === 'fixed'
      ? obj.velocityCurve
      : 'normal';

  const padMap = new Map<string, JamjumPadConfig>();
  for (const def of fallback.pads) {
    padMap.set(def.id, def);
  }

  if (Array.isArray(obj.pads)) {
    for (const item of obj.pads) {
      if (!item || typeof item !== 'object') continue;
      const p = item as Partial<JamjumPadConfig>;
      const bank: JamjumBankId =
        p.bank === 'A' || p.bank === 'B' || p.bank === 'C' ? p.bank : 'A';
      const index =
        typeof p.index === 'number' && Number.isInteger(p.index)
          ? Math.max(0, Math.min(15, p.index))
          : -1;
      if (index < 0) continue;
      const id = `${bank}-${index}`;
      const base = padMap.get(id)!;
      const color =
        typeof p.color === 'string' && /^#[0-9a-f]{6}$/i.test(p.color)
          ? p.color.toUpperCase()
          : base.color;
      const midiMessageType = p.midiMessageType === 'cc' ? 'cc' : 'note';
      const midiChannel =
        typeof p.midiChannel === 'number' && Number.isFinite(p.midiChannel)
          ? Math.max(0, Math.min(16, Math.round(p.midiChannel)))
          : base.midiChannel;
      const midiNumber =
        typeof p.midiNumber === 'number' && Number.isFinite(p.midiNumber)
          ? Math.max(0, Math.min(127, Math.round(p.midiNumber)))
          : base.midiNumber;
      const triggerMode: JamjumTriggerMode =
        p.triggerMode === 'momentary' ||
        p.triggerMode === 'toggle' ||
        p.triggerMode === 'trigger'
          ? p.triggerMode
          : base.triggerMode;
      const actionType: JamjumActionType =
        p.actionType === 'none' ||
        p.actionType === 'fx_trigger' ||
        p.actionType === 'color' ||
        p.actionType === 'preset' ||
        p.actionType === 'scene' ||
        p.actionType === 'group_toggle'
          ? p.actionType
          : base.actionType;

      padMap.set(id, {
        id,
        bank,
        index,
        label:
          typeof p.label === 'string'
            ? p.label.slice(0, 14)
            : base.label,
        color,
        midiMessageType,
        midiChannel,
        midiNumber,
        triggerMode,
        actionType,
        actionValue:
          typeof p.actionValue === 'string'
            ? p.actionValue.slice(0, 120)
            : base.actionValue,
      });
    }
  }

  return {
    activeBank,
    velocityCurve,
    selectedDeviceId:
      typeof obj.selectedDeviceId === 'string' && obj.selectedDeviceId
        ? obj.selectedDeviceId
        : 'auto',
    outputDeviceId:
      typeof obj.outputDeviceId === 'string' && obj.outputDeviceId
        ? obj.outputDeviceId
        : 'auto',
    sendLedFeedback: Boolean(obj.sendLedFeedback),
    pads: JAMJUM_BANKS.flatMap((bank) =>
      Array.from({length: 16}, (_, idx) => padMap.get(`${bank}-${idx}`)!),
    ),
  };
}

export function loadJamjumState(): JamjumControllerState {
  try {
    const raw = window.localStorage.getItem(JAMJUM_STORAGE_KEY);
    if (!raw) return createDefaultJamjumState();
    return sanitizeJamjumState(JSON.parse(raw));
  } catch {
    return createDefaultJamjumState();
  }
}

export function saveJamjumState(state: JamjumControllerState): void {
  try {
    window.localStorage.setItem(JAMJUM_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function detectJamjumDevice(name?: string): boolean {
  if (!name) return false;
  const n = name.toLowerCase();
  return (
    n.includes('jamjum') ||
    n.includes('jp-mini') ||
    n.includes('jp mini') ||
    n.includes('p1-mini') ||
    n.includes('p1 mini') ||
    n.includes('jp-1') ||
    n.includes('jp1') ||
    n.includes('smc-pad')
  );
}

export function applyVelocityCurve(
  rawVelocity: number,
  curve: JamjumVelocityCurve,
): number {
  const v = Math.max(0, Math.min(127, rawVelocity));
  if (curve === 'fixed') return 127;
  const norm = v / 127;
  if (curve === 'soft') return Math.round(Math.pow(norm, 0.62) * 127);
  if (curve === 'hard') return Math.round(Math.pow(norm, 1.65) * 127);
  return v;
}

export function formatShortMidiLabel(pad: JamjumPadConfig): string {
  const prefix = pad.midiMessageType === 'cc' ? 'CC' : 'N';
  const ch = pad.midiChannel === 0 ? '' : `·C${pad.midiChannel}`;
  return `${prefix}${pad.midiNumber}${ch}`;
}
