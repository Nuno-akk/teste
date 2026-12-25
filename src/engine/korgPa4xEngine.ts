export type KorgPa4xStatus = 'off' | 'waiting' | 'playing' | 'ended_white';

export interface KorgPa4xConfig {
  enabled: boolean;
  inputDeviceId: string; // 'auto' | 'all' | port.id
  autoBpmFromClock: boolean;
  sensitivity: number; // 0.2 .. 1.0
  whiteOnEnd: boolean;
  whiteEndLevel: number; // 20 .. 100 (%)
  idleEndTimeoutMs: number; // 1500 .. 6000
  drumFlashAccents: boolean;
  autoColorChanges: boolean;
  calmMoveOnEnd: boolean;
}

export const KORG_DEFAULT_CONFIG: KorgPa4xConfig = {
  enabled: false,
  inputDeviceId: 'auto',
  autoBpmFromClock: true,
  sensitivity: 0.78,
  whiteOnEnd: true,
  whiteEndLevel: 100,
  idleEndTimeoutMs: 2500,
  drumFlashAccents: true,
  autoColorChanges: true,
  calmMoveOnEnd: true,
};

export interface KorgPa4xTelemetry {
  status: KorgPa4xStatus;
  detectedBpm: number | null;
  activeNotesCount: number;
  kickPulse: number; // 0..1
  snarePulse: number; // 0..1
  crashPulse: number; // 0..1
  energy: number; // 0..1
  lastMidiNoteAgoMs: number | null;
  simulating: boolean;
}

export interface KorgPa4xSampleFrame extends KorgPa4xTelemetry {
  isBeat: boolean;
  spectrum: number[]; // 24 bars (0..1)
  startedSong: boolean;
  endedSong: boolean;
  shouldChangeColor: boolean;
  suggestedPalette: string[];
  snareStrobeBurst: boolean;
  crashBlinderBurst: boolean;
}

export const KORG_SHOW_PALETTES: string[][] = [
  ['#00B4FF', '#0055FF', '#00E5FF', '#7C3AED'], // Electric Cyan / Blue
  ['#FF1A75', '#FF6B00', '#FFD600', '#FF1A1A'], // Warm Festival Sunset
  ['#10B981', '#00E5FF', '#3B82F6', '#8B5CF6'], // Aurora Stage
  ['#A855F7', '#EC4899', '#38BDF8', '#6366F1'], // Neon Synthwave
  ['#FF3D00', '#FF9100', '#FFE600', '#FFFFFF'], // High Energy Gold/Red
  ['#00E676', '#00B0FF', '#D500F9', '#FFEA00'], // Live Club Party
];

export const KORG_WHITE_PALETTE = ['#FFFFFF', '#FFFFFF', '#FFFFFF', '#FFFFFF'];

/**
 * Detect whether a USB MIDI port name belongs to a Korg Pa-series arranger keyboard.
 */
export function detectKorgPaDevice(portName?: string | null): {
  isKorg: boolean;
  familyLabel: string;
} {
  const n = (portName || '').toLowerCase();
  if (!n) return {isKorg: false, familyLabel: ''};
  if (n.includes('pa4x') || n.includes('pa-4x')) {
    return {isKorg: true, familyLabel: 'Korg Pa4X'};
  }
  if (n.includes('pa5x') || n.includes('pa-5x')) {
    return {isKorg: true, familyLabel: 'Korg Pa5X'};
  }
  if (n.includes('pa3x') || n.includes('pa-3x')) {
    return {isKorg: true, familyLabel: 'Korg Pa3X'};
  }
  if (n.includes('pa1000') || n.includes('pa700') || n.includes('pa900') || n.includes('pa600')) {
    return {isKorg: true, familyLabel: 'Korg Pa Series'};
  }
  if (n.includes('korg')) {
    return {isKorg: true, familyLabel: 'Korg MIDI'};
  }
  return {isKorg: false, familyLabel: ''};
}

