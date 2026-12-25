import type {
  MidiBinding,
  MidiTargetId,
  XTouchConfig,
  XTouchLiveState,
  XTouchMode,
} from '../types/dmx';

export interface WebMidiOutputPortLike {
  id: string;
  name?: string;
  manufacturer?: string;
  state?: 'connected' | 'disconnected';
  send: (data: number[] | Uint8Array, timestamp?: number) => void;
}

/**
 * MCU Scribble Strip Backlight Colors for Behringer X-Touch SysEx (0..7)
 */
export const XTOUCH_COLOR = {
  BLACK: 0,
  RED: 1,
  GREEN: 2,
  YELLOW: 3,
  BLUE: 4,
  MAGENTA: 5,
  CYAN: 6,
  WHITE: 7,
} as const;

export type XTouchBacklightColor = (typeof XTOUCH_COLOR)[keyof typeof XTOUCH_COLOR];

export const XTOUCH_COLOR_HEX: Record<number, string> = {
  0: '#1e293b',
  1: '#ef4444',
  2: '#10b981',
  3: '#f59e0b',
  4: '#3b82f6',
  5: '#d946ef',
  6: '#06b6d4',
  7: '#e2e8f0',
};

export interface XTouchStripDefinition {
  index: number; // 0..7
  shortLabel: string; // Max 7 ASCII chars for top LCD row
  faderTargetId: MidiTargetId;
  vpotTargetId: MidiTargetId;
  vpotLabel: string; // Max 7 chars when shown or UI label
  muteTargetId: MidiTargetId;
  muteLabel: string;
  soloTargetId: MidiTargetId;
  soloLabel: string;
  recTargetId: MidiTargetId;
  recLabel: string;
  selectTargetId?: MidiTargetId;
  color: number; // XTOUCH_COLOR
  mode: 'fader' | 'param';
}

/**
 * 8-Channel + Master Motorized Fader Layout for Behringer X-Touch (MCU Mode).
 * Carefully designed for live DMX lighting operation:
 *   Faders 1–4: Group Submasters (Beams, Wash, FX Bars, Smoke)
 *   Faders 5–8: Key FX Parameters (Move Size, Color Fade, Beam Zoom, Strobe Rate)
 *   Master Fader 9: Global Master Dimmer (Pitch Bend Ch 9)
 */
