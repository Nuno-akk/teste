import {useCallback, useEffect, useRef, useState} from 'react';
import {
  createXTouchFeedbackCache,
  decodeMcuVPotDelta,
  detectXTouchDevice,
  getMcuFaderTouchIndex,
  getTargetNormalizedValue,
  sendXTouchHardwarePing,
  syncXTouchCompactCcFeedback,
  syncXTouchMcuFeedback,
  type WebMidiOutputPortLike,
  XTOUCH_COMPACT_CC_PRESET,
  XTOUCH_DEFAULT_CONFIG,
  XTOUCH_MCU_FADER_BINDINGS,
  XTOUCH_MCU_STRIPS,
  XTOUCH_MCU_TRANSPORT_NOTES,
  XTOUCH_MINI_CC_PRESET,
} from '../engine/xtouchEngine';
import {
  BeamFxState,
  ColorFxState,
  FlashFxState,
  GroupDimmerState,
  MidiBinding,
  MidiDeviceInfo,
  MidiLastMessage,
  MidiMessageType,
  MidiOutputDeviceInfo,
  MidiTargetCategory,
  MidiTargetId,
  MidiTriggerMode,
  MoveFxState,
  XTouchConfig,
  XTouchLiveState,
  XTouchMode,
} from '../types/dmx';

const STORAGE_MIDI_BINDINGS_KEY = 'lightrider_midi_mappings_v1';
const STORAGE_MIDI_DEVICE_KEY = 'lightrider_midi_device_v1';
const STORAGE_XTOUCH_CONFIG_KEY = 'lightviana_xtouch_config_v1';

interface WebMidiInputPort {
  id: string;
  name?: string;
  manufacturer?: string;
  state?: 'connected' | 'disconnected';
  onmidimessage: ((event: {data: Uint8Array; timeStamp: number}) => void) | null;
}

interface WebMidiAccessLike {
  inputs: Map<string, WebMidiInputPort>;
  outputs?: Map<string, WebMidiOutputPortLike>;
  sysexEnabled?: boolean;
  onstatechange: ((event: unknown) => void) | null;
}

export interface MidiTargetDefinition {
  id: MidiTargetId;
  label: string;
  category: MidiTargetCategory;
  categoryLabel: string;
  defaultMode: MidiTriggerMode;
  allowedModes: MidiTriggerMode[];
  description: string;
}

export const MIDI_TARGET_CATALOG: MidiTargetDefinition[] = [
  // Master
  {
    id: 'master_dimmer',
    label: 'Master Dimmer',
    category: 'master',
    categoryLabel: 'Master',
    defaultMode: 'fader',
    allowedModes: ['fader'],
    description: 'Global console output dimmer (0–100%)',
  },
  // Group Dimmers
  {
    id: 'group_beam',
    label: 'Group: Beams',
    category: 'group',
    categoryLabel: 'Group Dimmer',
    defaultMode: 'fader',
    allowedModes: ['fader'],
    description: 'Moving head & beam group submaster',
  },
  {
    id: 'group_wash',
    label: 'Group: Wash / Pars',
    category: 'group',
    categoryLabel: 'Group Dimmer',
    defaultMode: 'fader',
    allowedModes: ['fader'],
    description: 'LED pars & wash fixtures submaster',
  },
  {
    id: 'group_fx',
    label: 'Group: FX / Bars',
    category: 'group',
    categoryLabel: 'Group Dimmer',
    defaultMode: 'fader',
    allowedModes: ['fader'],
    description: 'Pixel bars & effect fixtures submaster',
  },
  {
    id: 'group_smoke',
    label: 'Group: Smoke / Haze',
    category: 'group',
    categoryLabel: 'Group Dimmer',
    defaultMode: 'fader',
    allowedModes: ['fader'],
    description: 'Continuous haze / fog output level',
  },
  // Flash & Performance FX Triggers
  {
    id: 'fx_strobe',
    label: 'Flash: Strobe',
    category: 'fx_trigger',
    categoryLabel: 'FX Trigger',
    defaultMode: 'momentary',
    allowedModes: ['momentary', 'toggle'],
    description: 'High-speed white strobe burst',
  },
  {
    id: 'fx_blinder',
    label: 'Flash: Blinder',
    category: 'fx_trigger',
    categoryLabel: 'FX Trigger',
    defaultMode: 'momentary',
    allowedModes: ['momentary', 'toggle'],
    description: 'Full crowd blinder override',
  },
  {
    id: 'fx_smoke',
    label: 'Flash: Smoke Jet',
    category: 'fx_trigger',
    categoryLabel: 'FX Trigger',
    defaultMode: 'momentary',
    allowedModes: ['momentary', 'toggle'],
    description: 'Momentary fogger burst trigger',
  },
  {
    id: 'fx_blackout',
    label: 'Toggle: Blackout',
    category: 'fx_trigger',
    categoryLabel: 'FX Trigger',
    defaultMode: 'toggle',
    allowedModes: ['toggle', 'momentary'],
    description: 'Mute all DMX dimmer output',
  },
  {
    id: 'fx_freeze',
    label: 'Toggle: Freeze',
    category: 'fx_trigger',
    categoryLabel: 'FX Trigger',
    defaultMode: 'toggle',
    allowedModes: ['toggle', 'momentary'],
    description: 'Hold current DMX frame',
  },
  {
    id: 'fx_tap_bpm',
    label: 'Trigger: Tap BPM',
    category: 'fx_trigger',
    categoryLabel: 'FX Trigger',
    defaultMode: 'trigger',
    allowedModes: ['trigger'],
    description: 'Tap tempo beat detection',
  },
  {
    id: 'fx_move_toggle',
    label: 'Engine: Move FX On/Off',
    category: 'fx_trigger',
    categoryLabel: 'FX Trigger',
    defaultMode: 'toggle',
    allowedModes: ['toggle', 'momentary'],
    description: 'Enable or pause movement generator',
  },
  {
    id: 'fx_color_toggle',
    label: 'Engine: Color FX On/Off',
    category: 'fx_trigger',
    categoryLabel: 'FX Trigger',
    defaultMode: 'toggle',
    allowedModes: ['toggle', 'momentary'],
    description: 'Enable or pause color chase generator',
  },
  {
    id: 'fx_gobo_spin',
    label: 'Beam FX: Gobo Spin',
    category: 'fx_trigger',
    categoryLabel: 'FX Trigger',
    defaultMode: 'toggle',
    allowedModes: ['toggle', 'momentary'],
    description: 'Toggle moving head gobo rotation',
  },
  {
    id: 'fx_prism',
    label: 'Beam FX: 3-Facet Prism',
    category: 'fx_trigger',
    categoryLabel: 'FX Trigger',
    defaultMode: 'toggle',
    allowedModes: ['toggle', 'momentary'],
    description: 'Split beam into prism array',
  },
  {
    id: 'fx_iris_pulse',
    label: 'Beam FX: Iris Pulse',
    category: 'fx_trigger',
    categoryLabel: 'FX Trigger',
    defaultMode: 'toggle',
    allowedModes: ['toggle', 'momentary'],
    description: 'Beat-synced iris aperture pulse',
  },
  {
    id: 'fx_uv_mode',
    label: 'Beam FX: UV Wash',
    category: 'fx_trigger',
    categoryLabel: 'FX Trigger',
    defaultMode: 'toggle',
    allowedModes: ['toggle', 'momentary'],
    description: 'Deep ultraviolet wash override',
  },
  // Continuous FX Parameters
  {
    id: 'fx_move_speed',
    label: 'Move FX: Speed',
    category: 'fx_param',
    categoryLabel: 'FX Parameter',
    defaultMode: 'fader',
    allowedModes: ['fader'],
    description: 'Pan/tilt movement speed (0–100%)',
  },
  {
    id: 'fx_move_size',
    label: 'Move FX: Size / Amplitude',
    category: 'fx_param',
    categoryLabel: 'FX Parameter',
    defaultMode: 'fader',
    allowedModes: ['fader'],
    description: 'Movement sweep range (0–100%)',
  },
  {
    id: 'fx_color_speed',
    label: 'Color FX: Speed',
    category: 'fx_param',
    categoryLabel: 'FX Parameter',
    defaultMode: 'fader',
    allowedModes: ['fader'],
    description: 'Color chase rate (0–100%)',
  },
  {
    id: 'fx_color_fade',
    label: 'Color FX: Fade Glide',
    category: 'fx_param',
    categoryLabel: 'FX Parameter',
    defaultMode: 'fader',
    allowedModes: ['fader'],
    description: 'RGB crossfade smoothness (0–100%)',
  },
  {
    id: 'fx_color_shift',
    label: 'Color FX: Phase Shift',
    category: 'fx_param',
    categoryLabel: 'FX Parameter',
    defaultMode: 'fader',
    allowedModes: ['fader'],
    description: 'Fixture-to-fixture color offset (0–100%)',
  },
  {
    id: 'fx_beam_zoom',
    label: 'Beam FX: Zoom / Spread',
    category: 'fx_param',
    categoryLabel: 'FX Parameter',
    defaultMode: 'fader',
    allowedModes: ['fader'],
    description: 'Beam aperture angle (0–100%)',
  },
  {
    id: 'fx_strobe_rate',
    label: 'Flash FX: Strobe Rate',
    category: 'fx_param',
    categoryLabel: 'FX Parameter',
    defaultMode: 'fader',
    allowedModes: ['fader'],
    description: 'Strobe flash frequency (2–24 Hz)',
  },
];