// GM Drum notes commonly output on MIDI Channel 10 by Korg Pa4X midifiles
const KICK_NOTES = new Set([35, 36]);
const SNARE_NOTES = new Set([37, 38, 39, 40]);
const HAT_NOTES = new Set([42, 44, 46, 51, 53]);
const CRASH_NOTES = new Set([49, 52, 55, 57]);
const TOM_NOTES = new Set([41, 43, 45, 47, 48, 50]);

/**
 * Real-time Korg Pa4X MIDI Auto-Light engine:
 *  - Tracks MIDI Clock (0xF8, 24 PPQN) for exact BPM locking
 *  - Tracks MIDI Start (0xFA) / Continue (0xFB) / Stop (0xFC)
 *  - Ignores Active Sensing (0xFE)
 *  - Converts Channel 10 Drums (Kick/Snare/Hi-Hat/Crash) & melodic channels into live spectrum + beat pulses
 *  - Auto-detects end of midifile (Stop message or idle timeout) and triggers white lights transition
 */
export class KorgPa4xEngine {
  private status: KorgPa4xStatus = 'waiting';
  private activeNotes = new Set<string>();
  private spectrum = Array.from({length: 24}, () => 0);

  // Beat & drum impulses
  private kickPulse = 0;
  private snarePulse = 0;
  private crashPulse = 0;
  private energy = 0;
  private pendingBeat = false;
  private pendingColorChange = false;
  private snareBurstUntilMs = 0;
  private crashBurstUntilMs = 0;

  // MIDI Clock BPM tracking (24 ticks = 1 quarter note)
  private clockTickTimestamps: number[] = [];
  private detectedBpm: number | null = null;
  private lastClockMs = 0;

  // Activity & transition flags
  private lastNoteActivityMs = 0;
  private lastAnySongActivityMs = 0;
  private pendingSongStart = false;
  private pendingSongEnd = false;
  private lastColorChangeMs = 0;
  private paletteIndex = 0;
  private kickCount = 0;

  // Optional built-in demo simulator for testing without plugging in the Pa4X
  private simActive = false;
  private simStep = 0;
  private simLastStepMs = 0;

  reset(enabled: boolean): void {
    this.status = enabled ? 'waiting' : 'off';
    this.activeNotes.clear();
    this.spectrum.fill(0);
    this.kickPulse = 0;
    this.snarePulse = 0;
    this.crashPulse = 0;
    this.energy = 0;
    this.pendingBeat = false;
    this.pendingColorChange = false;
    this.pendingSongStart = false;
    this.pendingSongEnd = false;
    this.clockTickTimestamps = [];
    this.detectedBpm = null;
    this.lastClockMs = 0;
    this.lastNoteActivityMs = 0;
    this.lastAnySongActivityMs = 0;
    this.snareBurstUntilMs = 0;
    this.crashBurstUntilMs = 0;
    this.simActive = false;
    this.simStep = 0;
  }

  private markPlaying(nowMs: number): void {
    this.lastAnySongActivityMs = nowMs;
    if (this.status !== 'playing') {
      this.status = 'playing';
      this.pendingSongStart = true;
      this.pendingSongEnd = false;
      this.kickCount = 0;
      this.paletteIndex = (this.paletteIndex + 1) % KORG_SHOW_PALETTES.length;
    }
  }

  private markEnded(nowMs: number): void {
    this.activeNotes.clear();
    this.simActive = false;
    this.kickPulse = 0;
    this.snarePulse = 0;
    this.crashPulse = 0;
    this.snareBurstUntilMs = 0;
    this.crashBurstUntilMs = 0;
    if (this.status !== 'ended_white') {
      this.status = 'ended_white';
      this.pendingSongEnd = true;
      this.pendingSongStart = false;
      this.lastAnySongActivityMs = nowMs;
    }
  }

  startSimulation(nowMs = performance.now()): void {
    this.simActive = true;
    this.simStep = 0;
    this.simLastStepMs = nowMs - 300;
    this.markPlaying(nowMs);
  }

  stopSimulationToWhite(nowMs = performance.now()): void {
    this.markEnded(nowMs);
  }

  isSimulating(): boolean {
    return this.simActive;
  }

