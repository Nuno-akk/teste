import {useCallback, useEffect, useRef, useState} from 'react';
import {Eye, EyeOff, ListMusic, Pause, Play, Square} from 'lucide-react';
import {AudioSyncView} from './components/AudioSyncView';
import {BankView} from './components/BankView';
import {type ChaseLiveProgressRef} from './components/ChaseSequencerPanel';
import {ColorFxPanel} from './components/ColorFxPanel';
import {ColorPadsView} from './components/ColorPadsView';
import {DimmerRailPanel} from './components/DimmerRailPanel';
import {EasyProgrammerView} from './components/EasyProgrammerView';
import {FaderWingPanel} from './components/FaderWingPanel';
import {FixturesDmxView} from './components/FixturesDmxView';
import {FlashFxCenter} from './components/FlashFxCenter';
import {FloatingFixtureFadersWindow} from './components/FloatingFixtureFadersWindow';
import {FloatingGroupFadersWindow} from './components/FloatingGroupFadersWindow';
import {FloatingLaserClubFourWindow} from './components/FloatingLaserClubFourWindow';
import {FloatingMoveFxAdjustWindow} from './components/FloatingMoveFxAdjustWindow';
import {FloatingOpticalWindow} from './components/FloatingOpticalWindow';
import {JamjumPadView} from './components/JamjumPadView';
import {LiveEditView} from './components/LiveEditView';
import {MoveFxPanel} from './components/MoveFxPanel';
import {NetworkRemoteView} from './components/NetworkRemoteView';
import {OfflineIndicator} from './components/PWAInstallButton';
import {
  AIPresetModal,
  type SaveShowProgramPayload,
} from './components/AIPresetModal';
import {
  buildChaseFromSavedScenes,
  programSceneToBankScene,
} from './utils/showProgramGenerator';
import {PresetsDock} from './components/PresetsDock';
import {SavePresetModal} from './components/SavePresetModal';
import {SettingsModal} from './components/SettingsModal';
import {
  loadStageVisualStyle,
  STAGE_SYNC_EVENT,
  STAGE_VISUAL_STYLE_KEY,
  StageVisualizer,
  type StageVisualizerSize,
  type StageVisualStyle,
} from './components/StageVisualizer';
import {
  loadStageProps,
  saveStageProps,
  STAGE_PROPS_STORAGE_KEY,
  type PlacedStageProp,
} from './types/stageProps';
import {TopBar} from './components/TopBar';
import {WelcomeScreen} from './components/WelcomeScreen';
import {useLanguage} from './i18n/LanguageContext';
import {AudioBeatEngine} from './engine/audioBeatEngine';
import {
  detectKorgPaDevice,
  KORG_DEFAULT_CONFIG,
  KORG_SHOW_PALETTES,
  KORG_WHITE_PALETTE,
  KorgPa4xEngine,
  type KorgPa4xConfig,
  type KorgPa4xTelemetry,
} from './engine/korgPa4xEngine';
import {detectXTouchDevice} from './engine/xtouchEngine';
import {
  applyVelocityCurve,
  createDefaultJamjumState,
  detectJamjumDevice,
  JAMJUM_STORAGE_KEY,
  loadJamjumState,
  sanitizeJamjumState,
  saveJamjumState,
  type JamjumControllerState,
  type JamjumPadConfig,
} from './engine/jamjumPadEngine';
import {
  STORAGE_THEME_KEY,
  THEME_SYNC_EVENT,
  VALID_THEME_IDS,
} from './theme/ThemeContext';
import {
  advanceAndEvaluateChaseTick,
  captureUniverseToDmxSnapshot,
  createInitialChaseEngineState,
  DEFAULT_CHASES,
  getStartStepIndexForDirection,
  normalizeChasesList,
} from './engine/chaseEngine';
import {
  CLUB_FOUR_DEFAULT_FIXTURE,
  CLUB_FOUR_SCENE_OVERRIDES,
  computeDmxFrame,
  DEFAULT_BANKS,
  DEFAULT_FIXTURES,
  DEFAULT_GROUP_DIMMERS,
  DEFAULT_PRESETS,
  RIG_SHOW_PRESETS,
  TRIC_TRIC_BANK_IDS,
  deriveLedParAuxChannels,
  isClubFourLaserFixture,
  mapRgbToColorWheelDmx,
  remapClubFourOverrides,
  resolveFixtureChannelRole,
  resolveFixtureModeProfile,
} from './engine/dmxEngine';
import {
  BankConsoleSnapshot,
  useBankUndoRedo,
} from './hooks/useBankUndoRedo';
import {useMidiMapping} from './hooks/useMidiMapping';
import {
  detectDeviceRole,
  normalizeHostServerUrl,
  SyncedShowState,
  useRealtimeSync,
} from './hooks/useRealtimeSync';
import {useBackgroundKeepAlive} from './hooks/useBackgroundKeepAlive';
import {useUsbDmxOutput} from './hooks/useUsbDmxOutput';
import {
  loadSavedPadPalette,
  loadSavedPadRigGroups,
  type PadPaletteSwatch,
  type PadRigGroupId,
  resetSavedPadPalette,
  resetSavedPadRigGroups,
  savePadPalette,
  savePadRigGroups,
} from './utils/padPalette';
import {
  AudioSourceMode,
  BankScene,
  BeamFxState,
  ChasePlayStatus,
  ChaseSequence,
  ChaseStopBehavior,
  ColorFxState,
  ConsoleTab,
  FaderWingTab,
  Fixture,
  FixtureComputedOutput,
  FixtureOperatingMode,
  FixtureType,
  FlashFxState,
  GroupDimmerState,
  LiveLayoutMode,
  ManualOverride,
  MidiBinding,
  MoveFxState,
  SceneBank,
  ShowPreset,
} from './types/dmx';

const STORAGE_PRESETS_KEY = 'lightrider_presets_v1';
const STORAGE_RIG_PRESETS_PACK_KEY = 'lightviana_rig_presets_pack_v1';
const STORAGE_BEAM_XY_HOME_KEY = 'lightviana_beams_xy_0_25_v1';
const BEAM_HOME_CENTER_PAN = 50; // X 0
const BEAM_HOME_CENTER_TILT = 75; // Y 25
const STORAGE_FIXTURES_KEY = 'lightrider_fixtures_v1';
const STORAGE_BANKS_KEY = 'lightrider_banks_v1';
const STORAGE_CHASES_KEY = 'lightviana_chases_v1';
const STORAGE_FOUR_MIN_BANKS_KEY = 'lightviana_4min_banks_pack_v1';
const STORAGE_FOUR_MIN_CHASES_KEY = 'lightviana_4min_chases_pack_v1';
const STORAGE_CLUB_FOUR_PACK_KEY = 'lightviana_club_four_pack_v1';
const STORAGE_TRIC_TRIC_BANKS_KEY = 'lightviana_tric_tric_8banks_v1';
const STORAGE_CONSOLE_STATE_KEY = 'lightrider_console_state_v1';
const STORAGE_WIFI_HOST_KEY = 'lightviana_wifi_host_url';

function needsBeamXyMigration(): boolean {
  try {
    return localStorage.getItem(STORAGE_BEAM_XY_HOME_KEY) !== 'applied';
  } catch {
    return false;
  }
}

type BeamCenterState = {centerPan: number; centerTilt: number};

function normalizeBeamCenter(
  raw: unknown,
  fallback: BeamCenterState,
): BeamCenterState {
  if (!isPlainObject(raw)) return {...fallback};
  const cp =
    typeof raw.centerPan === 'number' && Number.isFinite(raw.centerPan)
      ? Math.max(0, Math.min(100, Math.round(raw.centerPan)))
      : fallback.centerPan;
  const ct =
    typeof raw.centerTilt === 'number' && Number.isFinite(raw.centerTilt)
      ? Math.max(0, Math.min(100, Math.round(raw.centerTilt)))
      : fallback.centerTilt;
  return {centerPan: cp, centerTilt: ct};
}

function applyBeamHomeToMoveFx(moveFx: MoveFxState): MoveFxState {
  return {
    ...moveFx,
    centerPan: BEAM_HOME_CENTER_PAN,
    centerTilt: BEAM_HOME_CENTER_TILT,
  };
}

function applyBeamCenterToMoveFx(
  moveFx: MoveFxState,
  center: BeamCenterState,
): MoveFxState {
  if (
    moveFx.centerPan === center.centerPan &&
    moveFx.centerTilt === center.centerTilt
  ) {
    return moveFx;
  }
  return {
    ...moveFx,
    centerPan: center.centerPan,
    centerTilt: center.centerTilt,
  };
}

function applyBeamCenterToPresets(
  list: ShowPreset[],
  center: BeamCenterState,
): ShowPreset[] {
  let changed = false;
  const next = list.map((p) => {
    const nextMove = applyBeamCenterToMoveFx(p.moveFx, center);
    if (nextMove === p.moveFx) return p;
    changed = true;
    return {...p, moveFx: nextMove};
  });
  return changed ? next : list;
}

function applyBeamCenterToBanks(
  list: SceneBank[],
  center: BeamCenterState,
): SceneBank[] {
  let banksChanged = false;
  const next = list.map((bank) => {
    let scenesChanged = false;
    const nextScenes = bank.scenes.map((sc) => {
      const nextMove = applyBeamCenterToMoveFx(sc.moveFx, center);
      if (nextMove === sc.moveFx) return sc;
      scenesChanged = true;
      return {...sc, moveFx: nextMove};
    });
    if (!scenesChanged) return bank;
    banksChanged = true;
    return {...bank, scenes: nextScenes};
  });
  return banksChanged ? next : list;
}

interface PersistedConsoleState {
  activePresetId?: string | null;
  activeBankId?: string | null;
  activeSceneId?: string | null;
  selectedChaseId?: string | null;
  autoCycleBeats?: number;
  beamCenter?: BeamCenterState;
  moveFx?: MoveFxState;
  colorFx?: ColorFxState;
  beamFx?: BeamFxState;
  flashFx?: FlashFxState;
  bpm?: number;
  masterDimmer?: number;
  liveLayoutMode?: LiveLayoutMode;
  faderWingTab?: FaderWingTab;
  groupDimmers?: GroupDimmerState;
  fixtureDimmers?: Record<string, number>;
  fixtureMutes?: Record<string, boolean>;
  fixtureColors?: Record<string, string>;
  fixtureUvs?: Record<string, boolean>;
  fixtureModes?: Record<string, FixtureOperatingMode>;
  rawDmxOverrides?: Record<number, number>;
  tabletMode?: boolean;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function normalizeMoveFx(raw: unknown, fallback = DEFAULT_PRESETS[0].moveFx): MoveFxState {
  if (!isPlainObject(raw)) return {...fallback};
  return {
    ...fallback,
    ...(raw as Partial<MoveFxState>),
    pattern: typeof raw.pattern === 'string' ? (raw.pattern as MoveFxState['pattern']) : fallback.pattern,
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : fallback.enabled,
    speed: typeof raw.speed === 'number' && Number.isFinite(raw.speed) ? raw.speed : fallback.speed,
    size: typeof raw.size === 'number' && Number.isFinite(raw.size) ? raw.size : fallback.size,
    fan: typeof raw.fan === 'number' && Number.isFinite(raw.fan) ? raw.fan : fallback.fan,
    centerPan: typeof raw.centerPan === 'number' && Number.isFinite(raw.centerPan) ? raw.centerPan : fallback.centerPan,
    centerTilt: typeof raw.centerTilt === 'number' && Number.isFinite(raw.centerTilt) ? raw.centerTilt : fallback.centerTilt,
  };
}

function normalizeColorFx(raw: unknown, fallback = DEFAULT_PRESETS[0].colorFx): ColorFxState {
  if (!isPlainObject(raw)) {
    return {...fallback, colors: [...fallback.colors] as [string, string, string]};
  }
  const rawColors = Array.isArray(raw.colors) ? raw.colors : [];
  const colors: [string, string, string] = [
    typeof rawColors[0] === 'string' && rawColors[0] ? rawColors[0] : fallback.colors[0],
    typeof rawColors[1] === 'string' && rawColors[1] ? rawColors[1] : fallback.colors[1],
    typeof rawColors[2] === 'string' && rawColors[2] ? rawColors[2] : fallback.colors[2],
  ];
  return {
    ...fallback,
    ...(raw as Partial<ColorFxState>),
    pattern: typeof raw.pattern === 'string' ? (raw.pattern as ColorFxState['pattern']) : fallback.pattern,
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : fallback.enabled,
    speed: typeof raw.speed === 'number' && Number.isFinite(raw.speed) ? raw.speed : fallback.speed,
    fade: typeof raw.fade === 'number' && Number.isFinite(raw.fade) ? raw.fade : fallback.fade,
    shift: typeof raw.shift === 'number' && Number.isFinite(raw.shift) ? raw.shift : fallback.shift,
    colors,
  };
}

function normalizeBeamFx(raw: unknown, fallback = DEFAULT_PRESETS[0].beamFx): BeamFxState {
  if (!isPlainObject(raw)) return {...fallback};
  return {
    ...fallback,
    ...(raw as Partial<BeamFxState>),
    goboSpin: typeof raw.goboSpin === 'boolean' ? raw.goboSpin : fallback.goboSpin,
    prism: typeof raw.prism === 'boolean' ? raw.prism : fallback.prism,
    irisPulse: typeof raw.irisPulse === 'boolean' ? raw.irisPulse : fallback.irisPulse,
    uvMode: typeof raw.uvMode === 'boolean' ? raw.uvMode : fallback.uvMode,
    beamSpread: typeof raw.beamSpread === 'number' && Number.isFinite(raw.beamSpread) ? raw.beamSpread : fallback.beamSpread,
  };
}

function normalizePresetsList(raw: unknown): ShowPreset[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => isPlainObject(item) && typeof item.id === 'string' && typeof item.name === 'string')
    .map((p) => ({
      ...(p as unknown as ShowPreset),
      moveFx: normalizeMoveFx(p.moveFx),
      colorFx: normalizeColorFx(p.colorFx),
      beamFx: normalizeBeamFx(p.beamFx),
      bpm: typeof p.bpm === 'number' && Number.isFinite(p.bpm) ? p.bpm : 120,
      masterDimmer: typeof p.masterDimmer === 'number' && Number.isFinite(p.masterDimmer) ? p.masterDimmer : 100,
    }));
}

function normalizeBanksList(raw: unknown): SceneBank[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((b): b is Record<string, unknown> => isPlainObject(b) && typeof b.id === 'string' && typeof b.name === 'string')
    .map((b) => ({
      id: b.id as string,
      name: b.name as string,
      color: typeof b.color === 'string' ? b.color : '#00B4FF',
      scenes: Array.isArray(b.scenes)
        ? b.scenes
            .filter((sc): sc is Record<string, unknown> => isPlainObject(sc) && typeof sc.id === 'string' && typeof sc.name === 'string')
            .map((sc) => ({
              ...(sc as unknown as BankScene),
              colorTag: typeof sc.colorTag === 'string' ? sc.colorTag : '#00B4FF',
              fadePercent: typeof sc.fadePercent === 'number' && Number.isFinite(sc.fadePercent) ? sc.fadePercent : 20,
              moveFx: normalizeMoveFx(sc.moveFx),
              colorFx: normalizeColorFx(sc.colorFx),
              beamFx: normalizeBeamFx(sc.beamFx),
              flashFx: {
                blinder: Boolean((sc.flashFx as FlashFxState | undefined)?.blinder),
                strobe: Boolean((sc.flashFx as FlashFxState | undefined)?.strobe),
                wow: Boolean((sc.flashFx as FlashFxState | undefined)?.wow),
                strobeRate:
                  typeof (sc.flashFx as FlashFxState | undefined)?.strobeRate === 'number'
                    ? (sc.flashFx as FlashFxState).strobeRate
                    : 14,
                smoke: Boolean((sc.flashFx as FlashFxState | undefined)?.smoke),
                freeze: Boolean((sc.flashFx as FlashFxState | undefined)?.freeze),
                blackout: Boolean((sc.flashFx as FlashFxState | undefined)?.blackout),
              },
              bpm: typeof sc.bpm === 'number' && Number.isFinite(sc.bpm) ? sc.bpm : 120,
              masterDimmer: typeof sc.masterDimmer === 'number' && Number.isFinite(sc.masterDimmer) ? sc.masterDimmer : 100,
              groupDimmers: {
                ...DEFAULT_GROUP_DIMMERS,
                ...(isPlainObject(sc.groupDimmers) ? (sc.groupDimmers as Partial<GroupDimmerState>) : {}),
              },
              fixtureDimmers: isPlainObject(sc.fixtureDimmers) ? (sc.fixtureDimmers as Record<string, number>) : {},
              fixtureMutes: isPlainObject(sc.fixtureMutes) ? (sc.fixtureMutes as Record<string, boolean>) : {},
              fixtureColors: isPlainObject(sc.fixtureColors) ? (sc.fixtureColors as Record<string, string>) : {},
              rawDmxOverrides: isPlainObject(sc.rawDmxOverrides) ? (sc.rawDmxOverrides as Record<number, number>) : {},
            }))
        : [],
    }));
}

function loadStoredConsoleState(): PersistedConsoleState {
  try {
    const raw = localStorage.getItem(STORAGE_CONSOLE_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (isPlainObject(parsed)) {
        return parsed as PersistedConsoleState;
      }
    }
  } catch {
    // Fallback to initial preset defaults
  }
  return {};
}

function findFirstFreeDmxStart(
  existing: Fixture[],
  channelCount: number,
  preferredStart = 154,
): number {
  const occupied = new Uint8Array(513);
  for (const fx of existing) {
    const start = Math.max(1, Math.round(fx.dmxStart));
    const end = Math.min(512, start + Math.max(1, Math.round(fx.channelCount)) - 1);
    for (let ch = start; ch <= end; ch += 1) occupied[ch] = 1;
  }
  const fitsAt = (start: number): boolean => {
    if (start < 1 || start + channelCount - 1 > 512) return false;
    for (let ch = start; ch < start + channelCount; ch += 1) {
      if (occupied[ch]) return false;
    }
    return true;
  };
  if (fitsAt(preferredStart)) return preferredStart;
  for (let start = 1; start <= 512 - channelCount + 1; start += 1) {
    if (fitsAt(start)) return start;
  }
  return preferredStart;
}

function getClubFourDmxStartFromList(list: Fixture[]): number {
  const found = list.find((f) => isClubFourLaserFixture(f));
  return found ? found.dmxStart : 154;
}

function loadStoredFixtures(): Fixture[] {
  const clearStartupManuals = (list: Fixture[]): Fixture[] =>
    list.map((f) =>
      f.manualOverride?.active
        ? {...f, manualOverride: {...f.manualOverride, active: false}}
        : f,
    );
  try {
    const raw = localStorage.getItem(STORAGE_FIXTURES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const clean = parsed.filter(
          (f): f is Fixture =>
            isPlainObject(f) &&
            typeof f.id === 'string' &&
            typeof f.name === 'string' &&
            typeof f.dmxStart === 'number' &&
            typeof f.channelCount === 'number' &&
            typeof f.type === 'string' &&
            typeof f.group === 'string',
        );
        if (clean.length > 0) {
          let nextList = clearStartupManuals(clean);
          const hasClubFour = nextList.some((f) => isClubFourLaserFixture(f));
          if (!hasClubFour && localStorage.getItem(STORAGE_CLUB_FOUR_PACK_KEY) !== 'applied') {
            const dmxStart = findFirstFreeDmxStart(
              nextList,
              CLUB_FOUR_DEFAULT_FIXTURE.channelCount,
              CLUB_FOUR_DEFAULT_FIXTURE.dmxStart,
            );
            nextList = [
              ...nextList,
              {
                ...CLUB_FOUR_DEFAULT_FIXTURE,
                channelLabels: [...(CLUB_FOUR_DEFAULT_FIXTURE.channelLabels ?? [])],
                dmxStart,
              },
            ];
            localStorage.setItem(STORAGE_FIXTURES_KEY, JSON.stringify(nextList));
          }
          return nextList;
        }
      }
    }
  } catch {
    // Fallback to default rig
  }
  return clearStartupManuals(DEFAULT_FIXTURES);
}

function loadStoredPresets(): ShowPreset[] {
  const migrateXy = needsBeamXyMigration();
  try {
    const raw = localStorage.getItem(STORAGE_PRESETS_KEY);
    if (raw) {
      const parsed = normalizePresetsList(JSON.parse(raw));
      if (parsed.length > 0) {
        const packApplied = localStorage.getItem(STORAGE_RIG_PRESETS_PACK_KEY) === 'applied';
        let nextList = parsed;
        if (!packApplied) {
          const existingIds = new Set(parsed.map((p) => p.id));
          const missingRigPresets = RIG_SHOW_PRESETS.filter((p) => !existingIds.has(p.id)).map(
            (p) => ({
              ...p,
              moveFx: {...p.moveFx},
              colorFx: {
                ...p.colorFx,
                colors: [...p.colorFx.colors] as [string, string, string],
              },
              beamFx: {...p.beamFx},
            }),
          );
          nextList =
            missingRigPresets.length > 0 ? [...missingRigPresets, ...parsed] : parsed;
          localStorage.setItem(STORAGE_RIG_PRESETS_PACK_KEY, 'applied');
        }
        if (migrateXy) {
          nextList = nextList.map((p) => ({
            ...p,
            moveFx: applyBeamHomeToMoveFx(p.moveFx),
          }));
        }
        const cfPackApplied = localStorage.getItem(STORAGE_CLUB_FOUR_PACK_KEY) === 'applied';
        if (!cfPackApplied) {
          const existingIds = new Set(nextList.map((p) => p.id));
          const missingCfPresets = RIG_SHOW_PRESETS.filter(
            (p) => p.id.startsWith('preset-club-four-') && !existingIds.has(p.id),
          ).map((p) => ({
            ...p,
            moveFx: {...p.moveFx},
            colorFx: {
              ...p.colorFx,
              colors: [...p.colorFx.colors] as [string, string, string],
            },
            beamFx: {...p.beamFx},
          }));
          if (missingCfPresets.length > 0) {
            nextList = [...nextList, ...missingCfPresets];
            localStorage.setItem(STORAGE_PRESETS_KEY, JSON.stringify(nextList));
          }
        } else if (!packApplied || migrateXy) {
          localStorage.setItem(STORAGE_PRESETS_KEY, JSON.stringify(nextList));
        }
        return nextList;
      }
    }
    localStorage.setItem(STORAGE_RIG_PRESETS_PACK_KEY, 'applied');
  } catch {
    // Fallback to factory presets
  }
  return DEFAULT_PRESETS;
}

function loadStoredBanks(): SceneBank[] {
  const migrateXy = needsBeamXyMigration();
  const packIds = new Set([
    'bank-4m-sunset-lounge',
    'bank-4m-disco-groove',
    'bank-4m-techno-club',
    'bank-4m-galaxy-ballad',
  ]);
  const packBanks = DEFAULT_BANKS.filter((b) => packIds.has(b.id));
  try {
    const raw = localStorage.getItem(STORAGE_BANKS_KEY);
    if (raw) {
      const parsed = normalizeBanksList(JSON.parse(raw));
      if (parsed.length > 0) {
        let next = migrateXy
          ? parsed.map((bank) => ({
              ...bank,
              scenes: bank.scenes.map((scene) => ({
                ...scene,
                moveFx: applyBeamHomeToMoveFx(scene.moveFx),
              })),
            }))
          : parsed;
        let dirty = migrateXy;
        if (localStorage.getItem(STORAGE_FOUR_MIN_BANKS_KEY) !== 'applied') {
          const existingIds = new Set(next.map((b) => b.id));
          const toAdd = packBanks
            .filter((b) => !existingIds.has(b.id))
            .map((b) => structuredClone(b));
          if (toAdd.length > 0) {
            next = [...next, ...toAdd];
            dirty = true;
          }
          localStorage.setItem(STORAGE_FOUR_MIN_BANKS_KEY, 'applied');
        }
        if (localStorage.getItem(STORAGE_CLUB_FOUR_PACK_KEY) !== 'applied') {
          let cfStart = 154;
          try {
            const rawFx = localStorage.getItem(STORAGE_FIXTURES_KEY);
            if (rawFx) {
              const parsedFx = JSON.parse(rawFx);
              if (Array.isArray(parsedFx)) cfStart = getClubFourDmxStartFromList(parsedFx as Fixture[]);
            }
          } catch {
            // Keep default 154
          }
          // Append Bank 7 · Laser Club Four if not already present
          const cfBank = DEFAULT_BANKS.find((b) => b.id === 'bank-club-four-laser');
          if (cfBank && !next.some((b) => b.id === cfBank.id)) {
            const clonedBank = structuredClone(cfBank);
            clonedBank.scenes = clonedBank.scenes.map((sc) => ({
              ...sc,
              rawDmxOverrides: remapClubFourOverrides(sc.rawDmxOverrides, 154, cfStart),
            }));
            next = [...next, clonedBank];
            dirty = true;
          }
          // Merge Club Four effects into matching scenes of existing banks
          next = next.map((bank) => {
            if (bank.id === 'bank-club-four-laser') return bank;
            let bankTouched = false;
            const scenes = bank.scenes.map((sc) => {
              const cfOv = CLUB_FOUR_SCENE_OVERRIDES[sc.id];
              if (!cfOv) return sc;
              bankTouched = true;
              const remapped = remapClubFourOverrides(cfOv, 154, cfStart);
              return {
                ...sc,
                rawDmxOverrides: {...remapped, ...(sc.rawDmxOverrides || {})},
              };
            });
            return bankTouched ? ((dirty = true), {...bank, scenes}) : bank;
          });
          localStorage.setItem(STORAGE_CLUB_FOUR_PACK_KEY, 'applied');
        }
        if (localStorage.getItem(STORAGE_TRIC_TRIC_BANKS_KEY) !== 'applied') {
          let cfStart = 154;
          try {
            const rawFx = localStorage.getItem(STORAGE_FIXTURES_KEY);
            if (rawFx) {
              const parsedFx = JSON.parse(rawFx);
              if (Array.isArray(parsedFx)) cfStart = getClubFourDmxStartFromList(parsedFx as Fixture[]);
            }
          } catch {
            // Keep default 154
          }
          const festaIdSet = new Set(TRIC_TRIC_BANK_IDS);
          const existingIds = new Set(next.map((b) => b.id));
          const toAdd = DEFAULT_BANKS.filter(
            (b) => festaIdSet.has(b.id) && !existingIds.has(b.id),
          ).map((b) => {
            const cloned = structuredClone(b);
            cloned.scenes = cloned.scenes.map((sc) => ({
              ...sc,
              rawDmxOverrides: remapClubFourOverrides(sc.rawDmxOverrides, 154, cfStart),
            }));
            return cloned;
          });
          if (toAdd.length > 0) {
            next = [...next, ...toAdd];
            dirty = true;
          }
          localStorage.setItem(STORAGE_TRIC_TRIC_BANKS_KEY, 'applied');
        }
        if (dirty) {
          localStorage.setItem(STORAGE_BANKS_KEY, JSON.stringify(next));
        }
        return next;
      }
    }
    localStorage.setItem(STORAGE_FOUR_MIN_BANKS_KEY, 'applied');
    localStorage.setItem(STORAGE_CLUB_FOUR_PACK_KEY, 'applied');
    localStorage.setItem(STORAGE_TRIC_TRIC_BANKS_KEY, 'applied');
  } catch {
    // Fallback to default banks
  }
  return structuredClone(DEFAULT_BANKS);
}

function loadStoredChases(): ChaseSequence[] {
  const packIds = new Set([
    'chase-4m-sunset-lounge',
    'chase-4m-disco-groove',
    'chase-4m-techno-club',
    'chase-4m-galaxy-ballad',
  ]);
  const packChases = DEFAULT_CHASES.filter((c) => packIds.has(c.id));
  try {
    const raw = localStorage.getItem(STORAGE_CHASES_KEY);
    if (raw) {
      const parsed = normalizeChasesList(JSON.parse(raw));
      if (parsed.length > 0) {
        if (localStorage.getItem(STORAGE_FOUR_MIN_CHASES_KEY) !== 'applied') {
          const existingIds = new Set(parsed.map((c) => c.id));
          const toAdd = packChases
            .filter((c) => !existingIds.has(c.id))
            .map((c) => structuredClone(c));
          const next = toAdd.length > 0 ? [...parsed, ...toAdd] : parsed;
          if (toAdd.length > 0) {
            localStorage.setItem(STORAGE_CHASES_KEY, JSON.stringify(next));
          }
          localStorage.setItem(STORAGE_FOUR_MIN_CHASES_KEY, 'applied');
          return next;
        }
        return parsed;
      }
    }
    localStorage.setItem(STORAGE_FOUR_MIN_CHASES_KEY, 'applied');
  } catch {
    // Fallback to factory chases
  }
  return structuredClone(DEFAULT_CHASES);
}

function getInitialNetworkSettings() {
  const params = new URLSearchParams(window.location.search);
  const detected = detectDeviceRole();
  const room = (params.get('room') || 'MAIN-SHOW').toUpperCase();
  const tabletMode = params.get('mode') === 'tablet' || detected.role === 'android';
  let initialHostUrl = '';
  const hostParam = params.get('host');
  if (hostParam) {
    initialHostUrl = normalizeHostServerUrl(hostParam);
  } else {
    try {
      const savedHost = localStorage.getItem(STORAGE_WIFI_HOST_KEY) || '';
      initialHostUrl = normalizeHostServerUrl(savedHost);
    } catch {
      initialHostUrl = '';
    }
  }
  return {
    room,
    role: detected.role,
    name: detected.defaultName,
    tabletMode,
    hostServerUrl: initialHostUrl,
  };
}

function readBakedAppVersion(): string | null {
  if (typeof window === 'undefined') return null;
  const winVer = (window as unknown as {__LIGHTVIANA_VERSION__?: unknown})
    .__LIGHTVIANA_VERSION__;
  if (typeof winVer === 'string' && winVer.trim()) {
    return winVer.trim();
  }
  const meta = document
    .querySelector('meta[name="lightviana-version"]')
    ?.getAttribute('content');
  if (meta && meta.trim()) {
    return meta.trim();
  }
  return null;
}