export const MIDI_TARGET_BY_ID: Record<MidiTargetId, MidiTargetDefinition> =
  MIDI_TARGET_CATALOG.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<MidiTargetId, MidiTargetDefinition>,
  );

export const STANDARD_MIDI_PRESET: MidiBinding[] = [
  {
    id: 'std-master',
    targetId: 'master_dimmer',
    messageType: 'cc',
    channel: 1,
    control: 7,
    mode: 'fader',
    invert: false,
    minValue: 0,
    maxValue: 100,
  },
  {
    id: 'std-beam',
    targetId: 'group_beam',
    messageType: 'cc',
    channel: 1,
    control: 1,
    mode: 'fader',
    invert: false,
    minValue: 0,
    maxValue: 100,
  },
  {
    id: 'std-wash',
    targetId: 'group_wash',
    messageType: 'cc',
    channel: 1,
    control: 2,
    mode: 'fader',
    invert: false,
    minValue: 0,
    maxValue: 100,
  },
  {
    id: 'std-fx',
    targetId: 'group_fx',
    messageType: 'cc',
    channel: 1,
    control: 3,
    mode: 'fader',
    invert: false,
    minValue: 0,
    maxValue: 100,
  },
  {
    id: 'std-smoke-grp',
    targetId: 'group_smoke',
    messageType: 'cc',
    channel: 1,
    control: 4,
    mode: 'fader',
    invert: false,
    minValue: 0,
    maxValue: 100,
  },
  {
    id: 'std-strobe',
    targetId: 'fx_strobe',
    messageType: 'note',
    channel: 1,
    control: 36,
    mode: 'momentary',
    invert: false,
    minValue: 0,
    maxValue: 100,
  },
  {
    id: 'std-blinder',
    targetId: 'fx_blinder',
    messageType: 'note',
    channel: 1,
    control: 37,
    mode: 'momentary',
    invert: false,
    minValue: 0,
    maxValue: 100,
  },
  {
    id: 'std-smoke-flash',
    targetId: 'fx_smoke',
    messageType: 'note',
    channel: 1,
    control: 38,
    mode: 'momentary',
    invert: false,
    minValue: 0,
    maxValue: 100,
  },
  {
    id: 'std-blackout',
    targetId: 'fx_blackout',
    messageType: 'note',
    channel: 1,
    control: 39,
    mode: 'toggle',
    invert: false,
    minValue: 0,
    maxValue: 100,
  },
  {
    id: 'std-freeze',
    targetId: 'fx_freeze',
    messageType: 'note',
    channel: 1,
    control: 40,
    mode: 'toggle',
    invert: false,
    minValue: 0,
    maxValue: 100,
  },
  {
    id: 'std-tap',
    targetId: 'fx_tap_bpm',
    messageType: 'note',
    channel: 1,
    control: 41,
    mode: 'trigger',
    invert: false,
    minValue: 0,
    maxValue: 100,
  },
  {
    id: 'std-move-spd',
    targetId: 'fx_move_speed',
    messageType: 'cc',
    channel: 1,
    control: 14,
    mode: 'fader',
    invert: false,
    minValue: 0,
    maxValue: 100,
  },
  {
    id: 'std-move-size',
    targetId: 'fx_move_size',
    messageType: 'cc',
    channel: 1,
    control: 15,
    mode: 'fader',
    invert: false,
    minValue: 0,
    maxValue: 100,
  },
  {
    id: 'std-color-spd',
    targetId: 'fx_color_speed',
    messageType: 'cc',
    channel: 1,
    control: 16,
    mode: 'fader',
    invert: false,
    minValue: 0,
    maxValue: 100,
  },
  {
    id: 'std-color-fade',
    targetId: 'fx_color_fade',
    messageType: 'cc',
    channel: 1,
    control: 17,
    mode: 'fader',
    invert: false,
    minValue: 0,
    maxValue: 100,
  },
];