export const XTOUCH_MCU_STRIPS: XTouchStripDefinition[] = [
  {
    index: 0,
    shortLabel: 'BEAMS',
    faderTargetId: 'group_beam',
    vpotTargetId: 'fx_move_speed',
    vpotLabel: 'MV SPD',
    muteTargetId: 'fx_move_toggle',
    muteLabel: 'MOVE',
    soloTargetId: 'fx_strobe',
    soloLabel: 'STROB',
    recTargetId: 'fx_move_toggle',
    recLabel: 'MV ON',
    selectTargetId: 'fx_move_toggle',
    color: XTOUCH_COLOR.CYAN,
    mode: 'fader',
  },
  {
    index: 1,
    shortLabel: 'WASH',
    faderTargetId: 'group_wash',
    vpotTargetId: 'fx_move_size',
    vpotLabel: 'MV SIZ',
    muteTargetId: 'fx_color_toggle',
    muteLabel: 'COLOR',
    soloTargetId: 'fx_blinder',
    soloLabel: 'BLIND',
    recTargetId: 'fx_color_toggle',
    recLabel: 'CL ON',
    selectTargetId: 'fx_color_toggle',
    color: XTOUCH_COLOR.GREEN,
    mode: 'fader',
  },
  {
    index: 2,
    shortLabel: 'FX BAR',
    faderTargetId: 'group_fx',
    vpotTargetId: 'fx_color_speed',
    vpotLabel: 'CL SPD',
    muteTargetId: 'fx_gobo_spin',
    muteLabel: 'GOBO',
    soloTargetId: 'fx_smoke',
    soloLabel: 'SMOKE',
    recTargetId: 'fx_gobo_spin',
    recLabel: 'GOBO',
    selectTargetId: 'fx_gobo_spin',
    color: XTOUCH_COLOR.YELLOW,
    mode: 'fader',
  },
  {
    index: 3,
    shortLabel: 'SMOKE',
    faderTargetId: 'group_smoke',
    vpotTargetId: 'fx_color_fade',
    vpotLabel: 'FADE',
    muteTargetId: 'fx_prism',
    muteLabel: 'PRISM',
    soloTargetId: 'fx_uv_mode',
    soloLabel: 'UV',
    recTargetId: 'fx_smoke',
    recLabel: 'JET',
    selectTargetId: 'fx_prism',
    color: XTOUCH_COLOR.BLUE,
    mode: 'fader',
  },
  {
    index: 4,
    shortLabel: 'MV SIZ',
    faderTargetId: 'fx_move_size',
    vpotTargetId: 'fx_color_shift',
    vpotLabel: 'SHIFT',
    muteTargetId: 'fx_iris_pulse',
    muteLabel: 'IRIS',
    soloTargetId: 'fx_prism',
    soloLabel: 'PRISM',
    recTargetId: 'fx_iris_pulse',
    recLabel: 'IRIS',
    selectTargetId: 'fx_iris_pulse',
    color: XTOUCH_COLOR.CYAN,
    mode: 'param',
  },
  {
    index: 5,
    shortLabel: 'CL FAD',
    faderTargetId: 'fx_color_fade',
    vpotTargetId: 'fx_beam_zoom',
    vpotLabel: 'ZOOM',
    muteTargetId: 'fx_uv_mode',
    muteLabel: 'UV',
    soloTargetId: 'fx_gobo_spin',
    soloLabel: 'GOBO',
    recTargetId: 'fx_uv_mode',
    recLabel: 'UV',
    selectTargetId: 'fx_uv_mode',
    color: XTOUCH_COLOR.MAGENTA,
    mode: 'param',
  },
  {
    index: 6,
    shortLabel: 'ZOOM',
    faderTargetId: 'fx_beam_zoom',
    vpotTargetId: 'fx_strobe_rate',
    vpotLabel: 'ST HZ',
    muteTargetId: 'fx_freeze',
    muteLabel: 'FREEZ',
    soloTargetId: 'fx_freeze',
    soloLabel: 'FREEZ',
    recTargetId: 'fx_freeze',
    recLabel: 'FREEZ',
    selectTargetId: 'fx_freeze',
    color: XTOUCH_COLOR.WHITE,
    mode: 'param',
  },
  {
    index: 7,
    shortLabel: 'STROBE',
    faderTargetId: 'fx_strobe_rate',
    vpotTargetId: 'master_dimmer',
    vpotLabel: 'MASTR',
    muteTargetId: 'fx_blackout',
    muteLabel: 'BLKOT',
    soloTargetId: 'fx_blackout',
    soloLabel: 'BLKOT',
    recTargetId: 'fx_blackout',
    recLabel: 'BLKOT',
    selectTargetId: 'fx_blackout',
    color: XTOUCH_COLOR.RED,
    mode: 'param',
  },
];

/**
 * MCU Transport Note Mapping (Behringer X-Touch standard MCU notes)
 */
export const XTOUCH_MCU_TRANSPORT_NOTES = {
  MARKER: 84, // Blinder (momentary)
  CYCLE: 86, // Color FX On/Off (toggle)
  REWIND: 91, // Tap BPM (trigger)
  FAST_FORWARD: 92, // Smoke Jet (momentary)
  STOP: 93, // Blackout (toggle)
  PLAY: 94, // Move FX On/Off (toggle)
  RECORD: 95, // Freeze (toggle)
} as const;

export const XTOUCH_DEFAULT_CONFIG: XTouchConfig = {
  mode: 'off',
  autoFeedback: true,
  scribbleStrips: true,
  backlightColors: true,
  touchGuard: true,
  bpmDisplay: true,
  outputDeviceId: 'auto',
};

/**
 * Detect whether a USB MIDI port name belongs to a Behringer X-Touch controller.
 */
export function detectXTouchDevice(portName?: string | null): {
  isXTouch: boolean;
  suggestedMode: XTouchMode;
  familyLabel: string;
} {
  const name = (portName || '').toLowerCase();
  if (!name) {
    return {isXTouch: false, suggestedMode: 'off', familyLabel: ''};
  }
  if (name.includes('x-touch mini') || name.includes('xtouch mini')) {
    return {isXTouch: true, suggestedMode: 'mini_cc', familyLabel: 'X-Touch Mini'};
  }
  if (name.includes('x-touch compact') || name.includes('xtouch compact')) {
    return {isXTouch: true, suggestedMode: 'mcu', familyLabel: 'X-Touch Compact'};
  }
  if (name.includes('x-touch one') || name.includes('xtouch one')) {
    return {isXTouch: true, suggestedMode: 'mcu', familyLabel: 'X-Touch One'};
  }
  if (name.includes('x-touch') || name.includes('xtouch') || name.includes('x touch')) {
    return {isXTouch: true, suggestedMode: 'mcu', familyLabel: 'Behringer X-Touch'};
  }
  if (name.includes('mackie control') || name.includes('mcu pro')) {
    return {isXTouch: true, suggestedMode: 'mcu', familyLabel: 'MCU Control Surface'};
  }
  return {isXTouch: false, suggestedMode: 'off', familyLabel: ''};
}