  processRawMidi(data: Uint8Array, nowMs: number, config: KorgPa4xConfig): void {
    if (!config.enabled || !data || data.length === 0) return;

    const statusByte = data[0];

    // System Real-Time Messages
    if (statusByte === 0xfe) {
      // Active Sensing — keep-alive only, does NOT mean a midifile is playing!
      return;
    }
    if (statusByte === 0xf8) {
      // MIDI Clock (24 PPQN)
      this.lastClockMs = nowMs;
      this.lastAnySongActivityMs = nowMs;
      this.clockTickTimestamps.push(nowMs);
      if (this.clockTickTimestamps.length > 25) {
        this.clockTickTimestamps.shift();
      }
      if (this.clockTickTimestamps.length >= 13) {
        const spanMs =
          this.clockTickTimestamps[this.clockTickTimestamps.length - 1] -
          this.clockTickTimestamps[0];
        const intervals = this.clockTickTimestamps.length - 1;
        if (spanMs > 100 && intervals > 0) {
          const avgTickMs = spanMs / intervals;
          const rawBpm = 60000 / (avgTickMs * 24);
          if (rawBpm >= 45 && rawBpm <= 220) {
            this.detectedBpm =
              this.detectedBpm === null
                ? rawBpm
                : this.detectedBpm * 0.8 + rawBpm * 0.2;
          }
        }
      }
      return;
    }
    if (statusByte === 0xfa || statusByte === 0xfb) {
      // MIDI Start / Continue
      this.clockTickTimestamps = [];
      this.simActive = false;
      this.markPlaying(nowMs);
      return;
    }
    if (statusByte === 0xfc) {
      // MIDI Stop -> end song immediately -> White Lights!
      this.markEnded(nowMs);
      return;
    }
    if (statusByte >= 0xf0 || statusByte < 0x80) {
      return;
    }

    const command = statusByte & 0xf0;
    const channel = (statusByte & 0x0f) + 1; // 1..16
    const data1 = data[1] ?? 0;
    const data2 = data[2] ?? 0;

    // Note On (vel > 0)
    if (command === 0x90 && data2 > 0) {
      this.simActive = false;
      this.lastNoteActivityMs = nowMs;
      this.markPlaying(nowMs);

      const velNorm = Math.max(0.15, Math.min(1, data2 / 127));
      const gain = 0.55 + config.sensitivity * 0.7;
      const scaledVel = Math.min(1, velNorm * gain);
      this.activeNotes.add(`${channel}:${data1}`);

      if (channel === 10) {
        // Drum Track (Channel 10)
        if (KICK_NOTES.has(data1)) {
          this.kickPulse = Math.max(this.kickPulse, scaledVel);
          this.energy = Math.max(this.energy, Math.min(1, scaledVel * 1.15));
          this.pendingBeat = true;
          this.kickCount += 1;
          for (let b = 0; b <= 3; b += 1) {
            this.spectrum[b] = Math.max(this.spectrum[b], scaledVel * (1 - b * 0.1));
          }
          if (
            config.autoColorChanges &&
            this.kickCount % 8 === 0 &&
            nowMs - this.lastColorChangeMs > 2200
          ) {
            this.paletteIndex = (this.paletteIndex + 1) % KORG_SHOW_PALETTES.length;
            this.pendingColorChange = true;
            this.lastColorChangeMs = nowMs;
          }
        } else if (SNARE_NOTES.has(data1)) {
          this.snarePulse = Math.max(this.snarePulse, scaledVel);
          this.energy = Math.max(this.energy, scaledVel * 0.82);
          for (let b = 7; b <= 12; b += 1) {
            this.spectrum[b] = Math.max(this.spectrum[b], scaledVel * 0.92);
          }
          if (config.drumFlashAccents && velNorm > 0.72) {
            this.snareBurstUntilMs = Math.max(this.snareBurstUntilMs, nowMs + 95);
          }
        } else if (TOM_NOTES.has(data1)) {
          this.energy = Math.max(this.energy, scaledVel * 0.78);
          for (let b = 4; b <= 8; b += 1) {
            this.spectrum[b] = Math.max(this.spectrum[b], scaledVel * 0.85);
          }
        } else if (CRASH_NOTES.has(data1)) {
          this.crashPulse = Math.max(this.crashPulse, scaledVel);
          this.energy = Math.max(this.energy, 1);
          for (let b = 15; b <= 23; b += 1) {
            this.spectrum[b] = Math.max(this.spectrum[b], scaledVel);
          }
          if (config.drumFlashAccents && velNorm > 0.65) {
            this.crashBurstUntilMs = Math.max(this.crashBurstUntilMs, nowMs + 160);
          }
          if (config.autoColorChanges && nowMs - this.lastColorChangeMs > 1600) {
            this.paletteIndex = (this.paletteIndex + 1) % KORG_SHOW_PALETTES.length;
            this.pendingColorChange = true;
            this.lastColorChangeMs = nowMs;
          }
        } else if (HAT_NOTES.has(data1)) {
          for (let b = 18; b <= 23; b += 1) {
            this.spectrum[b] = Math.max(this.spectrum[b], scaledVel * 0.68);
          }
          this.energy = Math.max(this.energy, scaledVel * 0.45);
        }
      } else {
        // Melodic / Bass / Chord Track
        const normPitch = Math.max(0, Math.min(1, (data1 - 28) / 68));
        const barIdx = Math.max(0, Math.min(23, Math.floor(normPitch * 23)));
        this.spectrum[barIdx] = Math.max(this.spectrum[barIdx], scaledVel * 0.88);
        if (barIdx > 0) {
          this.spectrum[barIdx - 1] = Math.max(
            this.spectrum[barIdx - 1],
            scaledVel * 0.55,
          );
        }
        if (barIdx < 23) {
          this.spectrum[barIdx + 1] = Math.max(
            this.spectrum[barIdx + 1],
            scaledVel * 0.55,
          );
        }
        // Bass note boosts kick energy lightly
        if (data1 < 48) {
          this.energy = Math.max(this.energy, scaledVel * 0.62);
        } else {
          this.energy = Math.max(this.energy, scaledVel * 0.38);
        }
      }
      return;
    }

    // Note Off (0x80 or 0x90 with vel 0)
    if (command === 0x80 || (command === 0x90 && data2 === 0)) {
      this.activeNotes.delete(`${channel}:${data1}`);
      return;
    }

    // Control Change: All Notes Off / All Sound Off (CC 120 / 123)
    if (command === 0xb0 && (data1 === 120 || data1 === 123)) {
      for (const key of Array.from(this.activeNotes)) {
        if (key.startsWith(`${channel}:`)) {
          this.activeNotes.delete(key);
        }
      }
    }
  }