export function formatMidiNoteName(note: number): string {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const octave = Math.floor(note / 12) - 1;
  return `${names[note % 12]}${octave}`;
}

export function formatMidiBindingLabel(binding: MidiBinding): string {
  const chText = binding.channel === 0 ? 'Any Ch' : `Ch ${binding.channel}`;
  if (binding.messageType === 'cc') {
    return `CC ${String(binding.control).padStart(2, '0')} · ${chText}`;
  }
  if (binding.messageType === 'note') {
    return `Note ${binding.control} (${formatMidiNoteName(binding.control)}) · ${chText}`;
  }
  return `Pitch Bend · ${chText}`;
}

function loadStoredBindings(): MidiBinding[] {
  try {
    const raw = localStorage.getItem(STORAGE_MIDI_BINDINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MidiBinding[];
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (b) =>
            b &&
            typeof b.targetId === 'string' &&
            b.targetId in MIDI_TARGET_BY_ID &&
            typeof b.control === 'number',
        );
      }
    }
  } catch {
    // Ignore invalid storage
  }
  return [];
}

function loadStoredDeviceId(): string {
  try {
    return localStorage.getItem(STORAGE_MIDI_DEVICE_KEY) || 'all';
  } catch {
    return 'all';
  }
}

function loadStoredXTouchConfig(): XTouchConfig {
  try {
    const raw = localStorage.getItem(STORAGE_XTOUCH_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<XTouchConfig>;
      if (parsed && typeof parsed === 'object') {
        const mode: XTouchMode =
          parsed.mode === 'mcu' ||
          parsed.mode === 'compact_cc' ||
          parsed.mode === 'mini_cc' ||
          parsed.mode === 'off'
            ? parsed.mode
            : XTOUCH_DEFAULT_CONFIG.mode;
        return {
          mode,
          autoFeedback:
            typeof parsed.autoFeedback === 'boolean'
              ? parsed.autoFeedback
              : XTOUCH_DEFAULT_CONFIG.autoFeedback,
          scribbleStrips:
            typeof parsed.scribbleStrips === 'boolean'
              ? parsed.scribbleStrips
              : XTOUCH_DEFAULT_CONFIG.scribbleStrips,
          backlightColors:
            typeof parsed.backlightColors === 'boolean'
              ? parsed.backlightColors
              : XTOUCH_DEFAULT_CONFIG.backlightColors,
          touchGuard:
            typeof parsed.touchGuard === 'boolean'
              ? parsed.touchGuard
              : XTOUCH_DEFAULT_CONFIG.touchGuard,
          bpmDisplay:
            typeof parsed.bpmDisplay === 'boolean'
              ? parsed.bpmDisplay
              : XTOUCH_DEFAULT_CONFIG.bpmDisplay,
          outputDeviceId:
            typeof parsed.outputDeviceId === 'string'
              ? parsed.outputDeviceId
              : 'auto',
        };
      }
    }
  } catch {
    // Ignore invalid storage
  }
  return {...XTOUCH_DEFAULT_CONFIG};
}

export interface MidiStateCallbacks {
  onSetMasterDimmer: (val: number, syncPatch: boolean) => void;
  onSetGroupDimmer: (
    group: keyof GroupDimmerState,
    val: number,
    syncPatch: boolean,
  ) => void;
  onUpdateFlashFx: (
    updater: (prev: FlashFxState) => FlashFxState,
    syncPatch: boolean,
  ) => void;
  onUpdateMoveFx: (
    updater: (prev: MoveFxState) => MoveFxState,
    syncPatch: boolean,
  ) => void;
  onUpdateColorFx: (
    updater: (prev: ColorFxState) => ColorFxState,
    syncPatch: boolean,
  ) => void;
  onUpdateBeamFx: (
    updater: (prev: BeamFxState) => BeamFxState,
    syncPatch: boolean,
  ) => void;
  onTapBpm: () => void;
  onFlushContinuousSync: () => void;
  onRawMidiMessage?: (port: {id: string; name?: string}, data: Uint8Array) => void;
}

export type MidiAccessStatus = 'idle' | 'ready' | 'unsupported' | 'denied';

interface ParsedMidiEvent {
  messageType: MidiMessageType;
  channel: number; // 1..16
  control: number; // 0..127
  value: number; // 0..127 or 0..16383
  normalized: number; // 0..1
  isPressed: boolean;
  isLearnEligible: boolean;
}

function parseMidiData(data: Uint8Array): ParsedMidiEvent | null {
  if (!data || data.length < 2) return null;
  const status = data[0];
  // Ignore System Common & System Real-Time (MIDI Clock 0xF8, Active Sensing 0xFE, SysEx 0xF0)
  if (status >= 0xf0 || status < 0x80) return null;

  const command = status & 0xf0;
  const channel = (status & 0x0f) + 1;
  const data1 = data[1] ?? 0;
  const data2 = data[2] ?? 0;

  if (command === 0xb0) {
    // Control Change
    const normalized = Math.max(0, Math.min(1, data2 / 127));
    return {
      messageType: 'cc',
      channel,
      control: data1,
      value: data2,
      normalized,
      isPressed: data2 >= 64,
      isLearnEligible: true,
    };
  }

  if (command === 0x90) {
    // Note On (velocity 0 is equivalent to Note Off)
    const pressed = data2 > 0;
    return {
      messageType: 'note',
      channel,
      control: data1,
      value: data2,
      normalized: pressed ? 1 : 0,
      isPressed: pressed,
      isLearnEligible: pressed,
    };
  }

  if (command === 0x80) {
    // Note Off
    return {
      messageType: 'note',
      channel,
      control: data1,
      value: 0,
      normalized: 0,
      isPressed: false,
      isLearnEligible: false,
    };
  }

  if (command === 0xe0) {
    // 14-bit Pitch Bend
    const raw14 = ((data2 & 0x7f) << 7) | (data1 & 0x7f);
    const normalized = Math.max(0, Math.min(1, raw14 / 16383));
    return {
      messageType: 'pitchbend',
      channel,
      control: 0,
      value: raw14,
      normalized,
      isPressed: raw14 >= 8192,
      isLearnEligible: true,
    };
  }

  return null;
}