/**
 * Standard MIDI CC preset for Behringer X-Touch Compact (Standard Mode, Ch 1).
 */
export const XTOUCH_COMPACT_CC_PRESET: MidiBinding[] = [
  {id: 'xtc-beam', targetId: 'group_beam', messageType: 'cc', channel: 1, control: 1, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-wash', targetId: 'group_wash', messageType: 'cc', channel: 1, control: 2, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-fx', targetId: 'group_fx', messageType: 'cc', channel: 1, control: 3, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-smoke-grp', targetId: 'group_smoke', messageType: 'cc', channel: 1, control: 4, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-mv-size', targetId: 'fx_move_size', messageType: 'cc', channel: 1, control: 5, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-cl-fade', targetId: 'fx_color_fade', messageType: 'cc', channel: 1, control: 6, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-zoom', targetId: 'fx_beam_zoom', messageType: 'cc', channel: 1, control: 7, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-strobe-rate', targetId: 'fx_strobe_rate', messageType: 'cc', channel: 1, control: 8, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-master', targetId: 'master_dimmer', messageType: 'cc', channel: 1, control: 9, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  // Rotary encoders CC 10–14
  {id: 'xtc-enc-mv-spd', targetId: 'fx_move_speed', messageType: 'cc', channel: 1, control: 10, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-enc-cl-spd', targetId: 'fx_color_speed', messageType: 'cc', channel: 1, control: 11, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-enc-cl-shf', targetId: 'fx_color_shift', messageType: 'cc', channel: 1, control: 12, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  // Buttons Note 0–11
  {id: 'xtc-btn-move', targetId: 'fx_move_toggle', messageType: 'note', channel: 1, control: 0, mode: 'toggle', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-btn-color', targetId: 'fx_color_toggle', messageType: 'note', channel: 1, control: 1, mode: 'toggle', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-btn-gobo', targetId: 'fx_gobo_spin', messageType: 'note', channel: 1, control: 2, mode: 'toggle', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-btn-prism', targetId: 'fx_prism', messageType: 'note', channel: 1, control: 3, mode: 'toggle', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-btn-iris', targetId: 'fx_iris_pulse', messageType: 'note', channel: 1, control: 4, mode: 'toggle', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-btn-uv', targetId: 'fx_uv_mode', messageType: 'note', channel: 1, control: 5, mode: 'toggle', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-btn-strobe', targetId: 'fx_strobe', messageType: 'note', channel: 1, control: 16, mode: 'momentary', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-btn-blinder', targetId: 'fx_blinder', messageType: 'note', channel: 1, control: 17, mode: 'momentary', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-btn-smoke', targetId: 'fx_smoke', messageType: 'note', channel: 1, control: 18, mode: 'momentary', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-btn-freeze', targetId: 'fx_freeze', messageType: 'note', channel: 1, control: 19, mode: 'toggle', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-btn-blackout', targetId: 'fx_blackout', messageType: 'note', channel: 1, control: 20, mode: 'toggle', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtc-btn-tap', targetId: 'fx_tap_bpm', messageType: 'note', channel: 1, control: 21, mode: 'trigger', invert: false, minValue: 0, maxValue: 100},
];

/**
 * Standard MIDI CC preset for Behringer X-Touch Mini (Standard Mode Layer A, Ch 11).
 */
export const XTOUCH_MINI_CC_PRESET: MidiBinding[] = [
  {id: 'xtm-master', targetId: 'master_dimmer', messageType: 'cc', channel: 11, control: 9, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtm-beam', targetId: 'group_beam', messageType: 'cc', channel: 11, control: 1, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtm-wash', targetId: 'group_wash', messageType: 'cc', channel: 11, control: 2, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtm-fx', targetId: 'group_fx', messageType: 'cc', channel: 11, control: 3, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtm-smoke', targetId: 'group_smoke', messageType: 'cc', channel: 11, control: 4, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtm-mv-spd', targetId: 'fx_move_speed', messageType: 'cc', channel: 11, control: 5, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtm-cl-spd', targetId: 'fx_color_speed', messageType: 'cc', channel: 11, control: 6, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtm-zoom', targetId: 'fx_beam_zoom', messageType: 'cc', channel: 11, control: 7, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtm-st-rate', targetId: 'fx_strobe_rate', messageType: 'cc', channel: 11, control: 8, mode: 'fader', invert: false, minValue: 0, maxValue: 100},
  // Top row buttons (Notes 8–15)
  {id: 'xtm-move', targetId: 'fx_move_toggle', messageType: 'note', channel: 11, control: 8, mode: 'toggle', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtm-color', targetId: 'fx_color_toggle', messageType: 'note', channel: 11, control: 9, mode: 'toggle', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtm-gobo', targetId: 'fx_gobo_spin', messageType: 'note', channel: 11, control: 10, mode: 'toggle', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtm-prism', targetId: 'fx_prism', messageType: 'note', channel: 11, control: 11, mode: 'toggle', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtm-iris', targetId: 'fx_iris_pulse', messageType: 'note', channel: 11, control: 12, mode: 'toggle', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtm-uv', targetId: 'fx_uv_mode', messageType: 'note', channel: 11, control: 13, mode: 'toggle', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtm-freeze', targetId: 'fx_freeze', messageType: 'note', channel: 11, control: 14, mode: 'toggle', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtm-blackout', targetId: 'fx_blackout', messageType: 'note', channel: 11, control: 15, mode: 'toggle', invert: false, minValue: 0, maxValue: 100},
  // Bottom row buttons (Notes 16–23)
  {id: 'xtm-strobe', targetId: 'fx_strobe', messageType: 'note', channel: 11, control: 16, mode: 'momentary', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtm-blinder', targetId: 'fx_blinder', messageType: 'note', channel: 11, control: 17, mode: 'momentary', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtm-smoke-btn', targetId: 'fx_smoke', messageType: 'note', channel: 11, control: 18, mode: 'momentary', invert: false, minValue: 0, maxValue: 100},
  {id: 'xtm-tap', targetId: 'fx_tap_bpm', messageType: 'note', channel: 11, control: 19, mode: 'trigger', invert: false, minValue: 0, maxValue: 100},
];

/**
 * MCU Pitch Bend bindings table (useful to show/export in UI too)
 */
export const XTOUCH_MCU_FADER_BINDINGS: MidiBinding[] = [
  ...XTOUCH_MCU_STRIPS.map((s) => ({
    id: `mcu-fader-${s.index + 1}`,
    targetId: s.faderTargetId,
    messageType: 'pitchbend' as const,
    channel: s.index + 1,
    control: 0,
    mode: 'fader' as const,
    invert: false,
    minValue: 0,
    maxValue: 100,
    deviceName: 'X-Touch (MCU)',
  })),
  {
    id: 'mcu-fader-master',
    targetId: 'master_dimmer',
    messageType: 'pitchbend',
    channel: 9,
    control: 0,
    mode: 'fader',
    invert: false,
    minValue: 0,
    maxValue: 100,
    deviceName: 'X-Touch (MCU)',
  },
];

/**
 * Helper to read normalized 0..1 value for any console target from live state.
 */
export function getTargetNormalizedValue(
  targetId: MidiTargetId,
  state: XTouchLiveState,
): {norm: number; pct: number; active: boolean; readout: string} {
  switch (targetId) {
    case 'master_dimmer': {
      const pct = Math.max(0, Math.min(100, Math.round(state.masterDimmer)));
      return {norm: pct / 100, pct, active: pct > 0, readout: `${pct}%`};
    }
    case 'group_beam': {
      const pct = Math.max(0, Math.min(100, Math.round(state.groupDimmers.beam)));
      return {norm: pct / 100, pct, active: pct > 0, readout: `${pct}%`};
    }
    case 'group_wash': {
      const pct = Math.max(0, Math.min(100, Math.round(state.groupDimmers.wash)));
      return {norm: pct / 100, pct, active: pct > 0, readout: `${pct}%`};
    }
    case 'group_fx': {
      const pct = Math.max(0, Math.min(100, Math.round(state.groupDimmers.fx)));
      return {norm: pct / 100, pct, active: pct > 0, readout: `${pct}%`};
    }
    case 'group_smoke': {
      const pct = Math.max(0, Math.min(100, Math.round(state.groupDimmers.smoke)));
      return {norm: pct / 100, pct, active: pct > 0, readout: `${pct}%`};
    }
    case 'fx_move_speed': {
      const pct = Math.max(0, Math.min(100, Math.round(state.moveFx.speed)));
      return {norm: pct / 100, pct, active: state.moveFx.enabled, readout: `${pct}%`};
    }
    case 'fx_move_size': {
      const pct = Math.max(0, Math.min(100, Math.round(state.moveFx.size)));
      return {norm: pct / 100, pct, active: state.moveFx.enabled, readout: `${pct}%`};
    }
    case 'fx_color_speed': {
      const pct = Math.max(0, Math.min(100, Math.round(state.colorFx.speed)));
      return {norm: pct / 100, pct, active: state.colorFx.enabled, readout: `${pct}%`};
    }
    case 'fx_color_fade': {
      const pct = Math.max(0, Math.min(100, Math.round(state.colorFx.fade)));
      return {norm: pct / 100, pct, active: state.colorFx.enabled, readout: `${pct}%`};
    }
    case 'fx_color_shift': {
      const pct = Math.max(0, Math.min(100, Math.round(state.colorFx.shift)));
      return {norm: pct / 100, pct, active: state.colorFx.enabled, readout: `${pct}%`};
    }
    case 'fx_beam_zoom': {
      const pct = Math.max(0, Math.min(100, Math.round(state.beamFx.beamSpread)));
      return {norm: pct / 100, pct, active: pct > 0, readout: `${pct}%`};
    }
    case 'fx_strobe_rate': {
      const hz = Math.max(2, Math.min(24, Math.round(state.flashFx.strobeRate)));
      const norm = (hz - 2) / 22;
      return {norm, pct: Math.round(norm * 100), active: state.flashFx.strobe, readout: `${hz}Hz`};
    }
    case 'fx_strobe':
      return {norm: state.flashFx.strobe ? 1 : 0, pct: state.flashFx.strobe ? 100 : 0, active: state.flashFx.strobe, readout: state.flashFx.strobe ? 'ON' : 'OFF'};
    case 'fx_blinder':
      return {norm: state.flashFx.blinder ? 1 : 0, pct: state.flashFx.blinder ? 100 : 0, active: state.flashFx.blinder, readout: state.flashFx.blinder ? 'ON' : 'OFF'};
    case 'fx_smoke':
      return {norm: state.flashFx.smoke ? 1 : 0, pct: state.flashFx.smoke ? 100 : 0, active: state.flashFx.smoke, readout: state.flashFx.smoke ? 'ON' : 'OFF'};
    case 'fx_blackout':
      return {norm: state.flashFx.blackout ? 1 : 0, pct: state.flashFx.blackout ? 100 : 0, active: state.flashFx.blackout, readout: state.flashFx.blackout ? 'BLK' : 'LIVE'};
    case 'fx_freeze':
      return {norm: state.flashFx.freeze ? 1 : 0, pct: state.flashFx.freeze ? 100 : 0, active: state.flashFx.freeze, readout: state.flashFx.freeze ? 'HOLD' : 'LIVE'};
    case 'fx_move_toggle':
      return {norm: state.moveFx.enabled ? 1 : 0, pct: state.moveFx.enabled ? 100 : 0, active: state.moveFx.enabled, readout: state.moveFx.enabled ? 'ON' : 'OFF'};
    case 'fx_color_toggle':
      return {norm: state.colorFx.enabled ? 1 : 0, pct: state.colorFx.enabled ? 100 : 0, active: state.colorFx.enabled, readout: state.colorFx.enabled ? 'ON' : 'OFF'};
    case 'fx_gobo_spin':
      return {norm: state.beamFx.goboSpin ? 1 : 0, pct: state.beamFx.goboSpin ? 100 : 0, active: state.beamFx.goboSpin, readout: state.beamFx.goboSpin ? 'ON' : 'OFF'};
    case 'fx_prism':
      return {norm: state.beamFx.prism ? 1 : 0, pct: state.beamFx.prism ? 100 : 0, active: state.beamFx.prism, readout: state.beamFx.prism ? 'ON' : 'OFF'};
    case 'fx_iris_pulse':
      return {norm: state.beamFx.irisPulse ? 1 : 0, pct: state.beamFx.irisPulse ? 100 : 0, active: state.beamFx.irisPulse, readout: state.beamFx.irisPulse ? 'ON' : 'OFF'};
    case 'fx_uv_mode':
      return {norm: state.beamFx.uvMode ? 1 : 0, pct: state.beamFx.uvMode ? 100 : 0, active: state.beamFx.uvMode, readout: state.beamFx.uvMode ? 'ON' : 'OFF'};
    case 'fx_tap_bpm':
      return {norm: 0, pct: 0, active: false, readout: `${Math.round(state.bpm)}`};
  }
}

/**
 * Check whether an MCU Note number is a Motorized Fader Touch sensor (104..112).
 * Returns fader index 0..8 (8 = Master) or -1.
 */
export function getMcuFaderTouchIndex(note: number): number {
  if (note >= 104 && note <= 112) {
    return note - 104;
  }
  return -1;
}

/**
 * Decode MCU relative V-Pot rotation (CC 16..23):
 *   1..63  = clockwise ticks (positive)
 *   65..127 = counter-clockwise ticks (negative, sign bit 0x40)
 */
export function decodeMcuVPotDelta(ccValue: number): number {
  if (ccValue === 0 || ccValue === 64) return 0;
  if (ccValue < 64) {
    return Math.min(8, ccValue);
  }
  return -Math.min(8, ccValue - 64);
}

/**
 * Format 7-character centered/padded ASCII string for X-Touch LCD scribble strips.
 */
export function padLcd7(text: string): string {
  const clean = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .slice(0, 7);
  return clean.padEnd(7, ' ');
}

/**
 * Build MCU Pitch Bend message (14-bit motorized fader position).
 * channel1Based: 1..9 (9 = Master fader)
 */
export function buildMcuPitchBend(channel1Based: number, norm0to1: number): number[] {
  const ch = Math.max(1, Math.min(16, Math.floor(channel1Based))) - 1;
  const raw14 = Math.max(0, Math.min(16383, Math.round(norm0to1 * 16383)));
  const lsb = raw14 & 0x7f;
  const msb = (raw14 >> 7) & 0x7f;
  return [0xe0 | ch, lsb, msb];
}

/**
 * Build MCU Button LED Note On message (Ch 1, velocity 127 = lit, 0 = off).
 */
export function buildMcuLedMessage(note: number, active: boolean): number[] {
  return [0x90, note & 0x7f, active ? 127 : 0];
}

/**
 * Build MCU V-Pot LED Ring CC message (CC 48..55, Ch 1).
 * Mode 0x20 = fill/bar from left (1..11 LEDs), 0x00 = single dot.
 */
export function buildMcuVPotRingMessage(
  stripIndex: number,
  norm0to1: number,
  active: boolean,
): number[] {
  const cc = 48 + Math.max(0, Math.min(7, stripIndex));
  const leds = Math.max(0, Math.min(11, Math.round(norm0to1 * 11)));
  if (leds === 0) {
    return [0xb0, cc, 0];
  }
  const modeBits = active ? 0x20 : 0x00; // fill bar when active, dot when idle
  return [0xb0, cc, modeBits | leds];
}

/**
 * Build MCU SysEx message for LCD Scribble Strip text row.
 * row: 0 = top row (offset 0x00), 1 = bottom row (offset 0x38 / 56).
 */
export function buildMcuScribbleStripRowSysEx(
  row: 0 | 1,
  labels8: string[],
): number[] {
  const offset = row === 0 ? 0x00 : 0x38;
  const bytes: number[] = [0xf0, 0x00, 0x00, 0x66, 0x14, 0x12, offset];
  for (let i = 0; i < 8; i += 1) {
    const padded = padLcd7(labels8[i] ?? '');
    for (let c = 0; c < 7; c += 1) {
      bytes.push(padded.charCodeAt(c) & 0x7f);
    }
  }
  bytes.push(0xf7);
  return bytes;
}

/**
 * Build Behringer X-Touch SysEx message to set LCD backlight colors (8 strips).
 * Each byte 0..7 corresponds to XTOUCH_COLOR constants.
 */
export function buildXTouchBacklightColorSysEx(colors8: number[]): number[] {
  const bytes: number[] = [0xf0, 0x00, 0x00, 0x66, 0x14, 0x72];
  for (let i = 0; i < 8; i += 1) {
    bytes.push(Math.max(0, Math.min(7, Math.floor(colors8[i] ?? 0))));
  }
  bytes.push(0xf7);
  return bytes;
}

/**
 * Build MCU 7-segment Timecode LED messages showing live BPM (e.g. "bP 128").
 * MCU CC 64..73 map right-to-left (64 = rightmost digit).
 */
export function buildMcuBpmTimecodeMessages(bpm: number): number[][] {
  const rounded = Math.max(20, Math.min(300, Math.round(bpm)));
  const str = String(rounded).padStart(3, ' ');
  // Display from right-to-left on frames/seconds digits: "  bPM  128"
  const chars = [
    str[2], // CC 64
    str[1], // CC 65
    str[0], // CC 66
    ' ',    // CC 67
    ' ',    // CC 68
    'M',    // CC 69
    'P',    // CC 70
    'B',    // CC 71
    ' ',    // CC 72
    ' ',    // CC 73
  ];
  return chars.map((ch, idx) => [0xb0, 64 + idx, ch.charCodeAt(0) & 0x3f]);
}

export interface XTouchFeedbackCache {
  faders: Record<number, number>; // ch 1..9 -> raw14
  vpots: Record<number, number>; // idx 0..7 -> val
  leds: Record<number, number>; // note -> vel
  topRowKey: string;
  bottomRowKey: string;
  colorsKey: string;
  bpmRounded: number;
}

export function createXTouchFeedbackCache(): XTouchFeedbackCache {
  return {
    faders: {},
    vpots: {},
    leds: {},
    topRowKey: '',
    bottomRowKey: '',
    colorsKey: '',
    bpmRounded: -1,
  };
}

/**
 * Send diffed outbound feedback messages to a connected Behringer X-Touch output port.
 * Automatically respects fader touch guard so motors never fight the operator's fingers.
 */
export function syncXTouchMcuFeedback(
  output: WebMidiOutputPortLike,
  state: XTouchLiveState,
  config: XTouchConfig,
  sysexAvailable: boolean,
  touchedFaders: Set<number>,
  cache: XTouchFeedbackCache,
  forceFull = false,
): void {
  if (!config.autoFeedback || config.mode !== 'mcu') return;

  const safeSend = (msg: number[]) => {
    try {
      output.send(msg);
    } catch {
      // Ignore transient disconnect errors
    }
  };

  // 1. Motorized Faders 1–8 + Master Fader 9
  const sendFaderIfChanged = (ch1Based: number, idx0Based: number, norm: number) => {
    if (config.touchGuard && touchedFaders.has(idx0Based)) return;
    const raw14 = Math.max(0, Math.min(16383, Math.round(norm * 16383)));
    const prev = cache.faders[ch1Based];
    if (forceFull || prev === undefined || Math.abs(prev - raw14) >= 24) {
      cache.faders[ch1Based] = raw14;
      safeSend(buildMcuPitchBend(ch1Based, norm));
    }
  };

  for (let i = 0; i < 8; i += 1) {
    const strip = XTOUCH_MCU_STRIPS[i];
    const info = getTargetNormalizedValue(strip.faderTargetId, state);
    sendFaderIfChanged(i + 1, i, info.norm);
  }
  const masterInfo = getTargetNormalizedValue('master_dimmer', state);
  sendFaderIfChanged(9, 8, masterInfo.norm);

  // 2. V-Pot Encoder LED Rings (CC 48–55)
  for (let i = 0; i < 8; i += 1) {
    const strip = XTOUCH_MCU_STRIPS[i];
    const vInfo = getTargetNormalizedValue(strip.vpotTargetId, state);
    const msg = buildMcuVPotRingMessage(i, vInfo.norm, vInfo.active);
    if (forceFull || cache.vpots[i] !== msg[2]) {
      cache.vpots[i] = msg[2];
      safeSend(msg);
    }
  }

  // 3. Button LEDs (REC / SOLO / MUTE / SELECT + Transport)
  const setLed = (note: number, active: boolean) => {
    const vel = active ? 127 : 0;
    if (forceFull || cache.leds[note] !== vel) {
      cache.leds[note] = vel;
      safeSend(buildMcuLedMessage(note, active));
    }
  };

  for (let i = 0; i < 8; i += 1) {
    const strip = XTOUCH_MCU_STRIPS[i];
    setLed(i, getTargetNormalizedValue(strip.recTargetId, state).active); // REC 0..7
    setLed(8 + i, getTargetNormalizedValue(strip.soloTargetId, state).active); // SOLO 8..15
    setLed(16 + i, getTargetNormalizedValue(strip.muteTargetId, state).active); // MUTE 16..23
    if (strip.selectTargetId) {
      setLed(24 + i, getTargetNormalizedValue(strip.selectTargetId, state).active); // SELECT 24..31
    }
  }

  setLed(XTOUCH_MCU_TRANSPORT_NOTES.MARKER, state.flashFx.blinder);
  setLed(XTOUCH_MCU_TRANSPORT_NOTES.CYCLE, state.colorFx.enabled);
  setLed(XTOUCH_MCU_TRANSPORT_NOTES.FAST_FORWARD, state.flashFx.smoke);
  setLed(XTOUCH_MCU_TRANSPORT_NOTES.STOP, state.flashFx.blackout);
  setLed(XTOUCH_MCU_TRANSPORT_NOTES.PLAY, state.moveFx.enabled);
  setLed(XTOUCH_MCU_TRANSPORT_NOTES.RECORD, state.flashFx.freeze);

  // 4. 7-Segment Timecode BPM Display
  if (config.bpmDisplay) {
    const bpmR = Math.round(state.bpm);
    if (forceFull || cache.bpmRounded !== bpmR) {
      cache.bpmRounded = bpmR;
      for (const msg of buildMcuBpmTimecodeMessages(bpmR)) {
        safeSend(msg);
      }
    }
  }

  // 5. SysEx LCD Scribble Strips & Backlight Colors
  if (sysexAvailable && config.scribbleStrips) {
    const topLabels = XTOUCH_MCU_STRIPS.map((s) => s.shortLabel);
    const topKey = topLabels.join('|');
    if (forceFull || cache.topRowKey !== topKey) {
      cache.topRowKey = topKey;
      safeSend(buildMcuScribbleStripRowSysEx(0, topLabels));
    }

    const bottomLabels = XTOUCH_MCU_STRIPS.map((s) => {
      const info = getTargetNormalizedValue(s.faderTargetId, state);
      return info.readout;
    });
    const bottomKey = bottomLabels.join('|');
    if (forceFull || cache.bottomRowKey !== bottomKey) {
      cache.bottomRowKey = bottomKey;
      safeSend(buildMcuScribbleStripRowSysEx(1, bottomLabels));
    }
  }

  if (sysexAvailable && config.backlightColors) {
    const colors = XTOUCH_MCU_STRIPS.map((s) =>
      state.flashFx.blackout ? XTOUCH_COLOR.RED : s.color,
    );
    const colorsKey = colors.join(',');
    if (forceFull || cache.colorsKey !== colorsKey) {
      cache.colorsKey = colorsKey;
      safeSend(buildXTouchBacklightColorSysEx(colors));
    }
  }
}

/**
 * Send bidirectional CC feedback for X-Touch Compact (Standard CC Mode).
 */
export function syncXTouchCompactCcFeedback(
  output: WebMidiOutputPortLike,
  bindings: MidiBinding[],
  state: XTouchLiveState,
  cache: XTouchFeedbackCache,
  forceFull = false,
): void {
  const safeSend = (msg: number[]) => {
    try {
      output.send(msg);
    } catch {
      // Ignore transient disconnect errors
    }
  };

  for (const b of bindings) {
    const ch = b.channel > 0 ? b.channel - 1 : 0;
    const info = getTargetNormalizedValue(b.targetId, state);
    if (b.messageType === 'cc') {
      const norm = b.invert ? 1 - info.norm : info.norm;
      const val = Math.max(0, Math.min(127, Math.round(norm * 127)));
      const key = 1000 + ch * 128 + b.control;
      if (forceFull || cache.vpots[key] !== val) {
        cache.vpots[key] = val;
        safeSend([0xb0 | ch, b.control & 0x7f, val]);
      }
    } else if (b.messageType === 'note') {
      const vel = info.active ? 127 : 0;
      const key = 5000 + ch * 128 + b.control;
      if (forceFull || cache.leds[key] !== vel) {
        cache.leds[key] = vel;
        safeSend([0x90 | ch, b.control & 0x7f, vel]);
      }
    }
  }
}

/**
 * Send a brief visual greeting + LED pulse test to verify X-Touch USB bidirectional communication.
 */
export function sendXTouchHardwarePing(
  output: WebMidiOutputPortLike,
  mode: XTouchMode,
  sysexAvailable: boolean,
): void {
  const safeSend = (msg: number[]) => {
    try {
      output.send(msg);
    } catch {
      // Ignore errors
    }
  };

  if (mode === 'mcu' && sysexAvailable) {
    safeSend(
      buildMcuScribbleStripRowSysEx(0, [
        'LIGHT',
        'VIANA',
        'DMX',
        'READY',
        'BEHRING',
        'X-TOUCH',
        'MCU',
        'LIVE',
      ]),
    );
    safeSend(
      buildMcuScribbleStripRowSysEx(1, [
        'OK!',
        'SYNC',
        '512CH',
        'USB',
        'FADER',
        'MOTOR',
        'MIDI',
        'ON',
      ]),
    );
    safeSend(
      buildXTouchBacklightColorSysEx([
        XTOUCH_COLOR.CYAN,
        XTOUCH_COLOR.CYAN,
        XTOUCH_COLOR.GREEN,
        XTOUCH_COLOR.GREEN,
        XTOUCH_COLOR.YELLOW,
        XTOUCH_COLOR.MAGENTA,
        XTOUCH_COLOR.WHITE,
        XTOUCH_COLOR.RED,
      ]),
    );
  }

  // Pulse channel SELECT LEDs / top row briefly
  if (mode === 'mcu') {
    for (let i = 0; i < 8; i += 1) {
      window.setTimeout(() => safeSend(buildMcuLedMessage(24 + i, true)), i * 45);
      window.setTimeout(() => safeSend(buildMcuLedMessage(24 + i, false)), 420 + i * 45);
    }
  } else if (mode === 'compact_cc') {
    for (let i = 0; i < 6; i += 1) {
      window.setTimeout(() => safeSend([0x90, i, 127]), i * 45);
      window.setTimeout(() => safeSend([0x90, i, 0]), 420 + i * 45);
    }
  } else if (mode === 'mini_cc') {
    for (let i = 0; i < 8; i += 1) {
      window.setTimeout(() => safeSend([0x9a, 8 + i, 127]), i * 45);
      window.setTimeout(() => safeSend([0x9a, 8 + i, 0]), 420 + i * 45);
    }
  }
}