  sample(nowMs: number, config: KorgPa4xConfig, fallbackBpm: number): KorgPa4xSampleFrame {
    if (!config.enabled) {
      if (this.status !== 'off') {
        this.reset(false);
      }
      return {
        status: 'off',
        detectedBpm: null,
        activeNotesCount: 0,
        kickPulse: 0,
        snarePulse: 0,
        crashPulse: 0,
        energy: 0,
        lastMidiNoteAgoMs: null,
        simulating: false,
        isBeat: false,
        spectrum: Array.from({length: 24}, () => 0),
        startedSong: false,
        endedSong: false,
        shouldChangeColor: false,
        suggestedPalette: KORG_SHOW_PALETTES[this.paletteIndex],
        snareStrobeBurst: false,
        crashBlinderBurst: false,
      };
    }

    if (this.status === 'off') {
      this.status = 'waiting';
    }

    // Optional built-in demo midifile beat simulation (for testing before plugging in Pa4X)
    if (this.simActive) {
      const bpm = Math.max(70, Math.min(180, fallbackBpm || 124));
      const eighthMs = 60000 / bpm / 2;
      if (nowMs - this.simLastStepMs >= eighthMs) {
        this.simLastStepMs = nowMs;
        const stepInBar = this.simStep % 8;
        this.lastNoteActivityMs = nowMs;
        this.lastAnySongActivityMs = nowMs;
        // Simulated Kick on 1, 3, 5, 7
        if (stepInBar % 2 === 0) {
          this.kickPulse = 1;
          this.energy = 1;
          this.pendingBeat = true;
          this.kickCount += 1;
          for (let b = 0; b <= 3; b += 1) this.spectrum[b] = Math.max(this.spectrum[b], 0.95 - b * 0.1);
          if (config.autoColorChanges && this.kickCount % 4 === 0) {
            this.paletteIndex = (this.paletteIndex + 1) % KORG_SHOW_PALETTES.length;
            this.pendingColorChange = true;
            this.lastColorChangeMs = nowMs;
          }
        }
        // Simulated Snare on 3, 7
        if (stepInBar === 2 || stepInBar === 6) {
          this.snarePulse = 0.9;
          for (let b = 7; b <= 12; b += 1) this.spectrum[b] = Math.max(this.spectrum[b], 0.85);
          if (config.drumFlashAccents) {
            this.snareBurstUntilMs = nowMs + 85;
          }
        }
        // Simulated Crash on bar start every 2 bars
        if (this.simStep % 16 === 0 && this.simStep > 0) {
          this.crashPulse = 1;
          for (let b = 15; b <= 23; b += 1) this.spectrum[b] = 1;
          if (config.drumFlashAccents) {
            this.crashBurstUntilMs = nowMs + 140;
          }
        }
        // Simulated Hat / Melodic shimmer
        const melBar = 10 + (this.simStep % 10);
        this.spectrum[melBar] = Math.max(this.spectrum[melBar], 0.72);
        this.spectrum[21] = Math.max(this.spectrum[21], 0.62);
        this.simStep += 1;
      }
    }

    // Idle End-of-MIDI detection (handles Korg Pa4X when no explicit 0xFC Stop is sent)
    if (this.status === 'playing' && !this.simActive) {
      const idleMs = nowMs - Math.max(this.lastNoteActivityMs, this.lastClockMs);
      if (idleMs > Math.max(1200, config.idleEndTimeoutMs)) {
        this.markEnded(nowMs);
      }
    }

    // Smooth decay on pulses & 24-bar spectrum
    this.kickPulse = Math.max(0, this.kickPulse * 0.87);
    this.snarePulse = Math.max(0, this.snarePulse * 0.84);
    this.crashPulse = Math.max(0, this.crashPulse * 0.89);
    this.energy = Math.max(0, this.energy * 0.88);
    for (let i = 0; i < 24; i += 1) {
      this.spectrum[i] = Math.max(0, this.spectrum[i] * 0.88);
    }

    const isBeat = this.pendingBeat;
    const startedSong = this.pendingSongStart;
    const endedSong = this.pendingSongEnd;
    const shouldChangeColor = this.pendingColorChange;

    this.pendingBeat = false;
    this.pendingSongStart = false;
    this.pendingSongEnd = false;
    this.pendingColorChange = false;

    const lastAgo =
      this.lastNoteActivityMs > 0 ? Math.max(0, nowMs - this.lastNoteActivityMs) : null;

    return {
      status: this.status,
      detectedBpm: this.detectedBpm ? Math.round(this.detectedBpm) : null,
      activeNotesCount: this.simActive ? 4 : this.activeNotes.size,
      kickPulse: this.kickPulse,
      snarePulse: this.snarePulse,
      crashPulse: this.crashPulse,
      energy: this.status === 'playing' ? Math.min(1, this.energy) : 0,
      lastMidiNoteAgoMs: lastAgo,
      simulating: this.simActive,
      isBeat,
      spectrum: [...this.spectrum],
      startedSong,
      endedSong,
      shouldChangeColor,
      suggestedPalette: KORG_SHOW_PALETTES[this.paletteIndex],
      snareStrobeBurst: config.drumFlashAccents && nowMs < this.snareBurstUntilMs,
      crashBlinderBurst: config.drumFlashAccents && nowMs < this.crashBurstUntilMs,
    };
  }
}