export default function App() {
  const {t, language, setLanguage} = useLanguage();
  const [initialPreset] = useState(() => DEFAULT_PRESETS[0]);
  const [initialNet] = useState(getInitialNetworkSettings);
  const [savedConsole] = useState<PersistedConsoleState>(loadStoredConsoleState);
  const [appVersion, setAppVersion] = useState<string>(
    () => readBakedAppVersion() || 'V.001',
  );

  const [showWelcome, setShowWelcome] = useState(true);
  // Kept strictly in React memory (never persisted to localStorage/sessionStorage)
  const [appAccessToken, setAppAccessToken] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ConsoleTab>('live');
  const [fixtures, setFixtures] = useState<Fixture[]>(loadStoredFixtures);
  const [presets, setPresets] = useState<ShowPreset[]>(loadStoredPresets);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [banks, setBanks] = useState<SceneBank[]>(loadStoredBanks);
  const [activeBankId, setActiveBankId] = useState<string | null>(() =>
    savedConsole.activeBankId !== undefined
      ? savedConsole.activeBankId
      : banks[0]?.id ?? null,
  );
  const [activeSceneId, setActiveSceneId] = useState<string | null>(null);
  const [autoCycleBeats, setAutoCycleBeats] = useState<number>(() =>
    typeof savedConsole.autoCycleBeats === 'number' ? savedConsole.autoCycleBeats : 0,
  );
  const [chases, setChases] = useState<ChaseSequence[]>(loadStoredChases);
  const [selectedChaseId, setSelectedChaseId] = useState<string | null>(() =>
    savedConsole.selectedChaseId !== undefined
      ? savedConsole.selectedChaseId
      : chases[0]?.id ?? null,
  );
  const [chaseStatus, setChaseStatus] = useState<ChasePlayStatus>('stopped');
  const [chaseActiveStepIndex, setChaseActiveStepIndex] = useState<number>(0);
  const [chaseActiveSceneId, setChaseActiveSceneId] = useState<string | null>(null);
  const chaseEngineRef = useRef(createInitialChaseEngineState());
  const chaseProgressRef = useRef<ChaseLiveProgressRef>({
    fadeProgress: 0,
    stepProgress: 0,
    activeStepIndex: 0,
  });
  const preChaseConsoleRef = useRef<{
    activePresetId: string | null;
    activeBankId: string | null;
    activeSceneId: string | null;
    moveFx: MoveFxState;
    colorFx: ColorFxState;
    beamFx: BeamFxState;
    flashFx: FlashFxState;
    bpm: number;
    masterDimmer: number;
    groupDimmers: GroupDimmerState;
    fixtureDimmers: Record<string, number>;
    fixtureMutes: Record<string, boolean>;
    fixtureColors: Record<string, string>;
    fixtureUvs: Record<string, boolean>;
    rawDmxOverrides: Record<number, number>;
    fixtureManualOverrides: Record<string, ManualOverride | undefined>;
  } | null>(null);

  const [beamCenter, setBeamCenter] = useState<BeamCenterState>(() => {
    if (needsBeamXyMigration()) {
      return {centerPan: BEAM_HOME_CENTER_PAN, centerTilt: BEAM_HOME_CENTER_TILT};
    }
    const normalized = normalizeMoveFx(savedConsole.moveFx, initialPreset.moveFx);
    return normalizeBeamCenter(savedConsole.beamCenter, {
      centerPan: normalized.centerPan,
      centerTilt: normalized.centerTilt,
    });
  });
  const beamCenterRef = useRef<BeamCenterState>(beamCenter);
  beamCenterRef.current = beamCenter;
  const centerPersistTimerRef = useRef<number | null>(null);

  const [moveFx, setMoveFx] = useState<MoveFxState>(() => {
    const normalized = normalizeMoveFx(savedConsole.moveFx, initialPreset.moveFx);
    const calibrated = needsBeamXyMigration()
      ? applyBeamHomeToMoveFx(normalized)
      : applyBeamCenterToMoveFx(
          normalized,
          normalizeBeamCenter(savedConsole.beamCenter, {
            centerPan: normalized.centerPan,
            centerTilt: normalized.centerTilt,
          }),
        );
    return {
      ...calibrated,
      enabled: false,
    };
  });
  const [colorFx, setColorFx] = useState<ColorFxState>(() => ({
    ...normalizeColorFx(savedConsole.colorFx, initialPreset.colorFx),
    enabled: false,
  }));
  const [beamFx, setBeamFx] = useState<BeamFxState>(() => ({
    ...normalizeBeamFx(savedConsole.beamFx, initialPreset.beamFx),
    goboSpin: false,
    prism: false,
    irisPulse: false,
    uvMode: false,
  }));
  const [flashFx, setFlashFx] = useState<FlashFxState>(() => ({
    blinder: false,
    strobe: false,
    wow: false,
    strobeRate:
      typeof savedConsole.flashFx?.strobeRate === 'number' &&
      Number.isFinite(savedConsole.flashFx.strobeRate)
        ? savedConsole.flashFx.strobeRate
        : 14,
    smoke: false,
    freeze: false,
    blackout: true,
  }));

  const [bpm, setBpm] = useState<number>(() =>
    typeof savedConsole.bpm === 'number' && Number.isFinite(savedConsole.bpm)
      ? savedConsole.bpm
      : initialPreset.bpm,
  );
  const [masterDimmer, setMasterDimmer] = useState<number>(0);
  const [liveLayoutMode, setLiveLayoutMode] = useState<LiveLayoutMode>(() =>
    savedConsole.liveLayoutMode === 'fx' ||
    savedConsole.liveLayoutMode === 'split' ||
    savedConsole.liveLayoutMode === 'faders'
      ? savedConsole.liveLayoutMode
      : 'fx',
  );
  const [faderWingTab, setFaderWingTab] = useState<FaderWingTab>(() =>
    savedConsole.faderWingTab === 'groups' ||
    savedConsole.faderWingTab === 'fixtures' ||
    savedConsole.faderWingTab === 'channels' ||
    savedConsole.faderWingTab === 'dmx512' ||
    savedConsole.faderWingTab === 'universe'
      ? savedConsole.faderWingTab
      : 'groups',
  );
  const [groupDimmers, setGroupDimmers] = useState<GroupDimmerState>({
    beam: 0,
    wash: 0,
    fx: 0,
    smoke: 0,
  });
  const [fixtureDimmers, setFixtureDimmers] = useState<Record<string, number>>(() => {
    const allZero: Record<string, number> = {};
    for (const f of fixtures) {
      allZero[f.id] = 0;
    }
    return allZero;
  });
  const [fixtureMutes, setFixtureMutes] = useState<Record<string, boolean>>({});
  const [fixtureFlashes, setFixtureFlashes] = useState<Record<string, boolean>>({});
  const [fixtureColors, setFixtureColors] = useState<Record<string, string>>({});
  const [fixtureUvs, setFixtureUvs] = useState<Record<string, boolean>>({});
  const [fixtureModes, setFixtureModes] = useState<
    Record<string, FixtureOperatingMode>
  >(() =>
    isPlainObject(savedConsole.fixtureModes)
      ? (savedConsole.fixtureModes as Record<string, FixtureOperatingMode>)
      : {},
  );
  const fixtureMutesRef = useRef<Record<string, boolean>>(fixtureMutes);
  fixtureMutesRef.current = fixtureMutes;
  const fixtureColorsRef = useRef<Record<string, string>>(fixtureColors);
  fixtureColorsRef.current = fixtureColors;
  const fixtureUvsRef = useRef<Record<string, boolean>>(fixtureUvs);
  fixtureUvsRef.current = fixtureUvs;
  const fixtureModesRef = useRef<Record<string, FixtureOperatingMode>>(fixtureModes);
  fixtureModesRef.current = fixtureModes;
  const fixtureFlashesRef = useRef<Record<string, boolean>>(fixtureFlashes);
  fixtureFlashesRef.current = fixtureFlashes;
  const [rawDmxOverrides, setRawDmxOverrides] = useState<Record<number, number>>({});
  const [selectedFixtureId, setSelectedFixtureId] = useState<string | null>(null);
  const [padPalette, setPadPalette] = useState<PadPaletteSwatch[]>(
    loadSavedPadPalette,
  );
  const [padRigGroups, setPadRigGroups] = useState<Record<string, PadRigGroupId>>(
    loadSavedPadRigGroups,
  );
  const [showStage, setShowStage] = useState(true);
  const [topBarHeightPx, setTopBarHeightPx] = useState(102);
  const [padsStageStuck, setPadsStageStuck] = useState(false);
  const padsStageSentinelRef = useRef<HTMLDivElement | null>(null);
  const [opticalWindowMode, setOpticalWindowMode] = useState<'gobo' | 'prism' | null>(null);
  const [adjustFxOpen, setAdjustFxOpen] = useState(false);
  const [groupFadersOpen, setGroupFadersOpen] = useState(false);
  const [laserWindowFixtureId, setLaserWindowFixtureId] = useState<string | null>(null);
  const [fixtureFadersOpen, setFixtureFadersOpen] = useState(false);
  const [stageViewSize, setStageViewSize] =
    useState<StageVisualizerSize>('compact');
  const [liveStageHeightPx, setLiveStageHeightPx] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('lightviana_live_stage_height');
      const parsed = raw ? Number(raw) : NaN;
      return Number.isFinite(parsed)
        ? Math.max(60, Math.min(380, Math.round(parsed)))
        : 74;
    } catch {
      return 74;
    }
  });
  const [deckStageHeightPx, setDeckStageHeightPx] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('lightviana_deck_stage_height');
      const parsed = raw ? Number(raw) : NaN;
      return Number.isFinite(parsed)
        ? Math.max(60, Math.min(380, Math.round(parsed)))
        : 240;
    } catch {
      return 240;
    }
  });
  const handleChangeLiveStageHeight = useCallback((px: number) => {
    const clamped = Math.max(60, Math.min(380, Math.round(px)));
    setLiveStageHeightPx(clamped);
    try {
      localStorage.setItem('lightviana_live_stage_height', String(clamped));
    } catch {
      // ignore storage quota errors
    }
  }, []);
  const handleChangeDeckStageHeight = useCallback((px: number) => {
    const clamped = Math.max(60, Math.min(380, Math.round(px)));
    setDeckStageHeightPx(clamped);
    try {
      localStorage.setItem('lightviana_deck_stage_height', String(clamped));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  useEffect(() => {
    const isFloatingStageTab =
      activeTab === 'pads' ||
      activeTab === 'programmer' ||
      activeTab === 'bank' ||
      activeTab === 'pad';
    if (!isFloatingStageTab || !showStage) {
      setPadsStageStuck(false);
      return;
    }
    const measureHeader = () => {
      const header = document.querySelector('header');
      if (header) {
        const nextH = Math.round(header.getBoundingClientRect().height);
        if (nextH > 0) {
          setTopBarHeightPx((prev) => (prev === nextH ? prev : nextH));
        }
      }
    };
    const updateStuck = () => {
      const el = padsStageSentinelRef.current;
      if (!el) return;
      const header = document.querySelector('header');
      const h = header ? Math.round(header.getBoundingClientRect().height) : topBarHeightPx;
      const isStuck = el.getBoundingClientRect().top <= h + 8;
      setPadsStageStuck((prev) => (prev === isStuck ? prev : isStuck));
    };
    measureHeader();
    updateStuck();
    const header = document.querySelector('header');
    const ro =
      header && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            measureHeader();
            updateStuck();
          })
        : null;
    if (ro && header) ro.observe(header);
    window.addEventListener('scroll', updateStuck, {passive: true});
    window.addEventListener('resize', updateStuck, {passive: true});
    return () => {
      ro?.disconnect();
      window.removeEventListener('scroll', updateStuck);
      window.removeEventListener('resize', updateStuck);
    };
  }, [activeTab, showStage, topBarHeightPx]);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [saveModalTargetSlot, setSaveModalTargetSlot] = useState<number | null>(null);
  const [aiPresetModalOpen, setAiPresetModalOpen] = useState(false);
  const [focusBanksSignal, setFocusBanksSignal] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [audioMode, setAudioMode] = useState<AudioSourceMode>('off');
  const [audioError, setAudioError] = useState<string | null>(null);
  const [sensitivity, setSensitivity] = useState<number>(0.65);
  const [, setAudioUiTick] = useState(0);

  // Korg Pa4X MIDI Auto-Light state & engine refs (persisted in localStorage)
  const [korgConfig, setKorgConfig] = useState<KorgPa4xConfig>(() => {
    try {
      const raw = localStorage.getItem('lightviana_korg_pa4x_config_v1');
      if (!raw) return KORG_DEFAULT_CONFIG;
      const parsed = JSON.parse(raw) as Partial<KorgPa4xConfig>;
      return {...KORG_DEFAULT_CONFIG, ...parsed};
    } catch {
      return KORG_DEFAULT_CONFIG;
    }
  });
  const korgConfigRef = useRef<KorgPa4xConfig>(korgConfig);
  korgConfigRef.current = korgConfig;
  const korgEngineRef = useRef<KorgPa4xEngine | null>(null);
  if (!korgEngineRef.current) {
    korgEngineRef.current = new KorgPa4xEngine();
    korgEngineRef.current.reset(korgConfig.enabled);
  }
  const korgTelemetryRef = useRef<KorgPa4xTelemetry>({
    status: korgConfig.enabled ? 'waiting' : 'off',
    detectedBpm: null,
    activeNotesCount: 0,
    kickPulse: 0,
    snarePulse: 0,
    crashPulse: 0,
    energy: 0,
    lastMidiNoteAgoMs: null,
    simulating: false,
  });
  const lastKorgClockBpmSyncRef = useRef<number>(0);
  const korgLastPaletteApplyRef = useRef<number>(0);
  const midiDevicesRef = useRef<Array<{id: string; name: string; state: string}>>([]);

  // JAMJUM P1-mini MIDI Pad Controller state
  const [jamjumState, setJamjumState] = useState<JamjumControllerState>(() =>
    loadJamjumState(),
  );
  const [jamjumLearningPadId, setJamjumLearningPadId] = useState<string | null>(null);
  const [jamjumPressedPads, setJamjumPressedPads] = useState<Record<string, number>>({});
  const jamjumStateRef = useRef<JamjumControllerState>(jamjumState);
  jamjumStateRef.current = jamjumState;
  const jamjumLearningPadIdRef = useRef<string | null>(jamjumLearningPadId);
  jamjumLearningPadIdRef.current = jamjumLearningPadId;
  const activeTabRef = useRef<ConsoleTab>(activeTab);
  activeTabRef.current = activeTab;
  const jamjumGroupPrevRef = useRef<Record<string, number>>({});
  const jamjumPadHandlersRef = useRef<{
    press: (pad: JamjumPadConfig, velocity: number) => void;
    release: (pad: JamjumPadConfig) => void;
  }>({
    press: () => {},
    release: () => {},
  });

  useEffect(() => {
    saveJamjumState(jamjumState);
  }, [jamjumState]);

  // Multi-device Wi-Fi Sync State
  const [roomId, setRoomId] = useState<string>(initialNet.room);
  const [deviceRole, setDeviceRole] = useState<'windows' | 'android' | 'web'>(initialNet.role);
  const [deviceName, setDeviceName] = useState<string>(initialNet.name);
  const [hostServerUrl, setHostServerUrl] = useState<string>(initialNet.hostServerUrl);
  const [tabletMode, setTabletMode] = useState<boolean>(() =>
    typeof savedConsole.tabletMode === 'boolean'
      ? savedConsole.tabletMode
      : initialNet.tabletMode,
  );

  // Refs for real-time 60fps DMX engine
  const universeRef = useRef<Uint8Array>(new Uint8Array(512));
  const outputsRef = useRef<FixtureComputedOutput[]>([]);
  const beatProgressRef = useRef<number>(0);
  const audioEnergyRef = useRef<number>(0);
  const remoteAudioEnergyRef = useRef<number>(0);
  const remoteAudioTimestampRef = useRef<number>(0);
  const lastAudioSyncSentRef = useRef<number>(0);
  const spectrumRef = useRef<number[]>(Array.from({length: 24}, () => 0));
  const frozenTimeRef = useRef<number>(0);
  const tapTimesRef = useRef<number[]>([]);
  const audioEngineRef = useRef<AudioBeatEngine | null>(null);

  const smoothedRgbRef = useRef<Record<string, {r: number; g: number; b: number}>>({});

  // Temporary 2.5s DMX probe for verifying uploaded/detected fixtures before or after patching
  const [probingFixture, setProbingFixture] = useState(false);
  const fixtureProbeRef = useRef<{
    expiresAt: number;
    dmxStart: number;
    channelCount: number;
    channelLabels?: string[];
    type: FixtureType;
  } | null>(null);
  const probeTimeoutRef = useRef<number | null>(null);

  const triggerLocalProbe = useCallback(
    (req: {
      dmxStart: number;
      channelCount: number;
      channelLabels?: string[];
      type: FixtureType;
      durationMs?: number;
    }) => {
      if (probeTimeoutRef.current !== null) {
        window.clearTimeout(probeTimeoutRef.current);
        probeTimeoutRef.current = null;
      }

      if (fixtureProbeRef.current && Date.now() < fixtureProbeRef.current.expiresAt) {
        fixtureProbeRef.current = null;
        setProbingFixture(false);
        return false;
      }

      const durationMs = req.durationMs ?? 2500;
      fixtureProbeRef.current = {
        expiresAt: Date.now() + durationMs,
        dmxStart: req.dmxStart,
        channelCount: req.channelCount,
        channelLabels: req.channelLabels,
        type: req.type,
      };
      setProbingFixture(true);

      probeTimeoutRef.current = window.setTimeout(() => {
        fixtureProbeRef.current = null;
        setProbingFixture(false);
        probeTimeoutRef.current = null;
      }, durationMs);
      return true;
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (probeTimeoutRef.current !== null) {
        window.clearTimeout(probeTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    try {
      if (hostServerUrl) {
        localStorage.setItem(STORAGE_WIFI_HOST_KEY, hostServerUrl);
      } else {
        localStorage.removeItem(STORAGE_WIFI_HOST_KEY);
      }
    } catch {
      // Ignore storage failures
    }
  }, [hostServerUrl]);

  const showSnapshotRef = useRef<SyncedShowState>({
    moveFx,
    beamCenter,
    colorFx,
    flashFx,
    beamFx,
    bpm,
    masterDimmer,
    groupDimmers,
    fixtureDimmers,
    fixtureMutes,
    fixtureFlashes,
    fixtureColors,
    fixtureUvs,
    fixtureModes,
    rawDmxOverrides,
    padPalette,
    padRigGroups,
    fixtures,
    presets,
    activePresetId,
    banks,
    activeBankId,
    activeSceneId,
    autoCycleBeats,
    chases,
    selectedChaseId,
  });

  showSnapshotRef.current = {
    moveFx,
    beamCenter,
    colorFx,
    flashFx,
    beamFx,
    bpm,
    masterDimmer,
    groupDimmers,
    fixtureDimmers,
    fixtureMutes,
    fixtureFlashes,
    fixtureColors,
    fixtureUvs,
    fixtureModes,
    rawDmxOverrides,
    padPalette,
    padRigGroups,
    fixtures,
    presets,
    activePresetId,
    banks,
    activeBankId,
    activeSceneId,
    autoCycleBeats,
    chases,
    selectedChaseId,
  };

  const handleRemoteInit = useCallback((remote: SyncedShowState) => {
    const incomingCenter = isPlainObject(remote.beamCenter)
      ? normalizeBeamCenter(remote.beamCenter, beamCenterRef.current)
      : isPlainObject(remote.moveFx)
        ? normalizeBeamCenter(remote.moveFx, beamCenterRef.current)
        : null;
    if (incomingCenter) {
      beamCenterRef.current = incomingCenter;
      setBeamCenter(incomingCenter);
    }
    if (isPlainObject(remote.moveFx)) {
      const normalized = normalizeMoveFx(remote.moveFx);
      setMoveFx(
        incomingCenter ? applyBeamCenterToMoveFx(normalized, incomingCenter) : normalized,
      );
    }
    if (isPlainObject(remote.colorFx)) setColorFx(normalizeColorFx(remote.colorFx));
    if (isPlainObject(remote.flashFx)) setFlashFx(remote.flashFx);
    if (isPlainObject(remote.beamFx)) setBeamFx(normalizeBeamFx(remote.beamFx));
    if (typeof remote.bpm === 'number' && Number.isFinite(remote.bpm)) setBpm(remote.bpm);
    if (typeof remote.masterDimmer === 'number' && Number.isFinite(remote.masterDimmer)) {
      setMasterDimmer(remote.masterDimmer);
    }
    if (isPlainObject(remote.groupDimmers)) {
      setGroupDimmers({...DEFAULT_GROUP_DIMMERS, ...remote.groupDimmers});
    }
    if (isPlainObject(remote.fixtureDimmers)) setFixtureDimmers(remote.fixtureDimmers);
    if (isPlainObject(remote.fixtureMutes)) {
      fixtureMutesRef.current = remote.fixtureMutes;
      setFixtureMutes(remote.fixtureMutes);
    }
    if (isPlainObject(remote.fixtureFlashes)) {
      fixtureFlashesRef.current = remote.fixtureFlashes;
      setFixtureFlashes(remote.fixtureFlashes);
    }
    if (isPlainObject(remote.fixtureColors)) {
      fixtureColorsRef.current = remote.fixtureColors;
      setFixtureColors(remote.fixtureColors);
    }
    if (isPlainObject(remote.fixtureUvs)) {
      fixtureUvsRef.current = remote.fixtureUvs;
      setFixtureUvs(remote.fixtureUvs);
    }
    if (isPlainObject(remote.fixtureModes)) {
      fixtureModesRef.current = remote.fixtureModes;
      setFixtureModes(remote.fixtureModes);
    }
    if (isPlainObject(remote.rawDmxOverrides)) setRawDmxOverrides(remote.rawDmxOverrides);
    if (Array.isArray(remote.padPalette) && remote.padPalette.length > 0) {
      setPadPalette(savePadPalette(remote.padPalette));
    }
    if (isPlainObject(remote.padRigGroups)) {
      setPadRigGroups(savePadRigGroups(remote.padRigGroups as Record<string, PadRigGroupId>));
    }
    if (Array.isArray(remote.fixtures) && remote.fixtures.length > 0) {
      setFixtures(remote.fixtures);
    }
    if (Array.isArray(remote.presets) && remote.presets.length > 0) {
      const cleanPresets = normalizePresetsList(remote.presets);
      if (cleanPresets.length > 0) {
        setPresets(
          incomingCenter
            ? applyBeamCenterToPresets(cleanPresets, incomingCenter)
            : cleanPresets,
        );
      }
    }
    if (Array.isArray(remote.banks) && remote.banks.length > 0) {
      const cleanBanks = normalizeBanksList(remote.banks);
      if (cleanBanks.length > 0) {
        setBanks(
          incomingCenter
            ? applyBeamCenterToBanks(cleanBanks, incomingCenter)
            : cleanBanks,
        );
      }
    }
    if (Array.isArray(remote.chases)) {
      const cleanChases = normalizeChasesList(remote.chases);
      if (cleanChases.length > 0) setChases(cleanChases);
    }
    if (remote.selectedChaseId !== undefined) setSelectedChaseId(remote.selectedChaseId);
    if (remote.activeBankId !== undefined) setActiveBankId(remote.activeBankId);
    if (remote.activeSceneId !== undefined) setActiveSceneId(remote.activeSceneId);
    if (typeof remote.autoCycleBeats === 'number') setAutoCycleBeats(remote.autoCycleBeats);
    if (remote.activePresetId !== undefined) setActivePresetId(remote.activePresetId);
  }, []);

  const handleRemotePatch = useCallback((patch: Partial<SyncedShowState>) => {
    const incomingCenter = isPlainObject(patch.beamCenter)
      ? normalizeBeamCenter(patch.beamCenter, beamCenterRef.current)
      : null;
    if (incomingCenter) {
      beamCenterRef.current = incomingCenter;
      setBeamCenter(incomingCenter);
    }
    if (isPlainObject(patch.moveFx)) {
      const normalized = normalizeMoveFx(patch.moveFx);
      setMoveFx(
        incomingCenter ? applyBeamCenterToMoveFx(normalized, incomingCenter) : normalized,
      );
    } else if (incomingCenter) {
      setMoveFx((prev) => applyBeamCenterToMoveFx(prev, incomingCenter));
    }
    if (isPlainObject(patch.colorFx)) setColorFx(normalizeColorFx(patch.colorFx));
    if (isPlainObject(patch.flashFx)) setFlashFx(patch.flashFx);
    if (isPlainObject(patch.beamFx)) setBeamFx(normalizeBeamFx(patch.beamFx));
    if (typeof patch.bpm === 'number' && Number.isFinite(patch.bpm)) setBpm(patch.bpm);
    if (typeof patch.masterDimmer === 'number' && Number.isFinite(patch.masterDimmer)) {
      setMasterDimmer(patch.masterDimmer);
    }
    if (isPlainObject(patch.groupDimmers)) {
      setGroupDimmers({...DEFAULT_GROUP_DIMMERS, ...patch.groupDimmers});
    }
    if (isPlainObject(patch.fixtureDimmers)) setFixtureDimmers(patch.fixtureDimmers);
    if (isPlainObject(patch.fixtureMutes)) {
      fixtureMutesRef.current = patch.fixtureMutes;
      setFixtureMutes(patch.fixtureMutes);
    }
    if (isPlainObject(patch.fixtureFlashes)) {
      fixtureFlashesRef.current = patch.fixtureFlashes;
      setFixtureFlashes(patch.fixtureFlashes);
    }
    if (isPlainObject(patch.fixtureColors)) {
      fixtureColorsRef.current = patch.fixtureColors;
      setFixtureColors(patch.fixtureColors);
    }
    if (isPlainObject(patch.fixtureUvs)) {
      fixtureUvsRef.current = patch.fixtureUvs;
      setFixtureUvs(patch.fixtureUvs);
    }
    if (isPlainObject(patch.fixtureModes)) {
      fixtureModesRef.current = patch.fixtureModes;
      setFixtureModes(patch.fixtureModes);
    }
    if (isPlainObject(patch.rawDmxOverrides)) setRawDmxOverrides(patch.rawDmxOverrides);
    if (Array.isArray(patch.padPalette) && patch.padPalette.length > 0) {
      setPadPalette(savePadPalette(patch.padPalette));
    }
    if (isPlainObject(patch.padRigGroups)) {
      setPadRigGroups(savePadRigGroups(patch.padRigGroups as Record<string, PadRigGroupId>));
    }
    if (Array.isArray(patch.fixtures)) setFixtures(patch.fixtures);
    if (Array.isArray(patch.presets)) {
      const cleanPresets = normalizePresetsList(patch.presets);
      setPresets(
        incomingCenter
          ? applyBeamCenterToPresets(cleanPresets, incomingCenter)
          : cleanPresets,
      );
    } else if (incomingCenter) {
      setPresets((prev) => applyBeamCenterToPresets(prev, incomingCenter));
    }
    if (Array.isArray(patch.banks)) {
      const cleanBanks = normalizeBanksList(patch.banks);
      setBanks(
        incomingCenter ? applyBeamCenterToBanks(cleanBanks, incomingCenter) : cleanBanks,
      );
    } else if (incomingCenter) {
      setBanks((prev) => applyBeamCenterToBanks(prev, incomingCenter));
    }
    if (Array.isArray(patch.chases)) {
      setChases(normalizeChasesList(patch.chases));
    }
    if (patch.selectedChaseId !== undefined) setSelectedChaseId(patch.selectedChaseId);
    if (patch.activeBankId !== undefined) setActiveBankId(patch.activeBankId);
    if (patch.activeSceneId !== undefined) setActiveSceneId(patch.activeSceneId);
    if (typeof patch.autoCycleBeats === 'number') setAutoCycleBeats(patch.autoCycleBeats);
    if (patch.activePresetId !== undefined) setActivePresetId(patch.activePresetId);
  }, []);

  const {
    status: syncStatus,
    devices,
    selfId,
    apiBaseUrl,
    mixedContentBlocked,
    sendPatch,
    sendSeed,
    sendProbe,
    sendAudioSync,
    sendDeviceStatus,
  } = useRealtimeSync({
    roomId,
    deviceName,
    deviceRole,
    hostServerUrl,
    getSeedState: () => showSnapshotRef.current,
    onRemoteInit: handleRemoteInit,
    onRemotePatch: handleRemotePatch,
    onRemoteProbe: (probe) => {
      triggerLocalProbe({
        dmxStart: probe.dmxStart,
        channelCount: probe.channelCount,
        channelLabels: probe.channelLabels,
        type: probe.type,
        durationMs: probe.durationMs,
      });
    },
    onRemoteAudioSync: (energy) => {
      remoteAudioEnergyRef.current = energy;
      remoteAudioTimestampRef.current = performance.now();
    },
  });

  const sendAudioSyncRef = useRef(sendAudioSync);
  sendAudioSyncRef.current = sendAudioSync;
  const sendPatchRef = useRef(sendPatch);
  sendPatchRef.current = sendPatch;

  const handleUpdateFixturePosition = useCallback(
    (fixtureId: string, xPos: number, yPos: number, commit = false) => {
      const nx = Number(Math.max(0.04, Math.min(0.96, xPos)).toFixed(3));
      const ny = Number(Math.max(0.08, Math.min(0.92, yPos)).toFixed(3));
      setFixtures((prev) => {
        const next = prev.map((f) =>
          f.id === fixtureId ? {...f, xPos: nx, yPos: ny} : f,
        );
        if (commit) {
          sendPatchRef.current({fixtures: next});
        }
        return next;
      });
    },
    [],
  );

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const baseTitle = t.appTitle.replace(/^LightViana DMX\s*[—-]\s*/i, '');
      document.title = `LightViana DMX ${appVersion} — ${baseTitle}`;
    }
  }, [appVersion, t.appTitle]);

  useEffect(() => {
    const baked = readBakedAppVersion();
    if (baked) {
      setAppVersion(baked);
      return;
    }

    const onVersionUpdated = (e: Event) => {
      const detail = (
        e as CustomEvent<{versionTag?: string; currentVersionTag?: string}>
      ).detail;
      const next = detail?.currentVersionTag || detail?.versionTag;
      if (next) {
        setAppVersion(next);
      }
    };
    window.addEventListener('lightviana:version-updated', onVersionUpdated);

    const isFile =
      typeof window !== 'undefined' && window.location.protocol === 'file:';
    const win32Standalone =
      typeof window !== 'undefined' &&
      Boolean(
        (window as unknown as {__lightvianaWin32Standalone?: boolean})
          .__lightvianaWin32Standalone,
      );

    if ((!isFile && !win32Standalone) || apiBaseUrl) {
      let cancelled = false;
      void fetch(`${apiBaseUrl}/api/installer/capabilities`, {cache: 'no-store'})
        .then((res) => (res.ok ? res.json() : null))
        .then(
          (
            data: {
              versionStatus?: {
                currentVersionTag?: string;
                lastVersionTag?: string | null;
                nextVersionTag?: string;
              };
            } | null,
          ) => {
            if (cancelled || !data?.versionStatus) return;
            const resolved =
              data.versionStatus.currentVersionTag ||
              data.versionStatus.nextVersionTag ||
              data.versionStatus.lastVersionTag;
            if (resolved) setAppVersion(resolved);
          },
        )
        .catch(() => {
          // Keep current version fallback
        });
      return () => {
        cancelled = true;
        window.removeEventListener('lightviana:version-updated', onVersionUpdated);
      };
    }

    return () => {
      window.removeEventListener('lightviana:version-updated', onVersionUpdated);
    };
  }, [apiBaseUrl]);

  const handleProbeFixture = useCallback(
    (req: {
      dmxStart: number;
      channelCount: number;
      channelLabels?: string[];
      type: FixtureType;
    }) => {
      const started = triggerLocalProbe(req);
      if (started) {
        sendProbe({
          fixtureId: `probe-${req.dmxStart}`,
          dmxStart: req.dmxStart,
          channelCount: req.channelCount,
          label: `CH ${req.dmxStart}`,
          channelLabels: req.channelLabels,
          type: req.type,
          durationMs: 2500,
        });
      }
    },
    [sendProbe, triggerLocalProbe],
  );

  const stateRef = useRef({
    fixtures,
    banks,
    chases,
    selectedChaseId,
    chaseStatus,
    moveFx,
    colorFx,
    flashFx,
    beamFx,
    bpm,
    masterDimmer,
    groupDimmers,
    fixtureDimmers,
    fixtureMutes,
    fixtureFlashes,
    fixtureColors,
    fixtureUvs,
    fixtureModes,
    rawDmxOverrides,
    audioMode,
    sensitivity,
    activePresetId,
    activeSceneId,
  });

  stateRef.current = {
    fixtures,
    banks,
    chases,
    selectedChaseId,
    chaseStatus,
    moveFx,
    colorFx,
    flashFx,
    beamFx,
    bpm,
    masterDimmer,
    groupDimmers,
    fixtureDimmers,
    fixtureMutes,
    fixtureFlashes,
    fixtureColors,
    fixtureUvs,
    fixtureModes,
    rawDmxOverrides,
    audioMode,
    sensitivity,
    activePresetId,
    activeSceneId,
  };

  const forceStrictBlackout = useCallback(() => {
    if (probeTimeoutRef.current !== null) {
      window.clearTimeout(probeTimeoutRef.current);
      probeTimeoutRef.current = null;
    }
    fixtureProbeRef.current = null;
    setProbingFixture(false);

    chaseEngineRef.current = createInitialChaseEngineState();
    chaseProgressRef.current = {fadeProgress: 0, stepProgress: 0, activeStepIndex: 0};
    preChaseConsoleRef.current = null;
    stateRef.current.chaseStatus = 'stopped';
    setChaseStatus('stopped');
    setChaseActiveStepIndex(0);
    setChaseActiveSceneId(null);

    universeRef.current.fill(0);
    fixtureFlashesRef.current = {};
    setFixtureFlashes({});

    const nextFlash: FlashFxState = {
      ...stateRef.current.flashFx,
      blackout: true,
      blinder: false,
      strobe: false,
      wow: false,
      smoke: false,
      freeze: false,
    };
    stateRef.current.flashFx = nextFlash;
    stateRef.current.fixtureFlashes = {};
    setFlashFx(nextFlash);
    sendPatchRef.current({flashFx: nextFlash, fixtureFlashes: {}});
  }, []);

  const usbDmx = useUsbDmxOutput(universeRef, fixtures, forceStrictBlackout);

  useEffect(() => {
    if (syncStatus !== 'connected') return;
    sendDeviceStatus({
      usbDmxConnected: usbDmx.status === 'streaming',
      audioMode,
    });
  }, [syncStatus, usbDmx.status, audioMode, sendDeviceStatus]);

  // Persist fixtures & presets cleanly
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FIXTURES_KEY, JSON.stringify(fixtures));
    } catch {
      // Ignore storage quota errors
    }
  }, [fixtures]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PRESETS_KEY, JSON.stringify(presets));
    } catch {
      // Ignore storage quota errors
    }
  }, [presets]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BANKS_KEY, JSON.stringify(banks));
    } catch {
      // Ignore storage quota errors
    }
  }, [banks]);

  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_BEAM_XY_HOME_KEY) !== 'applied') {
        localStorage.setItem(STORAGE_BEAM_XY_HOME_KEY, 'applied');
      }
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CHASES_KEY, JSON.stringify(chases));
    } catch {
      // Ignore storage quota errors
    }
  }, [chases]);

  useEffect(() => {
    return () => {
      if (centerPersistTimerRef.current !== null) {
        window.clearTimeout(centerPersistTimerRef.current);
      }
    };
  }, []);

  // Persist active console parameters locally so offline reloads keep exact faders, FX, and overrides
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const snapshot: PersistedConsoleState = {
          activePresetId,
          activeBankId,
          activeSceneId,
          selectedChaseId,
          autoCycleBeats,
          beamCenter,
          moveFx,
          colorFx,
          beamFx,
          flashFx: {
            ...flashFx,
            blinder: false,
            strobe: false,
            wow: false,
            smoke: false,
          },
          bpm,
          masterDimmer,
          liveLayoutMode,
          faderWingTab,
          groupDimmers,
          fixtureDimmers,
          fixtureMutes,
          fixtureColors,
          fixtureUvs,
          fixtureModes,
          rawDmxOverrides,
          tabletMode,
        };
        localStorage.setItem(STORAGE_CONSOLE_STATE_KEY, JSON.stringify(snapshot));
      } catch {
        // Ignore storage quota errors
      }
    }, 220);
    return () => window.clearTimeout(timer);
  }, [
    activePresetId,
    activeBankId,
    activeSceneId,
    selectedChaseId,
    autoCycleBeats,
    beamCenter,
    moveFx,
    colorFx,
    beamFx,
    flashFx,
    bpm,
    masterDimmer,
    liveLayoutMode,
    faderWingTab,
    groupDimmers,
    fixtureDimmers,
    fixtureMutes,
    fixtureColors,
    fixtureUvs,
    fixtureModes,
    rawDmxOverrides,
    tabletMode,
  ]);

  // Audio Beat Engine lifecycle
  const handleChangeAudioMode = useCallback(async (nextMode: AudioSourceMode) => {
    setAudioError(null);
    if (!audioEngineRef.current) {
      audioEngineRef.current = new AudioBeatEngine();
    }
    const engine = audioEngineRef.current;

    if (nextMode === 'off') {
      engine.stop();
      setAudioMode('off');
      return;
    }

    if (nextMode === 'synth') {
      engine.startSynth(() => stateRef.current.bpm);
      setAudioMode('synth');
      return;
    }

    if (nextMode === 'mic') {
      try {
        await engine.startMic();
        setAudioMode('mic');
      } catch {
        engine.stop();
        setAudioMode('off');
        setAudioError(t.audioMicError);
      }
    }
  }, [t.audioMicError]);

  useEffect(() => {
    return () => {
      audioEngineRef.current?.stop();
    };
  }, []);

  const dmxLoopStartMsRef = useRef<number>(
    typeof performance !== 'undefined' ? performance.now() : 0,
  );

  const handleUpdateKorgConfig = useCallback((partial: Partial<KorgPa4xConfig>) => {
    setKorgConfig((prev) => {
      const next: KorgPa4xConfig = {...prev, ...partial};
      korgConfigRef.current = next;
      try {
        localStorage.setItem('lightviana_korg_pa4x_config_v1', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      if (partial.enabled !== undefined && partial.enabled !== prev.enabled) {
        korgEngineRef.current?.reset(next.enabled);
        korgTelemetryRef.current = {
          status: next.enabled ? 'waiting' : 'off',
          detectedBpm: null,
          activeNotesCount: 0,
          kickPulse: 0,
          snarePulse: 0,
          crashPulse: 0,
          energy: 0,
          lastMidiNoteAgoMs: null,
          simulating: false,
        };
      }
      return next;
    });
  }, []);

  const applyKorgWhiteEnd = useCallback(() => {
    const s = stateRef.current;
    const cfg = korgConfigRef.current;
    const whiteTuple: [string, string, string] = [
      KORG_WHITE_PALETTE[0] || '#FFFFFF',
      KORG_WHITE_PALETTE[1] || '#FFFFFF',
      KORG_WHITE_PALETTE[2] || '#FFFFFF',
    ];
    const nextFlash: FlashFxState = {
      ...s.flashFx,
      strobe: false,
      blinder: false,
      blackout: false,
      smoke: false,
      freeze: false,
    };
    const nextColorFx: ColorFxState = {
      ...s.colorFx,
      enabled: true,
      pattern: 'static_wash',
      colors: whiteTuple,
    };
    const nextBeamFx: BeamFxState = {
      ...s.beamFx,
      uvMode: false,
    };
    const nextMaster = Math.max(20, Math.min(100, Math.round(cfg.whiteEndLevel)));
    const nextGroupDimmers: GroupDimmerState = {
      ...s.groupDimmers,
      beam: 100,
      wash: 100,
      fx: 100,
    };
    const nextMoveFx: MoveFxState = cfg.calmMoveOnEnd
      ? {...s.moveFx, enabled: false}
      : s.moveFx;

    fixtureColorsRef.current = {};
    fixtureUvsRef.current = {};

    setActivePresetId(null);
    setFlashFx(nextFlash);
    setFixtureFlashes({});
    setColorFx(nextColorFx);
    setBeamFx(nextBeamFx);
    setMasterDimmer(nextMaster);
    setGroupDimmers(nextGroupDimmers);
    setFixtureColors({});
    setFixtureUvs({});
    if (cfg.calmMoveOnEnd) {
      setMoveFx(nextMoveFx);
    }

    sendPatchRef.current({
      activePresetId: null,
      flashFx: nextFlash,
      fixtureFlashes: {},
      colorFx: nextColorFx,
      beamFx: nextBeamFx,
      masterDimmer: nextMaster,
      groupDimmers: nextGroupDimmers,
      fixtureColors: {},
      fixtureUvs: {},
      ...(cfg.calmMoveOnEnd ? {moveFx: nextMoveFx} : {}),
    });
  }, []);

  const applyKorgPlayingPalette = useCallback((palette: string[], isSongStart: boolean) => {
    const s = stateRef.current;
    const tuple: [string, string, string] = [
      palette[0] || '#00B4FF',
      palette[1] || '#0055FF',
      palette[2] || '#00E5FF',
    ];
    const nextColorFx: ColorFxState = {
      ...s.colorFx,
      enabled: true,
      pattern: isSongStart
        ? 'rainbow'
        : s.colorFx.pattern === 'static_wash'
          ? 'dual_chase'
          : s.colorFx.pattern,
      colors: tuple,
    };

    if (isSongStart) {
      const nextFlash: FlashFxState = {
        ...s.flashFx,
        blackout: false,
        freeze: false,
      };
      const nextMoveFx: MoveFxState = {...s.moveFx, enabled: true};
      const nextMaster = s.masterDimmer < 70 ? 100 : s.masterDimmer;
      fixtureColorsRef.current = {};
      fixtureUvsRef.current = {};
      setActivePresetId(null);
      setFlashFx(nextFlash);
      setFixtureFlashes({});
      setColorFx(nextColorFx);
      setMoveFx(nextMoveFx);
      setMasterDimmer(nextMaster);
      setFixtureColors({});
      setFixtureUvs({});
      sendPatchRef.current({
        activePresetId: null,
        flashFx: nextFlash,
        fixtureFlashes: {},
        colorFx: nextColorFx,
        moveFx: nextMoveFx,
        masterDimmer: nextMaster,
        fixtureColors: {},
        fixtureUvs: {},
      });
    } else {
      setColorFx(nextColorFx);
      sendPatchRef.current({colorFx: nextColorFx});
    }
  }, []);

  const applyKorgWhiteEndRef = useRef(applyKorgWhiteEnd);
  applyKorgWhiteEndRef.current = applyKorgWhiteEnd;
  const applyKorgPlayingPaletteRef = useRef(applyKorgPlayingPalette);
  applyKorgPlayingPaletteRef.current = applyKorgPlayingPalette;

  const handleKorgStartDemo = useCallback(() => {
    if (!korgConfigRef.current.enabled) {
      const next: KorgPa4xConfig = {...korgConfigRef.current, enabled: true};
      korgConfigRef.current = next;
      setKorgConfig(next);
      try {
        localStorage.setItem('lightviana_korg_pa4x_config_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      korgEngineRef.current?.reset(true);
    }
    korgEngineRef.current?.startSimulation(performance.now());
    applyKorgPlayingPaletteRef.current(KORG_SHOW_PALETTES[0], true);
  }, []);

  const handleKorgTriggerWhiteEnd = useCallback(() => {
    korgEngineRef.current?.stopSimulationToWhite(performance.now());
    korgTelemetryRef.current = {
      ...korgTelemetryRef.current,
      status: 'ended_white',
      simulating: false,
      activeNotesCount: 0,
      kickPulse: 0,
      snarePulse: 0,
      crashPulse: 0,
      energy: 0,
    };
    applyKorgWhiteEndRef.current();
  }, []);

  // Main DMX Engine frame runner (invoked by rAF when visible and Web Worker when minimized)
  const runDmxFrameTick = useCallback((nowMs: number) => {
    const s = stateRef.current;
    const elapsedSec = (nowMs - dmxLoopStartMsRef.current) / 1000;

      // Sample audio beat engine (or live synced remote beat pulse over Wi-Fi)
      const audioFrame = audioEngineRef.current
        ? audioEngineRef.current.sample(s.audioMode, s.sensitivity)
        : {energy: 0, isBeat: false, spectrum: spectrumRef.current};

      // Sample Korg Pa4X MIDI Auto-Light engine (runs simultaneously with X-Touch)
      const korgCfg = korgConfigRef.current;
      const korgFrame = korgEngineRef.current
        ? korgEngineRef.current.sample(nowMs, korgCfg, s.bpm)
        : null;
      if (korgFrame) {
        korgTelemetryRef.current = {
          status: korgFrame.status,
          detectedBpm: korgFrame.detectedBpm,
          activeNotesCount: korgFrame.activeNotesCount,
          kickPulse: korgFrame.kickPulse,
          snarePulse: korgFrame.snarePulse,
          crashPulse: korgFrame.crashPulse,
          energy: korgFrame.energy,
          lastMidiNoteAgoMs: korgFrame.lastMidiNoteAgoMs,
          simulating: korgFrame.simulating,
        };
      }
      const korgPlaying = Boolean(
        korgCfg.enabled && korgFrame && korgFrame.status === 'playing',
      );

      const hasFreshRemoteAudio =
        s.audioMode === 'off' && nowMs - remoteAudioTimestampRef.current < 350;
      let effectiveAudioEnergy =
        s.audioMode !== 'off'
          ? audioFrame.energy
          : hasFreshRemoteAudio
            ? remoteAudioEnergyRef.current
            : 0;
      let effectiveAudioPulseActive =
        s.audioMode !== 'off' || hasFreshRemoteAudio;

      if (korgPlaying && korgFrame) {
        effectiveAudioEnergy = Math.max(effectiveAudioEnergy, korgFrame.energy);
        effectiveAudioPulseActive = true;

        if (
          korgCfg.autoBpmFromClock &&
          korgFrame.detectedBpm &&
          Math.abs(korgFrame.detectedBpm - s.bpm) >= 2 &&
          nowMs - lastKorgClockBpmSyncRef.current >= 800
        ) {
          lastKorgClockBpmSyncRef.current = nowMs;
          const nextBpm = korgFrame.detectedBpm;
          window.setTimeout(() => {
            setBpm(nextBpm);
            sendPatchRef.current({bpm: nextBpm});
          }, 0);
        }

        if (korgFrame.startedSong) {
          const palette = korgFrame.suggestedPalette;
          korgLastPaletteApplyRef.current = nowMs;
          window.setTimeout(() => {
            applyKorgPlayingPaletteRef.current(palette, true);
          }, 0);
        } else if (
          korgFrame.shouldChangeColor &&
          nowMs - korgLastPaletteApplyRef.current >= 900
        ) {
          const palette = korgFrame.suggestedPalette;
          korgLastPaletteApplyRef.current = nowMs;
          window.setTimeout(() => {
            applyKorgPlayingPaletteRef.current(palette, false);
          }, 0);
        }
      }

      if (korgCfg.enabled && korgFrame?.endedSong && korgCfg.whiteOnEnd) {
        window.setTimeout(() => {
          applyKorgWhiteEndRef.current();
        }, 0);
      }

      if (s.audioMode !== 'off' && nowMs - lastAudioSyncSentRef.current >= 66) {
        lastAudioSyncSentRef.current = nowMs;
        sendAudioSyncRef.current(audioFrame.energy, audioFrame.isBeat);
      }

      audioEnergyRef.current = effectiveAudioEnergy;
      spectrumRef.current =
        s.audioMode === 'off' && korgPlaying && korgFrame
          ? korgFrame.spectrum
          : audioFrame.spectrum;

      // Beat progress bar (0..1)
      const beatsPerSec = s.bpm / 60;
      beatProgressRef.current = (elapsedSec * beatsPerSec) % 1;

      const activeTimeSec = s.flashFx.freeze ? frozenTimeRef.current : elapsedSec;
      if (!s.flashFx.freeze) {
        frozenTimeRef.current = elapsedSec;
      }

      const stopChaseFromEngineRef = stopChaseRef.current;
      let chaseFrameResult: {universe: Uint8Array; outputs: FixtureComputedOutput[]} | null = null;
      if (s.chaseStatus === 'playing' || s.chaseStatus === 'paused') {
        const runningChase =
          s.chases.find((c) => c.id === chaseEngineRef.current.chaseId) ||
          s.chases.find((c) => c.id === s.selectedChaseId) ||
          s.chases[0];
        if (runningChase && runningChase.steps.length > 0) {
          const outcome = advanceAndEvaluateChaseTick(
            chaseEngineRef.current,
            runningChase,
            s.fixtures,
            s.banks,
            nowMs,
            activeTimeSec,
            s.flashFx.blackout,
            Math.random,
            beamCenterRef.current,
          );
          if (outcome) {
            chaseProgressRef.current = {
              fadeProgress: outcome.fadeProgress,
              stepProgress: outcome.stepProgress,
              activeStepIndex: chaseEngineRef.current.activeStepIndex,
            };
            chaseFrameResult = {
              universe: outcome.universe,
              outputs: outcome.outputs,
            };
            if (outcome.finished) {
              chaseEngineRef.current.status = 'stopped';
              stateRef.current.chaseStatus = 'stopped';
              window.setTimeout(() => {
                stopChaseFromEngineRef(runningChase.stopBehavior);
              }, 0);
            } else if (outcome.stepChanged) {
              const nextIdx = chaseEngineRef.current.activeStepIndex;
              const nextSceneId = outcome.activeSceneId;
              setChaseActiveStepIndex(nextIdx);
              setChaseActiveSceneId(nextSceneId);
            }
          }
        }
      }

      const frameFlashFx: FlashFxState =
        korgPlaying && korgFrame && (korgFrame.snareStrobeBurst || korgFrame.crashBlinderBurst)
          ? {
              ...s.flashFx,
              strobe: s.flashFx.strobe || korgFrame.snareStrobeBurst,
              blinder: s.flashFx.blinder || korgFrame.crashBlinderBurst,
            }
          : s.flashFx;

      const result = computeDmxFrame({
        fixtures: s.fixtures,
        moveFx: applyBeamCenterToMoveFx(s.moveFx, beamCenterRef.current),
        colorFx: s.colorFx,
        flashFx: frameFlashFx,
        beamFx: s.beamFx,
        bpm: s.bpm,
        masterDimmer: s.masterDimmer,
        groupDimmers: s.groupDimmers,
        fixtureDimmers: s.fixtureDimmers,
        fixtureMutes: s.fixtureMutes,
        fixtureFlashes: s.fixtureFlashes,
        fixtureColors: s.fixtureColors,
        fixtureUvs: s.fixtureUvs,
        fixtureModes: s.fixtureModes,
        rawDmxOverrides: s.rawDmxOverrides,
        timeSec: activeTimeSec,
        audioEnergy: effectiveAudioEnergy,
        audioPulseActive: effectiveAudioPulseActive,
      });

      // Smooth RGB transitions according to the Color Fade fader (0 = instant, 100 = slow glide)
      const fadeFactor =
        s.flashFx.blinder ||
        s.flashFx.strobe ||
        s.flashFx.blackout ||
        (!s.colorFx.enabled && s.masterDimmer <= 0) ||
        s.colorFx.fade <= 2
          ? 1
          : Math.max(0.035, 1 - (s.colorFx.fade / 100) * 0.94);

      for (let i = 0; i < result.outputs.length; i += 1) {
        const out = result.outputs[i];
        const prev = smoothedRgbRef.current[out.fixtureId];
        if (!prev || fadeFactor >= 1) {
          smoothedRgbRef.current[out.fixtureId] = {r: out.r, g: out.g, b: out.b};
        } else {
          const nr = prev.r + (out.r - prev.r) * fadeFactor;
          const ng = prev.g + (out.g - prev.g) * fadeFactor;
          const nb = prev.b + (out.b - prev.b) * fadeFactor;
          prev.r = nr;
          prev.g = ng;
          prev.b = nb;
          out.r = Math.round(nr);
          out.g = Math.round(ng);
          out.b = Math.round(nb);

          const fx = s.fixtures[i];
          if (fx) {
            const ch = fx.dmxStart - 1;
            const isFxUv = Boolean(s.fixtureUvs?.[fx.id]);
            const hasCustomHex = Boolean(s.fixtureColors?.[fx.id]);
            if (fx.type === 'moving_head') {
              if (fx.channelLabels && fx.channelLabels.length > 0) {
                const roles = fx.channelLabels
                  .slice(0, fx.channelCount)
                  .map((lbl) => resolveFixtureChannelRole(lbl));
                const scale = roles.includes('dimmer') ? 1 : out.dimmer;
                const pureUvOnly = isFxUv && !hasCustomHex && roles.includes('uv');
                const {
                  white: smoothW,
                  amber: smoothAmber,
                  uv: smoothUv,
                } = deriveLedParAuxChannels(out.r, out.g, out.b, out.w, {
                  blinderActive: s.flashFx.blinder && !s.flashFx.blackout,
                  emberActive: s.colorFx.pattern === 'ember',
                  uvMode: s.beamFx.uvMode,
                  fixtureUvActive: isFxUv,
                  hasCustomHex,
                  isFlashing: Boolean(s.fixtureFlashes?.[fx.id]),
                });
                roles.forEach((role, offset) => {
                  if (ch + offset >= 512) return;
                  if (typeof s.rawDmxOverrides[fx.dmxStart + offset] === 'number') return;
                  if (role === 'red') result.universe[ch + offset] = pureUvOnly ? 0 : Math.round(out.r * scale);
                  else if (role === 'green') result.universe[ch + offset] = pureUvOnly ? 0 : Math.round(out.g * scale);
                  else if (role === 'blue') result.universe[ch + offset] = pureUvOnly ? 0 : Math.round(out.b * scale);
                  else if (role === 'white') result.universe[ch + offset] = pureUvOnly ? 0 : Math.round(smoothW * scale);
                  else if (role === 'amber') result.universe[ch + offset] = pureUvOnly ? 0 : Math.round(smoothAmber * scale);
                  else if (role === 'uv') result.universe[ch + offset] = Math.round(smoothUv * scale);
                  else if (role === 'color_wheel') {
                    result.universe[ch + offset] = mapRgbToColorWheelDmx(
                      fx,
                      out.r,
                      out.g,
                      out.b,
                      {isBlack: out.dimmer <= 0.005},
                    );
                  }
                });
              } else if (ch + 8 < 512) {
                if (typeof s.rawDmxOverrides[fx.dmxStart + 6] !== 'number') {
                  result.universe[ch + 6] = Math.round(out.r * out.dimmer);
                }
                if (typeof s.rawDmxOverrides[fx.dmxStart + 7] !== 'number') {
                  result.universe[ch + 7] = Math.round(out.g * out.dimmer);
                }
                if (typeof s.rawDmxOverrides[fx.dmxStart + 8] !== 'number') {
                  result.universe[ch + 8] = Math.round(out.b * out.dimmer);
                }
              }
            } else if (fx.type === 'led_par' || fx.type === 'pixel_bar') {
                const {
                  white: smoothW,
                  amber: smoothAmber,
                  uv: smoothUv,
                } = deriveLedParAuxChannels(out.r, out.g, out.b, out.w, {
                  blinderActive: s.flashFx.blinder && !s.flashFx.blackout,
                  emberActive: s.colorFx.pattern === 'ember',
                  uvMode: s.beamFx.uvMode,
                  fixtureUvActive: isFxUv,
                  hasCustomHex,
                  isFlashing: Boolean(s.fixtureFlashes?.[fx.id]),
                });

                if (fx.channelLabels && fx.channelLabels.length > 0) {
                  const roles = fx.channelLabels
                    .slice(0, fx.channelCount)
                    .map((lbl) => resolveFixtureChannelRole(lbl));
                  const scale = roles.includes('dimmer') ? 1 : out.dimmer;
                  const pureUvOnly = isFxUv && !hasCustomHex && roles.includes('uv');
                  roles.forEach((role, offset) => {
                    if (ch + offset >= 512) return;
                    if (typeof s.rawDmxOverrides[fx.dmxStart + offset] === 'number') return;
                    if (role === 'red') result.universe[ch + offset] = pureUvOnly ? 0 : Math.round(out.r * scale);
                    else if (role === 'green') result.universe[ch + offset] = pureUvOnly ? 0 : Math.round(out.g * scale);
                    else if (role === 'blue') result.universe[ch + offset] = pureUvOnly ? 0 : Math.round(out.b * scale);
                    else if (role === 'white') result.universe[ch + offset] = pureUvOnly ? 0 : Math.round(smoothW * scale);
                    else if (role === 'amber') result.universe[ch + offset] = pureUvOnly ? 0 : Math.round(smoothAmber * scale);
                    else if (role === 'uv') result.universe[ch + offset] = Math.round(smoothUv * scale);
                  });
                } else if (fx.type === 'led_par' && fx.channelCount === 6 && ch + 5 < 512) {
                  const pureUvOnly = isFxUv && !hasCustomHex;
                  const scale = out.dimmer;
                  if (typeof s.rawDmxOverrides[fx.dmxStart + 0] !== 'number') {
                    result.universe[ch + 0] = pureUvOnly ? 0 : Math.round(out.r * scale);
                  }
                  if (typeof s.rawDmxOverrides[fx.dmxStart + 1] !== 'number') {
                    result.universe[ch + 1] = pureUvOnly ? 0 : Math.round(out.g * scale);
                  }
                  if (typeof s.rawDmxOverrides[fx.dmxStart + 2] !== 'number') {
                    result.universe[ch + 2] = pureUvOnly ? 0 : Math.round(out.b * scale);
                  }
                  if (typeof s.rawDmxOverrides[fx.dmxStart + 3] !== 'number') {
                    result.universe[ch + 3] = pureUvOnly ? 0 : Math.round(smoothW * scale);
                  }
                  if (typeof s.rawDmxOverrides[fx.dmxStart + 4] !== 'number') {
                    result.universe[ch + 4] = pureUvOnly ? 0 : Math.round(smoothAmber * scale);
                  }
                  if (typeof s.rawDmxOverrides[fx.dmxStart + 5] !== 'number') {
                    result.universe[ch + 5] = Math.round(smoothUv * scale);
                  }
                } else if (fx.type === 'led_par' && fx.channelCount >= 8 && ch + 6 < 512) {
                  const pureUvOnly = isFxUv && !hasCustomHex;
                  if (typeof s.rawDmxOverrides[fx.dmxStart + 1] !== 'number') {
                    result.universe[ch + 1] = pureUvOnly ? 0 : out.r;
                  }
                  if (typeof s.rawDmxOverrides[fx.dmxStart + 2] !== 'number') {
                    result.universe[ch + 2] = pureUvOnly ? 0 : out.g;
                  }
                  if (typeof s.rawDmxOverrides[fx.dmxStart + 3] !== 'number') {
                    result.universe[ch + 3] = pureUvOnly ? 0 : out.b;
                  }
                  if (typeof s.rawDmxOverrides[fx.dmxStart + 4] !== 'number') {
                    result.universe[ch + 4] = pureUvOnly ? 0 : smoothW;
                  }
                  if (typeof s.rawDmxOverrides[fx.dmxStart + 5] !== 'number') {
                    result.universe[ch + 5] = pureUvOnly ? 0 : smoothAmber;
                  }
                  if (typeof s.rawDmxOverrides[fx.dmxStart + 6] !== 'number') {
                    result.universe[ch + 6] = smoothUv;
                  }
                } else if (ch + 3 < 512) {
                  if (typeof s.rawDmxOverrides[fx.dmxStart + 1] !== 'number') {
                    result.universe[ch + 1] = out.r;
                  }
                  if (typeof s.rawDmxOverrides[fx.dmxStart + 2] !== 'number') {
                    result.universe[ch + 2] = out.g;
                  }
                  if (typeof s.rawDmxOverrides[fx.dmxStart + 3] !== 'number') {
                    result.universe[ch + 3] = out.b;
                  }
                  if (ch + 4 < 512 && typeof s.rawDmxOverrides[fx.dmxStart + 4] !== 'number') {
                    result.universe[ch + 4] = smoothW;
                  }
                }
              }
            }
          }
        }

        if (chaseFrameResult) {
          result.universe = chaseFrameResult.universe;
          result.outputs = chaseFrameResult.outputs;
        }

        const activeProbe = fixtureProbeRef.current;
        if (activeProbe) {
          const wallNow = Date.now();
          if (wallNow >= activeProbe.expiresAt) {
            fixtureProbeRef.current = null;
          } else {
            const progress = Math.max(
              0,
              Math.min(1, 1 - (activeProbe.expiresAt - wallNow) / 2500),
            );
            const phase = progress * 4;
            let pr = 255;
            let pg = 255;
            let pb = 255;
            let pw = 0;
            let pa = 0;
            let puv = 0;
            if (phase < 1) {
              pr = 255;
              pg = 40;
              pb = 0;
              pa = 180;
            } else if (phase < 2) {
              pr = 0;
              pg = 255;
              pb = 60;
              pw = 80;
            } else if (phase < 3) {
              pr = 0;
              pg = 90;
              pb = 255;
              puv = 255;
            } else {
              pr = 255;
              pg = 255;
              pb = 255;
              pw = 255;
              pa = 160;
              puv = 120;
            }
            const panVal = Math.round(128 + Math.sin(progress * Math.PI * 2) * 38);
            const tiltVal = Math.round(128 + Math.cos(progress * Math.PI * 2) * 28);
            const startIdx = Math.max(0, activeProbe.dmxStart - 1);
            const count = Math.max(1, Math.min(64, activeProbe.channelCount));

            if (activeProbe.channelLabels && activeProbe.channelLabels.length > 0) {
              let hasKnownRole = false;
              for (let offset = 0; offset < count && startIdx + offset < 512; offset += 1) {
                const label = activeProbe.channelLabels[offset] ?? '';
                const role = resolveFixtureChannelRole(label);
                if (role !== 'unknown') hasKnownRole = true;
                if (role === 'dimmer') result.universe[startIdx + offset] = 255;
                else if (role === 'red') result.universe[startIdx + offset] = pr;
                else if (role === 'green') result.universe[startIdx + offset] = pg;
                else if (role === 'blue') result.universe[startIdx + offset] = pb;
                else if (role === 'white') result.universe[startIdx + offset] = pw;
                else if (role === 'amber') result.universe[startIdx + offset] = pa;
                else if (role === 'uv') result.universe[startIdx + offset] = puv;
                else if (role === 'color_wheel') {
                  result.universe[startIdx + offset] = mapRgbToColorWheelDmx(
                    activeProbe,
                    pr,
                    pg,
                    pb,
                  );
                }
                else if (role === 'pan') result.universe[startIdx + offset] = panVal;
                else if (role === 'tilt') result.universe[startIdx + offset] = tiltVal;
                else if (role === 'strobe' || role === 'macro' || role === 'speed') {
                  result.universe[startIdx + offset] = 0;
                }
              }
              if (!hasKnownRole) {
                for (let offset = 0; offset < Math.min(count, 4) && startIdx + offset < 512; offset += 1) {
                  result.universe[startIdx + offset] = offset === 0 ? 255 : offset === 1 ? pr : offset === 2 ? pg : pb;
                }
              }
            } else if (activeProbe.type === 'moving_head') {
              if (startIdx + 0 < 512) result.universe[startIdx + 0] = panVal;
              if (startIdx + 2 < 512) result.universe[startIdx + 2] = tiltVal;
              if (startIdx + 5 < 512) result.universe[startIdx + 5] = 255;
              if (startIdx + 6 < 512) result.universe[startIdx + 6] = pr;
              if (startIdx + 7 < 512) result.universe[startIdx + 7] = pg;
              if (startIdx + 8 < 512) result.universe[startIdx + 8] = pb;
            } else if (activeProbe.type === 'led_par' && count === 6) {
              if (startIdx + 0 < 512) result.universe[startIdx + 0] = pr;
              if (startIdx + 1 < 512) result.universe[startIdx + 1] = pg;
              if (startIdx + 2 < 512) result.universe[startIdx + 2] = pb;
              if (startIdx + 3 < 512) result.universe[startIdx + 3] = pw;
              if (startIdx + 4 < 512) result.universe[startIdx + 4] = pa;
              if (startIdx + 5 < 512) result.universe[startIdx + 5] = puv;
            } else if (activeProbe.type === 'led_par' || activeProbe.type === 'pixel_bar') {
              if (startIdx + 0 < 512) result.universe[startIdx + 0] = 255;
              if (startIdx + 1 < 512) result.universe[startIdx + 1] = pr;
              if (startIdx + 2 < 512) result.universe[startIdx + 2] = pg;
              if (startIdx + 3 < 512) result.universe[startIdx + 3] = pb;
              if (startIdx + 4 < 512) result.universe[startIdx + 4] = pw;
              if (count >= 8) {
                if (startIdx + 5 < 512) result.universe[startIdx + 5] = pa;
                if (startIdx + 6 < 512) result.universe[startIdx + 6] = puv;
                if (startIdx + 7 < 512) result.universe[startIdx + 7] = 0;
                if (startIdx + 8 < 512) result.universe[startIdx + 8] = 0;
                if (startIdx + 9 < 512) result.universe[startIdx + 9] = 0;
              } else {
                if (startIdx + 5 < 512) result.universe[startIdx + 5] = 0;
                if (startIdx + 6 < 512) result.universe[startIdx + 6] = 0;
              }
            } else {
              for (let offset = 0; offset < Math.min(count, 4) && startIdx + offset < 512; offset += 1) {
                result.universe[startIdx + offset] = 220;
              }
            }
          }
        }

        universeRef.current = result.universe;
        outputsRef.current = result.outputs;
  }, []);

  // Keep screen awake (Wake Lock + Web Lock + silent AudioContext) and keep DMX ticking when minimized
  useBackgroundKeepAlive(runDmxFrameTick);

  // Main 60fps DMX Engine loop (visible frames via requestAnimationFrame)
  useEffect(() => {
    let rafId = 0;
    let lastErrLogMs = 0;
    let disposed = false;
    const tick = (nowMs: number) => {
      if (disposed) return;
      try {
        runDmxFrameTick(nowMs);
      } catch (err) {
        if (nowMs - lastErrLogMs > 2000) {
          lastErrLogMs = nowMs;
          console.error('DMX frame tick error:', err);
        }
      } finally {
        if (!disposed) {
          rafId = requestAnimationFrame(tick);
        }
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
    };
  }, [runDmxFrameTick]);

  // Periodic UI refresh for Audio Spectrum view when active
  useEffect(() => {
    if (activeTab !== 'audio') return;
    const id = window.setInterval(() => {
      setAudioUiTick((t) => t + 1);
    }, 55);
    return () => window.clearInterval(id);
  }, [activeTab]);

  // Tap Tempo calculator
  const handleTapBpm = useCallback(() => {
    const now = performance.now();
    const taps = tapTimesRef.current;
    if (taps.length > 0 && now - taps[taps.length - 1] > 2000) {
      tapTimesRef.current = [now];
      return;
    }
    const nextTaps = [...taps, now].slice(-5);
    tapTimesRef.current = nextTaps;
    if (nextTaps.length >= 2) {
      let sum = 0;
      for (let i = 1; i < nextTaps.length; i += 1) {
        sum += nextTaps[i] - nextTaps[i - 1];
      }
      const avgMs = sum / (nextTaps.length - 1);
      const calcBpm = Math.round(Math.max(60, Math.min(200, 60000 / avgMs)));
      setBpm(calcBpm);
      sendPatch({bpm: calcBpm});
    }
  }, [sendPatch]);

  // Global External MIDI Controller Engine (runs across all console tabs)
  const pendingMidiPatchRef = useRef<Partial<SyncedShowState>>({});

  const midi = useMidiMapping({
    onSetMasterDimmer: (val, syncPatch) => {
      setMasterDimmer(val);
      if (syncPatch) {
        sendPatch({masterDimmer: val});
      } else {
        pendingMidiPatchRef.current.masterDimmer = val;
      }
    },
    onSetGroupDimmer: (group, val, syncPatch) => {
      setGroupDimmers((prev) => {
        const next = {...prev, [group]: val};
        if (syncPatch) {
          sendPatch({groupDimmers: next});
        } else {
          pendingMidiPatchRef.current.groupDimmers = next;
        }
        return next;
      });
    },
    onUpdateFlashFx: (updater, syncPatch) => {
      setFlashFx((prev) => {
        const next = updater(prev);
        if (syncPatch) {
          sendPatch({flashFx: next});
        } else {
          pendingMidiPatchRef.current.flashFx = next;
        }
        return next;
      });
    },
    onUpdateMoveFx: (updater, syncPatch) => {
      setMoveFx((prev) => {
        const rawNext = updater(prev);
        const centerChanged =
          rawNext.centerPan !== prev.centerPan ||
          rawNext.centerTilt !== prev.centerTilt;
        const onlyCenterChanged =
          centerChanged &&
          rawNext.pattern === prev.pattern &&
          rawNext.enabled === prev.enabled &&
          rawNext.speed === prev.speed &&
          rawNext.size === prev.size &&
          rawNext.fan === prev.fan;
        const nextCenter: BeamCenterState = {
          centerPan: Math.max(0, Math.min(100, Math.round(rawNext.centerPan))),
          centerTilt: Math.max(0, Math.min(100, Math.round(rawNext.centerTilt))),
        };
        const next = centerChanged ? {...rawNext, ...nextCenter} : rawNext;
        if (centerChanged) {
          beamCenterRef.current = nextCenter;
          setBeamCenter(nextCenter);
          if (syncPatch) {
            const prevPresets = showSnapshotRef.current.presets;
            const prevBanks = showSnapshotRef.current.banks ?? [];
            const nextPresets = applyBeamCenterToPresets(prevPresets, nextCenter);
            const nextBanks = applyBeamCenterToBanks(prevBanks, nextCenter);
            if (nextPresets !== prevPresets) setPresets(nextPresets);
            if (nextBanks !== prevBanks) setBanks(nextBanks);
            sendPatch({
              moveFx: next,
              beamCenter: nextCenter,
              ...(nextPresets !== prevPresets ? {presets: nextPresets} : {}),
              ...(nextBanks !== prevBanks ? {banks: nextBanks} : {}),
              ...(onlyCenterChanged ? {} : {activePresetId: null}),
            });
          } else {
            pendingMidiPatchRef.current.moveFx = next;
            pendingMidiPatchRef.current.beamCenter = nextCenter;
            if (!onlyCenterChanged) {
              pendingMidiPatchRef.current.activePresetId = null;
            }
          }
          if (!onlyCenterChanged) setActivePresetId(null);
          return next;
        }
        setActivePresetId(null);
        if (syncPatch) {
          sendPatch({moveFx: next, activePresetId: null});
        } else {
          pendingMidiPatchRef.current.moveFx = next;
          pendingMidiPatchRef.current.activePresetId = null;
        }
        return next;
      });
    },
    onUpdateColorFx: (updater, syncPatch) => {
      setActivePresetId(null);
      setColorFx((prev) => {
        const next = updater(prev);
        if (syncPatch) {
          sendPatch({colorFx: next, activePresetId: null});
        } else {
          pendingMidiPatchRef.current.colorFx = next;
          pendingMidiPatchRef.current.activePresetId = null;
        }
        return next;
      });
    },
    onUpdateBeamFx: (updater, syncPatch) => {
      setActivePresetId(null);
      setBeamFx((prev) => {
        const next = updater(prev);
        if (syncPatch) {
          sendPatch({beamFx: next, activePresetId: null});
        } else {
          pendingMidiPatchRef.current.beamFx = next;
          pendingMidiPatchRef.current.activePresetId = null;
        }
        return next;
      });
    },
    onTapBpm: handleTapBpm,
    onFlushContinuousSync: () => {
      const patch = pendingMidiPatchRef.current;
      if (Object.keys(patch).length > 0) {
        pendingMidiPatchRef.current = {};
        sendPatch(patch);
      }
    },
    onRawMidiMessage: (port, data) => {
      const portName = port.name || '';
      const isXTouchPort = detectXTouchDevice(portName).isXTouch;
      const isKorgPort = detectKorgPaDevice(portName).isKorg;

      // 1) JAMJUM P1-mini Pad Controller interception (MIDI Learn + Note/CC triggers)
      if (data.length >= 2) {
        const status = data[0];
        const msgType = status & 0xf0;
        const channel = (status & 0x0f) + 1; // 1..16
        const data1 = data[1] & 0x7f;
        const data2 = data.length >= 3 ? data[2] & 0x7f : 0;

        if (msgType === 0x80 || msgType === 0x90 || msgType === 0xb0) {
          const jState = jamjumStateRef.current;
          const hasConnectedJamjum = midiDevicesRef.current.some(
            (d) => d.state === 'connected' && detectJamjumDevice(d.name),
          );
          let matchesJamjumPort = false;
          if (jState.selectedDeviceId === 'all') {
            matchesJamjumPort = !isXTouchPort;
          } else if (jState.selectedDeviceId === 'auto') {
            if (hasConnectedJamjum) {
              matchesJamjumPort = detectJamjumDevice(portName);
            } else if (!isXTouchPort && !isKorgPort && activeTabRef.current === 'pad') {
              matchesJamjumPort = true;
            }
          } else {
            matchesJamjumPort = port.id === jState.selectedDeviceId;
          }

          if (matchesJamjumPort) {
            const isPress =
              (msgType === 0x90 && data2 > 0) || (msgType === 0xb0 && data2 >= 64);
            const isRelease =
              msgType === 0x80 ||
              (msgType === 0x90 && data2 === 0) ||
              (msgType === 0xb0 && data2 < 64);
            const midiType: 'note' | 'cc' = msgType === 0xb0 ? 'cc' : 'note';

            const learningId = jamjumLearningPadIdRef.current;
            if (learningId && isPress) {
              setJamjumState((prev) => ({
                ...prev,
                pads: prev.pads.map((p) =>
                  p.id === learningId
                    ? {
                        ...p,
                        midiMessageType: midiType,
                        midiChannel: channel,
                        midiNumber: data1,
                      }
                    : p,
                ),
              }));
              setJamjumLearningPadId(null);
              return;
            }

            const matchesPad = (p: JamjumPadConfig) =>
              p.midiMessageType === midiType &&
              p.midiNumber === data1 &&
              (p.midiChannel === 0 || p.midiChannel === channel);

            const bankPads = jState.pads.filter(
              (p) => p.bank === jState.activeBank && matchesPad(p),
            );
            const matchedPads =
              bankPads.length > 0 ? bankPads : jState.pads.filter(matchesPad);

            if (matchedPads.length > 0) {
              if (isPress) {
                const scaledVel = applyVelocityCurve(
                  msgType === 0xb0 ? 127 : data2,
                  jState.velocityCurve,
                );
                setJamjumPressedPads((prev) => {
                  const next = {...prev};
                  for (const mp of matchedPads) {
                    next[mp.id] = Math.max(1, scaledVel);
                  }
                  return next;
                });
                for (const mp of matchedPads) {
                  jamjumPadHandlersRef.current.press(mp, scaledVel);
                }
              } else if (isRelease) {
                setJamjumPressedPads((prev) => {
                  const next = {...prev};
                  let changed = false;
                  for (const mp of matchedPads) {
                    if (mp.id in next) {
                      delete next[mp.id];
                      changed = true;
                    }
                  }
                  return changed ? next : prev;
                });
                for (const mp of matchedPads) {
                  jamjumPadHandlersRef.current.release(mp);
                }
              }
              if (hasConnectedJamjum || activeTabRef.current === 'pad') {
                return;
              }
            }
          }
        }
      }

      // 2) Korg Pa4x Live Engine interception
      const cfg = korgConfigRef.current;
      if (!cfg.enabled || !korgEngineRef.current) return;
      if (cfg.inputDeviceId === 'auto') {
        const hasConnectedKorg = midiDevicesRef.current.some(
          (d) => d.state === 'connected' && detectKorgPaDevice(d.name).isKorg,
        );
        if (hasConnectedKorg) {
          if (!isKorgPort) return;
        } else if (isXTouchPort) {
          return;
        }
      } else if (cfg.inputDeviceId === 'all') {
        if (isXTouchPort) return;
      } else if (port.id !== cfg.inputDeviceId) {
        return;
      }
      korgEngineRef.current.processRawMidi(data, performance.now(), cfg);
    },
  });

  midiDevicesRef.current = midi.devices;

  // Real-time bidirectional Behringer X-Touch feedback (motorized faders, LEDs, LCD scribble strips & BPM)
  useEffect(() => {
    midi.pushXTouchFeedback({
      masterDimmer,
      groupDimmers,
      flashFx,
      moveFx,
      colorFx,
      beamFx,
      bpm,
      chasePlaying: chaseStatus === 'playing',
    });
  }, [
    midi.pushXTouchFeedback,
    masterDimmer,
    groupDimmers,
    flashFx,
    moveFx,
    colorFx,
    beamFx,
    bpm,
    chaseStatus,
  ]);

  // Undo/Redo engine for Bank & Scene creation/editing + console state recovery
  const bankSnapshotRef = useRef<BankConsoleSnapshot>({
    banks,
    activeBankId,
    activeSceneId,
    moveFx,
    colorFx,
    beamFx,
    flashFx,
    bpm,
    masterDimmer,
    groupDimmers,
    fixtureDimmers,
    fixtureMutes,
    fixtureColors,
    fixtureUvs,
    rawDmxOverrides,
  });

  bankSnapshotRef.current = {
    banks,
    activeBankId,
    activeSceneId,
    moveFx,
    colorFx,
    beamFx,
    flashFx,
    bpm,
    masterDimmer,
    groupDimmers,
    fixtureDimmers,
    fixtureMutes,
    fixtureColors,
    fixtureUvs,
    rawDmxOverrides,
  };

  const bankUndo = useBankUndoRedo({
    getCurrentSnapshot: () => bankSnapshotRef.current,
    applySnapshot: (snap) => {
      const activeCenter = beamCenterRef.current;
      const syncedBanks = applyBeamCenterToBanks(snap.banks, activeCenter);
      const syncedMove = applyBeamCenterToMoveFx(snap.moveFx, activeCenter);
      const syncedSnap = {...snap, banks: syncedBanks, moveFx: syncedMove};
      bankSnapshotRef.current = syncedSnap;
      setBanks(syncedBanks);
      setActiveBankId(snap.activeBankId);
      setActiveSceneId(snap.activeSceneId);
      setActivePresetId(null);
      setMoveFx(syncedMove);
      setColorFx(snap.colorFx);
      setBeamFx(snap.beamFx);
      setFlashFx(snap.flashFx);
      setBpm(snap.bpm);
      setMasterDimmer(snap.masterDimmer);
      setGroupDimmers(snap.groupDimmers);
      setFixtureDimmers(snap.fixtureDimmers);
      setFixtureMutes(snap.fixtureMutes);
      fixtureColorsRef.current = snap.fixtureColors;
      setFixtureColors(snap.fixtureColors);
      const nextUvs = snap.fixtureUvs ?? {};
      fixtureUvsRef.current = nextUvs;
      setFixtureUvs(nextUvs);
      setRawDmxOverrides(snap.rawDmxOverrides);

      sendPatch({
        banks: syncedBanks,
        activeBankId: snap.activeBankId,
        activeSceneId: snap.activeSceneId,
        activePresetId: null,
        moveFx: syncedMove,
        beamCenter: activeCenter,
        colorFx: snap.colorFx,
        beamFx: snap.beamFx,
        flashFx: snap.flashFx,
        bpm: snap.bpm,
        masterDimmer: snap.masterDimmer,
        groupDimmers: snap.groupDimmers,
        fixtureDimmers: snap.fixtureDimmers,
        fixtureMutes: snap.fixtureMutes,
        fixtureColors: snap.fixtureColors,
        fixtureUvs: nextUvs,
        rawDmxOverrides: snap.rawDmxOverrides,
      });
    },
  });

  const {
    undo: undoBank,
    redo: redoBank,
    recordCheckpoint: recordBankCheckpoint,
    clearHistory: clearBankHistory,
  } = bankUndo;

  // Keyboard performance & Bank Undo/Redo shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA')
      ) {
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      if (mod && activeTab === 'bank') {
        const lower = e.key.toLowerCase();
        if (lower === 'z' && !e.shiftKey) {
          e.preventDefault();
          undoBank();
          return;
        }
        if (lower === 'y' || (lower === 'z' && e.shiftKey)) {
          e.preventDefault();
          redoBank();
          return;
        }
      }
      if (mod || e.altKey) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setFlashFx((prev) => {
          const next = {...prev, blackout: !prev.blackout};
          stateRef.current.flashFx = next;
          if (next.blackout) {
            universeRef.current.fill(0);
          }
          sendPatch({flashFx: next});
          return next;
        });
      } else if (e.key === 'f' || e.key === 'F') {
        setFlashFx((prev) => {
          const next = {...prev, freeze: !prev.freeze};
          sendPatch({flashFx: next});
          return next;
        });
      } else if (e.key === 't' || e.key === 'T') {
        handleTapBpm();
      } else if ((e.key === 's' || e.key === 'S') && !e.repeat) {
        setFlashFx((prev) => {
          const next = {...prev, strobe: true};
          sendPatch({flashFx: next});
          return next;
        });
      } else if ((e.key === 'b' || e.key === 'B') && !e.repeat) {
        setFlashFx((prev) => {
          const next = {...prev, blinder: true};
          sendPatch({flashFx: next});
          return next;
        });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 's' || e.key === 'S') {
        setFlashFx((prev) => {
          const next = {...prev, strobe: false};
          sendPatch({flashFx: next});
          return next;
        });
      } else if (e.key === 'b' || e.key === 'B') {
        setFlashFx((prev) => {
          const next = {...prev, blinder: false};
          sendPatch({flashFx: next});
          return next;
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activeTab, undoBank, redoBank, handleTapBpm, sendPatch]);

  const scheduleCenterPropagation = useCallback((center: BeamCenterState) => {
    if (centerPersistTimerRef.current !== null) {
      window.clearTimeout(centerPersistTimerRef.current);
    }
    centerPersistTimerRef.current = window.setTimeout(() => {
      centerPersistTimerRef.current = null;
      const prevPresets = showSnapshotRef.current.presets;
      const prevBanks = showSnapshotRef.current.banks ?? [];
      const nextPresets = applyBeamCenterToPresets(prevPresets, center);
      const nextBanks = applyBeamCenterToBanks(prevBanks, center);
      const patch: Partial<SyncedShowState> = {beamCenter: center};
      if (nextPresets !== prevPresets) {
        setPresets(nextPresets);
        patch.presets = nextPresets;
      }
      if (nextBanks !== prevBanks) {
        setBanks(nextBanks);
        patch.banks = nextBanks;
      }
      sendPatchRef.current(patch);
    }, 180);
  }, []);

  const handleChangeMoveFx = useCallback(
    (next: MoveFxState, opts?: {recordBankUndo?: boolean}) => {
      const prev = stateRef.current.moveFx;
      const centerChanged =
        next.centerPan !== prev.centerPan || next.centerTilt !== prev.centerTilt;
      const onlyCenterChanged =
        centerChanged &&
        next.pattern === prev.pattern &&
        next.enabled === prev.enabled &&
        next.speed === prev.speed &&
        next.size === prev.size &&
        next.fan === prev.fan;

      if (opts?.recordBankUndo && !onlyCenterChanged) {
        bankUndo.recordCheckpoint(t.chkAdjustMoveFx, 'move_fx');
      }

      if (centerChanged) {
        const nextCenter: BeamCenterState = {
          centerPan: Math.max(0, Math.min(100, Math.round(next.centerPan))),
          centerTilt: Math.max(0, Math.min(100, Math.round(next.centerTilt))),
        };
        const normalizedNext = {...next, ...nextCenter};
        beamCenterRef.current = nextCenter;
        stateRef.current.moveFx = normalizedNext;
        setBeamCenter(nextCenter);
        setMoveFx(normalizedNext);
        if (!onlyCenterChanged) {
          setActivePresetId(null);
          sendPatch({
            moveFx: normalizedNext,
            beamCenter: nextCenter,
            activePresetId: null,
          });
        } else {
          sendPatch({
            moveFx: normalizedNext,
            beamCenter: nextCenter,
          });
        }
        scheduleCenterPropagation(nextCenter);
        return;
      }

      stateRef.current.moveFx = next;
      setMoveFx(next);
      setActivePresetId(null);
      sendPatch({moveFx: next, activePresetId: null});
    },
    [bankUndo, scheduleCenterPropagation, sendPatch, t.chkAdjustMoveFx],
  );

  const applyPreset = (preset: ShowPreset) => {
    const nextMove = applyBeamCenterToMoveFx(preset.moveFx, beamCenterRef.current);
    const nextColor = {
      ...preset.colorFx,
      colors: [...preset.colorFx.colors] as [string, string, string],
    };
    const nextBeam = {...preset.beamFx};
    const nextFlash = {
      ...flashFx,
      wow: false,
      blackout: false,
      freeze: false,
    };

    const presetManuals = preset.fixtureManualOverrides;
    let fixturesChanged = false;
    const nextFixtures = fixtures.map((f) => {
      const savedMo = presetManuals?.[f.id];
      if (savedMo && savedMo.active) {
        fixturesChanged = true;
        return {...f, manualOverride: {...savedMo}};
      }
      if (f.manualOverride?.active) {
        fixturesChanged = true;
        return {...f, manualOverride: {...f.manualOverride, active: false}};
      }
      return f;
    });

    const allLightGroupsZeroed =
      groupDimmers.beam === 0 && groupDimmers.wash === 0 && groupDimmers.fx === 0;
    const nextGroupDimmers = preset.groupDimmers
      ? {...preset.groupDimmers}
      : allLightGroupsZeroed
        ? {beam: 100, wash: 100, fx: 100, smoke: groupDimmers.smoke}
        : groupDimmers;
    const shouldUpdateGroups = Boolean(preset.groupDimmers) || allLightGroupsZeroed;

    const nextFixDim = {...(preset.fixtureDimmers || {})};
    const nextFixMute = {...(preset.fixtureMutes || {})};
    const nextFixColors = {...(preset.fixtureColors || {})};
    const nextFixUvs = {...(preset.fixtureUvs || {})};

    setActivePresetId(preset.id);
    setActiveSceneId(null);
    setMoveFx(nextMove);
    setColorFx(nextColor);
    setBeamFx(nextBeam);
    setBpm(preset.bpm);
    setMasterDimmer(preset.masterDimmer);
    setFlashFx(nextFlash);
    setFixtureDimmers(nextFixDim);
    fixtureMutesRef.current = nextFixMute;
    setFixtureMutes(nextFixMute);
    fixtureColorsRef.current = nextFixColors;
    setFixtureColors(nextFixColors);
    fixtureUvsRef.current = nextFixUvs;
    setFixtureUvs(nextFixUvs);
    fixtureModesRef.current = {};
    stateRef.current.fixtureModes = {};
    setFixtureModes({});
    stateRef.current.rawDmxOverrides = {};
    setRawDmxOverrides({});
    if (fixturesChanged) {
      setFixtures(nextFixtures);
    }
    if (shouldUpdateGroups) {
      setGroupDimmers(nextGroupDimmers);
    }

    sendPatch({
      activePresetId: preset.id,
      activeSceneId: null,
      moveFx: nextMove,
      colorFx: nextColor,
      beamFx: nextBeam,
      bpm: preset.bpm,
      masterDimmer: preset.masterDimmer,
      flashFx: nextFlash,
      fixtureDimmers: nextFixDim,
      fixtureMutes: nextFixMute,
      fixtureColors: nextFixColors,
      fixtureUvs: nextFixUvs,
      fixtureModes: {},
      rawDmxOverrides: {},
      ...(fixturesChanged ? {fixtures: nextFixtures} : {}),
      ...(shouldUpdateGroups ? {groupDimmers: nextGroupDimmers} : {}),
    });
  };

  const washFixtures = fixtures.filter((f) => f.group === 'wash');
  const washInactive =
    washFixtures.length > 0 &&
    (groupDimmers.wash === 0 ||
      washFixtures.every(
        (f) => Boolean(fixtureMutes[f.id]) || (fixtureDimmers[f.id] ?? 100) === 0,
      ));

  const handleRestoreWash = () => {
    const nextGroupDimmers = {...groupDimmers, wash: 100};
    const nextFixtureDimmers = {...fixtureDimmers};
    const nextFixtureMutes = {...fixtureMutes};
    for (const f of washFixtures) {
      if ((nextFixtureDimmers[f.id] ?? 100) === 0) {
        delete nextFixtureDimmers[f.id];
      }
      if (nextFixtureMutes[f.id]) {
        delete nextFixtureMutes[f.id];
      }
    }
    setGroupDimmers(nextGroupDimmers);
    setFixtureDimmers(nextFixtureDimmers);
    setFixtureMutes(nextFixtureMutes);
    sendPatch({
      groupDimmers: nextGroupDimmers,
      fixtureDimmers: nextFixtureDimmers,
      fixtureMutes: nextFixtureMutes,
    });
  };

  const presetFxActive =
    !flashFx.blackout &&
    (activePresetId !== null ||
      moveFx.enabled ||
      colorFx.enabled ||
      beamFx.goboSpin ||
      beamFx.prism ||
      beamFx.irisPulse ||
      beamFx.uvMode ||
      flashFx.strobe ||
      Boolean(flashFx.wow) ||
      flashFx.blinder ||
      flashFx.smoke ||
      flashFx.freeze);

  const handleDisablePresetFx = useCallback(() => {
    const cur = stateRef.current;
    const nextMove: MoveFxState = {...cur.moveFx, enabled: false};
    const nextColor: ColorFxState = {...cur.colorFx, enabled: false};
    const nextBeam: BeamFxState = {
      ...cur.beamFx,
      goboSpin: false,
      prism: false,
      irisPulse: false,
      uvMode: false,
    };
    const nextFlash: FlashFxState = {
      ...cur.flashFx,
      strobe: false,
      wow: false,
      blinder: false,
      smoke: false,
      freeze: false,
    };

    setActivePresetId(null);
    setActiveSceneId(null);
    setMoveFx(nextMove);
    setColorFx(nextColor);
    setBeamFx(nextBeam);
    setFlashFx(nextFlash);
    setMasterDimmer(0);
    fixtureFlashesRef.current = {};
    setFixtureFlashes({});
    fixtureColorsRef.current = {};
    setFixtureColors({});
    fixtureUvsRef.current = {};
    setFixtureUvs({});
    fixtureModesRef.current = {};
    stateRef.current.fixtureModes = {};
    setFixtureModes({});
    stateRef.current.rawDmxOverrides = {};
    setRawDmxOverrides({});

    sendPatch({
      activePresetId: null,
      activeSceneId: null,
      moveFx: nextMove,
      colorFx: nextColor,
      beamFx: nextBeam,
      flashFx: nextFlash,
      masterDimmer: 0,
      fixtureFlashes: {},
      fixtureColors: {},
      fixtureUvs: {},
      fixtureModes: {},
      rawDmxOverrides: {},
    });
  }, [sendPatch]);

  const clearFixtureModeForChannels = useCallback(
    (channels?: number[]): Record<string, FixtureOperatingMode> | null => {
      const current = fixtureModesRef.current;
      const entries = Object.entries(current);
      if (entries.length === 0) return null;
      if (!channels) {
        fixtureModesRef.current = {};
        stateRef.current.fixtureModes = {};
        setFixtureModes({});
        return {};
      }
      const chSet = new Set(channels);
      let changed = false;
      const next: Record<string, FixtureOperatingMode> = {...current};
      for (const [fxId] of entries) {
        const fx = fixtures.find((f) => f.id === fxId);
        if (!fx) continue;
        const mp = resolveFixtureModeProfile(fx);
        const modeCh = mp ? fx.dmxStart + mp.modeOffset : fx.dmxStart;
        const speedCh =
          mp && typeof mp.speedOffset === 'number'
            ? fx.dmxStart + mp.speedOffset
            : null;
        if (chSet.has(modeCh) || (speedCh !== null && chSet.has(speedCh))) {
          delete next[fxId];
          changed = true;
        }
      }
      if (!changed) return null;
      fixtureModesRef.current = next;
      stateRef.current.fixtureModes = next;
      setFixtureModes(next);
      return next;
    },
    [fixtures],
  );

  const hasAnyActiveFixtureColorOrUv = () =>
    fixtures.some(
      (f) =>
        f.type !== 'fogger' &&
        (Boolean(fixtureColorsRef.current[f.id]) ||
          Boolean(fixtureUvsRef.current[f.id]) ||
          Boolean(f.manualOverride?.active)),
    );

  const handleChangeMasterDimmer = (val: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(val)));
    const exitBlackout = clamped > 0 && flashFx.blackout;
    const nextFlash = exitBlackout ? {...flashFx, blackout: false} : flashFx;
    const enableColor =
      clamped > 0 && !colorFx.enabled && !hasAnyActiveFixtureColorOrUv();
    const nextColor = enableColor ? {...colorFx, enabled: true} : colorFx;

    setMasterDimmer(clamped);
    if (exitBlackout) setFlashFx(nextFlash);
    if (enableColor) setColorFx(nextColor);

    sendPatch({
      masterDimmer: clamped,
      ...(exitBlackout ? {flashFx: nextFlash} : {}),
      ...(enableColor ? {colorFx: nextColor} : {}),
    });
  };

  const handleChangeFlashFx = (next: FlashFxState) => {
    const exitingBlackout = flashFx.blackout && !next.blackout;
    const restoreMaster = exitingBlackout && masterDimmer <= 0;
    const enableColor =
      exitingBlackout && !colorFx.enabled && !hasAnyActiveFixtureColorOrUv();
    const nextColor = enableColor ? {...colorFx, enabled: true} : colorFx;

    stateRef.current.flashFx = next;
    if (next.blackout) {
      universeRef.current.fill(0);
    }
    if (restoreMaster) stateRef.current.masterDimmer = 100;
    if (enableColor) stateRef.current.colorFx = nextColor;

    setFlashFx(next);
    if (restoreMaster) setMasterDimmer(100);
    if (enableColor) setColorFx(nextColor);

    sendPatch({
      flashFx: next,
      ...(restoreMaster ? {masterDimmer: 100} : {}),
      ...(enableColor ? {colorFx: nextColor} : {}),
    });
  };

  const handleChangeGroupDimmers = (next: GroupDimmerState) => {
    const groupKeys = ['beam', 'wash', 'fx', 'smoke'] as const;
    const raisedGroups = groupKeys.filter(
      (key) => next[key] > 0 && next[key] !== groupDimmers[key],
    );
    const raisedLightGroup = raisedGroups.some((key) => key !== 'smoke');

    const exitBlackout = raisedGroups.length > 0 && flashFx.blackout;
    const nextFlash = exitBlackout ? {...flashFx, blackout: false} : flashFx;
    const restoreMaster = raisedLightGroup && masterDimmer <= 0;
    const enableColor =
      raisedLightGroup && !colorFx.enabled && !hasAnyActiveFixtureColorOrUv();
    const nextColor = enableColor ? {...colorFx, enabled: true} : colorFx;

    const nextMutes = {...fixtureMutesRef.current};
    const nextDimmers = {...fixtureDimmers};
    let mutesChanged = false;
    let dimmersChanged = false;

    for (const grp of raisedGroups) {
      const groupFixtures = fixtures.filter((f) =>
        grp === 'smoke'
          ? f.type === 'fogger'
          : grp === 'fx'
            ? f.group === 'fx' && f.type !== 'fogger'
            : f.group === grp,
      );
      for (const f of groupFixtures) {
        if (nextMutes[f.id]) {
          delete nextMutes[f.id];
          mutesChanged = true;
        }
      }
      if (
        groupFixtures.length > 0 &&
        groupFixtures.every((f) => (nextDimmers[f.id] ?? 100) <= 0)
      ) {
        for (const f of groupFixtures) {
          if (f.id in nextDimmers) {
            delete nextDimmers[f.id];
            dimmersChanged = true;
          }
        }
      }
    }

    setGroupDimmers(next);
    if (exitBlackout) setFlashFx(nextFlash);
    if (restoreMaster) setMasterDimmer(100);
    if (enableColor) setColorFx(nextColor);
    if (mutesChanged) {
      fixtureMutesRef.current = nextMutes;
      setFixtureMutes(nextMutes);
    }
    if (dimmersChanged) setFixtureDimmers(nextDimmers);

    sendPatch({
      groupDimmers: next,
      ...(exitBlackout ? {flashFx: nextFlash} : {}),
      ...(restoreMaster ? {masterDimmer: 100} : {}),
      ...(enableColor ? {colorFx: nextColor} : {}),
      ...(mutesChanged ? {fixtureMutes: nextMutes} : {}),
      ...(dimmersChanged ? {fixtureDimmers: nextDimmers} : {}),
    });
  };

  const handleUserColorFxChange = (next: ColorFxState) => {
    const restoreMaster = !colorFx.enabled && next.enabled && masterDimmer <= 0;
    setColorFx(next);
    setActivePresetId(null);
    if (restoreMaster) setMasterDimmer(100);
    sendPatch({
      colorFx: next,
      activePresetId: null,
      ...(restoreMaster ? {masterDimmer: 100} : {}),
    });
  };

  const handleSelectPreset = (preset: ShowPreset) => {
    if (activePresetId === preset.id && !flashFx.blackout) {
      handleDisablePresetFx();
      return;
    }
    applyPreset(preset);
  };

  const capturePresetExtras = (): Pick<
    ShowPreset,
    | 'groupDimmers'
    | 'fixtureDimmers'
    | 'fixtureMutes'
    | 'fixtureColors'
    | 'fixtureUvs'
    | 'fixtureManualOverrides'
  > => {
    const capturedManuals: Record<string, ManualOverride> = {};
    for (const f of fixtures) {
      if (f.manualOverride?.active) {
        capturedManuals[f.id] = {...f.manualOverride};
      }
    }
    return {
      groupDimmers: {...groupDimmers},
      ...(Object.keys(fixtureDimmers).length > 0
        ? {fixtureDimmers: {...fixtureDimmers}}
        : {}),
      ...(Object.keys(fixtureMutes).length > 0
        ? {fixtureMutes: {...fixtureMutes}}
        : {}),
      ...(Object.keys(fixtureColors).length > 0
        ? {fixtureColors: {...fixtureColors}}
        : {}),
      ...(Object.keys(fixtureUvs).length > 0 ? {fixtureUvs: {...fixtureUvs}} : {}),
      ...(Object.keys(capturedManuals).length > 0
        ? {fixtureManualOverrides: capturedManuals}
        : {}),
    };
  };

  const handleSavePreset = (name: string, targetSlotIndex?: number | null) => {
    const slotNum =
      typeof targetSlotIndex === 'number' && targetSlotIndex >= 1 && targetSlotIndex <= 50
        ? targetSlotIndex
        : undefined;
    const created: ShowPreset = {
      id: `custom-${Date.now()}`,
      name,
      moveFx: {...moveFx},
      colorFx: {...colorFx, colors: [...colorFx.colors] as [string, string, string]},
      beamFx: {...beamFx},
      bpm,
      masterDimmer,
      isCustom: true,
      ...(slotNum ? {slotIndex: slotNum} : {}),
      ...capturePresetExtras(),
    };
    const filtered = slotNum
      ? presets.filter((p) => p.slotIndex !== slotNum)
      : presets;
    const nextPresets = [created, ...filtered];
    setPresets(nextPresets);
    setActivePresetId(created.id);
    setSaveModalTargetSlot(null);
    sendPatch({presets: nextPresets, activePresetId: created.id});
  };

  const handleQuickSaveToSlot = (slotIndex: number): ShowPreset => {
    const existingAtSlot = presets.find((p) => p.slotIndex === slotIndex);
    const name = existingAtSlot?.name || `Preset ${String(slotIndex).padStart(2, '0')}`;
    const created: ShowPreset = {
      id: existingAtSlot?.id || `custom-${Date.now()}-s${slotIndex}`,
      name,
      moveFx: {...moveFx},
      colorFx: {...colorFx, colors: [...colorFx.colors] as [string, string, string]},
      beamFx: {...beamFx},
      bpm,
      masterDimmer,
      isCustom: true,
      slotIndex,
      ...capturePresetExtras(),
    };
    const nextPresets = existingAtSlot
      ? presets.map((p) => (p.slotIndex === slotIndex ? created : p))
      : [...presets, created];
    setPresets(nextPresets);
    setActivePresetId(created.id);
    sendPatch({presets: nextPresets, activePresetId: created.id});
    return created;
  };

  const handleSaveAndApplyAiPreset = (aiPreset: ShowPreset) => {
    const calibratedPreset: ShowPreset = {
      ...aiPreset,
      moveFx: applyBeamCenterToMoveFx(aiPreset.moveFx, beamCenterRef.current),
    };
    const nextPresets = [calibratedPreset, ...presets];
    setPresets(nextPresets);
    applyPreset(calibratedPreset);
    sendPatch({presets: nextPresets, activePresetId: calibratedPreset.id});
  };

  const handleSaveAiPresetAsScene = (aiPreset: ShowPreset, bankId: string) => {
    const targetBank = banks.find((b) => b.id === bankId) || banks[0];
    if (!targetBank) return;
    bankUndo.recordCheckpoint(t.chkCreateScene(aiPreset.name));
    const allLightGroupsZeroed =
      groupDimmers.beam === 0 && groupDimmers.wash === 0 && groupDimmers.fx === 0;
    const nextGroupDimmers: GroupDimmerState = aiPreset.groupDimmers
      ? {...aiPreset.groupDimmers}
      : allLightGroupsZeroed
        ? {beam: 100, wash: 100, fx: 100, smoke: groupDimmers.smoke}
        : {...groupDimmers};

    const newScene: BankScene = {
      id: `sc-ai-${Date.now()}`,
      name: aiPreset.name,
      colorTag: aiPreset.colorFx.colors[0] || '#8B5CF6',
      fadePercent: aiPreset.colorFx.fade,
      moveFx: applyBeamCenterToMoveFx(aiPreset.moveFx, beamCenterRef.current),
      colorFx: {
        ...aiPreset.colorFx,
        colors: [...aiPreset.colorFx.colors] as [string, string, string],
      },
      beamFx: {...aiPreset.beamFx},
      flashFx: {
        ...flashFx,
        blackout: false,
        freeze: false,
      },
      bpm: aiPreset.bpm,
      masterDimmer: aiPreset.masterDimmer,
      groupDimmers: nextGroupDimmers,
      fixtureDimmers: {...(aiPreset.fixtureDimmers || {})},
      fixtureMutes: {...(aiPreset.fixtureMutes || {})},
      fixtureColors: {...(aiPreset.fixtureColors || {})},
      fixtureUvs: {...(aiPreset.fixtureUvs || {})},
      fixtureManualOverrides: aiPreset.fixtureManualOverrides
        ? {...aiPreset.fixtureManualOverrides}
        : undefined,
      rawDmxOverrides: {},
    };

    const nextBanks = banks.map((b) =>
      b.id === targetBank.id ? {...b, scenes: [...b.scenes, newScene]} : b,
    );
    setBanks(nextBanks);
    sendPatch({banks: nextBanks});
    handleTriggerScene(targetBank.id, newScene, false);
  };

  const handleSaveShowProgram = (payload: SaveShowProgramPayload) => {
    if (payload.scenes.length === 0) return;
    const savedScenes = payload.scenes.map((sc, idx) => {
      const converted = programSceneToBankScene(sc, idx);
      return {
        ...converted,
        moveFx: applyBeamCenterToMoveFx(converted.moveFx, beamCenterRef.current),
      };
    });
    let destBankId = payload.targetBankId;
    let nextBanks: SceneBank[];

    if (destBankId === 'new' || !banks.some((b) => b.id === destBankId)) {
      const newBank: SceneBank = {
        id: `bank-prog-${Date.now()}`,
        name: payload.programName.slice(0, 32),
        color: savedScenes[0]?.colorTag || '#F59E0B',
        scenes: savedScenes,
      };
      destBankId = newBank.id;
      nextBanks = [newBank, ...banks];
    } else {
      nextBanks = banks.map((b) =>
        b.id === destBankId ? {...b, scenes: [...b.scenes, ...savedScenes]} : b,
      );
    }

    bankUndo.recordCheckpoint(t.chkCreateScene(payload.programName));
    setBanks(nextBanks);
    setActiveBankId(destBankId);

    if (payload.createAutoChase) {
      const autoChase = buildChaseFromSavedScenes(
        payload.programName,
        destBankId,
        savedScenes,
        savedScenes[0]?.bpm || bpm,
      );
      const nextChases = [autoChase, ...chases];
      setChases(nextChases);
      setSelectedChaseId(autoChase.id);
      sendPatch({
        banks: nextBanks,
        chases: nextChases,
        selectedChaseId: autoChase.id,
      });
    } else {
      sendPatch({banks: nextBanks});
    }

    if (savedScenes[0]) {
      handleTriggerScene(destBankId, savedScenes[0], false);
    }
    setFocusBanksSignal((n) => n + 1);
  };

  const handleDeletePreset = (id: string) => {
    const nextPresets = presets.filter((p) => p.id !== id);
    const nextActive = activePresetId === id ? null : activePresetId;
    setPresets(nextPresets);
    setActivePresetId(nextActive);
    sendPatch({presets: nextPresets, activePresetId: nextActive});
  };

  const handleRenamePreset = (id: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const nextPresets = presets.map((p) => (p.id === id ? {...p, name: trimmed} : p));
    setPresets(nextPresets);
    sendPatch({presets: nextPresets});
  };

  // Bank & Scene Management
  const captureCurrentSceneSnapshot = (
    id: string,
    name: string,
    colorTag: string,
  ): BankScene => {
    const capturedManualOverrides: Record<string, ManualOverride> = {};
    for (const f of fixtures) {
      if (f.manualOverride?.active) {
        capturedManualOverrides[f.id] = {...f.manualOverride};
      }
    }
    return {
      id,
      name,
      colorTag,
      fadePercent: colorFx.fade,
      moveFx: {...moveFx},
      colorFx: {...colorFx, colors: [...colorFx.colors] as [string, string, string]},
      beamFx: {...beamFx},
      flashFx: {...flashFx, blackout: false, freeze: false},
      bpm,
      masterDimmer,
      groupDimmers: {...groupDimmers},
      fixtureDimmers: {...fixtureDimmers},
      fixtureMutes: {...fixtureMutes},
      fixtureColors: {...fixtureColors},
      fixtureUvs: {...fixtureUvs},
      ...(Object.keys(capturedManualOverrides).length > 0
        ? {fixtureManualOverrides: capturedManualOverrides}
        : {}),
      rawDmxOverrides: {...rawDmxOverrides},
    };
  };

  const stopChaseRef = useRef<(behavior?: ChaseStopBehavior) => void>(() => {});

  const handleStopChase = useCallback(
    (behaviorOverride?: ChaseStopBehavior) => {
      const runningId = chaseEngineRef.current.chaseId || selectedChaseId;
      const targetChase = chases.find((c) => c.id === runningId) || chases[0];
      const behavior = behaviorOverride ?? targetChase?.stopBehavior ?? 'restore';

      chaseEngineRef.current = createInitialChaseEngineState();
      chaseProgressRef.current = {fadeProgress: 0, stepProgress: 0, activeStepIndex: 0};
      stateRef.current.chaseStatus = 'stopped';
      setChaseStatus('stopped');
      setChaseActiveStepIndex(0);
      setChaseActiveSceneId(null);

      if (behavior === 'blackout') {
        forceStrictBlackout();
        return;
      }

      const snap = preChaseConsoleRef.current;
      preChaseConsoleRef.current = null;
      if (snap) {
        let fixturesChanged = false;
        const restoredFixtures = fixtures.map((f) => {
          const prevMo = snap.fixtureManualOverrides[f.id];
          if (prevMo) {
            fixturesChanged = true;
            return {...f, manualOverride: {...prevMo}};
          }
          if (f.manualOverride?.active) {
            fixturesChanged = true;
            return {...f, manualOverride: {...f.manualOverride, active: false}};
          }
          return f;
        });

        const restoredMoveFx = applyBeamCenterToMoveFx(
          snap.moveFx,
          beamCenterRef.current,
        );
        setActivePresetId(snap.activePresetId);
        setActiveBankId(snap.activeBankId);
        setActiveSceneId(snap.activeSceneId);
        setMoveFx(restoredMoveFx);
        setColorFx(snap.colorFx);
        setBeamFx(snap.beamFx);
        setFlashFx(snap.flashFx);
        setBpm(snap.bpm);
        setMasterDimmer(snap.masterDimmer);
        setGroupDimmers(snap.groupDimmers);
        setFixtureDimmers(snap.fixtureDimmers);
        fixtureMutesRef.current = snap.fixtureMutes;
        setFixtureMutes(snap.fixtureMutes);
        fixtureColorsRef.current = snap.fixtureColors;
        setFixtureColors(snap.fixtureColors);
        fixtureUvsRef.current = snap.fixtureUvs;
        setFixtureUvs(snap.fixtureUvs);
        setRawDmxOverrides(snap.rawDmxOverrides);
        if (fixturesChanged) {
          setFixtures(restoredFixtures);
        }

        sendPatch({
          activePresetId: snap.activePresetId,
          activeBankId: snap.activeBankId,
          activeSceneId: snap.activeSceneId,
          moveFx: restoredMoveFx,
          colorFx: snap.colorFx,
          beamFx: snap.beamFx,
          flashFx: snap.flashFx,
          bpm: snap.bpm,
          masterDimmer: snap.masterDimmer,
          groupDimmers: snap.groupDimmers,
          fixtureDimmers: snap.fixtureDimmers,
          fixtureMutes: snap.fixtureMutes,
          fixtureColors: snap.fixtureColors,
          fixtureUvs: snap.fixtureUvs,
          rawDmxOverrides: snap.rawDmxOverrides,
          ...(fixturesChanged ? {fixtures: restoredFixtures} : {}),
        });
      }
    },
    [chases, fixtures, forceStrictBlackout, selectedChaseId, sendPatch],
  );
  stopChaseRef.current = handleStopChase;

  const handlePlayPauseChase = useCallback(
    (chaseId: string) => {
      const targetChase = chases.find((c) => c.id === chaseId);
      if (!targetChase || targetChase.steps.length === 0) return;

      if (
        chaseStatus !== 'stopped' &&
        chaseEngineRef.current.chaseId === chaseId
      ) {
        if (chaseStatus === 'playing') {
          chaseEngineRef.current.status = 'paused';
          chaseEngineRef.current.lastTickMs = null;
          stateRef.current.chaseStatus = 'paused';
          setChaseStatus('paused');
        } else {
          if (flashFx.blackout) {
            const unblackout = {...flashFx, blackout: false};
            stateRef.current.flashFx = unblackout;
            setFlashFx(unblackout);
            sendPatch({flashFx: unblackout});
          }
          chaseEngineRef.current.status = 'playing';
          chaseEngineRef.current.lastTickMs = performance.now();
          stateRef.current.chaseStatus = 'playing';
          setChaseStatus('playing');
        }
        return;
      }

      if (chaseStatus === 'stopped') {
        const manualMap: Record<string, ManualOverride | undefined> = {};
        for (const f of fixtures) {
          if (f.manualOverride?.active) {
            manualMap[f.id] = {...f.manualOverride};
          }
        }
        preChaseConsoleRef.current = {
          activePresetId,
          activeBankId,
          activeSceneId,
          moveFx: {...moveFx},
          colorFx: {
            ...colorFx,
            colors: [...colorFx.colors] as [string, string, string],
          },
          beamFx: {...beamFx},
          flashFx: {...flashFx, blinder: false, strobe: false, wow: false, smoke: false},
          bpm,
          masterDimmer,
          groupDimmers: {...groupDimmers},
          fixtureDimmers: {...fixtureDimmers},
          fixtureMutes: {...fixtureMutes},
          fixtureColors: {...fixtureColors},
          fixtureUvs: {...fixtureUvs},
          rawDmxOverrides: {...rawDmxOverrides},
          fixtureManualOverrides: manualMap,
        };
      }

      if (autoCycleBeats > 0) {
        setAutoCycleBeats(0);
        sendPatch({autoCycleBeats: 0});
      }

      if (flashFx.blackout) {
        const unblackout = {...flashFx, blackout: false};
        stateRef.current.flashFx = unblackout;
        setFlashFx(unblackout);
        sendPatch({flashFx: unblackout});
      }

      const {startIndex, pingPongDir} = getStartStepIndexForDirection(
        targetChase.steps.length,
        targetChase.direction,
      );
      const nextEngine = createInitialChaseEngineState();
      nextEngine.chaseId = targetChase.id;
      nextEngine.status = 'playing';
      nextEngine.activeStepIndex = startIndex;
      nextEngine.pingPongDir = pingPongDir;
      nextEngine.lastTickMs = performance.now();
      nextEngine.fromUniverse = new Uint8Array(universeRef.current);
      nextEngine.fromOutputs = outputsRef.current;
      chaseEngineRef.current = nextEngine;
      chaseProgressRef.current = {
        fadeProgress: targetChase.fadeTimeMs <= 0 ? 1 : 0,
        stepProgress: 0,
        activeStepIndex: startIndex,
      };

      const startStep = targetChase.steps[startIndex];
      setSelectedChaseId(targetChase.id);
      stateRef.current.selectedChaseId = targetChase.id;
      stateRef.current.chaseStatus = 'playing';
      setChaseStatus('playing');
      setChaseActiveStepIndex(startIndex);
      setChaseActiveSceneId(
        startStep?.sourceType === 'scene' ? startStep.sceneId ?? null : null,
      );
    },
    [
      activeBankId,
      activePresetId,
      activeSceneId,
      autoCycleBeats,
      beamFx,
      bpm,
      chaseStatus,
      chases,
      colorFx,
      fixtureColors,
      fixtureDimmers,
      fixtureMutes,
      fixtureUvs,
      fixtures,
      flashFx,
      groupDimmers,
      masterDimmer,
      moveFx,
      rawDmxOverrides,
      sendPatch,
    ],
  );

  const handleSelectStepIndex = useCallback(
    (targetIdx: number) => {
      const targetChase =
        chases.find((c) => c.id === (chaseEngineRef.current.chaseId || selectedChaseId)) ||
        chases[0];
      if (!targetChase || targetChase.steps.length === 0) return;
      const safeIdx = Math.max(0, Math.min(targetChase.steps.length - 1, targetIdx));

      if (chaseStatus === 'stopped') {
        handlePlayPauseChase(targetChase.id);
      }

      const eng = chaseEngineRef.current;
      if (eng.lastRenderedUniverse.length === 512) {
        eng.fromUniverse = new Uint8Array(eng.lastRenderedUniverse);
      } else {
        eng.fromUniverse = new Uint8Array(universeRef.current);
      }
      eng.fromOutputs =
        eng.lastRenderedOutputs.length > 0 ? eng.lastRenderedOutputs : outputsRef.current;
      eng.previousStepIndex = eng.activeStepIndex;
      eng.activeStepIndex = safeIdx;
      eng.stepElapsedMs = 0;
      eng.lastTickMs = eng.status === 'playing' ? performance.now() : null;

      const step = targetChase.steps[safeIdx];
      setChaseActiveStepIndex(safeIdx);
      setChaseActiveSceneId(step?.sourceType === 'scene' ? step.sceneId ?? null : null);
    },
    [chaseStatus, chases, handlePlayPauseChase, selectedChaseId],
  );

  const handleStepJumpChase = useCallback(
    (delta: -1 | 1) => {
      const targetChase =
        chases.find((c) => c.id === (chaseEngineRef.current.chaseId || selectedChaseId)) ||
        chases[0];
      if (!targetChase || targetChase.steps.length === 0) return;
      const n = targetChase.steps.length;
      const nextIdx = (chaseActiveStepIndex + delta + n) % n;
      handleSelectStepIndex(nextIdx);
    },
    [chaseActiveStepIndex, chases, handleSelectStepIndex, selectedChaseId],
  );

  const handleSelectChase = useCallback(
    (chaseId: string) => {
      setSelectedChaseId(chaseId);
      sendPatch({selectedChaseId: chaseId});
      if (chaseStatus !== 'stopped' && chaseEngineRef.current.chaseId !== chaseId) {
        handlePlayPauseChase(chaseId);
      }
    },
    [chaseStatus, handlePlayPauseChase, sendPatch],
  );

  const handleSaveChase = useCallback(
    (saved: ChaseSequence) => {
      const exists = chases.some((c) => c.id === saved.id);
      const nextChases = exists
        ? chases.map((c) => (c.id === saved.id ? saved : c))
        : [saved, ...chases];
      setChases(nextChases);
      setSelectedChaseId(saved.id);
      sendPatch({chases: nextChases, selectedChaseId: saved.id});
      if (
        chaseStatus !== 'stopped' &&
        chaseEngineRef.current.chaseId === saved.id &&
        saved.steps.length === 0
      ) {
        handleStopChase('restore');
      }
    },
    [chaseStatus, chases, handleStopChase, sendPatch],
  );

  const handleDuplicateChase = useCallback(
    (chaseId: string) => {
      const orig = chases.find((c) => c.id === chaseId);
      if (!orig) return;
      const copy: ChaseSequence = {
        ...structuredClone(orig),
        id: `chase-${Date.now()}`,
        name: `${orig.name} ${t.sceneCopySuffix}`,
        steps: orig.steps.map((s, idx) => ({
          ...structuredClone(s),
          id: `cstep-${Date.now()}-${idx}`,
        })),
      };
      const nextChases = [...chases, copy];
      setChases(nextChases);
      setSelectedChaseId(copy.id);
      sendPatch({chases: nextChases, selectedChaseId: copy.id});
    },
    [chases, sendPatch, t.sceneCopySuffix],
  );

  const handleDeleteChase = useCallback(
    (chaseId: string) => {
      if (chaseStatus !== 'stopped' && chaseEngineRef.current.chaseId === chaseId) {
        handleStopChase('restore');
      }
      const nextChases = chases.filter((c) => c.id !== chaseId);
      const nextSelected =
        selectedChaseId === chaseId ? nextChases[0]?.id ?? null : selectedChaseId;
      setChases(nextChases);
      setSelectedChaseId(nextSelected);
      sendPatch({chases: nextChases, selectedChaseId: nextSelected});
    },
    [chaseStatus, chases, handleStopChase, selectedChaseId, sendPatch],
  );

  const handleUpdateChaseLive = useCallback(
    (chaseId: string, updater: (prev: ChaseSequence) => ChaseSequence) => {
      setChases((prev) => {
        const next = prev.map((c) => (c.id === chaseId ? updater(c) : c));
        sendPatch({chases: next});
        return next;
      });
    },
    [sendPatch],
  );

  const handleCaptureLiveDmxSnapshot = useCallback((): Record<number, number> => {
    return captureUniverseToDmxSnapshot(universeRef.current, fixtures);
  }, [fixtures]);

  const handleTriggerScene = useCallback(
    (bankId: string, scene: BankScene, recordHistory = true) => {
      if (recordHistory) {
        if (
          stateRef.current.activeSceneId === scene.id &&
          !stateRef.current.flashFx.blackout &&
          stateRef.current.chaseStatus === 'stopped'
        ) {
          recordBankCheckpoint(t.chkTriggerScene(scene.name));
          handleDisablePresetFx();
          return;
        }
        if (stateRef.current.chaseStatus !== 'stopped') {
          chaseEngineRef.current = createInitialChaseEngineState();
          chaseProgressRef.current = {fadeProgress: 0, stepProgress: 0, activeStepIndex: 0};
          preChaseConsoleRef.current = null;
          stateRef.current.chaseStatus = 'stopped';
          setChaseStatus('stopped');
          setChaseActiveStepIndex(0);
          setChaseActiveSceneId(null);
        }
        recordBankCheckpoint(t.chkTriggerScene(scene.name));
      }

      const nextMove = applyBeamCenterToMoveFx(scene.moveFx, beamCenterRef.current);
      const nextColor = {
        ...scene.colorFx,
        colors: [...scene.colorFx.colors] as [string, string, string],
      };
      const nextBeam = {...scene.beamFx};
      const nextFlash = {...scene.flashFx, blackout: false, freeze: false};
      const nextGroups = {...scene.groupDimmers};
      const nextFixDim = {...(scene.fixtureDimmers || {})};
      const nextFixMute = {...(scene.fixtureMutes || {})};
      const nextFixColors = {...(scene.fixtureColors || {})};
      const nextFixUvs = {...(scene.fixtureUvs || {})};
      const nextRawDmx = {...(scene.rawDmxOverrides || {})};
      const sceneManuals = scene.fixtureManualOverrides || {};
      let fixturesChanged = false;
      const nextFixtures = fixtures.map((f) => {
        const savedMo = sceneManuals[f.id];
        if (savedMo && savedMo.active) {
          fixturesChanged = true;
          return {...f, manualOverride: {...savedMo}};
        }
        if (f.manualOverride?.active) {
          fixturesChanged = true;
          return {...f, manualOverride: {...f.manualOverride, active: false}};
        }
        return f;
      });

      setActiveBankId(bankId);
      setActiveSceneId(scene.id);
      setActivePresetId(null);
      setMoveFx(nextMove);
      setColorFx(nextColor);
      setBeamFx(nextBeam);
      setFlashFx(nextFlash);
      setBpm(scene.bpm);
      setMasterDimmer(scene.masterDimmer);
      setGroupDimmers(nextGroups);
      setFixtureDimmers(nextFixDim);
      fixtureMutesRef.current = nextFixMute;
      setFixtureMutes(nextFixMute);
      fixtureColorsRef.current = nextFixColors;
      setFixtureColors(nextFixColors);
      fixtureUvsRef.current = nextFixUvs;
      setFixtureUvs(nextFixUvs);
      fixtureModesRef.current = {};
      stateRef.current.fixtureModes = {};
      setFixtureModes({});
      stateRef.current.rawDmxOverrides = nextRawDmx;
      setRawDmxOverrides(nextRawDmx);
      if (fixturesChanged) {
        setFixtures(nextFixtures);
      }

      sendPatch({
        activeBankId: bankId,
        activeSceneId: scene.id,
        activePresetId: null,
        moveFx: nextMove,
        colorFx: nextColor,
        beamFx: nextBeam,
        flashFx: nextFlash,
        bpm: scene.bpm,
        masterDimmer: scene.masterDimmer,
        groupDimmers: nextGroups,
        fixtureDimmers: nextFixDim,
        fixtureMutes: nextFixMute,
        fixtureColors: nextFixColors,
        fixtureUvs: nextFixUvs,
        fixtureModes: {},
        rawDmxOverrides: nextRawDmx,
        ...(fixturesChanged ? {fixtures: nextFixtures} : {}),
      });
    },
    [recordBankCheckpoint, fixtures, handleDisablePresetFx, sendPatch, t],
  );

  const handleJamjumPadPress = useCallback(
    (pad: JamjumPadConfig, _velocity: number) => {
      if (pad.actionType === 'none') return;

      if (pad.actionType === 'color') {
        const hex = pad.actionValue || pad.color || '#00B4FF';
        setColorFx((prev) => {
          const next: ColorFxState = {
            ...prev,
            enabled: false,
            colors: [hex, hex, hex],
          };
          sendPatch({colorFx: next, fixtureColors: {}, activePresetId: null});
          return next;
        });
        fixtureColorsRef.current = {};
        setFixtureColors({});
        setActivePresetId(null);
        setBeamFx((prev) => {
          if (!prev.uvMode) return prev;
          const next = {...prev, uvMode: false};
          sendPatch({beamFx: next});
          return next;
        });
        return;
      }

      if (pad.actionType === 'group_toggle') {
        const groupId = pad.actionValue as keyof GroupDimmerState;
        if (
          groupId !== 'beam' &&
          groupId !== 'wash' &&
          groupId !== 'fx' &&
          groupId !== 'smoke'
        ) {
          return;
        }
        if (pad.triggerMode === 'momentary') {
          setGroupDimmers((prev) => {
            if (!(groupId in jamjumGroupPrevRef.current)) {
              jamjumGroupPrevRef.current[groupId] = prev[groupId];
            }
            const next = {...prev, [groupId]: 100};
            sendPatch({groupDimmers: next});
            return next;
          });
        } else {
          setGroupDimmers((prev) => {
            const cur = prev[groupId];
            const nextVal =
              cur > 0 ? 0 : Math.max(80, jamjumGroupPrevRef.current[groupId] || 100);
            if (cur > 0) {
              jamjumGroupPrevRef.current[groupId] = cur;
            }
            const next = {...prev, [groupId]: nextVal};
            sendPatch({groupDimmers: next});
            return next;
          });
        }
        return;
      }

      if (pad.actionType === 'preset') {
        const found = presets.find((p) => p.id === pad.actionValue);
        if (found) {
          if (stateRef.current.activePresetId === found.id && !stateRef.current.flashFx.blackout) {
            handleDisablePresetFx();
          } else {
            applyPreset(found);
          }
        }
        return;
      }

      if (pad.actionType === 'scene') {
        const rawVal = pad.actionValue || '';
        const sep = rawVal.includes('::') ? '::' : ':';
        const [bankId, sceneId] = rawVal.split(sep);
        const bank = banks.find((b) => b.id === bankId);
        const scene = bank?.scenes.find((s) => s.id === sceneId);
        if (bank && scene) {
          handleTriggerScene(bank.id, scene, true);
        } else if (pad.actionValue) {
          for (const b of banks) {
            const s = b.scenes.find((item) => item.id === pad.actionValue);
            if (s) {
              handleTriggerScene(b.id, s, true);
              break;
            }
          }
        }
        return;
      }

      if (pad.actionType === 'fx_trigger') {
        const fx = pad.actionValue;
        const isMomentary = pad.triggerMode === 'momentary';
        switch (fx) {
          case 'fx_tap_bpm':
            handleTapBpm();
            break;
          case 'fx_strobe':
            setFlashFx((prev) => {
              const next = {...prev, strobe: isMomentary ? true : !prev.strobe};
              sendPatch({flashFx: next});
              return next;
            });
            break;
          case 'fx_blinder':
            setFlashFx((prev) => {
              const next = {...prev, blinder: isMomentary ? true : !prev.blinder};
              sendPatch({flashFx: next});
              return next;
            });
            break;
          case 'fx_smoke':
            setFlashFx((prev) => {
              const next = {...prev, smoke: isMomentary ? true : !prev.smoke};
              sendPatch({flashFx: next});
              return next;
            });
            break;
          case 'fx_blackout':
            setFlashFx((prev) => {
              const next = {...prev, blackout: isMomentary ? true : !prev.blackout};
              sendPatch({flashFx: next});
              return next;
            });
            break;
          case 'fx_freeze':
            setFlashFx((prev) => {
              const next = {...prev, freeze: isMomentary ? true : !prev.freeze};
              sendPatch({flashFx: next});
              return next;
            });
            break;
          case 'fx_move_toggle':
            setMoveFx((prev) => {
              const next = {...prev, enabled: isMomentary ? true : !prev.enabled};
              setActivePresetId(null);
              sendPatch({moveFx: next, activePresetId: null});
              return next;
            });
            break;
          case 'fx_color_toggle':
            setColorFx((prev) => {
              const next = {...prev, enabled: isMomentary ? true : !prev.enabled};
              setActivePresetId(null);
              sendPatch({colorFx: next, activePresetId: null});
              return next;
            });
            break;
          case 'fx_gobo_spin':
            setBeamFx((prev) => {
              const next = {...prev, goboSpin: isMomentary ? true : !prev.goboSpin};
              setActivePresetId(null);
              sendPatch({beamFx: next, activePresetId: null});
              return next;
            });
            break;
          case 'fx_prism':
            setBeamFx((prev) => {
              const next = {...prev, prism: isMomentary ? true : !prev.prism};
              setActivePresetId(null);
              sendPatch({beamFx: next, activePresetId: null});
              return next;
            });
            break;
          case 'fx_iris_pulse':
            setBeamFx((prev) => {
              const next = {...prev, irisPulse: isMomentary ? true : !prev.irisPulse};
              setActivePresetId(null);
              sendPatch({beamFx: next, activePresetId: null});
              return next;
            });
            break;
          case 'fx_uv_mode':
            setBeamFx((prev) => {
              const next = {...prev, uvMode: isMomentary ? true : !prev.uvMode};
              setActivePresetId(null);
              sendPatch({beamFx: next, activePresetId: null});
              return next;
            });
            break;
          default:
            break;
        }
      }
    },
    [applyPreset, banks, handleDisablePresetFx, handleTapBpm, handleTriggerScene, presets, sendPatch],
  );

  const handleJamjumPadRelease = useCallback(
    (pad: JamjumPadConfig) => {
      if (pad.triggerMode !== 'momentary') return;
      if (pad.actionType === 'group_toggle') {
        const groupId = pad.actionValue as keyof GroupDimmerState;
        if (
          groupId === 'beam' ||
          groupId === 'wash' ||
          groupId === 'fx' ||
          groupId === 'smoke'
        ) {
          const prevVal = jamjumGroupPrevRef.current[groupId] ?? 0;
          delete jamjumGroupPrevRef.current[groupId];
          setGroupDimmers((prev) => {
            const next = {...prev, [groupId]: prevVal};
            sendPatch({groupDimmers: next});
            return next;
          });
        }
        return;
      }
      if (pad.actionType === 'fx_trigger') {
        switch (pad.actionValue) {
          case 'fx_strobe':
            setFlashFx((prev) => {
              const next = {...prev, strobe: false};
              sendPatch({flashFx: next});
              return next;
            });
            break;
          case 'fx_blinder':
            setFlashFx((prev) => {
              const next = {...prev, blinder: false};
              sendPatch({flashFx: next});
              return next;
            });
            break;
          case 'fx_smoke':
            setFlashFx((prev) => {
              const next = {...prev, smoke: false};
              sendPatch({flashFx: next});
              return next;
            });
            break;
          case 'fx_blackout':
            setFlashFx((prev) => {
              const next = {...prev, blackout: false};
              sendPatch({flashFx: next});
              return next;
            });
            break;
          case 'fx_freeze':
            setFlashFx((prev) => {
              const next = {...prev, freeze: false};
              sendPatch({flashFx: next});
              return next;
            });
            break;
          case 'fx_move_toggle':
            setMoveFx((prev) => {
              const next = {...prev, enabled: false};
              sendPatch({moveFx: next});
              return next;
            });
            break;
          case 'fx_color_toggle':
            setColorFx((prev) => {
              const next = {...prev, enabled: false};
              sendPatch({colorFx: next});
              return next;
            });
            break;
          case 'fx_gobo_spin':
            setBeamFx((prev) => {
              const next = {...prev, goboSpin: false};
              sendPatch({beamFx: next});
              return next;
            });
            break;
          case 'fx_prism':
            setBeamFx((prev) => {
              const next = {...prev, prism: false};
              sendPatch({beamFx: next});
              return next;
            });
            break;
          case 'fx_iris_pulse':
            setBeamFx((prev) => {
              const next = {...prev, irisPulse: false};
              sendPatch({beamFx: next});
              return next;
            });
            break;
          case 'fx_uv_mode':
            setBeamFx((prev) => {
              const next = {...prev, uvMode: false};
              sendPatch({beamFx: next});
              return next;
            });
            break;
          default:
            break;
        }
      }
    },
    [sendPatch],
  );

  jamjumPadHandlersRef.current = {
    press: handleJamjumPadPress,
    release: handleJamjumPadRelease,
  };

  // Auto-Run Bank Scenes synced to BPM (run on Host leader to prevent double-steps over Wi-Fi)
  useEffect(() => {
    if (autoCycleBeats <= 0) return;
    const hasDesktopHost = devices.some((d) => d.role !== 'android');
    const isAutoCycleLeader =
      deviceRole !== 'android' || !hasDesktopHost || syncStatus !== 'connected';
    if (!isAutoCycleLeader) return;

    const currentBank = banks.find((b) => b.id === activeBankId) || banks[0];
    if (!currentBank || currentBank.scenes.length < 2) return;

    const intervalMs = Math.max(800, (60000 / Math.max(60, bpm)) * autoCycleBeats);
    const id = window.setInterval(() => {
      const idx = currentBank.scenes.findIndex((s) => s.id === activeSceneId);
      const nextIdx = (idx + 1) % currentBank.scenes.length;
      const nextScene = currentBank.scenes[nextIdx];
      if (nextScene) {
        handleTriggerScene(currentBank.id, nextScene, false);
      }
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [
    autoCycleBeats,
    banks,
    activeBankId,
    activeSceneId,
    bpm,
    deviceRole,
    devices,
    syncStatus,
    handleTriggerScene,
  ]);

  const handleCreateBank = (name: string, color: string): string => {
    bankUndo.recordCheckpoint(t.chkCreateBank(name));
    const newBank: SceneBank = {
      id: `bank-${Date.now()}`,
      name,
      color,
      scenes: [],
    };
    const nextBanks = [...banks, newBank];
    setBanks(nextBanks);
    setActiveBankId(newBank.id);
    sendPatch({banks: nextBanks, activeBankId: newBank.id});
    return newBank.id;
  };

  const handleRenameBank = (bankId: string, name: string, color?: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    bankUndo.recordCheckpoint(t.chkCreateBank(trimmed));
    const nextBanks = banks.map((b) =>
      b.id === bankId
        ? {...b, name: trimmed, color: color ?? b.color}
        : b,
    );
    setBanks(nextBanks);
    sendPatch({banks: nextBanks});
  };

  const handleDeleteBank = (bankId: string) => {
    if (banks.length <= 1) return;
    const targetBank = banks.find((b) => b.id === bankId);
    bankUndo.recordCheckpoint(t.chkDeleteBank(targetBank?.name ?? 'Bank'));
    const nextBanks = banks.filter((b) => b.id !== bankId);
    const nextBankId = activeBankId === bankId ? nextBanks[0]?.id ?? null : activeBankId;
    setBanks(nextBanks);
    setActiveBankId(nextBankId);
    sendPatch({banks: nextBanks, activeBankId: nextBankId});
  };

  const handleCreateSceneInBank = (bankId: string, name: string, colorTag: string) => {
    bankUndo.recordCheckpoint(t.chkCreateScene(name));
    const created = captureCurrentSceneSnapshot(`sc-${Date.now()}`, name, colorTag);
    const nextBanks = banks.map((b) =>
      b.id === bankId ? {...b, scenes: [...b.scenes, created]} : b,
    );
    setBanks(nextBanks);
    setActiveBankId(bankId);
    setActiveSceneId(created.id);
    sendPatch({banks: nextBanks, activeBankId: bankId, activeSceneId: created.id});
  };

  const handleOverwriteSceneInBank = (bankId: string, sceneId: string) => {
    const bank = banks.find((b) => b.id === bankId);
    const targetScene = bank?.scenes.find((sc) => sc.id === sceneId);
    bankUndo.recordCheckpoint(t.chkSaveScene(targetScene?.name ?? 'Scene'));
    const nextBanks = banks.map((b) => {
      if (b.id !== bankId) return b;
      return {
        ...b,
        scenes: b.scenes.map((sc) =>
          sc.id === sceneId
            ? captureCurrentSceneSnapshot(sc.id, sc.name, sc.colorTag)
            : sc,
        ),
      };
    });
    setBanks(nextBanks);
    setActiveSceneId(sceneId);
    sendPatch({banks: nextBanks, activeSceneId: sceneId});
  };

  const handleUpdateSceneMetaInBank = (
    bankId: string,
    sceneId: string,
    name: string,
    colorTag: string,
  ) => {
    const cleanName = name.trim();
    if (!cleanName) return;
    const bank = banks.find((b) => b.id === bankId);
    const targetScene = bank?.scenes.find((sc) => sc.id === sceneId);
    bankUndo.recordCheckpoint(t.chkEditScene(targetScene?.name ?? cleanName));
    const nextBanks = banks.map((b) => {
      if (b.id !== bankId) return b;
      return {
        ...b,
        scenes: b.scenes.map((sc) =>
          sc.id === sceneId ? {...sc, name: cleanName, colorTag} : sc,
        ),
      };
    });
    setBanks(nextBanks);
    sendPatch({banks: nextBanks});
  };

  const handleDuplicateSceneInBank = (bankId: string, sceneId: string) => {
    const bank = banks.find((b) => b.id === bankId);
    const targetScene = bank?.scenes.find((sc) => sc.id === sceneId);
    bankUndo.recordCheckpoint(t.chkDuplicateScene(targetScene?.name ?? 'Scene'));
    const nextBanks = banks.map((b) => {
      if (b.id !== bankId) return b;
      const orig = b.scenes.find((sc) => sc.id === sceneId);
      if (!orig) return b;
      const copy: BankScene = {
        ...structuredClone(orig),
        id: `sc-${Date.now()}`,
        name: `${orig.name} ${t.sceneCopySuffix}`,
      };
      return {...b, scenes: [...b.scenes, copy]};
    });
    setBanks(nextBanks);
    sendPatch({banks: nextBanks});
  };

  const handleDeleteSceneInBank = (bankId: string, sceneId: string) => {
    const bank = banks.find((b) => b.id === bankId);
    const targetScene = bank?.scenes.find((sc) => sc.id === sceneId);
    bankUndo.recordCheckpoint(t.chkDeleteScene(targetScene?.name ?? 'Scene'));
    const nextBanks = banks.map((b) => {
      if (b.id !== bankId) return b;
      return {...b, scenes: b.scenes.filter((sc) => sc.id !== sceneId)};
    });
    const nextActiveScene = activeSceneId === sceneId ? null : activeSceneId;
    setBanks(nextBanks);
    setActiveSceneId(nextActiveScene);
    sendPatch({banks: nextBanks, activeSceneId: nextActiveScene});
  };

  // Safe localStorage snapshot helpers (captures all UI/window/controller settings; excludes auth/secret keys)
  const isSafeBackupStorageKey = (key: string): boolean => {
    if (!key.startsWith('lightviana_') && !key.startsWith('lightrider_')) {
      return false;
    }
    return !/(password|secret|token|auth|session|credential)/i.test(key);
  };

  const collectSafeLocalStorageSnapshot = (): Record<string, string> => {
    const out: Record<string, string> = {};
    if (typeof window === 'undefined') return out;
    try {
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (!key || !isSafeBackupStorageKey(key)) continue;
        const val = window.localStorage.getItem(key);
        if (typeof val === 'string' && val.length <= 2 * 1024 * 1024) {
          out[key] = val;
        }
      }
    } catch {
      // Ignore storage read errors
    }
    return out;
  };

  // Full User Backup (Download / Upload) & Factory Reset
  const buildBackupPayload = useCallback(() => {
    let universeLabels: Record<string, string> | undefined;
    let manualConfig: Record<string, unknown> | undefined;
    let consoleTheme: string | undefined;
    let usbDmxSettings: {protocol?: string; channelCount?: number} | undefined;
    try {
      const rawLabels = window.localStorage.getItem('lightrider_universe_labels_v1');
      if (rawLabels) {
        const parsed = JSON.parse(rawLabels);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          universeLabels = parsed as Record<string, string>;
        }
      }
    } catch {
      // Ignore
    }
    try {
      const rawManual = window.localStorage.getItem('lightviana_manual_config_v1');
      if (rawManual) {
        const parsed = JSON.parse(rawManual);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          manualConfig = parsed as Record<string, unknown>;
        }
      }
    } catch {
      // Ignore
    }
    try {
      const rawTheme = window.localStorage.getItem(STORAGE_THEME_KEY);
      if (rawTheme && VALID_THEME_IDS.has(rawTheme)) {
        consoleTheme = rawTheme;
      }
    } catch {
      // Ignore
    }
    try {
      const proto = window.localStorage.getItem('lightrider_usb_dmx_protocol_v1');
      const ch = Number(window.localStorage.getItem('lightrider_usb_dmx_channels_v1'));
      if (proto || Number.isFinite(ch)) {
        usbDmxSettings = {
          ...(proto ? {protocol: proto} : {}),
          ...(ch === 64 || ch === 128 || ch === 256 || ch === 512
            ? {channelCount: ch}
            : {}),
        };
      }
    } catch {
      // Ignore
    }

    return {
      app: 'LightViana DMX',
      format: 'lightviana-full-backup',
      version: 4,
      exportedAt: new Date().toISOString(),
      fixtures,
      presets,
      banks,
      chases,
      midiBindings: midi.bindings,
      selectedMidiDeviceId: midi.selectedDeviceId,
      xtouchConfig: midi.xtouchConfig,
      jamjumPadState: jamjumState,
      korgPa4xConfig: korgConfig,
      padPalette,
      ...(Object.keys(padRigGroups).length > 0 ? {padRigGroups} : {}),
      stageVisualStyle: loadStageVisualStyle(),
      stageProps: loadStageProps(),
      ...(consoleTheme ? {consoleTheme} : {}),
      ...(universeLabels ? {universeLabels} : {}),
      ...(usbDmxSettings ? {usbDmxSettings} : {}),
      ...(manualConfig ? {manualConfig} : {}),
      localStorageSnapshot: collectSafeLocalStorageSnapshot(),
      preferences: {
        language,
        tabletMode,
        audioSensitivity: sensitivity,
        roomId,
        deviceName,
      },
      consoleState: {
        activePresetId,
        activeBankId,
        activeSceneId,
        selectedChaseId,
        autoCycleBeats,
        beamCenter,
        moveFx,
        colorFx,
        beamFx,
        flashFx: {...flashFx, blackout: false, freeze: false},
        bpm,
        masterDimmer,
        liveLayoutMode,
        faderWingTab,
        groupDimmers,
        fixtureDimmers,
        fixtureMutes,
        fixtureColors,
        fixtureUvs,
        fixtureModes,
        rawDmxOverrides,
      },
    };
  }, [
    fixtures,
    presets,
    banks,
    chases,
    padPalette,
    padRigGroups,
    midi.bindings,
    midi.selectedDeviceId,
    midi.xtouchConfig,
    jamjumState,
    korgConfig,
    language,
    tabletMode,
    sensitivity,
    roomId,
    deviceName,
    activePresetId,
    activeBankId,
    activeSceneId,
    selectedChaseId,
    autoCycleBeats,
    beamCenter,
    moveFx,
    colorFx,
    beamFx,
    flashFx,
    bpm,
    masterDimmer,
    liveLayoutMode,
    faderWingTab,
    groupDimmers,
    fixtureDimmers,
    fixtureMutes,
    fixtureColors,
    fixtureUvs,
    fixtureModes,
    rawDmxOverrides,
  ]);

  const handleDownloadBackup = useCallback(
    (customFilename?: string) => {
      const defaultBase = `lightviana-backup-${new Date().toISOString().slice(0, 10)}`;
      const trimmed = (customFilename ?? '')
        .trim()
        .replace(/\.json$/i, '')
        .replace(/[\\/:*?"<>|]/g, '-')
        .trim();
      const downloadName = `${trimmed || defaultBase}.json`;

      const payload = buildBackupPayload();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = downloadName;
      a.click();
      URL.revokeObjectURL(url);
      return {
        presets: presets.length,
        banks: banks.length,
        fixtures: fixtures.length,
        filename: downloadName,
      };
    },
    [buildBackupPayload, presets.length, banks.length, fixtures.length],
  );

  const handleUploadBackup = useCallback(
    async (file: File): Promise<boolean> => {
      try {
        const text = await file.text();
        const raw = JSON.parse(text) as unknown;
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
          return false;
        }
        const data = raw as {
          fixtures?: unknown;
          presets?: unknown;
          banks?: unknown;
          chases?: unknown;
          midiBindings?: unknown;
          selectedMidiDeviceId?: unknown;
          xtouchConfig?: unknown;
          jamjumPadState?: unknown;
          korgPa4xConfig?: unknown;
          padPalette?: unknown;
          padRigGroups?: unknown;
          stageVisualStyle?: unknown;
          stageProps?: unknown;
          consoleTheme?: unknown;
          universeLabels?: unknown;
          usbDmxSettings?: {protocol?: unknown; channelCount?: unknown};
          manualConfig?: unknown;
          localStorageSnapshot?: unknown;
          preferences?: {
            language?: unknown;
            tabletMode?: unknown;
            audioSensitivity?: unknown;
            roomId?: unknown;
            deviceName?: unknown;
          };
          consoleState?: {
            activePresetId?: string | null;
            activeBankId?: string | null;
            activeSceneId?: string | null;
            selectedChaseId?: string | null;
            autoCycleBeats?: number;
            beamCenter?: BeamCenterState;
            moveFx?: MoveFxState;
            colorFx?: ColorFxState;
            beamFx?: BeamFxState;
            flashFx?: FlashFxState;
            bpm?: number;
            masterDimmer?: number;
            liveLayoutMode?: LiveLayoutMode;
            faderWingTab?: FaderWingTab;
            groupDimmers?: GroupDimmerState;
            fixtureDimmers?: Record<string, number>;
            fixtureMutes?: Record<string, boolean>;
            fixtureColors?: Record<string, string>;
            fixtureUvs?: Record<string, boolean>;
            fixtureModes?: Record<string, FixtureOperatingMode>;
            rawDmxOverrides?: Record<number, number>;
          };
        };

        const hasKnownSection =
          Array.isArray(data.fixtures) ||
          Array.isArray(data.presets) ||
          Array.isArray(data.banks) ||
          Array.isArray(data.chases) ||
          Array.isArray(data.midiBindings) ||
          Boolean(data.jamjumPadState) ||
          Boolean(data.korgPa4xConfig) ||
          Boolean(data.xtouchConfig) ||
          typeof data.consoleTheme === 'string' ||
          data.stageVisualStyle === 'classic' ||
          data.stageVisualStyle === 'realistic' ||
          Array.isArray(data.stageProps) ||
          Boolean(data.localStorageSnapshot) ||
          Boolean(data.consoleState) ||
          Boolean(data.preferences);

        if (!hasKnownSection) {
          return false;
        }

        // First restore safe localStorage snapshot keys (window sizes/positions, UI preferences, etc.)
        if (
          data.localStorageSnapshot &&
          typeof data.localStorageSnapshot === 'object' &&
          !Array.isArray(data.localStorageSnapshot)
        ) {
          const snap = data.localStorageSnapshot as Record<string, unknown>;
          for (const [k, v] of Object.entries(snap)) {
            if (!isSafeBackupStorageKey(k) || typeof v !== 'string') continue;
            if (v.length > 2 * 1024 * 1024) continue;
            try {
              window.localStorage.setItem(k, v);
            } catch {
              // Ignore storage quota errors
            }
          }
        }

        const patch: Partial<SyncedShowState> = {};

        if (Array.isArray(data.fixtures) && data.fixtures.length > 0) {
          const nextFixtures = data.fixtures as Fixture[];
          setFixtures(nextFixtures);
          patch.fixtures = nextFixtures;
        }
        const importedCenter = isPlainObject(data.consoleState?.beamCenter)
          ? normalizeBeamCenter(data.consoleState.beamCenter, beamCenterRef.current)
          : data.consoleState?.moveFx
            ? normalizeBeamCenter(data.consoleState.moveFx, beamCenterRef.current)
            : null;
        if (importedCenter) {
          beamCenterRef.current = importedCenter;
          setBeamCenter(importedCenter);
          patch.beamCenter = importedCenter;
        }
        if (Array.isArray(data.presets) && data.presets.length > 0) {
          const nextPresets = normalizePresetsList(data.presets);
          if (nextPresets.length > 0) {
            const alignedPresets = importedCenter
              ? applyBeamCenterToPresets(nextPresets, importedCenter)
              : nextPresets;
            setPresets(alignedPresets);
            patch.presets = alignedPresets;
          }
        }
        if (Array.isArray(data.banks) && data.banks.length > 0) {
          const nextBanks = normalizeBanksList(data.banks);
          if (nextBanks.length > 0) {
            const alignedBanks = importedCenter
              ? applyBeamCenterToBanks(nextBanks, importedCenter)
              : nextBanks;
            setBanks(alignedBanks);
            patch.banks = alignedBanks;
            if (!data.consoleState?.activeBankId) {
              const fallbackBankId = alignedBanks[0]?.id ?? null;
              setActiveBankId(fallbackBankId);
              patch.activeBankId = fallbackBankId;
            }
          }
        }
        if (Array.isArray(data.chases)) {
          const nextChases = normalizeChasesList(data.chases);
          setChases(nextChases);
          patch.chases = nextChases;
          if (!data.consoleState?.selectedChaseId) {
            const fallbackChaseId = nextChases[0]?.id ?? null;
            setSelectedChaseId(fallbackChaseId);
            patch.selectedChaseId = fallbackChaseId;
          }
        }
        if (Array.isArray(data.midiBindings)) {
          midi.setBindings(data.midiBindings as MidiBinding[]);
        }
        if (typeof data.selectedMidiDeviceId === 'string') {
          midi.setSelectedDeviceId(data.selectedMidiDeviceId);
        }
        if (
          data.xtouchConfig &&
          typeof data.xtouchConfig === 'object' &&
          !Array.isArray(data.xtouchConfig)
        ) {
          midi.updateXTouchConfig(data.xtouchConfig as Parameters<typeof midi.updateXTouchConfig>[0]);
        }
        if (data.jamjumPadState && typeof data.jamjumPadState === 'object') {
          const restoredJamjum = sanitizeJamjumState(data.jamjumPadState);
          saveJamjumState(restoredJamjum);
          setJamjumState(restoredJamjum);
        }
        if (
          data.korgPa4xConfig &&
          typeof data.korgPa4xConfig === 'object' &&
          !Array.isArray(data.korgPa4xConfig)
        ) {
          const nextKorg = {
            ...KORG_DEFAULT_CONFIG,
            ...(data.korgPa4xConfig as Partial<KorgPa4xConfig>),
          };
          korgConfigRef.current = nextKorg;
          setKorgConfig(nextKorg);
          try {
            window.localStorage.setItem(
              'lightviana_korg_pa4x_config_v1',
              JSON.stringify(nextKorg),
            );
          } catch {
            // Ignore
          }
        }
        if (
          data.universeLabels &&
          typeof data.universeLabels === 'object' &&
          !Array.isArray(data.universeLabels)
        ) {
          try {
            window.localStorage.setItem(
              'lightrider_universe_labels_v1',
              JSON.stringify(data.universeLabels),
            );
          } catch {
            // Ignore
          }
        }
        if (data.usbDmxSettings && typeof data.usbDmxSettings === 'object') {
          try {
            const p = data.usbDmxSettings.protocol;
            if (p === 'open_dmx_break' || p === 'open_dmx_baud' || p === 'enttec_pro') {
              window.localStorage.setItem('lightrider_usb_dmx_protocol_v1', p);
            }
            const c = Number(data.usbDmxSettings.channelCount);
            if (c === 64 || c === 128 || c === 256 || c === 512) {
              window.localStorage.setItem('lightrider_usb_dmx_channels_v1', String(c));
            }
          } catch {
            // Ignore
          }
        }
        if (
          data.manualConfig &&
          typeof data.manualConfig === 'object' &&
          !Array.isArray(data.manualConfig)
        ) {
          try {
            window.localStorage.setItem(
              'lightviana_manual_config_v1',
              JSON.stringify(data.manualConfig),
            );
          } catch {
            // Ignore
          }
        }
        if (typeof data.consoleTheme === 'string' && VALID_THEME_IDS.has(data.consoleTheme)) {
          try {
            window.localStorage.setItem(STORAGE_THEME_KEY, data.consoleTheme);
          } catch {
            // Ignore
          }
        }
        window.dispatchEvent(new Event(THEME_SYNC_EVENT));
        if (Array.isArray(data.padPalette) && data.padPalette.length > 0) {
          const restoredPalette = savePadPalette(data.padPalette);
          setPadPalette(restoredPalette);
          patch.padPalette = restoredPalette;
        }
        if (
          data.padRigGroups &&
          typeof data.padRigGroups === 'object' &&
          !Array.isArray(data.padRigGroups)
        ) {
          const restoredGroups = savePadRigGroups(
            data.padRigGroups as Record<string, PadRigGroupId>,
          );
          setPadRigGroups(restoredGroups);
          patch.padRigGroups = restoredGroups;
        }
        if (
          data.stageVisualStyle === 'classic' ||
          data.stageVisualStyle === 'realistic'
        ) {
          try {
            window.localStorage.setItem(
              STAGE_VISUAL_STYLE_KEY,
              data.stageVisualStyle as StageVisualStyle,
            );
          } catch {
            // Ignore storage errors
          }
        }
        if (Array.isArray(data.stageProps)) {
          saveStageProps(data.stageProps as PlacedStageProp[]);
        }
        window.dispatchEvent(new Event(STAGE_SYNC_EVENT));

        if (data.preferences) {
          if (
            data.preferences.language === 'en' ||
            data.preferences.language === 'pt-PT'
          ) {
            setLanguage(data.preferences.language);
          }
          if (typeof data.preferences.tabletMode === 'boolean') {
            setTabletMode(data.preferences.tabletMode);
          }
          if (typeof data.preferences.audioSensitivity === 'number') {
            setSensitivity(
              Math.max(0.2, Math.min(0.95, data.preferences.audioSensitivity)),
            );
          }
          if (
            typeof data.preferences.roomId === 'string' &&
            data.preferences.roomId.trim()
          ) {
            setRoomId(data.preferences.roomId.trim().toUpperCase());
          }
          if (
            typeof data.preferences.deviceName === 'string' &&
            data.preferences.deviceName.trim()
          ) {
            setDeviceName(data.preferences.deviceName.trim());
          }
        }

        if (data.consoleState) {
          const cs = data.consoleState;
          if (cs.moveFx) {
            const alignedMove = importedCenter
              ? applyBeamCenterToMoveFx(cs.moveFx, importedCenter)
              : cs.moveFx;
            setMoveFx(alignedMove);
            patch.moveFx = alignedMove;
          }
          if (cs.colorFx) {
            setColorFx(cs.colorFx);
            patch.colorFx = cs.colorFx;
          }
          if (cs.beamFx) {
            setBeamFx(cs.beamFx);
            patch.beamFx = cs.beamFx;
          }
          if (typeof cs.bpm === 'number') {
            setBpm(cs.bpm);
            patch.bpm = cs.bpm;
          }
          if (typeof cs.masterDimmer === 'number') {
            setMasterDimmer(cs.masterDimmer);
            patch.masterDimmer = cs.masterDimmer;
          }
          if (cs.groupDimmers) {
            setGroupDimmers(cs.groupDimmers);
            patch.groupDimmers = cs.groupDimmers;
          }
          if (cs.fixtureDimmers) {
            setFixtureDimmers(cs.fixtureDimmers);
            patch.fixtureDimmers = cs.fixtureDimmers;
          }
          if (cs.fixtureMutes) {
            setFixtureMutes(cs.fixtureMutes);
            patch.fixtureMutes = cs.fixtureMutes;
          }
          if (cs.fixtureColors) {
            fixtureColorsRef.current = cs.fixtureColors;
            setFixtureColors(cs.fixtureColors);
            patch.fixtureColors = cs.fixtureColors;
          }
          if (cs.fixtureUvs) {
            fixtureUvsRef.current = cs.fixtureUvs;
            setFixtureUvs(cs.fixtureUvs);
            patch.fixtureUvs = cs.fixtureUvs;
          }
          if (cs.fixtureModes && isPlainObject(cs.fixtureModes)) {
            fixtureModesRef.current = cs.fixtureModes;
            setFixtureModes(cs.fixtureModes);
            patch.fixtureModes = cs.fixtureModes;
          }
          if (cs.rawDmxOverrides) {
            setRawDmxOverrides(cs.rawDmxOverrides);
            patch.rawDmxOverrides = cs.rawDmxOverrides;
          }
          if (cs.activePresetId !== undefined) {
            setActivePresetId(cs.activePresetId);
            patch.activePresetId = cs.activePresetId;
          }
          if (cs.activeBankId !== undefined) {
            setActiveBankId(cs.activeBankId);
            patch.activeBankId = cs.activeBankId;
          }
          if (cs.activeSceneId !== undefined) {
            setActiveSceneId(cs.activeSceneId);
            patch.activeSceneId = cs.activeSceneId;
          }
          if (cs.selectedChaseId !== undefined) {
            setSelectedChaseId(cs.selectedChaseId);
            patch.selectedChaseId = cs.selectedChaseId;
          }
          if (typeof cs.autoCycleBeats === 'number') {
            setAutoCycleBeats(cs.autoCycleBeats);
          }
          if (
            cs.liveLayoutMode === 'fx' ||
            cs.liveLayoutMode === 'split' ||
            cs.liveLayoutMode === 'faders'
          ) {
            setLiveLayoutMode(cs.liveLayoutMode);
          }
          if (
            cs.faderWingTab === 'groups' ||
            cs.faderWingTab === 'fixtures' ||
            cs.faderWingTab === 'channels' ||
            cs.faderWingTab === 'dmx512' ||
            cs.faderWingTab === 'universe'
          ) {
            setFaderWingTab(cs.faderWingTab);
          }
        }

        chaseEngineRef.current = createInitialChaseEngineState();
        chaseProgressRef.current = {fadeProgress: 0, stepProgress: 0, activeStepIndex: 0};
        preChaseConsoleRef.current = null;
        stateRef.current.chaseStatus = 'stopped';
        setChaseStatus('stopped');
        setChaseActiveStepIndex(0);
        setChaseActiveSceneId(null);

        // Always enforce strict safety blackout after restoring any backup JSON
        const forcedBlackoutFlashFx: FlashFxState = {
          ...(data.consoleState?.flashFx ?? stateRef.current.flashFx),
          blackout: true,
          blinder: false,
          strobe: false,
          smoke: false,
          freeze: false,
        };
        if (probeTimeoutRef.current !== null) {
          window.clearTimeout(probeTimeoutRef.current);
          probeTimeoutRef.current = null;
        }
        fixtureProbeRef.current = null;
        setProbingFixture(false);
        universeRef.current.fill(0);
        fixtureFlashesRef.current = {};
        setFixtureFlashes({});
        stateRef.current.fixtureFlashes = {};
        stateRef.current.flashFx = forcedBlackoutFlashFx;
        setFlashFx(forcedBlackoutFlashFx);
        patch.flashFx = forcedBlackoutFlashFx;
        patch.fixtureFlashes = {};

        clearBankHistory();
        if (Object.keys(patch).length > 0) {
          sendPatch(patch);
        }
        return true;
      } catch {
        return false;
      }
    },
    [clearBankHistory, midi, sendPatch, setLanguage],
  );

  const handleFactoryReset = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_FIXTURES_KEY);
      localStorage.removeItem(STORAGE_PRESETS_KEY);
      localStorage.removeItem(STORAGE_BANKS_KEY);
      localStorage.removeItem(STORAGE_CHASES_KEY);
      localStorage.setItem(STORAGE_FOUR_MIN_BANKS_KEY, 'applied');
      localStorage.setItem(STORAGE_FOUR_MIN_CHASES_KEY, 'applied');
      localStorage.setItem(STORAGE_CLUB_FOUR_PACK_KEY, 'applied');
      localStorage.setItem(STORAGE_TRIC_TRIC_BANKS_KEY, 'applied');
      localStorage.removeItem(STORAGE_CONSOLE_STATE_KEY);
      localStorage.removeItem('lightrider_universe_labels_v1');
      localStorage.removeItem('lightrider_midi_mappings_v1');
      localStorage.removeItem('lightrider_midi_device_v1');
      localStorage.removeItem('lightrider_language_v1');
      localStorage.removeItem(STAGE_VISUAL_STYLE_KEY);
      localStorage.removeItem(STAGE_PROPS_STORAGE_KEY);
      localStorage.removeItem(STORAGE_THEME_KEY);
      localStorage.removeItem(JAMJUM_STORAGE_KEY);
      localStorage.removeItem('lightviana_korg_pa4x_config_v1');
      localStorage.removeItem('lightviana_xtouch_config_v1');
      localStorage.setItem(STORAGE_RIG_PRESETS_PACK_KEY, 'applied');
      localStorage.setItem(STORAGE_BEAM_XY_HOME_KEY, 'applied');
      window.dispatchEvent(new Event(STAGE_SYNC_EVENT));
      window.dispatchEvent(new Event(THEME_SYNC_EVENT));
    } catch {
      // Ignore storage errors
    }
    const defaultJamjum = createDefaultJamjumState();
    saveJamjumState(defaultJamjum);
    setJamjumState(defaultJamjum);
    const factoryPadPalette = resetSavedPadPalette();
    const factoryPadRigGroups = resetSavedPadRigGroups();

    const factoryFixtures = structuredClone(DEFAULT_FIXTURES);
    const factoryPresets = structuredClone(DEFAULT_PRESETS);
    const factoryBanks = structuredClone(DEFAULT_BANKS);
    const factoryChases = structuredClone(DEFAULT_CHASES);
    const factoryInitialPreset = factoryPresets[0];
    const factoryGroups: GroupDimmerState = {...DEFAULT_GROUP_DIMMERS};
    const factoryFlash: FlashFxState = {
      blinder: false,
      strobe: false,
      wow: false,
      strobeRate: 14,
      smoke: false,
      freeze: false,
      blackout: true,
    };
    const detected = detectDeviceRole();

    chaseEngineRef.current = createInitialChaseEngineState();
    chaseProgressRef.current = {fadeProgress: 0, stepProgress: 0, activeStepIndex: 0};
    preChaseConsoleRef.current = null;
    stateRef.current.chaseStatus = 'stopped';
    setChaseStatus('stopped');
    setChaseActiveStepIndex(0);
    setChaseActiveSceneId(null);

    void handleChangeAudioMode('off');
    setSensitivity(0.65);

    setFixtures(factoryFixtures);
    setPresets(factoryPresets);
    setBanks(factoryBanks);
    setChases(factoryChases);
    setSelectedChaseId(factoryChases[0]?.id ?? null);
    setActivePresetId(factoryInitialPreset.id);
    setActiveBankId(factoryBanks[0]?.id ?? null);
    setActiveSceneId(null);
    setAutoCycleBeats(0);

    if (centerPersistTimerRef.current !== null) {
      window.clearTimeout(centerPersistTimerRef.current);
      centerPersistTimerRef.current = null;
    }
    const factoryBeamCenter: BeamCenterState = {
      centerPan: BEAM_HOME_CENTER_PAN,
      centerTilt: BEAM_HOME_CENTER_TILT,
    };
    beamCenterRef.current = factoryBeamCenter;
    setBeamCenter(factoryBeamCenter);
    setMoveFx({...factoryInitialPreset.moveFx});
    setColorFx({
      ...factoryInitialPreset.colorFx,
      colors: [...factoryInitialPreset.colorFx.colors] as [string, string, string],
    });
    setBeamFx({...factoryInitialPreset.beamFx});
    setFlashFx(factoryFlash);
    setBpm(factoryInitialPreset.bpm);
    setMasterDimmer(factoryInitialPreset.masterDimmer);
    setLiveLayoutMode('split');
    setFaderWingTab('groups');
    setGroupDimmers(factoryGroups);
    setFixtureDimmers({});
    setFixtureMutes({});
    setFixtureFlashes({});
    fixtureColorsRef.current = {};
    setFixtureColors({});
    fixtureUvsRef.current = {};
    setFixtureUvs({});
    setRawDmxOverrides({});
    setSelectedFixtureId(null);
    setPadPalette(factoryPadPalette);
    setPadRigGroups(factoryPadRigGroups);

    midi.clearAllBindings();
    midi.setSelectedDeviceId('all');
    setLanguage('en');
    setRoomId('MAIN-SHOW');
    setDeviceRole(detected.role);
    setDeviceName(detected.defaultName);
    setTabletMode(detected.role === 'android');
    clearBankHistory();

    sendPatch({
      fixtures: factoryFixtures,
      presets: factoryPresets,
      banks: factoryBanks,
      chases: factoryChases,
      selectedChaseId: factoryChases[0]?.id ?? null,
      activePresetId: factoryInitialPreset.id,
      activeBankId: factoryBanks[0]?.id ?? null,
      activeSceneId: null,
      beamCenter: factoryBeamCenter,
      moveFx: {...factoryInitialPreset.moveFx},
      colorFx: {
        ...factoryInitialPreset.colorFx,
        colors: [...factoryInitialPreset.colorFx.colors] as [string, string, string],
      },
      beamFx: {...factoryInitialPreset.beamFx},
      flashFx: factoryFlash,
      bpm: factoryInitialPreset.bpm,
      masterDimmer: factoryInitialPreset.masterDimmer,
      groupDimmers: factoryGroups,
      fixtureDimmers: {},
      fixtureMutes: {},
      fixtureColors: {},
      fixtureUvs: {},
      fixtureModes: {},
      rawDmxOverrides: {},
      padPalette: factoryPadPalette,
      padRigGroups: factoryPadRigGroups,
    });
  }, [clearBankHistory, handleChangeAudioMode, midi, sendPatch, setLanguage]);

  const handleCloseSaveModal = useCallback(() => {
    setSaveModalOpen(false);
    setSaveModalTargetSlot(null);
  }, []);

  const handleCloseAiPresetModal = useCallback(() => {
    setAiPresetModalOpen(false);
  }, []);

  const handleCloseSettingsModal = useCallback(() => {
    setSettingsOpen(false);
  }, []);

  const handleToggleTabletMode = useCallback(() => {
    setTabletMode((prev) => !prev);
  }, []);

  return (
    <div
      className={`min-h-screen bg-[#0A0B0E] text-slate-100 ${
        tabletMode ? 'select-none touch-manipulation' : ''
      }`}
    >
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenWelcome={() => {
          setAppAccessToken(null);
          setShowWelcome(true);
        }}
        onOpenSavePreset={() => {
          setSaveModalTargetSlot(null);
          setSaveModalOpen(true);
        }}
        onOpenSettings={() => setSettingsOpen(true)}
        appVersion={appVersion}
        usbDmxStatus={usbDmx.status}
        syncStatus={syncStatus}
        audioMode={audioMode}
        bpm={bpm}
        onTapBpm={handleTapBpm}
        blackoutActive={flashFx.blackout}
        onToggleBlackout={() =>
          handleChangeFlashFx({...flashFx, blackout: !flashFx.blackout})
        }
      />

      <main
        className={`mx-auto max-w-[1640px] ${
          activeTab === 'live' && liveLayoutMode === 'faders'
            ? 'space-y-2.5 px-3 py-2 sm:px-4'
            : 'space-y-3 px-4 py-3 sm:px-6'
        }`}
      >
        {chaseStatus !== 'stopped' && activeTab !== 'bank' && (
          (() => {
            const activeChase =
              chases.find((c) => c.id === (chaseEngineRef.current.chaseId || selectedChaseId)) ||
              chases[0];
            if (!activeChase) return null;
            const currentStep = activeChase.steps[chaseActiveStepIndex];
            return (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/45 bg-[#1A1610] px-3.5 py-2 text-xs shadow-[0_0_18px_rgba(245,158,11,0.12)]">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <ListMusic className="h-4 w-4 shrink-0 text-amber-400" />
                  <span className="font-semibold text-white">{activeChase.name}</span>
                  <span className="font-mono-tabular text-amber-200">
                    {chaseStatus === 'playing' ? t.chaseStatusPlaying : t.chaseStatusPaused}
                    {currentStep
                      ? ` · ${t.chaseStepOf(chaseActiveStepIndex + 1, activeChase.steps.length)} · ${currentStep.label}`
                      : ''}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handlePlayPauseChase(activeChase.id)}
                    className="flex min-h-[32px] items-center gap-1 rounded-md bg-amber-400 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-amber-300 whitespace-nowrap shrink-0"
                  >
                    {chaseStatus === 'playing' ? (
                      <>
                        <Pause className="h-3 w-3" />
                        <span>{t.chasePauseBtn}</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3" />
                        <span>{t.chaseResumeBtn}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStopChase()}
                    className="flex min-h-[32px] items-center gap-1 rounded-md border border-rose-500/45 bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/30 whitespace-nowrap shrink-0"
                  >
                    <Square className="h-3 w-3" />
                    <span>{t.chaseActiveBannerStop}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('bank')}
                    className="min-h-[32px] rounded-md border border-white/[0.08] bg-[#12151C] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-white/25 hover:text-white whitespace-nowrap shrink-0"
                  >
                    {t.chaseActiveBannerOpen}
                  </button>
                </div>
              </div>
            );
          })()
        )}

        {/* Unified Console Bus Readout & Hide Stage Bar across Live Console, PAD, Bank, Color Pads & Programmer */}
        {(activeTab === 'live' ||
          activeTab === 'pad' ||
          activeTab === 'bank' ||
          activeTab === 'pads' ||
          activeTab === 'programmer') && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-white/[0.08] bg-[#12151C] px-3.5 py-2">
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono-tabular text-slate-400">
                <span>
                  {t.readoutMaster}{' '}
                  <strong className="text-white">{masterDimmer}%</strong>
                </span>
                <span aria-hidden="true" className="text-white/15">
                  /
                </span>
                <span>
                  {t.readoutBeams}{' '}
                  <strong className="text-[#38BDF8]">{groupDimmers.beam}%</strong>
                </span>
                <span aria-hidden="true" className="text-white/15">
                  /
                </span>
                <span>
                  {t.readoutWash}{' '}
                  <strong className="text-emerald-400">{groupDimmers.wash}%</strong>
                </span>
                <span aria-hidden="true" className="text-white/15">
                  /
                </span>
                <span>
                  {t.readoutFx}{' '}
                  <strong className="text-amber-400">{groupDimmers.fx}%</strong>
                </span>
                {groupDimmers.smoke > 0 && (
                  <>
                    <span aria-hidden="true" className="text-white/15">
                      /
                    </span>
                    <span>
                      {t.readoutSmoke}{' '}
                      <strong className="text-indigo-300">{groupDimmers.smoke}%</strong>
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowStage((v) => !v)}
                  aria-pressed={showStage}
                  className={`flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    showStage
                      ? 'border-[#00B4FF]/45 bg-[#00B4FF]/14 text-[#7AD8FF] hover:bg-[#00B4FF]/22'
                      : 'border-white/[0.08] bg-[#1A1F29] text-slate-400 hover:border-white/20 hover:text-white'
                  }`}
                >
                  {showStage ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                  <span>{showStage ? t.stageHideBtn : t.stageShowBtn}</span>
                </button>

                {activeTab === 'live' && (
                  <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0A0B0E] p-0.5">
                    {(
                      [
                        {id: 'fx', label: t.layoutFxDeck},
                        {id: 'split', label: t.layoutSplit},
                        {id: 'faders', label: t.layoutFaderWing},
                      ] as Array<{id: LiveLayoutMode; label: string}>
                    ).map((modeOpt) => (
                      <button
                        key={modeOpt.id}
                        type="button"
                        onClick={() => setLiveLayoutMode(modeOpt.id)}
                        className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          liveLayoutMode === modeOpt.id
                            ? 'bg-[#00B4FF] text-slate-950 shadow-[0_0_12px_rgba(0,180,255,0.28)]'
                            : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
                        }`}
                      >
                        {modeOpt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Shared Live Stage Visualizer across Live Console, PAD, Bank, Color Pads & Programmer */}
            {showStage &&
              !(activeTab === 'live' && liveLayoutMode === 'split') &&
              (activeTab === 'pads' ||
              activeTab === 'programmer' ||
              activeTab === 'bank' ||
              activeTab === 'pad' ? (
                <>
                  <div
                    ref={padsStageSentinelRef}
                    aria-hidden="true"
                    className="h-px w-full"
                  />
                  <div
                    style={{top: `${topBarHeightPx + 6}px`}}
                    className={`sticky z-20 transition-[box-shadow] duration-200 ${
                      padsStageStuck
                        ? 'rounded-xl shadow-[0_14px_38px_rgba(0,0,0,0.9)] ring-1 ring-[#00B4FF]/45'
                        : ''
                    }`}
                  >
                    <StageVisualizer
                      fixtures={fixtures}
                      outputsRef={outputsRef}
                      selectedFixtureId={selectedFixtureId}
                      onSelectFixture={setSelectedFixtureId}
                      onUpdateFixturePosition={handleUpdateFixturePosition}
                      blackout={flashFx.blackout}
                      freeze={flashFx.freeze}
                      smokeActive={flashFx.smoke || groupDimmers.smoke > 15}
                      bpm={bpm}
                      beatProgressRef={beatProgressRef}
                      audioEnergyRef={audioEnergyRef}
                      heightPx={deckStageHeightPx}
                      defaultHeightPx={200}
                      onChangeHeightPx={handleChangeDeckStageHeight}
                      viewSize={stageViewSize}
                      onChangeViewSize={setStageViewSize}
                      onClose={() => setShowStage(false)}
                      onJumpToLiveEdit={(id) => {
                        setSelectedFixtureId(id);
                        setActiveTab('edit');
                      }}
                    />
                  </div>
                </>
              ) : (
                <StageVisualizer
                  fixtures={fixtures}
                  outputsRef={outputsRef}
                  selectedFixtureId={selectedFixtureId}
                  onSelectFixture={setSelectedFixtureId}
                  onUpdateFixturePosition={handleUpdateFixturePosition}
                  blackout={flashFx.blackout}
                  freeze={flashFx.freeze}
                  smokeActive={flashFx.smoke || groupDimmers.smoke > 15}
                  bpm={bpm}
                  beatProgressRef={beatProgressRef}
                  audioEnergyRef={audioEnergyRef}
                  heightPx={
                    activeTab === 'live' ? liveStageHeightPx : deckStageHeightPx
                  }
                  defaultHeightPx={activeTab === 'live' ? 74 : 240}
                  onChangeHeightPx={
                    activeTab === 'live'
                      ? handleChangeLiveStageHeight
                      : handleChangeDeckStageHeight
                  }
                  viewSize={stageViewSize}
                  onChangeViewSize={setStageViewSize}
                  onJumpToLiveEdit={(id) => {
                    setSelectedFixtureId(id);
                    setActiveTab('edit');
                  }}
                />
              ))}
          </>
        )}

        {activeTab === 'live' && (
          <>
            {liveLayoutMode === 'fx' && (
              <>
                {/* Quick Console 4-Column Live Layout: Move Wheel | Flash/XY | Color Wheel | Dimmer Rail */}
                <div className="grid grid-cols-1 items-stretch gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_332px] 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_352px]">
                  <div>
                    <MoveFxPanel
                      moveFx={moveFx}
                      activeOpticalMode={opticalWindowMode}
                      goboActive={beamFx.goboSpin}
                      prismActive={beamFx.prism}
                      onOpenOpticalPicker={(mode) =>
                        setOpticalWindowMode((prev) => (prev === mode ? null : mode))
                      }
                      adjustFxOpen={adjustFxOpen}
                      onToggleAdjustFx={() => setAdjustFxOpen((v) => !v)}
                      onChange={(next) => handleChangeMoveFx(next)}
                    />
                  </div>

                  <div>
                    <FlashFxCenter
                      moveFx={moveFx}
                      onChangeMoveFx={(next) => handleChangeMoveFx(next)}
                      flashFx={flashFx}
                      onChangeFlashFx={handleChangeFlashFx}
                      beamFx={beamFx}
                      onChangeBeamFx={(next) => {
                        setBeamFx(next);
                        setActivePresetId(null);
                        sendPatch({beamFx: next, activePresetId: null});
                      }}
                      bpm={bpm}
                      onTapBpm={handleTapBpm}
                      onChangeBpm={(val) => {
                        setBpm(val);
                        sendPatch({bpm: val});
                      }}
                      masterDimmer={masterDimmer}
                      onChangeMasterDimmer={handleChangeMasterDimmer}
                      audioMode={audioMode}
                      onChangeAudioMode={handleChangeAudioMode}
                      fixtures={fixtures}
                      rawDmxOverrides={rawDmxOverrides}
                      onSetRawDmxOverride={(channel1Based, value) => {
                        setRawDmxOverrides((prev) => {
                          const next = {...prev};
                          if (value === null) {
                            delete next[channel1Based];
                          } else {
                            next[channel1Based] = value;
                          }
                          sendPatch({rawDmxOverrides: next});
                          return next;
                        });
                      }}
                    />
                  </div>

                  <div>
                    <ColorFxPanel
                      colorFx={colorFx}
                      activeOpticalMode={opticalWindowMode}
                      goboActive={beamFx.goboSpin}
                      prismActive={beamFx.prism}
                      onOpenOpticalPicker={(mode) =>
                        setOpticalWindowMode((prev) => (prev === mode ? null : mode))
                      }
                      onChange={handleUserColorFxChange}
                    />
                  </div>

                  <div className="md:col-span-2 lg:col-span-3 xl:col-span-1">
                    <DimmerRailPanel
                      masterDimmer={masterDimmer}
                      onChangeMasterDimmer={handleChangeMasterDimmer}
                      groupDimmers={groupDimmers}
                      onChangeGroupDimmers={handleChangeGroupDimmers}
                      flashFx={flashFx}
                      onChangeFlashFx={handleChangeFlashFx}
                      fixtures={fixtures}
                      fixtureDimmers={fixtureDimmers}
                      onChangeFixtureDimmer={(fixtureId, val) => {
                        setFixtureDimmers((prev) => {
                          const next = {...prev, [fixtureId]: val};
                          sendPatch({fixtureDimmers: next});
                          return next;
                        });
                      }}
                      onResetAllFixtureDimmers={() => {
                        setFixtureDimmers({});
                        sendPatch({fixtureDimmers: {}});
                      }}
                      fixtureMutes={fixtureMutes}
                      onToggleFixtureMute={(fixtureId) => {
                        setFixtureMutes((prev) => {
                          const next = {...prev, [fixtureId]: !prev[fixtureId]};
                          sendPatch({fixtureMutes: next});
                          return next;
                        });
                      }}
                      onUnmuteAllFixtures={() => {
                        setFixtureMutes({});
                        sendPatch({fixtureMutes: {}});
                      }}
                      fixtureFlashes={fixtureFlashes}
                      onSetFixtureFlash={(fixtureId, active) => {
                        const next = {
                          ...fixtureFlashesRef.current,
                          [fixtureId]: active,
                        };
                        fixtureFlashesRef.current = next;
                        setFixtureFlashes(next);
                        sendPatch({fixtureFlashes: next});
                      }}
                      fixtureColors={fixtureColors}
                      groupFadersOpen={groupFadersOpen}
                      onToggleGroupFaders={() => setGroupFadersOpen((v) => !v)}
                    />
                  </div>
                </div>
              </>
            )}

            {liveLayoutMode === 'split' && (
              <>
                {/* Row 1: Live Stage Visualizer + Master/Flash/XY Center Core side-by-side */}
                <div className="grid grid-cols-1 items-stretch gap-3 lg:grid-cols-12">
                  {showStage && (
                    <div className="lg:col-span-5">
                      <StageVisualizer
                        fixtures={fixtures}
                        outputsRef={outputsRef}
                        selectedFixtureId={selectedFixtureId}
                        onSelectFixture={setSelectedFixtureId}
                        onUpdateFixturePosition={handleUpdateFixturePosition}
                        blackout={flashFx.blackout}
                        freeze={flashFx.freeze}
                        smokeActive={flashFx.smoke || groupDimmers.smoke > 15}
                        bpm={bpm}
                        beatProgressRef={beatProgressRef}
                        audioEnergyRef={audioEnergyRef}
                        className="h-full"
                        heightClass="h-[150px] sm:h-[175px] lg:h-full lg:min-h-[210px]"
                        resizable={false}
                        viewSize={stageViewSize}
                        onChangeViewSize={setStageViewSize}
                        onJumpToLiveEdit={(id) => {
                          setSelectedFixtureId(id);
                          setActiveTab('edit');
                        }}
                      />
                    </div>
                  )}

                  <div className={showStage ? 'lg:col-span-7' : 'lg:col-span-12'}>
                    <FlashFxCenter
                      moveFx={moveFx}
                      onChangeMoveFx={(next) => handleChangeMoveFx(next)}
                      flashFx={flashFx}
                      onChangeFlashFx={handleChangeFlashFx}
                      beamFx={beamFx}
                      onChangeBeamFx={(next) => {
                        setBeamFx(next);
                        setActivePresetId(null);
                        sendPatch({beamFx: next, activePresetId: null});
                      }}
                      bpm={bpm}
                      onTapBpm={handleTapBpm}
                      onChangeBpm={(val) => {
                        setBpm(val);
                        sendPatch({bpm: val});
                      }}
                      masterDimmer={masterDimmer}
                      onChangeMasterDimmer={handleChangeMasterDimmer}
                      audioMode={audioMode}
                      onChangeAudioMode={handleChangeAudioMode}
                      fixtures={fixtures}
                      rawDmxOverrides={rawDmxOverrides}
                      onSetRawDmxOverride={(channel1Based, value) => {
                        setRawDmxOverrides((prev) => {
                          const next = {...prev};
                          if (value === null) {
                            delete next[channel1Based];
                          } else {
                            next[channel1Based] = value;
                          }
                          sendPatch({rawDmxOverrides: next});
                          return next;
                        });
                      }}
                    />
                  </div>
                </div>

                {/* Row 2: Move FX (left) + Quick Fader Strip (center) + Color FX (right) */}
                <div className="grid grid-cols-1 items-stretch gap-3 md:grid-cols-12">
                  <div className="md:col-span-6 xl:col-span-3">
                    <MoveFxPanel
                      moveFx={moveFx}
                      activeOpticalMode={opticalWindowMode}
                      goboActive={beamFx.goboSpin}
                      prismActive={beamFx.prism}
                      onOpenOpticalPicker={(mode) =>
                        setOpticalWindowMode((prev) => (prev === mode ? null : mode))
                      }
                      adjustFxOpen={adjustFxOpen}
                      onToggleAdjustFx={() => setAdjustFxOpen((v) => !v)}
                      onChange={(next) => handleChangeMoveFx(next)}
                    />
                  </div>

                  <div className="order-3 md:col-span-12 xl:order-2 xl:col-span-6">
                    <FaderWingPanel
                      mode="strip"
                      hideFixturesDeck
                      fixtureFadersOpen={fixtureFadersOpen}
                      onToggleFixtureFaders={() => setFixtureFadersOpen((v) => !v)}
                      wingTab={faderWingTab}
                      onChangeWingTab={setFaderWingTab}
                      onOpenFullWing={(tab, fixtureId) => {
                        if (tab) setFaderWingTab(tab);
                        if (fixtureId) setSelectedFixtureId(fixtureId);
                        setLiveLayoutMode('faders');
                      }}
                      fixtures={fixtures}
                      universeRef={universeRef}
                      outputsRef={outputsRef}
                      masterDimmer={masterDimmer}
                      onChangeMasterDimmer={handleChangeMasterDimmer}
                      groupDimmers={groupDimmers}
                      onChangeGroupDimmers={handleChangeGroupDimmers}
                      fixtureDimmers={fixtureDimmers}
                      onChangeFixtureDimmer={(fixtureId, val) => {
                        setFixtureDimmers((prev) => {
                          const next = {...prev, [fixtureId]: val};
                          sendPatch({fixtureDimmers: next});
                          return next;
                        });
                      }}
                      onResetAllFixtureDimmers={() => {
                        setFixtureDimmers({});
                        sendPatch({fixtureDimmers: {}});
                      }}
                      fixtureMutes={fixtureMutes}
                      onToggleFixtureMute={(fixtureId) => {
                        setFixtureMutes((prev) => {
                          const next = {...prev, [fixtureId]: !prev[fixtureId]};
                          sendPatch({fixtureMutes: next});
                          return next;
                        });
                      }}
                      onUnmuteAllFixtures={() => {
                        setFixtureMutes({});
                        sendPatch({fixtureMutes: {}});
                      }}
                      fixtureFlashes={fixtureFlashes}
                      onSetFixtureFlash={(fixtureId, active) => {
                        const next = {...fixtureFlashesRef.current, [fixtureId]: active};
                        fixtureFlashesRef.current = next;
                        setFixtureFlashes(next);
                        sendPatch({fixtureFlashes: next});
                      }}
                      fixtureColors={fixtureColors}
                      onChangeFixtureColor={(fixtureId, hex) => {
                        setFixtureColors((prev) => {
                          const next = {...prev};
                          if (hex === null) {
                            delete next[fixtureId];
                          } else {
                            next[fixtureId] = hex;
                          }
                          sendPatch({fixtureColors: next});
                          return next;
                        });
                      }}
                      onClearAllFixtureColors={() => {
                        setFixtureColors({});
                        sendPatch({fixtureColors: {}});
                      }}
                      selectedFixtureId={selectedFixtureId}
                      onSelectFixture={setSelectedFixtureId}
                      rawDmxOverrides={rawDmxOverrides}
                      onSetRawDmxOverride={(channel1Based, value) => {
                        const clearedModes =
                          value === null || value === 0
                            ? clearFixtureModeForChannels([channel1Based])
                            : null;
                        setRawDmxOverrides((prev) => {
                          const next = {...prev};
                          if (value === null) {
                            delete next[channel1Based];
                          } else {
                            next[channel1Based] = value;
                          }
                          stateRef.current.rawDmxOverrides = next;
                          sendPatch({
                            rawDmxOverrides: next,
                            ...(clearedModes ? {fixtureModes: clearedModes} : {}),
                          });
                          return next;
                        });
                      }}
                      onClearRawDmxOverrides={(channels) => {
                        const clearedModes = clearFixtureModeForChannels(channels);
                        setRawDmxOverrides((prev) => {
                          if (!channels) {
                            stateRef.current.rawDmxOverrides = {};
                            sendPatch({
                              rawDmxOverrides: {},
                              ...(clearedModes ? {fixtureModes: clearedModes} : {}),
                            });
                            return {};
                          }
                          const next = {...prev};
                          for (const ch of channels) {
                            delete next[ch];
                          }
                          stateRef.current.rawDmxOverrides = next;
                          sendPatch({
                            rawDmxOverrides: next,
                            ...(clearedModes ? {fixtureModes: clearedModes} : {}),
                          });
                          return next;
                        });
                      }}
                      moveFx={moveFx}
                      onChangeMoveFx={(next) => handleChangeMoveFx(next)}
                      colorFx={colorFx}
                      onChangeColorFx={handleUserColorFxChange}
                      beamFx={beamFx}
                      onChangeBeamFx={(next) => {
                        setBeamFx(next);
                        setActivePresetId(null);
                        sendPatch({beamFx: next, activePresetId: null});
                      }}
                      flashFx={flashFx}
                      onChangeFlashFx={handleChangeFlashFx}
                    />
                  </div>

                  <div className="order-2 md:col-span-6 xl:order-3 xl:col-span-3">
                    <ColorFxPanel
                      colorFx={colorFx}
                      activeOpticalMode={opticalWindowMode}
                      goboActive={beamFx.goboSpin}
                      prismActive={beamFx.prism}
                      onOpenOpticalPicker={(mode) =>
                        setOpticalWindowMode((prev) => (prev === mode ? null : mode))
                      }
                      onChange={handleUserColorFxChange}
                    />
                  </div>
                </div>
              </>
            )}

            {liveLayoutMode === 'faders' && (
              <>
                <FaderWingPanel
                  mode="full"
                wingTab={faderWingTab}
                onChangeWingTab={setFaderWingTab}
                onOpenFullWing={(tab, fixtureId) => {
                  if (tab) setFaderWingTab(tab);
                  if (fixtureId) setSelectedFixtureId(fixtureId);
                  setLiveLayoutMode('faders');
                }}
                fixtures={fixtures}
                universeRef={universeRef}
                outputsRef={outputsRef}
                masterDimmer={masterDimmer}
                onChangeMasterDimmer={handleChangeMasterDimmer}
                groupDimmers={groupDimmers}
                onChangeGroupDimmers={handleChangeGroupDimmers}
                fixtureDimmers={fixtureDimmers}
                onChangeFixtureDimmer={(fixtureId, val) => {
                  setFixtureDimmers((prev) => {
                    const next = {...prev, [fixtureId]: val};
                    sendPatch({fixtureDimmers: next});
                    return next;
                  });
                }}
                onResetAllFixtureDimmers={() => {
                  setFixtureDimmers({});
                  sendPatch({fixtureDimmers: {}});
                }}
                fixtureMutes={fixtureMutes}
                onToggleFixtureMute={(fixtureId) => {
                  setFixtureMutes((prev) => {
                    const next = {...prev, [fixtureId]: !prev[fixtureId]};
                    sendPatch({fixtureMutes: next});
                    return next;
                  });
                }}
                onUnmuteAllFixtures={() => {
                  setFixtureMutes({});
                  sendPatch({fixtureMutes: {}});
                }}
                fixtureFlashes={fixtureFlashes}
                onSetFixtureFlash={(fixtureId, active) => {
                  const next = {...fixtureFlashesRef.current, [fixtureId]: active};
                  fixtureFlashesRef.current = next;
                  setFixtureFlashes(next);
                  sendPatch({fixtureFlashes: next});
                }}
                fixtureColors={fixtureColors}
                onChangeFixtureColor={(fixtureId, hex) => {
                  setFixtureColors((prev) => {
                    const next = {...prev};
                    if (hex === null) {
                      delete next[fixtureId];
                    } else {
                      next[fixtureId] = hex;
                    }
                    sendPatch({fixtureColors: next});
                    return next;
                  });
                }}
                onClearAllFixtureColors={() => {
                  setFixtureColors({});
                  sendPatch({fixtureColors: {}});
                }}
                selectedFixtureId={selectedFixtureId}
                onSelectFixture={setSelectedFixtureId}
                rawDmxOverrides={rawDmxOverrides}
                onSetRawDmxOverride={(channel1Based, value) => {
                  const clearedModes =
                    value === null || value === 0
                      ? clearFixtureModeForChannels([channel1Based])
                      : null;
                  setRawDmxOverrides((prev) => {
                    const next = {...prev};
                    if (value === null) {
                      delete next[channel1Based];
                    } else {
                      next[channel1Based] = value;
                    }
                    stateRef.current.rawDmxOverrides = next;
                    sendPatch({
                      rawDmxOverrides: next,
                      ...(clearedModes ? {fixtureModes: clearedModes} : {}),
                    });
                    return next;
                  });
                }}
                onClearRawDmxOverrides={(channels) => {
                  const clearedModes = clearFixtureModeForChannels(channels);
                  setRawDmxOverrides((prev) => {
                    if (!channels) {
                      stateRef.current.rawDmxOverrides = {};
                      sendPatch({
                        rawDmxOverrides: {},
                        ...(clearedModes ? {fixtureModes: clearedModes} : {}),
                      });
                      return {};
                    }
                    const next = {...prev};
                    for (const ch of channels) {
                      delete next[ch];
                    }
                    stateRef.current.rawDmxOverrides = next;
                    sendPatch({
                      rawDmxOverrides: next,
                      ...(clearedModes ? {fixtureModes: clearedModes} : {}),
                    });
                    return next;
                  });
                }}
                moveFx={moveFx}
                onChangeMoveFx={(next) => handleChangeMoveFx(next)}
                colorFx={colorFx}
                onChangeColorFx={handleUserColorFxChange}
                beamFx={beamFx}
                onChangeBeamFx={(next) => {
                  setBeamFx(next);
                  setActivePresetId(null);
                  sendPatch({beamFx: next, activePresetId: null});
                }}
                  flashFx={flashFx}
                  onChangeFlashFx={handleChangeFlashFx}
                />
              </>
            )}

            {/* Bottom Presets Dock */}
            <PresetsDock
              presets={presets}
              activePresetId={flashFx.blackout ? null : activePresetId}
              onSelectPreset={handleSelectPreset}
              onDeletePreset={handleDeletePreset}
              onRenamePreset={handleRenamePreset}
              onOpenSaveModal={(slotIdx) => {
                setSaveModalTargetSlot(typeof slotIdx === 'number' ? slotIdx : null);
                setSaveModalOpen(true);
              }}
              onQuickSaveToSlot={handleQuickSaveToSlot}
              onOpenAiModal={() => setAiPresetModalOpen(true)}
              presetFxActive={presetFxActive}
              onDisablePresetFx={handleDisablePresetFx}
              compact={liveLayoutMode === 'faders'}
              washInactive={washInactive}
              onRestoreWash={handleRestoreWash}
              banks={banks}
              activeBankId={activeBankId}
              activeSceneId={flashFx.blackout ? null : activeSceneId}
              onSelectBank={(id) => {
                setActiveBankId(id);
                sendPatch({activeBankId: id});
              }}
              onTriggerScene={(bankId, scene) => handleTriggerScene(bankId, scene, true)}
              onOpenBankTab={() => setActiveTab('bank')}
              focusBanksSignal={focusBanksSignal}
            />
          </>
        )}

        {activeTab === 'pad' && (
          <JamjumPadView
            state={jamjumState}
            onChangeState={(updater) => setJamjumState(updater)}
            pressedPadIds={jamjumPressedPads}
            learningPadId={jamjumLearningPadId}
            onToggleLearnPad={(padId) => setJamjumLearningPadId(padId)}
            onPadPress={handleJamjumPadPress}
            onPadRelease={handleJamjumPadRelease}
            groupDimmers={groupDimmers}
            flashFx={flashFx}
            moveFx={moveFx}
            colorFx={colorFx}
            beamFx={beamFx}
            activePresetId={activePresetId}
            activeSceneId={activeSceneId}
            presets={presets}
            banks={banks}
            inputDevices={midi.devices}
            outputDevices={midi.outputDevices}
            accessStatus={midi.accessStatus}
            lastMessage={midi.lastMessage}
            onScanDevices={midi.scanDevices}
          />
        )}

        {activeTab === 'bank' && (
          <BankView
            banks={banks}
            activeBankId={activeBankId}
            activeSceneId={flashFx.blackout ? null : activeSceneId}
            autoCycleBeats={autoCycleBeats}
            onChangeAutoCycleBeats={(beats) => {
              setAutoCycleBeats(beats);
              sendPatch({autoCycleBeats: beats});
            }}
            onSelectBank={(id) => {
              setActiveBankId(id);
              sendPatch({activeBankId: id});
            }}
            onCreateBank={handleCreateBank}
            onDeleteBank={handleDeleteBank}
            onTriggerScene={(bankId, scene) => handleTriggerScene(bankId, scene, true)}
            onCreateSceneInBank={handleCreateSceneInBank}
            onOverwriteSceneInBank={handleOverwriteSceneInBank}
            onUpdateSceneMetaInBank={handleUpdateSceneMetaInBank}
            onDuplicateSceneInBank={handleDuplicateSceneInBank}
            onDeleteSceneInBank={handleDeleteSceneInBank}
            onOpenAiModal={() => setAiPresetModalOpen(true)}
            canUndo={bankUndo.canUndo}
            canRedo={bankUndo.canRedo}
            nextUndoLabel={bankUndo.nextUndoLabel}
            nextRedoLabel={bankUndo.nextRedoLabel}
            undoStack={bankUndo.undoStack}
            redoStack={bankUndo.redoStack}
            undoFeedback={bankUndo.lastFeedback}
            onUndo={bankUndo.undo}
            onRedo={bankUndo.redo}
            onRestoreUndoIndex={bankUndo.restoreUndoIndex}
            fixtures={fixtures}
            universeRef={universeRef}
            outputsRef={outputsRef}
            moveFx={moveFx}
            onChangeMoveFx={(next) => handleChangeMoveFx(next, {recordBankUndo: true})}
            colorFx={colorFx}
            onChangeColorFx={(next) => {
              bankUndo.recordCheckpoint(t.chkAdjustColorFx, 'color_fx');
              handleUserColorFxChange(next);
            }}
            flashFx={flashFx}
            onChangeFlashFx={(next) => {
              bankUndo.recordCheckpoint(t.chkAdjustFlashFx, 'flash_fx');
              handleChangeFlashFx(next);
            }}
            beamFx={beamFx}
            onChangeBeamFx={(next) => {
              bankUndo.recordCheckpoint(t.chkAdjustBeamFx, 'beam_fx');
              setBeamFx(next);
              setActivePresetId(null);
              sendPatch({beamFx: next, activePresetId: null});
            }}
            bpm={bpm}
            onTapBpm={() => {
              bankUndo.recordCheckpoint(t.chkTapBpm, 'bpm');
              handleTapBpm();
            }}
            onChangeBpm={(val) => {
              bankUndo.recordCheckpoint(t.chkAdjustBpm, 'bpm');
              setBpm(val);
              sendPatch({bpm: val});
            }}
            masterDimmer={masterDimmer}
            onChangeMasterDimmer={(val) => {
              bankUndo.recordCheckpoint(t.chkAdjustMasterDimmer, 'master_dimmer');
              handleChangeMasterDimmer(val);
            }}
            audioMode={audioMode}
            onChangeAudioMode={handleChangeAudioMode}
            groupDimmers={groupDimmers}
            onChangeGroupDimmers={(next) => {
              bankUndo.recordCheckpoint(t.chkAdjustGroupDimmers, 'group_dimmers');
              handleChangeGroupDimmers(next);
            }}
            fixtureDimmers={fixtureDimmers}
            onChangeFixtureDimmer={(fixtureId, val) => {
              bankUndo.recordCheckpoint(
                t.chkAdjustFixtureDimmer,
                `fix_dim_${fixtureId}`,
              );
              setFixtureDimmers((prev) => {
                const next = {...prev, [fixtureId]: val};
                sendPatch({fixtureDimmers: next});
                return next;
              });
            }}
            onResetAllFixtureDimmers={() => {
              bankUndo.recordCheckpoint(t.chkResetFixtureDimmers);
              setFixtureDimmers({});
              sendPatch({fixtureDimmers: {}});
            }}
            fixtureMutes={fixtureMutes}
            onToggleFixtureMute={(fixtureId) => {
              bankUndo.recordCheckpoint(t.chkToggleFixtureMute);
              setFixtureMutes((prev) => {
                const next = {...prev, [fixtureId]: !prev[fixtureId]};
                sendPatch({fixtureMutes: next});
                return next;
              });
            }}
            onUnmuteAllFixtures={() => {
              bankUndo.recordCheckpoint(t.chkUnmuteAllFixtures);
              setFixtureMutes({});
              sendPatch({fixtureMutes: {}});
            }}
            fixtureFlashes={fixtureFlashes}
            onSetFixtureFlash={(fixtureId, active) => {
              const next = {...fixtureFlashesRef.current, [fixtureId]: active};
              fixtureFlashesRef.current = next;
              setFixtureFlashes(next);
              sendPatch({fixtureFlashes: next});
            }}
            fixtureColors={fixtureColors}
            onChangeFixtureColor={(fixtureId, hex) => {
              bankUndo.recordCheckpoint(
                t.chkChangeFixtureColor,
                `fix_color_${fixtureId}`,
              );
              setFixtureColors((prev) => {
                const next = {...prev};
                if (hex === null) {
                  delete next[fixtureId];
                } else {
                  next[fixtureId] = hex;
                }
                sendPatch({fixtureColors: next});
                return next;
              });
            }}
            onClearAllFixtureColors={() => {
              bankUndo.recordCheckpoint(t.chkClearFixtureColors);
              setFixtureColors({});
              sendPatch({fixtureColors: {}});
            }}
            selectedFixtureId={selectedFixtureId}
            onSelectFixture={setSelectedFixtureId}
            rawDmxOverrides={rawDmxOverrides}
            onSetRawDmxOverride={(channel1Based, value) => {
              bankUndo.recordCheckpoint(
                t.chkAdjustDmxChannel(channel1Based),
                `raw_dmx_${channel1Based}`,
              );
              const clearedModes =
                value === null || value === 0
                  ? clearFixtureModeForChannels([channel1Based])
                  : null;
              setRawDmxOverrides((prev) => {
                const next = {...prev};
                if (value === null) {
                  delete next[channel1Based];
                } else {
                  next[channel1Based] = value;
                }
                stateRef.current.rawDmxOverrides = next;
                sendPatch({
                  rawDmxOverrides: next,
                  ...(clearedModes ? {fixtureModes: clearedModes} : {}),
                });
                return next;
              });
            }}
            onClearRawDmxOverrides={(channels) => {
              bankUndo.recordCheckpoint(t.chkClearManualDmx);
              const clearedModes = clearFixtureModeForChannels(channels);
              setRawDmxOverrides((prev) => {
                if (!channels) {
                  stateRef.current.rawDmxOverrides = {};
                  sendPatch({
                    rawDmxOverrides: {},
                    ...(clearedModes ? {fixtureModes: clearedModes} : {}),
                  });
                  return {};
                }
                const next = {...prev};
                for (const ch of channels) {
                  delete next[ch];
                }
                stateRef.current.rawDmxOverrides = next;
                sendPatch({
                  rawDmxOverrides: next,
                  ...(clearedModes ? {fixtureModes: clearedModes} : {}),
                });
                return next;
              });
            }}
            chases={chases}
            selectedChaseId={selectedChaseId}
            chaseStatus={chaseStatus}
            chaseActiveStepIndex={chaseActiveStepIndex}
            chaseActiveSceneId={chaseActiveSceneId}
            chaseProgressRef={chaseProgressRef}
            onSelectChase={handleSelectChase}
            onSaveChase={handleSaveChase}
            onDuplicateChase={handleDuplicateChase}
            onDeleteChase={handleDeleteChase}
            onUpdateChaseLive={handleUpdateChaseLive}
            onPlayPauseChase={handlePlayPauseChase}
            onStopChase={() => handleStopChase()}
            onStepJumpChase={handleStepJumpChase}
            onSelectStepIndex={handleSelectStepIndex}
            onCaptureLiveDmxSnapshot={handleCaptureLiveDmxSnapshot}
          />
        )}

        {activeTab === 'pads' && (
          <ColorPadsView
            fixtures={fixtures}
            outputsRef={outputsRef}
            masterDimmer={masterDimmer}
            groupDimmers={groupDimmers}
            fixtureDimmers={fixtureDimmers}
            fixtureMutes={fixtureMutes}
            fixtureColors={fixtureColors}
            fixtureUvs={fixtureUvs}
            fixtureFlashes={fixtureFlashes}
            blackout={flashFx.blackout}
            blinderActive={flashFx.blinder}
            beamFx={beamFx}
            onChangeBeamFx={(next) => {
              setBeamFx(next);
              setActivePresetId(null);
              sendPatch({beamFx: next, activePresetId: null});
            }}
            rawDmxOverrides={rawDmxOverrides}
            onSetRawDmxOverride={(channel1Based, value) => {
              setRawDmxOverrides((prev) => {
                const next = {...prev};
                if (value === null) {
                  delete next[channel1Based];
                } else {
                  next[channel1Based] = value;
                }
                sendPatch({rawDmxOverrides: next});
                return next;
              });
            }}
            padPalette={padPalette}
            onChangePadPalette={(next) => {
              const saved = savePadPalette(next);
              setPadPalette(saved);
              sendPatch({padPalette: saved});
            }}
            padRigGroups={padRigGroups}
            onChangePadRigGroups={(next) => {
              const saved = savePadRigGroups(next);
              setPadRigGroups(saved);
              sendPatch({padRigGroups: saved});
            }}
            onToggleFixturePower={(f) => {
              const isFogger = f.type === 'fogger';
              const isBlinder = f.type === 'blinder';
              const isOn =
                !flashFx.blackout &&
                !fixtureMutes[f.id] &&
                (fixtureDimmers[f.id] ?? 100) > 0 &&
                (isFogger
                  ? groupDimmers.smoke > 0 || Boolean(fixtureFlashes[f.id])
                  : masterDimmer > 0 &&
                    (groupDimmers[f.group] ?? 100) > 0 &&
                    (!isBlinder ||
                      flashFx.blinder ||
                      Boolean(fixtureColors[f.id]) ||
                      Boolean(fixtureUvs[f.id]) ||
                      Boolean(fixtureFlashes[f.id])));

              if (isOn) {
                const nextMutes = {...fixtureMutesRef.current, [f.id]: true};
                const nextDimmers = {...fixtureDimmers, [f.id]: 0};
                const nextFlashes = {...fixtureFlashesRef.current};
                let flashesChanged = false;
                if (nextFlashes[f.id]) {
                  delete nextFlashes[f.id];
                  flashesChanged = true;
                }
                let colorsChanged = false;
                let uvsChanged = false;
                const nextColors = {...fixtureColorsRef.current};
                const nextUvs = {...fixtureUvsRef.current};
                if (isBlinder && nextColors[f.id]) {
                  delete nextColors[f.id];
                  colorsChanged = true;
                }
                if (isBlinder && nextUvs[f.id]) {
                  delete nextUvs[f.id];
                  uvsChanged = true;
                }
                fixtureMutesRef.current = nextMutes;
                if (flashesChanged) fixtureFlashesRef.current = nextFlashes;
                if (colorsChanged) fixtureColorsRef.current = nextColors;
                if (uvsChanged) fixtureUvsRef.current = nextUvs;
                setFixtureMutes(nextMutes);
                setFixtureDimmers(nextDimmers);
                if (flashesChanged) setFixtureFlashes(nextFlashes);
                if (colorsChanged) setFixtureColors(nextColors);
                if (uvsChanged) setFixtureUvs(nextUvs);
                sendPatch({
                  fixtureMutes: nextMutes,
                  fixtureDimmers: nextDimmers,
                  ...(flashesChanged ? {fixtureFlashes: nextFlashes} : {}),
                  ...(colorsChanged ? {fixtureColors: nextColors} : {}),
                  ...(uvsChanged ? {fixtureUvs: nextUvs} : {}),
                });
              } else {
                const nextMutes = {...fixtureMutesRef.current};
                delete nextMutes[f.id];
                const nextDimmers = {...fixtureDimmers};
                if ((nextDimmers[f.id] ?? 100) <= 0) {
                  delete nextDimmers[f.id];
                }
                const nextGroups = {...groupDimmers};
                let groupsChanged = false;
                if (isFogger && nextGroups.smoke <= 0) {
                  nextGroups.smoke = 100;
                  groupsChanged = true;
                } else if (!isFogger && (nextGroups[f.group] ?? 100) <= 0) {
                  nextGroups[f.group] = 100;
                  groupsChanged = true;
                }
                const nextColors = {...fixtureColorsRef.current};
                let colorsChanged = false;
                if (isBlinder && !nextColors[f.id] && !fixtureUvsRef.current[f.id]) {
                  nextColors[f.id] = '#FFF4D6';
                  colorsChanged = true;
                }
                const nextFlash = flashFx.blackout
                  ? {...flashFx, blackout: false}
                  : flashFx;
                const restoreMaster = !isFogger && masterDimmer <= 0;
                const clearManual = Boolean(f.manualOverride?.active);
                const nextFixtures = clearManual
                  ? fixtures.map((fx) =>
                      fx.id === f.id && fx.manualOverride
                        ? {...fx, manualOverride: {...fx.manualOverride, active: false}}
                        : fx,
                    )
                  : fixtures;
                const nextRawDmx = {...rawDmxOverrides};
                let rawChanged = false;
                for (let ch = f.dmxStart; ch < f.dmxStart + f.channelCount; ch += 1) {
                  if (ch in nextRawDmx) {
                    delete nextRawDmx[ch];
                    rawChanged = true;
                  }
                }

                const enableColor =
                  !isFogger &&
                  !colorFx.enabled &&
                  !colorsChanged &&
                  !hasAnyActiveFixtureColorOrUv();
                const nextColor = enableColor ? {...colorFx, enabled: true} : colorFx;

                fixtureMutesRef.current = nextMutes;
                if (colorsChanged) fixtureColorsRef.current = nextColors;
                setFixtureMutes(nextMutes);
                setFixtureDimmers(nextDimmers);
                if (groupsChanged) setGroupDimmers(nextGroups);
                if (colorsChanged) setFixtureColors(nextColors);
                if (flashFx.blackout) setFlashFx(nextFlash);
                if (restoreMaster) setMasterDimmer(100);
                if (enableColor) setColorFx(nextColor);
                if (clearManual) setFixtures(nextFixtures);
                if (rawChanged) setRawDmxOverrides(nextRawDmx);

                sendPatch({
                  fixtureMutes: nextMutes,
                  fixtureDimmers: nextDimmers,
                  ...(groupsChanged ? {groupDimmers: nextGroups} : {}),
                  ...(colorsChanged ? {fixtureColors: nextColors} : {}),
                  ...(flashFx.blackout ? {flashFx: nextFlash} : {}),
                  ...(restoreMaster ? {masterDimmer: 100} : {}),
                  ...(enableColor ? {colorFx: nextColor} : {}),
                  ...(clearManual ? {fixtures: nextFixtures} : {}),
                  ...(rawChanged ? {rawDmxOverrides: nextRawDmx} : {}),
                });
              }
            }}
            onToggleFixtureColorPad={(f, hex) => {
              const curColors = fixtureColorsRef.current;
              const curUvs = fixtureUvsRef.current;
              const curMutes = fixtureMutesRef.current;
              const isBlinder = f.type === 'blinder';
              const isOn =
                !flashFx.blackout &&
                !curMutes[f.id] &&
                (fixtureDimmers[f.id] ?? 100) > 0 &&
                (groupDimmers[f.group] ?? 100) > 0 &&
                (!isBlinder ||
                  flashFx.blinder ||
                  Boolean(curColors[f.id]) ||
                  Boolean(curUvs[f.id]) ||
                  Boolean(fixtureFlashes[f.id]));
              const isSameColor =
                isOn &&
                !curUvs[f.id] &&
                curColors[f.id]?.toUpperCase() === hex.toUpperCase();

              if (isSameColor) {
                const nextColors = {...curColors};
                delete nextColors[f.id];
                const nextMutes = {...curMutes, [f.id]: true};
                const nextDimmers = {...fixtureDimmers, [f.id]: 0};
                fixtureColorsRef.current = nextColors;
                fixtureMutesRef.current = nextMutes;
                setFixtureColors(nextColors);
                setFixtureMutes(nextMutes);
                setFixtureDimmers(nextDimmers);
                sendPatch({
                  fixtureColors: nextColors,
                  fixtureMutes: nextMutes,
                  fixtureDimmers: nextDimmers,
                });
              } else {
                const nextColors = {...curColors, [f.id]: hex};
                const nextUvs = {...curUvs};
                const uvsChanged = Boolean(nextUvs[f.id]);
                if (uvsChanged) delete nextUvs[f.id];
                const nextMutes = {...curMutes};
                delete nextMutes[f.id];
                const nextDimmers = {...fixtureDimmers};
                if ((nextDimmers[f.id] ?? 100) <= 0) {
                  delete nextDimmers[f.id];
                }
                const nextGroups = {...groupDimmers};
                let groupsChanged = false;
                if ((nextGroups[f.group] ?? 100) <= 0) {
                  nextGroups[f.group] = 100;
                  groupsChanged = true;
                }
                const nextFlash = flashFx.blackout
                  ? {...flashFx, blackout: false}
                  : flashFx;
                const restoreMaster = masterDimmer <= 0;
                const clearManual = Boolean(f.manualOverride?.active);
                const nextFixtures = clearManual
                  ? fixtures.map((fx) =>
                      fx.id === f.id && fx.manualOverride
                        ? {...fx, manualOverride: {...fx.manualOverride, active: false}}
                        : fx,
                    )
                  : fixtures;
                const nextRawDmx = {...rawDmxOverrides};
                let rawChanged = false;
                for (let ch = f.dmxStart; ch < f.dmxStart + f.channelCount; ch += 1) {
                  if (ch in nextRawDmx) {
                    delete nextRawDmx[ch];
                    rawChanged = true;
                  }
                }

                fixtureColorsRef.current = nextColors;
                if (uvsChanged) fixtureUvsRef.current = nextUvs;
                fixtureMutesRef.current = nextMutes;
                setFixtureColors(nextColors);
                if (uvsChanged) setFixtureUvs(nextUvs);
                setFixtureMutes(nextMutes);
                setFixtureDimmers(nextDimmers);
                if (groupsChanged) setGroupDimmers(nextGroups);
                if (flashFx.blackout) setFlashFx(nextFlash);
                if (restoreMaster) setMasterDimmer(100);
                if (clearManual) setFixtures(nextFixtures);
                if (rawChanged) setRawDmxOverrides(nextRawDmx);

                sendPatch({
                  fixtureColors: nextColors,
                  ...(uvsChanged ? {fixtureUvs: nextUvs} : {}),
                  fixtureMutes: nextMutes,
                  fixtureDimmers: nextDimmers,
                  ...(groupsChanged ? {groupDimmers: nextGroups} : {}),
                  ...(flashFx.blackout ? {flashFx: nextFlash} : {}),
                  ...(restoreMaster ? {masterDimmer: 100} : {}),
                  ...(clearManual ? {fixtures: nextFixtures} : {}),
                  ...(rawChanged ? {rawDmxOverrides: nextRawDmx} : {}),
                });
              }
            }}
            onToggleFixtureUvPad={(f, hex) => {
              const curColors = fixtureColorsRef.current;
              const curUvs = fixtureUvsRef.current;
              const curMutes = fixtureMutesRef.current;
              const isBlinder = f.type === 'blinder';
              const isOn =
                !flashFx.blackout &&
                !curMutes[f.id] &&
                (fixtureDimmers[f.id] ?? 100) > 0 &&
                (groupDimmers[f.group] ?? 100) > 0 &&
                (!isBlinder ||
                  flashFx.blinder ||
                  Boolean(curColors[f.id]) ||
                  Boolean(curUvs[f.id]) ||
                  Boolean(fixtureFlashes[f.id]));
              const isSameUv =
                isOn &&
                Boolean(curUvs[f.id]) &&
                ((hex === null && !curColors[f.id]) ||
                  (hex !== null &&
                    curColors[f.id]?.toUpperCase() === hex.toUpperCase()));

              if (isSameUv) {
                const nextColors = {...curColors};
                delete nextColors[f.id];
                const nextUvs = {...curUvs};
                delete nextUvs[f.id];
                const nextMutes = {...curMutes, [f.id]: true};
                const nextDimmers = {...fixtureDimmers, [f.id]: 0};
                fixtureColorsRef.current = nextColors;
                fixtureUvsRef.current = nextUvs;
                fixtureMutesRef.current = nextMutes;
                setFixtureColors(nextColors);
                setFixtureUvs(nextUvs);
                setFixtureMutes(nextMutes);
                setFixtureDimmers(nextDimmers);
                sendPatch({
                  fixtureColors: nextColors,
                  fixtureUvs: nextUvs,
                  fixtureMutes: nextMutes,
                  fixtureDimmers: nextDimmers,
                });
              } else {
                const nextColors = {...curColors};
                if (hex === null) {
                  delete nextColors[f.id];
                } else {
                  nextColors[f.id] = hex;
                }
                const nextUvs = {...curUvs, [f.id]: true};
                const nextMutes = {...curMutes};
                delete nextMutes[f.id];
                const nextDimmers = {...fixtureDimmers};
                if ((nextDimmers[f.id] ?? 100) <= 0) {
                  delete nextDimmers[f.id];
                }
                const nextGroups = {...groupDimmers};
                let groupsChanged = false;
                if ((nextGroups[f.group] ?? 100) <= 0) {
                  nextGroups[f.group] = 100;
                  groupsChanged = true;
                }
                const nextFlash = flashFx.blackout
                  ? {...flashFx, blackout: false}
                  : flashFx;
                const restoreMaster = masterDimmer <= 0;
                const clearManual = Boolean(f.manualOverride?.active);
                const nextFixtures = clearManual
                  ? fixtures.map((fx) =>
                      fx.id === f.id && fx.manualOverride
                        ? {...fx, manualOverride: {...fx.manualOverride, active: false}}
                        : fx,
                    )
                  : fixtures;
                const nextRawDmx = {...rawDmxOverrides};
                let rawChanged = false;
                for (let ch = f.dmxStart; ch < f.dmxStart + f.channelCount; ch += 1) {
                  if (ch in nextRawDmx) {
                    delete nextRawDmx[ch];
                    rawChanged = true;
                  }
                }

                fixtureColorsRef.current = nextColors;
                fixtureUvsRef.current = nextUvs;
                fixtureMutesRef.current = nextMutes;
                setFixtureColors(nextColors);
                setFixtureUvs(nextUvs);
                setFixtureMutes(nextMutes);
                setFixtureDimmers(nextDimmers);
                if (groupsChanged) setGroupDimmers(nextGroups);
                if (flashFx.blackout) setFlashFx(nextFlash);
                if (restoreMaster) setMasterDimmer(100);
                if (clearManual) setFixtures(nextFixtures);
                if (rawChanged) setRawDmxOverrides(nextRawDmx);

                sendPatch({
                  fixtureColors: nextColors,
                  fixtureUvs: nextUvs,
                  fixtureMutes: nextMutes,
                  fixtureDimmers: nextDimmers,
                  ...(groupsChanged ? {groupDimmers: nextGroups} : {}),
                  ...(flashFx.blackout ? {flashFx: nextFlash} : {}),
                  ...(restoreMaster ? {masterDimmer: 100} : {}),
                  ...(clearManual ? {fixtures: nextFixtures} : {}),
                  ...(rawChanged ? {rawDmxOverrides: nextRawDmx} : {}),
                });
              }
            }}
            onClearFixtureColor={(fixtureId) => {
              const nextColors = {...fixtureColorsRef.current};
              const nextUvs = {...fixtureUvsRef.current};
              delete nextColors[fixtureId];
              delete nextUvs[fixtureId];
              fixtureColorsRef.current = nextColors;
              fixtureUvsRef.current = nextUvs;
              setFixtureColors(nextColors);
              setFixtureUvs(nextUvs);
              sendPatch({fixtureColors: nextColors, fixtureUvs: nextUvs});
            }}
            onChangeFixtureDimmer={(fixtureId, val) => {
              const nextDimmers = {...fixtureDimmers, [fixtureId]: val};
              setFixtureDimmers(nextDimmers);
              if (val > 0 && fixtureMutesRef.current[fixtureId]) {
                const nextMutes = {...fixtureMutesRef.current};
                delete nextMutes[fixtureId];
                fixtureMutesRef.current = nextMutes;
                setFixtureMutes(nextMutes);
                sendPatch({fixtureDimmers: nextDimmers, fixtureMutes: nextMutes});
              } else {
                sendPatch({fixtureDimmers: nextDimmers});
              }
            }}
            onChangeBatchFixtureDimmer={(targetFixtures, val) => {
              if (targetFixtures.length === 0) return;
              const clamped = Math.max(0, Math.min(100, Math.round(val)));
              const nextDimmers = {...fixtureDimmers};
              const nextMutes = {...fixtureMutesRef.current};
              const nextGroups = {...groupDimmers};
              const nextRawDmx = {...rawDmxOverrides};
              const targetIds = new Set(targetFixtures.map((f) => f.id));
              let mutesChanged = false;
              let groupsChanged = false;
              let rawChanged = false;
              let manualChanged = false;
              let needsLightOutput = false;

              for (const f of targetFixtures) {
                if (clamped === 100) {
                  delete nextDimmers[f.id];
                } else {
                  nextDimmers[f.id] = clamped;
                }
                if (clamped > 0) {
                  if (nextMutes[f.id]) {
                    delete nextMutes[f.id];
                    mutesChanged = true;
                  }
                  if (f.type === 'fogger') {
                    if (nextGroups.smoke <= 0) {
                      nextGroups.smoke = 100;
                      groupsChanged = true;
                    }
                  } else {
                    needsLightOutput = true;
                    if ((nextGroups[f.group] ?? 100) <= 0) {
                      nextGroups[f.group] = 100;
                      groupsChanged = true;
                    }
                  }
                  for (let ch = f.dmxStart; ch < f.dmxStart + f.channelCount; ch += 1) {
                    if (ch in nextRawDmx) {
                      delete nextRawDmx[ch];
                      rawChanged = true;
                    }
                  }
                  if (f.manualOverride?.active) manualChanged = true;
                }
              }

              const exitBlackout = clamped > 0 && flashFx.blackout;
              const nextFlash = exitBlackout ? {...flashFx, blackout: false} : flashFx;
              const restoreMaster = needsLightOutput && masterDimmer <= 0;
              const targetNeedsColorFx =
                needsLightOutput &&
                !colorFx.enabled &&
                targetFixtures.some(
                  (f) =>
                    f.type !== 'fogger' &&
                    !fixtureColorsRef.current[f.id] &&
                    !fixtureUvsRef.current[f.id],
                );
              const nextColor = targetNeedsColorFx ? {...colorFx, enabled: true} : colorFx;
              const nextFixtures = manualChanged
                ? fixtures.map((fx) =>
                    targetIds.has(fx.id) && fx.manualOverride?.active
                      ? {...fx, manualOverride: {...fx.manualOverride, active: false}}
                      : fx,
                  )
                : fixtures;

              setFixtureDimmers(nextDimmers);
              if (mutesChanged) {
                fixtureMutesRef.current = nextMutes;
                setFixtureMutes(nextMutes);
              }
              if (groupsChanged) setGroupDimmers(nextGroups);
              if (exitBlackout) setFlashFx(nextFlash);
              if (restoreMaster) setMasterDimmer(100);
              if (targetNeedsColorFx) setColorFx(nextColor);
              if (manualChanged) setFixtures(nextFixtures);
              if (rawChanged) setRawDmxOverrides(nextRawDmx);

              sendPatch({
                fixtureDimmers: nextDimmers,
                ...(mutesChanged ? {fixtureMutes: nextMutes} : {}),
                ...(groupsChanged ? {groupDimmers: nextGroups} : {}),
                ...(exitBlackout ? {flashFx: nextFlash} : {}),
                ...(restoreMaster ? {masterDimmer: 100} : {}),
                ...(targetNeedsColorFx ? {colorFx: nextColor} : {}),
                ...(manualChanged ? {fixtures: nextFixtures} : {}),
                ...(rawChanged ? {rawDmxOverrides: nextRawDmx} : {}),
              });
            }}
            onSetFixtureFlash={(fixtureId, active) => {
              const next = {...fixtureFlashesRef.current, [fixtureId]: active};
              fixtureFlashesRef.current = next;
              setFixtureFlashes(next);
              sendPatch({fixtureFlashes: next});
            }}
            onApplyBatchColor={(targetFixtures, hex) => {
              const nextColors = {...fixtureColorsRef.current};
              const nextUvs = {...fixtureUvsRef.current};
              let uvsChanged = false;
              if (hex === null) {
                for (const f of targetFixtures) {
                  delete nextColors[f.id];
                  if (f.id in nextUvs) {
                    delete nextUvs[f.id];
                    uvsChanged = true;
                  }
                }
                fixtureColorsRef.current = nextColors;
                if (uvsChanged) fixtureUvsRef.current = nextUvs;
                setFixtureColors(nextColors);
                if (uvsChanged) setFixtureUvs(nextUvs);
                sendPatch({
                  fixtureColors: nextColors,
                  ...(uvsChanged ? {fixtureUvs: nextUvs} : {}),
                });
                return;
              }

              const nextMutes = {...fixtureMutesRef.current};
              const nextDimmers = {...fixtureDimmers};
              const nextGroups = {...groupDimmers};
              const nextRawDmx = {...rawDmxOverrides};
              const targetIds = new Set(targetFixtures.map((f) => f.id));
              let groupsChanged = false;
              let rawChanged = false;
              let manualChanged = false;

              for (const f of targetFixtures) {
                nextColors[f.id] = hex;
                if (f.id in nextUvs) {
                  delete nextUvs[f.id];
                  uvsChanged = true;
                }
                delete nextMutes[f.id];
                if ((nextDimmers[f.id] ?? 100) <= 0) {
                  delete nextDimmers[f.id];
                }
                if ((nextGroups[f.group] ?? 100) <= 0) {
                  nextGroups[f.group] = 100;
                  groupsChanged = true;
                }
                for (let ch = f.dmxStart; ch < f.dmxStart + f.channelCount; ch += 1) {
                  if (ch in nextRawDmx) {
                    delete nextRawDmx[ch];
                    rawChanged = true;
                  }
                }
                if (f.manualOverride?.active) manualChanged = true;
              }
              const nextFixtures = manualChanged
                ? fixtures.map((fx) =>
                    targetIds.has(fx.id) && fx.manualOverride?.active
                      ? {...fx, manualOverride: {...fx.manualOverride, active: false}}
                      : fx,
                  )
                : fixtures;
              const nextFlash = flashFx.blackout
                ? {...flashFx, blackout: false}
                : flashFx;
              const restoreMaster = masterDimmer <= 0;

              fixtureColorsRef.current = nextColors;
              if (uvsChanged) fixtureUvsRef.current = nextUvs;
              fixtureMutesRef.current = nextMutes;
              setFixtureColors(nextColors);
              if (uvsChanged) setFixtureUvs(nextUvs);
              setFixtureMutes(nextMutes);
              setFixtureDimmers(nextDimmers);
              if (groupsChanged) setGroupDimmers(nextGroups);
              if (flashFx.blackout) setFlashFx(nextFlash);
              if (restoreMaster) setMasterDimmer(100);
              if (manualChanged) setFixtures(nextFixtures);
              if (rawChanged) setRawDmxOverrides(nextRawDmx);

              sendPatch({
                fixtureColors: nextColors,
                ...(uvsChanged ? {fixtureUvs: nextUvs} : {}),
                fixtureMutes: nextMutes,
                fixtureDimmers: nextDimmers,
                ...(groupsChanged ? {groupDimmers: nextGroups} : {}),
                ...(flashFx.blackout ? {flashFx: nextFlash} : {}),
                ...(restoreMaster ? {masterDimmer: 100} : {}),
                ...(manualChanged ? {fixtures: nextFixtures} : {}),
                ...(rawChanged ? {rawDmxOverrides: nextRawDmx} : {}),
              });
            }}
            onApplyBatchUv={(targetFixtures, hex) => {
              if (targetFixtures.length === 0) return;
              const nextColors = {...fixtureColorsRef.current};
              const nextUvs = {...fixtureUvsRef.current};
              const nextMutes = {...fixtureMutesRef.current};
              const nextDimmers = {...fixtureDimmers};
              const nextGroups = {...groupDimmers};
              const nextRawDmx = {...rawDmxOverrides};
              const targetIds = new Set(targetFixtures.map((f) => f.id));
              let groupsChanged = false;
              let rawChanged = false;
              let manualChanged = false;

              for (const f of targetFixtures) {
                nextUvs[f.id] = true;
                if (hex === null) {
                  delete nextColors[f.id];
                } else {
                  nextColors[f.id] = hex;
                }
                delete nextMutes[f.id];
                if ((nextDimmers[f.id] ?? 100) <= 0) {
                  delete nextDimmers[f.id];
                }
                if ((nextGroups[f.group] ?? 100) <= 0) {
                  nextGroups[f.group] = 100;
                  groupsChanged = true;
                }
                for (let ch = f.dmxStart; ch < f.dmxStart + f.channelCount; ch += 1) {
                  if (ch in nextRawDmx) {
                    delete nextRawDmx[ch];
                    rawChanged = true;
                  }
                }
                if (f.manualOverride?.active) manualChanged = true;
              }
              const nextFixtures = manualChanged
                ? fixtures.map((fx) =>
                    targetIds.has(fx.id) && fx.manualOverride?.active
                      ? {...fx, manualOverride: {...fx.manualOverride, active: false}}
                      : fx,
                  )
                : fixtures;
              const nextFlash = flashFx.blackout
                ? {...flashFx, blackout: false}
                : flashFx;
              const restoreMaster = masterDimmer <= 0;

              fixtureColorsRef.current = nextColors;
              fixtureUvsRef.current = nextUvs;
              fixtureMutesRef.current = nextMutes;
              setFixtureColors(nextColors);
              setFixtureUvs(nextUvs);
              setFixtureMutes(nextMutes);
              setFixtureDimmers(nextDimmers);
              if (groupsChanged) setGroupDimmers(nextGroups);
              if (flashFx.blackout) setFlashFx(nextFlash);
              if (restoreMaster) setMasterDimmer(100);
              if (manualChanged) setFixtures(nextFixtures);
              if (rawChanged) setRawDmxOverrides(nextRawDmx);

              sendPatch({
                fixtureColors: nextColors,
                fixtureUvs: nextUvs,
                fixtureMutes: nextMutes,
                fixtureDimmers: nextDimmers,
                ...(groupsChanged ? {groupDimmers: nextGroups} : {}),
                ...(flashFx.blackout ? {flashFx: nextFlash} : {}),
                ...(restoreMaster ? {masterDimmer: 100} : {}),
                ...(manualChanged ? {fixtures: nextFixtures} : {}),
                ...(rawChanged ? {rawDmxOverrides: nextRawDmx} : {}),
              });
            }}
            onTurnOffColorPadTargets={(targetFixtures) => {
              if (targetFixtures.length === 0) return;
              const nextMutes = {...fixtureMutesRef.current};
              const nextColors = {...fixtureColorsRef.current};
              const nextUvs = {...fixtureUvsRef.current};
              let colorsChanged = false;
              let uvsChanged = false;
              for (const f of targetFixtures) {
                nextMutes[f.id] = true;
                if (f.id in nextColors) {
                  delete nextColors[f.id];
                  colorsChanged = true;
                }
                if (f.id in nextUvs) {
                  delete nextUvs[f.id];
                  uvsChanged = true;
                }
              }
              fixtureMutesRef.current = nextMutes;
              if (colorsChanged) fixtureColorsRef.current = nextColors;
              if (uvsChanged) fixtureUvsRef.current = nextUvs;
              setFixtureMutes(nextMutes);
              if (colorsChanged) setFixtureColors(nextColors);
              if (uvsChanged) setFixtureUvs(nextUvs);
              sendPatch({
                fixtureMutes: nextMutes,
                ...(colorsChanged ? {fixtureColors: nextColors} : {}),
                ...(uvsChanged ? {fixtureUvs: nextUvs} : {}),
              });
            }}
            onSetBatchPower={(targetFixtures, turnOn) => {
              if (turnOn) {
                const nextMutes = {...fixtureMutesRef.current};
                const nextDimmers = {...fixtureDimmers};
                const nextGroups = {...groupDimmers};
                const nextColors = {...fixtureColorsRef.current};
                const nextRawDmx = {...rawDmxOverrides};
                const targetIds = new Set(targetFixtures.map((f) => f.id));
                let groupsChanged = false;
                let colorsChanged = false;
                let rawChanged = false;
                let manualChanged = false;
                let needsMasterRestore = false;

                for (const f of targetFixtures) {
                  delete nextMutes[f.id];
                  if ((nextDimmers[f.id] ?? 100) <= 0) {
                    delete nextDimmers[f.id];
                  }
                  if (f.type === 'fogger' && nextGroups.smoke <= 0) {
                    nextGroups.smoke = 100;
                    groupsChanged = true;
                  } else if (f.type !== 'fogger') {
                    needsMasterRestore = true;
                    if ((nextGroups[f.group] ?? 100) <= 0) {
                      nextGroups[f.group] = 100;
                      groupsChanged = true;
                    }
                  }
                  if (f.type === 'blinder' && !nextColors[f.id] && !fixtureUvsRef.current[f.id]) {
                    nextColors[f.id] = '#FFF4D6';
                    colorsChanged = true;
                  }
                  for (let ch = f.dmxStart; ch < f.dmxStart + f.channelCount; ch += 1) {
                    if (ch in nextRawDmx) {
                      delete nextRawDmx[ch];
                      rawChanged = true;
                    }
                  }
                  if (f.manualOverride?.active) manualChanged = true;
                }
                const nextFixtures = manualChanged
                  ? fixtures.map((fx) =>
                      targetIds.has(fx.id) && fx.manualOverride?.active
                        ? {...fx, manualOverride: {...fx.manualOverride, active: false}}
                        : fx,
                    )
                  : fixtures;
                const nextFlash = flashFx.blackout
                  ? {...flashFx, blackout: false}
                  : flashFx;
                const restoreMaster = needsMasterRestore && masterDimmer <= 0;

                const enableColor =
                  needsMasterRestore &&
                  !colorFx.enabled &&
                  !colorsChanged &&
                  !hasAnyActiveFixtureColorOrUv();
                const nextColor = enableColor ? {...colorFx, enabled: true} : colorFx;

                fixtureMutesRef.current = nextMutes;
                if (colorsChanged) fixtureColorsRef.current = nextColors;
                setFixtureMutes(nextMutes);
                setFixtureDimmers(nextDimmers);
                if (groupsChanged) setGroupDimmers(nextGroups);
                if (colorsChanged) setFixtureColors(nextColors);
                if (flashFx.blackout) setFlashFx(nextFlash);
                if (restoreMaster) setMasterDimmer(100);
                if (enableColor) setColorFx(nextColor);
                if (manualChanged) setFixtures(nextFixtures);
                if (rawChanged) setRawDmxOverrides(nextRawDmx);

                sendPatch({
                  fixtureMutes: nextMutes,
                  fixtureDimmers: nextDimmers,
                  ...(groupsChanged ? {groupDimmers: nextGroups} : {}),
                  ...(colorsChanged ? {fixtureColors: nextColors} : {}),
                  ...(flashFx.blackout ? {flashFx: nextFlash} : {}),
                  ...(restoreMaster ? {masterDimmer: 100} : {}),
                  ...(enableColor ? {colorFx: nextColor} : {}),
                  ...(manualChanged ? {fixtures: nextFixtures} : {}),
                  ...(rawChanged ? {rawDmxOverrides: nextRawDmx} : {}),
                });
              } else {
                const nextMutes = {...fixtureMutesRef.current};
                const nextDimmers = {...fixtureDimmers};
                const nextFlashes = {...fixtureFlashesRef.current};
                const nextColors = {...fixtureColorsRef.current};
                const nextUvs = {...fixtureUvsRef.current};
                let flashesChanged = false;
                let colorsChanged = false;
                let uvsChanged = false;
                for (const f of targetFixtures) {
                  nextMutes[f.id] = true;
                  nextDimmers[f.id] = 0;
                  if (nextFlashes[f.id]) {
                    delete nextFlashes[f.id];
                    flashesChanged = true;
                  }
                  if (f.type === 'blinder' && nextColors[f.id]) {
                    delete nextColors[f.id];
                    colorsChanged = true;
                  }
                  if (f.type === 'blinder' && nextUvs[f.id]) {
                    delete nextUvs[f.id];
                    uvsChanged = true;
                  }
                }
                fixtureMutesRef.current = nextMutes;
                if (flashesChanged) fixtureFlashesRef.current = nextFlashes;
                if (colorsChanged) fixtureColorsRef.current = nextColors;
                if (uvsChanged) fixtureUvsRef.current = nextUvs;
                setFixtureMutes(nextMutes);
                setFixtureDimmers(nextDimmers);
                if (flashesChanged) setFixtureFlashes(nextFlashes);
                if (colorsChanged) setFixtureColors(nextColors);
                if (uvsChanged) setFixtureUvs(nextUvs);
                sendPatch({
                  fixtureMutes: nextMutes,
                  fixtureDimmers: nextDimmers,
                  ...(flashesChanged ? {fixtureFlashes: nextFlashes} : {}),
                  ...(colorsChanged ? {fixtureColors: nextColors} : {}),
                  ...(uvsChanged ? {fixtureUvs: nextUvs} : {}),
                });
              }
            }}
          />
        )}

        {activeTab === 'programmer' && (
          <EasyProgrammerView
            fixtures={fixtures}
            padPalette={padPalette}
            moveFx={moveFx}
            colorFx={colorFx}
            beamFx={beamFx}
            flashFx={flashFx}
            masterDimmer={masterDimmer}
            groupDimmers={groupDimmers}
            fixtureDimmers={fixtureDimmers}
            fixtureMutes={fixtureMutes}
            fixtureColors={fixtureColors}
            fixtureUvs={fixtureUvs}
            banks={banks}
            activeBankId={activeBankId}
            onApplyTargetsColor={(targetIds, hex) => {
              if (targetIds.length === 0) return;
              const targetSet = new Set(targetIds);
              const nextColors = {...fixtureColorsRef.current};
              const nextUvs = {...fixtureUvsRef.current};
              const nextMutes = {...fixtureMutesRef.current};
              const nextDimmers = {...fixtureDimmers};
              const nextGroups = {...groupDimmers};
              let groupsChanged = false;
              let manualChanged = false;

              for (const f of fixtures) {
                if (!targetSet.has(f.id) || f.type === 'fogger') continue;
                nextColors[f.id] = hex;
                delete nextUvs[f.id];
                delete nextMutes[f.id];
                if ((nextDimmers[f.id] ?? 100) <= 0) {
                  nextDimmers[f.id] = 100;
                }
                if ((nextGroups[f.group] ?? 100) <= 0) {
                  nextGroups[f.group] = 100;
                  groupsChanged = true;
                }
                if (f.manualOverride?.active) manualChanged = true;
              }

              const nextFixtures = manualChanged
                ? fixtures.map((f) =>
                    targetSet.has(f.id) && f.manualOverride?.active
                      ? {...f, manualOverride: {...f.manualOverride, color: hex}}
                      : f,
                  )
                : fixtures;
              const nextFlash = flashFx.blackout ? {...flashFx, blackout: false} : flashFx;
              const restoreMaster = masterDimmer <= 0;

              fixtureColorsRef.current = nextColors;
              fixtureUvsRef.current = nextUvs;
              fixtureMutesRef.current = nextMutes;
              setFixtureColors(nextColors);
              setFixtureUvs(nextUvs);
              setFixtureMutes(nextMutes);
              setFixtureDimmers(nextDimmers);
              if (groupsChanged) setGroupDimmers(nextGroups);
              if (flashFx.blackout) setFlashFx(nextFlash);
              if (restoreMaster) setMasterDimmer(100);
              if (manualChanged) setFixtures(nextFixtures);

              sendPatch({
                fixtureColors: nextColors,
                fixtureUvs: nextUvs,
                fixtureMutes: nextMutes,
                fixtureDimmers: nextDimmers,
                ...(groupsChanged ? {groupDimmers: nextGroups} : {}),
                ...(flashFx.blackout ? {flashFx: nextFlash} : {}),
                ...(restoreMaster ? {masterDimmer: 100} : {}),
                ...(manualChanged ? {fixtures: nextFixtures} : {}),
              });
            }}
            onClearTargetsColor={(targetIds) => {
              if (targetIds.length === 0) return;
              const targetSet = new Set(targetIds);
              const nextColors = {...fixtureColorsRef.current};
              const nextUvs = {...fixtureUvsRef.current};
              for (const id of targetIds) {
                delete nextColors[id];
                delete nextUvs[id];
              }
              let manualChanged = false;
              const nextFixtures = fixtures.map((f) => {
                if (targetSet.has(f.id) && f.manualOverride?.active) {
                  manualChanged = true;
                  return {
                    ...f,
                    manualOverride: {...f.manualOverride, color: colorFx.colors[0] || '#0EA5E9'},
                  };
                }
                return f;
              });
              const enableColor = !colorFx.enabled;
              const nextColor = enableColor ? {...colorFx, enabled: true} : colorFx;

              fixtureColorsRef.current = nextColors;
              fixtureUvsRef.current = nextUvs;
              setFixtureColors(nextColors);
              setFixtureUvs(nextUvs);
              if (manualChanged) setFixtures(nextFixtures);
              if (enableColor) setColorFx(nextColor);

              sendPatch({
                fixtureColors: nextColors,
                fixtureUvs: nextUvs,
                ...(manualChanged ? {fixtures: nextFixtures} : {}),
                ...(enableColor ? {colorFx: nextColor} : {}),
              });
            }}
            onApplyTargetsUv={(targetIds) => {
              if (targetIds.length === 0) return;
              const targetSet = new Set(targetIds);
              const nextColors = {...fixtureColorsRef.current};
              const nextUvs = {...fixtureUvsRef.current};
              const nextMutes = {...fixtureMutesRef.current};
              const nextDimmers = {...fixtureDimmers};
              const nextGroups = {...groupDimmers};
              let groupsChanged = false;
              let manualChanged = false;

              for (const f of fixtures) {
                if (!targetSet.has(f.id) || f.type === 'fogger') continue;
                delete nextColors[f.id];
                nextUvs[f.id] = true;
                delete nextMutes[f.id];
                if ((nextDimmers[f.id] ?? 100) <= 0) {
                  nextDimmers[f.id] = 100;
                }
                if ((nextGroups[f.group] ?? 100) <= 0) {
                  nextGroups[f.group] = 100;
                  groupsChanged = true;
                }
                if (f.manualOverride?.active) manualChanged = true;
              }

              const nextFixtures = manualChanged
                ? fixtures.map((f) =>
                    targetSet.has(f.id) && f.manualOverride?.active
                      ? {...f, manualOverride: {...f.manualOverride, color: '#6C16F5'}}
                      : f,
                  )
                : fixtures;
              const nextFlash = flashFx.blackout ? {...flashFx, blackout: false} : flashFx;
              const restoreMaster = masterDimmer <= 0;

              fixtureColorsRef.current = nextColors;
              fixtureUvsRef.current = nextUvs;
              fixtureMutesRef.current = nextMutes;
              setFixtureColors(nextColors);
              setFixtureUvs(nextUvs);
              setFixtureMutes(nextMutes);
              setFixtureDimmers(nextDimmers);
              if (groupsChanged) setGroupDimmers(nextGroups);
              if (flashFx.blackout) setFlashFx(nextFlash);
              if (restoreMaster) setMasterDimmer(100);
              if (manualChanged) setFixtures(nextFixtures);

              sendPatch({
                fixtureColors: nextColors,
                fixtureUvs: nextUvs,
                fixtureMutes: nextMutes,
                fixtureDimmers: nextDimmers,
                ...(groupsChanged ? {groupDimmers: nextGroups} : {}),
                ...(flashFx.blackout ? {flashFx: nextFlash} : {}),
                ...(restoreMaster ? {masterDimmer: 100} : {}),
                ...(manualChanged ? {fixtures: nextFixtures} : {}),
              });
            }}
            onApplyTargetsDimmer={(targetIds, dimmerPercent) => {
              if (targetIds.length === 0) return;
              const clamped = Math.max(0, Math.min(100, Math.round(dimmerPercent)));
              const targetSet = new Set(targetIds);
              const nextDimmers = {...fixtureDimmers};
              const nextMutes = {...fixtureMutesRef.current};
              const nextGroups = {...groupDimmers};
              let groupsChanged = false;
              let manualChanged = false;

              for (const f of fixtures) {
                if (!targetSet.has(f.id) || f.type === 'fogger') continue;
                nextDimmers[f.id] = clamped;
                if (clamped > 0) {
                  delete nextMutes[f.id];
                  if ((nextGroups[f.group] ?? 100) <= 0) {
                    nextGroups[f.group] = 100;
                    groupsChanged = true;
                  }
                }
                if (f.manualOverride?.active) manualChanged = true;
              }

              const nextFixtures = manualChanged
                ? fixtures.map((f) =>
                    targetSet.has(f.id) && f.manualOverride?.active
                      ? {...f, manualOverride: {...f.manualOverride, dimmer: clamped}}
                      : f,
                  )
                : fixtures;
              const exitBlackout = clamped > 0 && flashFx.blackout;
              const nextFlash = exitBlackout ? {...flashFx, blackout: false} : flashFx;
              const restoreMaster = clamped > 0 && masterDimmer <= 0;
              const enableColor =
                clamped > 0 && !colorFx.enabled && !hasAnyActiveFixtureColorOrUv();
              const nextColor = enableColor ? {...colorFx, enabled: true} : colorFx;

              fixtureMutesRef.current = nextMutes;
              setFixtureMutes(nextMutes);
              setFixtureDimmers(nextDimmers);
              if (groupsChanged) setGroupDimmers(nextGroups);
              if (exitBlackout) setFlashFx(nextFlash);
              if (restoreMaster) setMasterDimmer(100);
              if (enableColor) setColorFx(nextColor);
              if (manualChanged) setFixtures(nextFixtures);

              sendPatch({
                fixtureDimmers: nextDimmers,
                fixtureMutes: nextMutes,
                ...(groupsChanged ? {groupDimmers: nextGroups} : {}),
                ...(exitBlackout ? {flashFx: nextFlash} : {}),
                ...(restoreMaster ? {masterDimmer: 100} : {}),
                ...(enableColor ? {colorFx: nextColor} : {}),
                ...(manualChanged ? {fixtures: nextFixtures} : {}),
              });
            }}
            onApplyRobotsPosition={(positionsById) => {
              const targetIds = Object.keys(positionsById);
              if (targetIds.length === 0) return;
              const nextMutes = {...fixtureMutesRef.current};
              const nextGroups = {...groupDimmers};
              let groupsChanged = false;

              const nextFixtures = fixtures.map((f) => {
                const pos = positionsById[f.id];
                if (!pos) return f;
                delete nextMutes[f.id];
                if ((nextGroups[f.group] ?? 100) <= 0) {
                  nextGroups[f.group] = 100;
                  groupsChanged = true;
                }
                const currentDim =
                  fixtureDimmers[f.id] ?? f.manualOverride?.dimmer ?? 100;
                const currentHex =
                  fixtureColorsRef.current[f.id] ||
                  (fixtureUvsRef.current[f.id] ? '#6C16F5' : null) ||
                  f.manualOverride?.color ||
                  colorFx.colors[0] ||
                  '#38BDF8';
                return {
                  ...f,
                  manualOverride: {
                    active: true,
                    pan: pos.pan,
                    tilt: pos.tilt,
                    dimmer: currentDim > 0 ? currentDim : 100,
                    color: currentHex,
                  },
                };
              });

              const exitBlackout = flashFx.blackout;
              const nextFlash = exitBlackout ? {...flashFx, blackout: false} : flashFx;
              const restoreMaster = masterDimmer <= 0;

              fixtureMutesRef.current = nextMutes;
              setFixtureMutes(nextMutes);
              setFixtures(nextFixtures);
              if (groupsChanged) setGroupDimmers(nextGroups);
              if (exitBlackout) setFlashFx(nextFlash);
              if (restoreMaster) setMasterDimmer(100);

              sendPatch({
                fixtures: nextFixtures,
                fixtureMutes: nextMutes,
                ...(groupsChanged ? {groupDimmers: nextGroups} : {}),
                ...(exitBlackout ? {flashFx: nextFlash} : {}),
                ...(restoreMaster ? {masterDimmer: 100} : {}),
              });
            }}
            onReleaseManualTargets={(targetIds) => {
              const idSet = targetIds ? new Set(targetIds) : null;
              let changed = false;
              const nextFixtures = fixtures.map((f) => {
                if (f.manualOverride?.active && (!idSet || idSet.has(f.id))) {
                  changed = true;
                  return {...f, manualOverride: {...f.manualOverride, active: false}};
                }
                return f;
              });
              if (changed) {
                setFixtures(nextFixtures);
                sendPatch({fixtures: nextFixtures});
              }
            }}
            onChangeMoveFx={(next) => handleChangeMoveFx(next)}
            onChangeBeamFx={(next) => {
              setBeamFx(next);
              setActivePresetId(null);
              sendPatch({beamFx: next, activePresetId: null});
            }}
            onChangeFlashFx={handleChangeFlashFx}
            onChangeGroupDimmers={handleChangeGroupDimmers}
            onSaveAsBankScene={(bankId, name, colorTag) =>
              handleCreateSceneInBank(bankId, name, colorTag)
            }
            onCreateBank={(name, color) => handleCreateBank(name, color)}
            onRenameBank={(bankId, name, color) =>
              handleRenameBank(bankId, name, color)
            }
            rawDmxOverrides={rawDmxOverrides}
            onSetRawDmxOverride={(channel1Based, value) => {
              setRawDmxOverrides((prev) => {
                const next = {...prev};
                if (value === null) {
                  delete next[channel1Based];
                } else {
                  next[channel1Based] = value;
                }
                sendPatch({rawDmxOverrides: next});
                return next;
              });
            }}
            onSaveAsPreset={(name) => {
              const activeHexes = Array.from(
                new Set(
                  Object.values(fixtureColorsRef.current).filter(Boolean),
                ),
              );
              const presetColors: [string, string, string] = [
                activeHexes[0] || colorFx.colors[0],
                activeHexes[1] || colorFx.colors[1],
                activeHexes[2] || colorFx.colors[2],
              ];
              const created: ShowPreset = {
                id: `prog-${Date.now()}`,
                name,
                moveFx: {...moveFx},
                colorFx: {
                  ...colorFx,
                  enabled: true,
                  colors: presetColors,
                },
                beamFx: {...beamFx},
                bpm,
                masterDimmer: masterDimmer > 0 ? masterDimmer : 100,
                isCustom: true,
              };
              const nextPresets = [created, ...presets];
              setPresets(nextPresets);
              setActivePresetId(created.id);
              sendPatch({presets: nextPresets, activePresetId: created.id});
            }}
          />
        )}

        {activeTab === 'fixtures' && (
          <FixturesDmxView
            fixtures={fixtures}
            universeRef={universeRef}
            onChangeFixtures={(next) => {
              setFixtures(next);
              sendPatch({fixtures: next});
            }}
            usbDmx={usbDmx}
            probingFixture={probingFixture}
            onProbeFixture={handleProbeFixture}
            apiBaseUrl={apiBaseUrl}
          />
        )}

        {activeTab === 'edit' && (
          <LiveEditView
            fixtures={fixtures}
            selectedFixtureId={selectedFixtureId}
            onSelectFixture={(id) => setSelectedFixtureId(id)}
            onChangeFixtures={(next) => {
              setFixtures(next);
              sendPatch({fixtures: next});
            }}
          />
        )}

        {activeTab === 'audio' && (
          <AudioSyncView
            audioMode={audioMode}
            onChangeAudioMode={handleChangeAudioMode}
            audioError={audioError}
            sensitivity={sensitivity}
            onChangeSensitivity={setSensitivity}
            spectrumRef={spectrumRef}
            bpm={bpm}
            onTapBpm={handleTapBpm}
            fixtures={fixtures}
            presets={presets}
            onImportShow={(data) => {
              const patch: Partial<SyncedShowState> = {};
              if (Array.isArray(data.fixtures) && data.fixtures.length > 0) {
                setFixtures(data.fixtures);
                patch.fixtures = data.fixtures;
              }
              if (Array.isArray(data.presets) && data.presets.length > 0) {
                setPresets(data.presets);
                patch.presets = data.presets;
              }
              if (Array.isArray((data as {midiBindings?: MidiBinding[]}).midiBindings)) {
                midi.setBindings(
                  (data as {midiBindings: MidiBinding[]}).midiBindings,
                );
              }
              if (Object.keys(patch).length > 0) {
                sendPatch(patch);
              }
            }}
            midiBindings={midi.bindings}
            midiDevices={midi.devices}
            selectedMidiDeviceId={midi.selectedDeviceId}
            onSelectMidiDeviceId={midi.setSelectedDeviceId}
            midiAccessStatus={midi.accessStatus}
            learningTargetId={midi.learningTargetId}
            lastMidiMessage={midi.lastMessage}
            recentTargetHit={midi.recentTargetHit}
            onScanMidiDevices={midi.scanDevices}
            onStartMidiLearn={midi.startLearn}
            onCancelMidiLearn={midi.cancelLearn}
            onUpsertMidiBinding={midi.upsertBindingForTarget}
            onRemoveMidiBinding={midi.removeBindingForTarget}
            onClearAllMidiBindings={midi.clearAllBindings}
            onLoadStandardMidiTemplate={midi.loadStandardTemplate}
            xtouchConfig={midi.xtouchConfig}
            onUpdateXTouchConfig={midi.updateXTouchConfig}
            onApplyXTouchPreset={midi.applyXTouchPreset}
            onTestXTouchHardware={midi.testXTouchHardware}
            midiOutputDevices={midi.outputDevices}
            activeXTouchOutputName={midi.activeXTouchOutputName}
            midiSysexEnabled={midi.sysexEnabled}
            xtouchTouchedFaders={midi.touchedFaders}
            korgConfig={korgConfig}
            onUpdateKorgConfig={handleUpdateKorgConfig}
            korgTelemetryRef={korgTelemetryRef}
            onKorgStartDemo={handleKorgStartDemo}
            onKorgTriggerWhiteEnd={handleKorgTriggerWhiteEnd}
            masterDimmer={masterDimmer}
            groupDimmers={groupDimmers}
            flashFx={flashFx}
            moveFx={moveFx}
            colorFx={colorFx}
            beamFx={beamFx}
            usbDmx={usbDmx}
          />
        )}

        {activeTab === 'network' && (
          <NetworkRemoteView
            roomId={roomId}
            onChangeRoomId={setRoomId}
            deviceName={deviceName}
            onChangeDeviceName={setDeviceName}
            deviceRole={deviceRole}
            onChangeDeviceRole={setDeviceRole}
            syncStatus={syncStatus}
            devices={devices}
            selfId={selfId}
            apiBaseUrl={apiBaseUrl}
            hostServerUrl={hostServerUrl}
            onChangeHostServerUrl={setHostServerUrl}
            mixedContentBlocked={mixedContentBlocked}
            onForceSyncRoom={() => sendSeed(showSnapshotRef.current, true)}
            tabletMode={tabletMode}
            onToggleTabletMode={() => setTabletMode((t) => !t)}
            usbDmx={usbDmx}
          />
        )}
      </main>

      <SavePresetModal
        isOpen={saveModalOpen}
        targetSlotIndex={saveModalTargetSlot}
        onClose={handleCloseSaveModal}
        onSave={handleSavePreset}
      />

      <AIPresetModal
        isOpen={aiPresetModalOpen}
        onClose={handleCloseAiPresetModal}
        apiBaseUrl={apiBaseUrl}
        fixtures={fixtures}
        currentBpm={bpm}
        banks={banks}
        activeBankId={activeBankId}
        onPreviewPreset={(aiPreset) => applyPreset(aiPreset)}
        onSaveAndApplyPreset={handleSaveAndApplyAiPreset}
        onSaveAsSceneInBank={handleSaveAiPresetAsScene}
        onSaveShowProgram={handleSaveShowProgram}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={handleCloseSettingsModal}
        tabletMode={tabletMode}
        onToggleTabletMode={handleToggleTabletMode}
        fixtures={fixtures}
        presets={presets}
        banks={banks}
        appVersion={appVersion}
        onBuildBackupPayload={buildBackupPayload}
        onDownloadBackup={handleDownloadBackup}
        onUploadBackup={handleUploadBackup}
        onFactoryReset={handleFactoryReset}
      />

      <OfflineIndicator />

      {opticalWindowMode && (
        <FloatingOpticalWindow
          mode={opticalWindowMode}
          onChangeMode={setOpticalWindowMode}
          fixtures={fixtures}
          beamFx={beamFx}
          onChangeBeamFx={(next) => {
            setBeamFx(next);
            setActivePresetId(null);
            sendPatch({beamFx: next, activePresetId: null});
          }}
          rawDmxOverrides={rawDmxOverrides}
          onSetRawDmxOverride={(channel1Based, value) => {
            setRawDmxOverrides((prev) => {
              const next = {...prev};
              if (value === null) {
                delete next[channel1Based];
              } else {
                next[channel1Based] = value;
              }
              sendPatch({rawDmxOverrides: next});
              return next;
            });
          }}
          onClose={() => setOpticalWindowMode(null)}
        />
      )}

      {adjustFxOpen && (
        <FloatingMoveFxAdjustWindow
          moveFx={moveFx}
          onChange={(next) => handleChangeMoveFx(next)}
          onClose={() => setAdjustFxOpen(false)}
        />
      )}

      {groupFadersOpen && (
        <FloatingGroupFadersWindow
          masterDimmer={masterDimmer}
          onChangeMasterDimmer={handleChangeMasterDimmer}
          groupDimmers={groupDimmers}
          onChangeGroupDimmers={handleChangeGroupDimmers}
          flashFx={flashFx}
          onChangeFlashFx={handleChangeFlashFx}
          fixtures={fixtures}
          padRigGroups={padRigGroups}
          fixtureDimmers={fixtureDimmers}
          onChangeFixtureDimmer={(fixtureId, val) => {
            setFixtureDimmers((prev) => {
              const next = {...prev, [fixtureId]: val};
              sendPatch({fixtureDimmers: next});
              return next;
            });
          }}
          onChangeFixtureDimmersBatch={(updates) => {
            setFixtureDimmers((prev) => {
              const next = {...prev, ...updates};
              sendPatch({fixtureDimmers: next});
              return next;
            });
          }}
          onResetAllFixtureDimmers={() => {
            setFixtureDimmers({});
            sendPatch({fixtureDimmers: {}});
          }}
          fixtureMutes={fixtureMutes}
          onToggleFixtureMute={(fixtureId) => {
            setFixtureMutes((prev) => {
              const next = {...prev, [fixtureId]: !prev[fixtureId]};
              sendPatch({fixtureMutes: next});
              return next;
            });
          }}
          onSetFixturesMuteBatch={(fixtureIds, muted) => {
            setFixtureMutes((prev) => {
              const next = {...prev};
              for (const id of fixtureIds) {
                next[id] = muted;
              }
              sendPatch({fixtureMutes: next});
              return next;
            });
          }}
          onUnmuteAllFixtures={() => {
            setFixtureMutes({});
            sendPatch({fixtureMutes: {}});
          }}
          fixtureFlashes={fixtureFlashes}
          onSetFixtureFlash={(fixtureId, active) => {
            const next = {
              ...fixtureFlashesRef.current,
              [fixtureId]: active,
            };
            fixtureFlashesRef.current = next;
            setFixtureFlashes(next);
            sendPatch({fixtureFlashes: next});
          }}
          fixtureColors={fixtureColors}
          fixtureModes={fixtureModes}
          onSetFixtureMode={(fixtureId, mode) => {
            const nextModes = {...fixtureModesRef.current};
            if (mode === 'dmx') {
              delete nextModes[fixtureId];
            } else {
              nextModes[fixtureId] = mode;
            }
            fixtureModesRef.current = nextModes;
            stateRef.current.fixtureModes = nextModes;
            setFixtureModes(nextModes);

            const patch: Partial<SyncedShowState> = {fixtureModes: nextModes};
            // Clear manual overrides on the fixture's mode/speed channels (e.g. Beams CH12 & Club Four CH1)
            const fxObj = fixtures.find((f) => f.id === fixtureId);
            if (fxObj) {
              const modeProfile = resolveFixtureModeProfile(fxObj);
              const channelsToClear: number[] = [];
              if (isClubFourLaserFixture(fxObj)) {
                channelsToClear.push(fxObj.dmxStart);
              }
              if (modeProfile) {
                channelsToClear.push(fxObj.dmxStart + modeProfile.modeOffset);
                if (typeof modeProfile.speedOffset === 'number') {
                  channelsToClear.push(fxObj.dmxStart + modeProfile.speedOffset);
                }
              }
              let nextOv: Record<number, number> | null = null;
              for (const ch1 of channelsToClear) {
                if (rawDmxOverrides[ch1] !== undefined) {
                  if (!nextOv) nextOv = {...rawDmxOverrides};
                  delete nextOv[ch1];
                }
              }
              if (nextOv) {
                stateRef.current.rawDmxOverrides = nextOv;
                setRawDmxOverrides(nextOv);
                patch.rawDmxOverrides = nextOv;
              }
            }
            if (mode !== 'dmx') {
              if (fixtureMutesRef.current[fixtureId]) {
                const nextMutes = {...fixtureMutesRef.current, [fixtureId]: false};
                fixtureMutesRef.current = nextMutes;
                setFixtureMutes(nextMutes);
                patch.fixtureMutes = nextMutes;
              }
              if ((fixtureDimmers[fixtureId] ?? 0) <= 0) {
                const nextDimmers = {...fixtureDimmers, [fixtureId]: 100};
                setFixtureDimmers(nextDimmers);
                patch.fixtureDimmers = nextDimmers;
              }
            }
            sendPatch(patch);
          }}
          onSetFixturesModeBatch={(fixtureIds, mode) => {
            const nextModes = {...fixtureModesRef.current};
            const nextMutes = {...fixtureMutesRef.current};
            const nextDimmers = {...fixtureDimmers};
            const nextOv = {...rawDmxOverrides};
            let mutesChanged = false;
            let dimmersChanged = false;
            let ovChanged = false;

            for (const id of fixtureIds) {
              const fxObj = fixtures.find((f) => f.id === id);
              if (fxObj) {
                if (isClubFourLaserFixture(fxObj) && nextOv[fxObj.dmxStart] !== undefined) {
                  delete nextOv[fxObj.dmxStart];
                  ovChanged = true;
                }
                const modeProfile = resolveFixtureModeProfile(fxObj);
                if (modeProfile) {
                  const modeCh1 = fxObj.dmxStart + modeProfile.modeOffset;
                  if (nextOv[modeCh1] !== undefined) {
                    delete nextOv[modeCh1];
                    ovChanged = true;
                  }
                  if (typeof modeProfile.speedOffset === 'number') {
                    const speedCh1 = fxObj.dmxStart + modeProfile.speedOffset;
                    if (nextOv[speedCh1] !== undefined) {
                      delete nextOv[speedCh1];
                      ovChanged = true;
                    }
                  }
                }
              }
              if (mode === 'dmx') {
                delete nextModes[id];
              } else {
                nextModes[id] = mode;
                if (nextMutes[id]) {
                  nextMutes[id] = false;
                  mutesChanged = true;
                }
                if ((nextDimmers[id] ?? 0) <= 0) {
                  nextDimmers[id] = 100;
                  dimmersChanged = true;
                }
              }
            }

            fixtureModesRef.current = nextModes;
            stateRef.current.fixtureModes = nextModes;
            setFixtureModes(nextModes);
            const patch: Partial<SyncedShowState> = {fixtureModes: nextModes};
            if (ovChanged) {
              stateRef.current.rawDmxOverrides = nextOv;
              setRawDmxOverrides(nextOv);
              patch.rawDmxOverrides = nextOv;
            }
            if (mutesChanged) {
              fixtureMutesRef.current = nextMutes;
              setFixtureMutes(nextMutes);
              patch.fixtureMutes = nextMutes;
            }
            if (dimmersChanged) {
              setFixtureDimmers(nextDimmers);
              patch.fixtureDimmers = nextDimmers;
            }
            sendPatch(patch);
          }}
          onOpenLaserControl={(fixtureId) => setLaserWindowFixtureId(fixtureId)}
          onClose={() => setGroupFadersOpen(false)}
        />
      )}

      {laserWindowFixtureId && (() => {
        const laserFx = fixtures.find((f) => f.id === laserWindowFixtureId);
        if (!laserFx) return null;
        return (
          <FloatingLaserClubFourWindow
            fixture={laserFx}
            universeRef={universeRef}
            rawDmxOverrides={rawDmxOverrides}
            fixtureMode={fixtureModes[laserFx.id] ?? 'dmx'}
            onSetChannelOverride={(channel1Based, value) => {
              const nextOv = {...rawDmxOverrides};
              if (value === null) {
                delete nextOv[channel1Based];
              } else {
                nextOv[channel1Based] = value;
              }
              setRawDmxOverrides(nextOv);
              const patch: Partial<SyncedShowState> = {rawDmxOverrides: nextOv};
              // Auto-unmute and lift 0% dimmer if user actively enables a laser mode (CH1 >= 50)
              if (channel1Based === laserFx.dmxStart && typeof value === 'number' && value >= 50) {
                if (fixtureMutesRef.current[laserFx.id]) {
                  const nextMutes = {...fixtureMutesRef.current, [laserFx.id]: false};
                  fixtureMutesRef.current = nextMutes;
                  setFixtureMutes(nextMutes);
                  patch.fixtureMutes = nextMutes;
                }
                if ((fixtureDimmers[laserFx.id] ?? 0) <= 0) {
                  const nextDimmers = {...fixtureDimmers, [laserFx.id]: 100};
                  setFixtureDimmers(nextDimmers);
                  patch.fixtureDimmers = nextDimmers;
                }
              }
              sendPatch(patch);
            }}
            onClearFixtureOverrides={(channels) => {
              const nextOv = {...rawDmxOverrides};
              for (const ch of channels) delete nextOv[ch];
              setRawDmxOverrides(nextOv);
              sendPatch({rawDmxOverrides: nextOv});
            }}
            onSetFixtureMode={(fixtureId, mode) => {
              const nextModes = {...fixtureModesRef.current};
              if (mode === 'dmx') {
                delete nextModes[fixtureId];
              } else {
                nextModes[fixtureId] = mode;
              }
              fixtureModesRef.current = nextModes;
              stateRef.current.fixtureModes = nextModes;
              setFixtureModes(nextModes);
              const patch: Partial<SyncedShowState> = {fixtureModes: nextModes};
              if (mode !== 'dmx') {
                if (fixtureMutesRef.current[fixtureId]) {
                  const nextMutes = {...fixtureMutesRef.current, [fixtureId]: false};
                  fixtureMutesRef.current = nextMutes;
                  setFixtureMutes(nextMutes);
                  patch.fixtureMutes = nextMutes;
                }
                if ((fixtureDimmers[fixtureId] ?? 0) <= 0) {
                  const nextDimmers = {...fixtureDimmers, [fixtureId]: 100};
                  setFixtureDimmers(nextDimmers);
                  patch.fixtureDimmers = nextDimmers;
                }
              }
              sendPatch(patch);
            }}
            onClose={() => setLaserWindowFixtureId(null)}
          />
        );
      })()}

      {fixtureFadersOpen && (
        <FloatingFixtureFadersWindow
          fixtures={fixtures}
          outputsRef={outputsRef}
          groupDimmers={groupDimmers}
          fixtureDimmers={fixtureDimmers}
          onChangeFixtureDimmer={(fixtureId, val) => {
            setFixtureDimmers((prev) => {
              const next = {...prev, [fixtureId]: val};
              sendPatch({fixtureDimmers: next});
              return next;
            });
          }}
          onResetAllFixtureDimmers={() => {
            setFixtureDimmers({});
            sendPatch({fixtureDimmers: {}});
          }}
          fixtureMutes={fixtureMutes}
          onToggleFixtureMute={(fixtureId) => {
            setFixtureMutes((prev) => {
              const next = {...prev, [fixtureId]: !prev[fixtureId]};
              sendPatch({fixtureMutes: next});
              return next;
            });
          }}
          onUnmuteAllFixtures={() => {
            setFixtureMutes({});
            sendPatch({fixtureMutes: {}});
          }}
          fixtureFlashes={fixtureFlashes}
          onSetFixtureFlash={(fixtureId, active) => {
            const next = {
              ...fixtureFlashesRef.current,
              [fixtureId]: active,
            };
            fixtureFlashesRef.current = next;
            setFixtureFlashes(next);
            sendPatch({fixtureFlashes: next});
          }}
          fixtureColors={fixtureColors}
          colorFx={colorFx}
          flashFx={flashFx}
          onClose={() => setFixtureFadersOpen(false)}
        />
      )}

      {(showWelcome || !appAccessToken) && (
        <WelcomeScreen
          appVersion={appVersion}
          fixtureCount={fixtures.length}
          presetCount={presets.length}
          bankCount={banks.length}
          onEnter={(targetTab, options) => {
            if (!options?.accessToken) return;
            setAppAccessToken(options.accessToken);
            if (targetTab) {
              setActiveTab(targetTab);
            }
            if (options?.openAiPreset) {
              setAiPresetModalOpen(true);
            }
            setShowWelcome(false);
          }}
        />
      )}
    </div>
  );
}