export function useMidiMapping(callbacks: MidiStateCallbacks) {
  const [bindings, setBindings] = useState<MidiBinding[]>(loadStoredBindings);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(loadStoredDeviceId);
  const [devices, setDevices] = useState<MidiDeviceInfo[]>([]);
  const [outputDevices, setOutputDevices] = useState<MidiOutputDeviceInfo[]>([]);
  const [sysexEnabled, setSysexEnabled] = useState<boolean>(false);
  const [xtouchConfig, setXTouchConfig] = useState<XTouchConfig>(loadStoredXTouchConfig);
  const [touchedFaders, setTouchedFaders] = useState<number[]>([]);
  const [accessStatus, setAccessStatus] = useState<MidiAccessStatus>(() => {
    const nav = navigator as unknown as {requestMIDIAccess?: unknown};
    return typeof nav.requestMIDIAccess === 'function' ? 'idle' : 'unsupported';
  });
  const [learningTargetId, setLearningTargetId] = useState<MidiTargetId | null>(null);
  const [lastMessage, setLastMessage] = useState<MidiLastMessage | null>(null);
  const [recentTargetHit, setRecentTargetHit] = useState<{
    targetId: MidiTargetId;
    timestamp: number;
  } | null>(null);

  const accessRef = useRef<WebMidiAccessLike | null>(null);
  const bindingsRef = useRef<MidiBinding[]>(bindings);
  const selectedDeviceIdRef = useRef<string>(selectedDeviceId);
  const xtouchConfigRef = useRef<XTouchConfig>(xtouchConfig);
  const sysexEnabledRef = useRef<boolean>(sysexEnabled);
  const learningTargetRef = useRef<MidiTargetId | null>(learningTargetId);
  const callbacksRef = useRef<MidiStateCallbacks>(callbacks);
  const prevActiveMapRef = useRef<Record<string, boolean>>({});
  const syncTimerRef = useRef<number | null>(null);
  const lastUiMessageAtRef = useRef<number>(0);
  const touchedFadersRef = useRef<Set<number>>(new Set());
  const feedbackCacheRef = useRef(createXTouchFeedbackCache());
  const liveStateRef = useRef<XTouchLiveState | null>(null);
  const testPingRestoreTimerRef = useRef<number | null>(null);

  bindingsRef.current = bindings;
  selectedDeviceIdRef.current = selectedDeviceId;
  xtouchConfigRef.current = xtouchConfig;
  sysexEnabledRef.current = sysexEnabled;
  learningTargetRef.current = learningTargetId;
  callbacksRef.current = callbacks;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MIDI_BINDINGS_KEY, JSON.stringify(bindings));
    } catch {
      // Ignore storage errors
    }
  }, [bindings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MIDI_DEVICE_KEY, selectedDeviceId);
    } catch {
      // Ignore storage errors
    }
  }, [selectedDeviceId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_XTOUCH_CONFIG_KEY, JSON.stringify(xtouchConfig));
    } catch {
      // Ignore storage errors
    }
  }, [xtouchConfig]);

  const scheduleContinuousSync = useCallback(() => {
    if (syncTimerRef.current !== null) return;
    syncTimerRef.current = window.setTimeout(() => {
      syncTimerRef.current = null;
      callbacksRef.current.onFlushContinuousSync();
    }, 45);
  }, []);

  useEffect(() => {
    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
      if (testPingRestoreTimerRef.current !== null) {
        window.clearTimeout(testPingRestoreTimerRef.current);
      }
    };
  }, []);

  const resolveActiveOutputPort = useCallback((): WebMidiOutputPortLike | null => {
    const access = accessRef.current;
    if (!access?.outputs) return null;
    const cfg = xtouchConfigRef.current;
    if (cfg.outputDeviceId === 'none') return null;

    if (cfg.outputDeviceId && cfg.outputDeviceId !== 'auto') {
      const explicit = access.outputs.get(cfg.outputDeviceId);
      if (explicit && explicit.state !== 'disconnected') {
        return explicit;
      }
    }

    // Auto-select first connected X-Touch / MCU output port
    let fallback: WebMidiOutputPortLike | null = null;
    for (const port of access.outputs.values()) {
      if (port.state === 'disconnected') continue;
      if (detectXTouchDevice(port.name).isXTouch) {
        return port;
      }
      if (!fallback) fallback = port;
    }
    return cfg.mode === 'off' ? null : fallback;
  }, []);

  const pushXTouchFeedback = useCallback(
    (state: XTouchLiveState, forceFull = false) => {
      liveStateRef.current = state;
      const cfg = xtouchConfigRef.current;
      if (cfg.mode === 'off' || !cfg.autoFeedback) return;
      const out = resolveActiveOutputPort();
      if (!out) return;

      if (cfg.mode === 'mcu') {
        syncXTouchMcuFeedback(
          out,
          state,
          cfg,
          sysexEnabledRef.current,
          touchedFadersRef.current,
          feedbackCacheRef.current,
          forceFull,
        );
      } else if (cfg.mode === 'compact_cc' || cfg.mode === 'mini_cc') {
        syncXTouchCompactCcFeedback(
          out,
          bindingsRef.current,
          state,
          feedbackCacheRef.current,
          forceFull,
        );
      }
    },
    [resolveActiveOutputPort],
  );

  const applyTargetValue = useCallback(
    (
      binding: MidiBinding,
      parsed: ParsedMidiEvent,
      wasActive: boolean,
      isActive: boolean,
    ) => {
      const cb = callbacksRef.current;
      const risingEdge = isActive && !wasActive;
      const rawNorm = binding.invert ? 1 - parsed.normalized : parsed.normalized;
      const minV = Math.max(0, Math.min(100, binding.minValue));
      const maxV = Math.max(0, Math.min(100, binding.maxValue));
      const scaledPct = Math.round(minV + rawNorm * (maxV - minV));

      switch (binding.targetId) {
        case 'master_dimmer': {
          cb.onSetMasterDimmer(scaledPct, false);
          scheduleContinuousSync();
          break;
        }
        case 'group_beam': {
          cb.onSetGroupDimmer('beam', scaledPct, false);
          scheduleContinuousSync();
          break;
        }
        case 'group_wash': {
          cb.onSetGroupDimmer('wash', scaledPct, false);
          scheduleContinuousSync();
          break;
        }
        case 'group_fx': {
          cb.onSetGroupDimmer('fx', scaledPct, false);
          scheduleContinuousSync();
          break;
        }
        case 'group_smoke': {
          cb.onSetGroupDimmer('smoke', scaledPct, false);
          scheduleContinuousSync();
          break;
        }
        case 'fx_strobe': {
          if (binding.mode === 'toggle') {
            if (risingEdge) {
              cb.onUpdateFlashFx((p) => ({...p, strobe: !p.strobe}), true);
            }
          } else {
            cb.onUpdateFlashFx((p) => ({...p, strobe: isActive}), true);
          }
          break;
        }
        case 'fx_blinder': {
          if (binding.mode === 'toggle') {
            if (risingEdge) {
              cb.onUpdateFlashFx((p) => ({...p, blinder: !p.blinder}), true);
            }
          } else {
            cb.onUpdateFlashFx((p) => ({...p, blinder: isActive}), true);
          }
          break;
        }
        case 'fx_smoke': {
          if (binding.mode === 'toggle') {
            if (risingEdge) {
              cb.onUpdateFlashFx((p) => ({...p, smoke: !p.smoke}), true);
            }
          } else {
            cb.onUpdateFlashFx((p) => ({...p, smoke: isActive}), true);
          }
          break;
        }
        case 'fx_blackout': {
          if (binding.mode === 'momentary') {
            cb.onUpdateFlashFx((p) => ({...p, blackout: isActive}), true);
          } else if (risingEdge) {
            cb.onUpdateFlashFx((p) => ({...p, blackout: !p.blackout}), true);
          }
          break;
        }
        case 'fx_freeze': {
          if (binding.mode === 'momentary') {
            cb.onUpdateFlashFx((p) => ({...p, freeze: isActive}), true);
          } else if (risingEdge) {
            cb.onUpdateFlashFx((p) => ({...p, freeze: !p.freeze}), true);
          }
          break;
        }
        case 'fx_tap_bpm': {
          if (risingEdge) {
            cb.onTapBpm();
          }
          break;
        }
        case 'fx_move_toggle': {
          if (binding.mode === 'momentary') {
            cb.onUpdateMoveFx((p) => ({...p, enabled: isActive}), true);
          } else if (risingEdge) {
            cb.onUpdateMoveFx((p) => ({...p, enabled: !p.enabled}), true);
          }
          break;
        }
        case 'fx_color_toggle': {
          if (binding.mode === 'momentary') {
            cb.onUpdateColorFx((p) => ({...p, enabled: isActive}), true);
          } else if (risingEdge) {
            cb.onUpdateColorFx((p) => ({...p, enabled: !p.enabled}), true);
          }
          break;
        }
        case 'fx_gobo_spin': {
          if (binding.mode === 'momentary') {
            cb.onUpdateBeamFx((p) => ({...p, goboSpin: isActive}), true);
          } else if (risingEdge) {
            cb.onUpdateBeamFx((p) => ({...p, goboSpin: !p.goboSpin}), true);
          }
          break;
        }
        case 'fx_prism': {
          if (binding.mode === 'momentary') {
            cb.onUpdateBeamFx((p) => ({...p, prism: isActive}), true);
          } else if (risingEdge) {
            cb.onUpdateBeamFx((p) => ({...p, prism: !p.prism}), true);
          }
          break;
        }
        case 'fx_iris_pulse': {
          if (binding.mode === 'momentary') {
            cb.onUpdateBeamFx((p) => ({...p, irisPulse: isActive}), true);
          } else if (risingEdge) {
            cb.onUpdateBeamFx((p) => ({...p, irisPulse: !p.irisPulse}), true);
          }
          break;
        }
        case 'fx_uv_mode': {
          if (binding.mode === 'momentary') {
            cb.onUpdateBeamFx((p) => ({...p, uvMode: isActive}), true);
          } else if (risingEdge) {
            cb.onUpdateBeamFx((p) => ({...p, uvMode: !p.uvMode}), true);
          }
          break;
        }
        case 'fx_move_speed': {
          cb.onUpdateMoveFx((p) => ({...p, speed: scaledPct}), false);
          scheduleContinuousSync();
          break;
        }
        case 'fx_move_size': {
          cb.onUpdateMoveFx((p) => ({...p, size: scaledPct}), false);
          scheduleContinuousSync();
          break;
        }
        case 'fx_color_speed': {
          cb.onUpdateColorFx((p) => ({...p, speed: scaledPct}), false);
          scheduleContinuousSync();
          break;
        }
        case 'fx_color_fade': {
          cb.onUpdateColorFx((p) => ({...p, fade: scaledPct}), false);
          scheduleContinuousSync();
          break;
        }
        case 'fx_color_shift': {
          cb.onUpdateColorFx((p) => ({...p, shift: scaledPct}), false);
          scheduleContinuousSync();
          break;
        }
        case 'fx_beam_zoom': {
          cb.onUpdateBeamFx((p) => ({...p, beamSpread: scaledPct}), false);
          scheduleContinuousSync();
          break;
        }
        case 'fx_strobe_rate': {
          const hz = Math.round(2 + (scaledPct / 100) * 22);
          cb.onUpdateFlashFx((p) => ({...p, strobeRate: hz}), false);
          scheduleContinuousSync();
          break;
        }
      }
    },
    [scheduleContinuousSync],
  );

  const handleIncomingMidi = useCallback(
    (port: WebMidiInputPort, rawData: Uint8Array) => {
      // Forward raw stream (including MIDI Clock 0xF8, Start 0xFA, Stop 0xFC) to Korg Pa4x Auto-Light
      if (callbacksRef.current.onRawMidiMessage) {
        callbacksRef.current.onRawMidiMessage(
          {id: port.id, name: port.name},
          rawData,
        );
      }

      const filterId = selectedDeviceIdRef.current;
      if (filterId !== 'all' && port.id !== filterId) return;

      const parsed = parseMidiData(rawData);
      if (!parsed) return;

      const deviceName = port.name || 'MIDI Controller';
      const now = Date.now();

      // Throttle UI monitor updates slightly to avoid excessive re-renders on dense 14-bit sweeps
      if (now - lastUiMessageAtRef.current > 24 || parsed.messageType === 'note') {
        lastUiMessageAtRef.current = now;
        setLastMessage({
          deviceId: port.id,
          deviceName,
          messageType: parsed.messageType,
          channel: parsed.channel,
          control: parsed.control,
          value: parsed.value,
          normalized: parsed.normalized,
          timestamp: now,
        });
      }

      // MIDI Learn interception
      const activeLearnTarget = learningTargetRef.current;
      if (activeLearnTarget) {
        if (!parsed.isLearnEligible) return;
        const catalogDef = MIDI_TARGET_BY_ID[activeLearnTarget];
        setBindings((prev) => {
          const existing = prev.find((b) => b.targetId === activeLearnTarget);
          const nextBinding: MidiBinding = {
            id: existing?.id ?? `midi-${activeLearnTarget}-${Date.now()}`,
            targetId: activeLearnTarget,
            messageType: parsed.messageType,
            channel: parsed.channel,
            control: parsed.control,
            mode: existing?.mode ?? catalogDef.defaultMode,
            invert: existing?.invert ?? false,
            minValue: existing?.minValue ?? 0,
            maxValue: existing?.maxValue ?? 100,
            deviceName,
          };
          if (existing) {
            return prev.map((b) => (b.id === existing.id ? nextBinding : b));
          }
          return [...prev, nextBinding];
        });
        learningTargetRef.current = null;
        setLearningTargetId(null);
        setRecentTargetHit({targetId: activeLearnTarget, timestamp: now});
        return;
      }

      // Native Behringer X-Touch MCU Protocol interception (when not in MIDI Learn)
      const xtCfg = xtouchConfigRef.current;
      if (xtCfg.mode === 'mcu') {
        const isNote = parsed.messageType === 'note';
        const isPitchBend = parsed.messageType === 'pitchbend';
        const isCc = parsed.messageType === 'cc';

        // 1. Motorized Fader Touch Sensor (Note 104..112, Ch 1)
        if (isNote && parsed.channel === 1) {
          const touchIdx = getMcuFaderTouchIndex(parsed.control);
          if (touchIdx >= 0) {
            if (parsed.isPressed) {
              touchedFadersRef.current.add(touchIdx);
            } else {
              touchedFadersRef.current.delete(touchIdx);
            }
            setTouchedFaders(Array.from(touchedFadersRef.current).sort((a, b) => a - b));
            return;
          }
        }

        // Helper for synthetic binding dispatch
        const dispatchSynthetic = (
          targetId: MidiTargetId,
          mode: MidiTriggerMode,
          syntheticParsed: ParsedMidiEvent,
          key: string,
        ) => {
          const isActive =
            mode === 'fader'
              ? syntheticParsed.normalized > 0
              : syntheticParsed.isPressed;
          const wasActive = Boolean(prevActiveMapRef.current[key]);
          prevActiveMapRef.current[key] = isActive;
          applyTargetValue(
            {
              id: key,
              targetId,
              messageType: syntheticParsed.messageType,
              channel: syntheticParsed.channel,
              control: syntheticParsed.control,
              mode,
              invert: false,
              minValue: 0,
              maxValue: 100,
              deviceName,
            },
            syntheticParsed,
            wasActive,
            isActive,
          );
          setRecentTargetHit({targetId, timestamp: now});
        };

        // 2. Motorized Faders 1–8 (Ch 1–8) & Master Fader 9 (Ch 9) via 14-bit Pitch Bend
        if (isPitchBend && parsed.channel >= 1 && parsed.channel <= 9) {
          const targetId: MidiTargetId =
            parsed.channel === 9
              ? 'master_dimmer'
              : XTOUCH_MCU_STRIPS[parsed.channel - 1].faderTargetId;
          dispatchSynthetic(targetId, 'fader', parsed, `mcu-pb-${parsed.channel}`);
          return;
        }

        // 3. Relative V-Pot Encoders (CC 16..23, Ch 1)
        if (isCc && parsed.channel === 1 && parsed.control >= 16 && parsed.control <= 23) {
          const stripIdx = parsed.control - 16;
          const strip = XTOUCH_MCU_STRIPS[stripIdx];
          const deltaTicks = decodeMcuVPotDelta(parsed.value);
          if (deltaTicks !== 0 && liveStateRef.current) {
            const cur = getTargetNormalizedValue(strip.vpotTargetId, liveStateRef.current);
            const nextNorm = Math.max(0, Math.min(1, cur.norm + deltaTicks * 0.025));
            dispatchSynthetic(
              strip.vpotTargetId,
              'fader',
              {
                ...parsed,
                normalized: nextNorm,
                value: Math.round(nextNorm * 127),
              },
              `mcu-vpot-${stripIdx}`,
            );
          }
          return;
        }

        // 4. V-Pot Press (Notes 32..39) -> reset to 100% or 50% / toggle
        if (isNote && parsed.channel === 1 && parsed.control >= 32 && parsed.control <= 39) {
          if (parsed.isPressed) {
            const stripIdx = parsed.control - 32;
            const strip = XTOUCH_MCU_STRIPS[stripIdx];
            const cur = liveStateRef.current
              ? getTargetNormalizedValue(strip.vpotTargetId, liveStateRef.current).norm
              : 0.5;
            const nextNorm = cur > 0.05 ? 0 : 1;
            dispatchSynthetic(
              strip.vpotTargetId,
              'fader',
              {...parsed, normalized: nextNorm, value: nextNorm ? 127 : 0},
              `mcu-vpot-btn-${stripIdx}`,
            );
          }
          return;
        }

        // 5. Channel Strip Buttons (REC 0..7, SOLO 8..15, MUTE 16..23, SELECT 24..31)
        if (isNote && parsed.channel === 1 && parsed.control >= 0 && parsed.control <= 31) {
          const row = Math.floor(parsed.control / 8); // 0=REC, 1=SOLO, 2=MUTE, 3=SELECT
          const col = parsed.control % 8;
          const strip = XTOUCH_MCU_STRIPS[col];
          if (row === 0) {
            const isFlash =
              strip.recTargetId === 'fx_strobe' ||
              strip.recTargetId === 'fx_blinder' ||
              strip.recTargetId === 'fx_smoke';
            dispatchSynthetic(
              strip.recTargetId,
              isFlash ? 'momentary' : 'toggle',
              parsed,
              `mcu-rec-${col}`,
            );
            return;
          }
          if (row === 1) {
            const isFlash =
              strip.soloTargetId === 'fx_strobe' ||
              strip.soloTargetId === 'fx_blinder' ||
              strip.soloTargetId === 'fx_smoke';
            dispatchSynthetic(
              strip.soloTargetId,
              isFlash ? 'momentary' : 'toggle',
              parsed,
              `mcu-solo-${col}`,
            );
            return;
          }
          if (row === 2) {
            dispatchSynthetic(strip.muteTargetId, 'toggle', parsed, `mcu-mute-${col}`);
            return;
          }
          if (row === 3 && strip.selectTargetId) {
            dispatchSynthetic(
              strip.selectTargetId,
              'toggle',
              parsed,
              `mcu-sel-${col}`,
            );
            return;
          }
        }

        // 6. MCU Transport Buttons (Play / Stop / Record / Rewind / FF / Cycle / Marker)
        if (isNote && parsed.channel === 1) {
          switch (parsed.control) {
            case XTOUCH_MCU_TRANSPORT_NOTES.PLAY:
              dispatchSynthetic('fx_move_toggle', 'toggle', parsed, 'mcu-tr-play');
              return;
            case XTOUCH_MCU_TRANSPORT_NOTES.STOP:
              dispatchSynthetic('fx_blackout', 'toggle', parsed, 'mcu-tr-stop');
              return;
            case XTOUCH_MCU_TRANSPORT_NOTES.RECORD:
              dispatchSynthetic('fx_freeze', 'toggle', parsed, 'mcu-tr-rec');
              return;
            case XTOUCH_MCU_TRANSPORT_NOTES.CYCLE:
              dispatchSynthetic('fx_color_toggle', 'toggle', parsed, 'mcu-tr-cycle');
              return;
            case XTOUCH_MCU_TRANSPORT_NOTES.REWIND:
              dispatchSynthetic('fx_tap_bpm', 'trigger', parsed, 'mcu-tr-rew');
              return;
            case XTOUCH_MCU_TRANSPORT_NOTES.FAST_FORWARD:
              dispatchSynthetic('fx_smoke', 'momentary', parsed, 'mcu-tr-ff');
              return;
            case XTOUCH_MCU_TRANSPORT_NOTES.MARKER:
              dispatchSynthetic('fx_blinder', 'momentary', parsed, 'mcu-tr-marker');
              return;
          }
        }
      }

      // Normal mapping execution
      const currentBindings = bindingsRef.current;
      for (let i = 0; i < currentBindings.length; i += 1) {
        const b = currentBindings[i];
        if (b.messageType !== parsed.messageType) continue;
        if (b.channel !== 0 && b.channel !== parsed.channel) continue;
        if (b.messageType !== 'pitchbend' && b.control !== parsed.control) continue;

        const isActive =
          parsed.messageType === 'note'
            ? parsed.isPressed
            : b.invert
              ? parsed.normalized <= 0.5
              : parsed.normalized >= 0.5;
        const wasActive = Boolean(prevActiveMapRef.current[b.id]);
        prevActiveMapRef.current[b.id] = isActive;

        applyTargetValue(b, parsed, wasActive, isActive);
        setRecentTargetHit({targetId: b.targetId, timestamp: now});
      }
    },
    [applyTargetValue],
  );

  const attachAccessListeners = useCallback(
    (access: WebMidiAccessLike) => {
      const list: MidiDeviceInfo[] = [];
      access.inputs.forEach((port) => {
        const state = port.state === 'disconnected' ? 'disconnected' : 'connected';
        list.push({
          id: port.id,
          name: port.name || 'MIDI Input Device',
          manufacturer: port.manufacturer || 'Generic USB MIDI',
          state,
        });
        port.onmidimessage = (evt) => {
          handleIncomingMidi(port, evt.data);
        };
      });
      setDevices(list);

      const outList: MidiOutputDeviceInfo[] = [];
      if (access.outputs) {
        access.outputs.forEach((port) => {
          const state = port.state === 'disconnected' ? 'disconnected' : 'connected';
          outList.push({
            id: port.id,
            name: port.name || 'MIDI Output Device',
            manufacturer: port.manufacturer || 'Generic USB MIDI',
            state,
          });
        });
      }
      setOutputDevices(outList);
      setSysexEnabled(Boolean(access.sysexEnabled));

      // Auto-enable X-Touch mode if a Behringer X-Touch is freshly detected and user never picked a mode
      const hasSavedConfig = (() => {
        try {
          return localStorage.getItem(STORAGE_XTOUCH_CONFIG_KEY) !== null;
        } catch {
          return true;
        }
      })();
      if (!hasSavedConfig) {
        const found = list.find(
          (d) => d.state === 'connected' && detectXTouchDevice(d.name).isXTouch,
        );
        if (found) {
          const info = detectXTouchDevice(found.name);
          setXTouchConfig((prev) => ({
            ...prev,
            mode: info.suggestedMode,
            outputDeviceId: 'auto',
          }));
        }
      }

      // Push initial state snapshot if an output port is ready
      if (liveStateRef.current) {
        feedbackCacheRef.current = createXTouchFeedbackCache();
        window.setTimeout(() => {
          if (liveStateRef.current) {
            pushXTouchFeedback(liveStateRef.current, true);
          }
        }, 120);
      }
    },
    [handleIncomingMidi, pushXTouchFeedback],
  );

  const requestAccessWithSysExFallback = useCallback(async () => {
    const nav = navigator as unknown as {
      requestMIDIAccess?: (opts?: {sysex?: boolean}) => Promise<WebMidiAccessLike>;
    };
    if (typeof nav.requestMIDIAccess !== 'function') {
      throw new Error('UNSUPPORTED');
    }
    try {
      return await nav.requestMIDIAccess({sysex: true});
    } catch {
      return await nav.requestMIDIAccess({sysex: false});
    }
  }, []);

  const scanDevices = useCallback(async () => {
    const nav = navigator as unknown as {
      requestMIDIAccess?: (opts?: {sysex?: boolean}) => Promise<WebMidiAccessLike>;
    };
    if (typeof nav.requestMIDIAccess !== 'function') {
      setAccessStatus('unsupported');
      return;
    }

    try {
      const access = await requestAccessWithSysExFallback();
      accessRef.current = access;
      setAccessStatus('ready');
      attachAccessListeners(access);
      access.onstatechange = () => {
        if (accessRef.current) {
          attachAccessListeners(accessRef.current);
        }
      };
    } catch {
      setAccessStatus('denied');
    }
  }, [attachAccessListeners, requestAccessWithSysExFallback]);

  // Auto-initialize Web MIDI listeners across the entire app on mount if supported
  useEffect(() => {
    const nav = navigator as unknown as {
      requestMIDIAccess?: (opts?: {sysex?: boolean}) => Promise<WebMidiAccessLike>;
    };
    if (typeof nav.requestMIDIAccess !== 'function') {
      setAccessStatus('unsupported');
      return;
    }

    let cancelled = false;
    requestAccessWithSysExFallback()
      .then((access) => {
        if (cancelled) return;
        accessRef.current = access;
        setAccessStatus('ready');
        attachAccessListeners(access);
        access.onstatechange = () => {
          if (accessRef.current) {
            attachAccessListeners(accessRef.current);
          }
        };
      })
      .catch(() => {
        if (!cancelled) {
          setAccessStatus('idle');
        }
      });

    return () => {
      cancelled = true;
      if (accessRef.current) {
        accessRef.current.onstatechange = null;
        accessRef.current.inputs.forEach((port) => {
          port.onmidimessage = null;
        });
      }
    };
  }, [attachAccessListeners, requestAccessWithSysExFallback]);

  const startLearn = useCallback((targetId: MidiTargetId) => {
    setLearningTargetId((prev) => (prev === targetId ? null : targetId));
  }, []);

  const cancelLearn = useCallback(() => {
    setLearningTargetId(null);
  }, []);

  const upsertBindingForTarget = useCallback(
    (
      targetId: MidiTargetId,
      partial: Partial<Omit<MidiBinding, 'id' | 'targetId'>>,
    ) => {
      const def = MIDI_TARGET_BY_ID[targetId];
      setBindings((prev) => {
        const existing = prev.find((b) => b.targetId === targetId);
        if (existing) {
          return prev.map((b) => (b.id === existing.id ? {...b, ...partial} : b));
        }
        const created: MidiBinding = {
          id: `midi-${targetId}-${Date.now()}`,
          targetId,
          messageType: partial.messageType ?? (def.defaultMode === 'fader' ? 'cc' : 'note'),
          channel: partial.channel ?? 0,
          control: partial.control ?? 1,
          mode: partial.mode ?? def.defaultMode,
          invert: partial.invert ?? false,
          minValue: partial.minValue ?? 0,
          maxValue: partial.maxValue ?? 100,
          deviceName: partial.deviceName,
        };
        return [...prev, created];
      });
    },
    [],
  );

  const removeBindingForTarget = useCallback((targetId: MidiTargetId) => {
    setBindings((prev) => prev.filter((b) => b.targetId !== targetId));
  }, []);

  const clearAllBindings = useCallback(() => {
    setBindings([]);
    setLearningTargetId(null);
  }, []);

  const loadStandardTemplate = useCallback(() => {
    setBindings(STANDARD_MIDI_PRESET);
    setLearningTargetId(null);
  }, []);

  const updateXTouchConfig = useCallback(
    (partial: Partial<XTouchConfig>) => {
      setXTouchConfig((prev) => {
        const next = {...prev, ...partial};
        xtouchConfigRef.current = next;
        feedbackCacheRef.current = createXTouchFeedbackCache();
        return next;
      });
      if (liveStateRef.current) {
        window.setTimeout(() => {
          if (liveStateRef.current) {
            pushXTouchFeedback(liveStateRef.current, true);
          }
        }, 40);
      }
    },
    [pushXTouchFeedback],
  );

  const applyXTouchPreset = useCallback(
    (variant: 'mcu' | 'compact_cc' | 'mini_cc') => {
      setLearningTargetId(null);
      if (variant === 'mcu') {
        setBindings(XTOUCH_MCU_FADER_BINDINGS);
        updateXTouchConfig({mode: 'mcu', autoFeedback: true});
      } else if (variant === 'compact_cc') {
        setBindings(XTOUCH_COMPACT_CC_PRESET);
        updateXTouchConfig({mode: 'compact_cc', autoFeedback: true});
      } else {
        setBindings(XTOUCH_MINI_CC_PRESET);
        updateXTouchConfig({mode: 'mini_cc', autoFeedback: true});
      }
    },
    [updateXTouchConfig],
  );

  const testXTouchHardware = useCallback((): boolean => {
    const out = resolveActiveOutputPort();
    const cfg = xtouchConfigRef.current;
    if (!out || cfg.mode === 'off') return false;
    sendXTouchHardwarePing(out, cfg.mode, sysexEnabledRef.current);
    if (testPingRestoreTimerRef.current !== null) {
      window.clearTimeout(testPingRestoreTimerRef.current);
    }
    testPingRestoreTimerRef.current = window.setTimeout(() => {
      testPingRestoreTimerRef.current = null;
      feedbackCacheRef.current = createXTouchFeedbackCache();
      if (liveStateRef.current) {
        pushXTouchFeedback(liveStateRef.current, true);
      }
    }, 1800);
    return true;
  }, [pushXTouchFeedback, resolveActiveOutputPort]);

  const activeXTouchOutput = resolveActiveOutputPort();

  return {
    bindings,
    setBindings,
    devices,
    outputDevices,
    sysexEnabled,
    selectedDeviceId,
    setSelectedDeviceId,
    accessStatus,
    learningTargetId,
    lastMessage,
    recentTargetHit,
    scanDevices,
    startLearn,
    cancelLearn,
    upsertBindingForTarget,
    removeBindingForTarget,
    clearAllBindings,
    loadStandardTemplate,
    // Behringer X-Touch integration
    xtouchConfig,
    updateXTouchConfig,
    applyXTouchPreset,
    pushXTouchFeedback,
    testXTouchHardware,
    touchedFaders,
    activeXTouchOutputName: activeXTouchOutput?.name || null,
  };
}
