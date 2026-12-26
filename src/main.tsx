import {Component, type ErrorInfo, type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {LightVianaLogo} from './components/LightVianaLogo.tsx';
import {LanguageProvider} from './i18n/LanguageContext.tsx';
import {ThemeProvider} from './theme/ThemeContext.tsx';
import './index.css';

declare global {
  interface Window {
    __lightvianaOfflineReady?: boolean;
    __LIGHTVIANA_SAVED_SHOW_BACKUP__?: Record<string, unknown>;
    __LIGHTVIANA_VERSION__?: string;
  }
}

const BAKED_SHOW_SEED_KEY = 'lightviana_baked_show_seed_v1';

function isSafeRestoreKey(key: string): boolean {
  if (!key.startsWith('lightviana_') && !key.startsWith('lightrider_')) {
    return false;
  }
  return !/(password|secret|token|auth|session|credential)/i.test(key);
}

function hydrateBakedShowBackup(): void {
  if (typeof window === 'undefined') return;
  try {
    const payload = window.__LIGHTVIANA_SAVED_SHOW_BACKUP__;
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return;
    }
    const seedId = `${String(payload.exportedAt ?? '')}|${String(window.__LIGHTVIANA_VERSION__ ?? '')}`;
    const prevSeed = window.localStorage.getItem(BAKED_SHOW_SEED_KEY);
    const hasExistingFixtures = Boolean(window.localStorage.getItem('lightrider_fixtures_v1'));
    if (hasExistingFixtures && prevSeed === seedId) {
      return;
    }

    const isNewPackageSeed = Boolean(seedId) && prevSeed !== seedId;
    const overwriteAll = !hasExistingFixtures || isNewPackageSeed;
    const setKey = (key: string, value: string, force = false) => {
      if (overwriteAll || force || window.localStorage.getItem(key) === null) {
        window.localStorage.setItem(key, value);
      }
    };

    // 1. Restore safe localStorage snapshot keys (window sizes, UI preferences, etc.)
    const snap = payload.localStorageSnapshot;
    if (snap && typeof snap === 'object' && !Array.isArray(snap)) {
      for (const [k, v] of Object.entries(snap as Record<string, unknown>)) {
        if (k === BAKED_SHOW_SEED_KEY || k === 'lightrider_console_state_v1') continue;
        if (!isSafeRestoreKey(k) || typeof v !== 'string') continue;
        if (v.length > 2 * 1024 * 1024) continue;
        setKey(k, v, false);
      }
    }

    // 2. Always restore explicit core show sections on fresh installs (and fill missing keys on updates)
    if (Array.isArray(payload.fixtures) && payload.fixtures.length > 0) {
      setKey('lightrider_fixtures_v1', JSON.stringify(payload.fixtures), false);
    }
    if (Array.isArray(payload.presets) && payload.presets.length > 0) {
      setKey('lightrider_presets_v1', JSON.stringify(payload.presets), false);
    }
    if (Array.isArray(payload.banks) && payload.banks.length > 0) {
      setKey('lightrider_banks_v1', JSON.stringify(payload.banks), false);
    }
    if (Array.isArray(payload.chases)) {
      setKey('lightviana_chases_v1', JSON.stringify(payload.chases), false);
    }
    if (Array.isArray(payload.padPalette) && payload.padPalette.length > 0) {
      setKey('lightviana_custom_pad_palette_v1', JSON.stringify(payload.padPalette), false);
    }
    if (
      payload.padRigGroups &&
      typeof payload.padRigGroups === 'object' &&
      !Array.isArray(payload.padRigGroups)
    ) {
      setKey(
        'lightviana_pad_rig_group_overrides_v1',
        JSON.stringify(payload.padRigGroups),
        false,
      );
    }
    if (payload.stageVisualStyle === 'classic' || payload.stageVisualStyle === 'realistic') {
      setKey('lightviana_stage_visual_style_v1', payload.stageVisualStyle, overwriteAll);
    }
    if (Array.isArray(payload.stageProps)) {
      setKey('lightviana_stage_props_v1', JSON.stringify(payload.stageProps), overwriteAll);
    }
    if (typeof payload.consoleTheme === 'string' && payload.consoleTheme.trim()) {
      setKey('lightviana_theme_v1', payload.consoleTheme, false);
    }
    if (payload.jamjumPadState && typeof payload.jamjumPadState === 'object') {
      setKey('lightviana_jamjum_p1_mini_v1', JSON.stringify(payload.jamjumPadState), false);
    }
    if (Array.isArray(payload.midiBindings)) {
      setKey('lightrider_midi_mappings_v1', JSON.stringify(payload.midiBindings), false);
    }
    if (typeof payload.selectedMidiDeviceId === 'string') {
      setKey('lightrider_midi_device_v1', payload.selectedMidiDeviceId, false);
    }
    if (payload.xtouchConfig && typeof payload.xtouchConfig === 'object') {
      setKey('lightviana_xtouch_config_v1', JSON.stringify(payload.xtouchConfig), false);
    }
    if (payload.korgPa4xConfig && typeof payload.korgPa4xConfig === 'object') {
      setKey('lightviana_korg_pa4x_config_v1', JSON.stringify(payload.korgPa4xConfig), false);
    }
    if (payload.universeLabels && typeof payload.universeLabels === 'object') {
      setKey('lightrider_universe_labels_v1', JSON.stringify(payload.universeLabels), false);
    }
    if (payload.manualConfig && typeof payload.manualConfig === 'object') {
      setKey('lightviana_manual_config_v1', JSON.stringify(payload.manualConfig), false);
    }
    if (payload.usbDmxSettings && typeof payload.usbDmxSettings === 'object') {
      const usb = payload.usbDmxSettings as {protocol?: unknown; channelCount?: unknown};
      if (
        usb.protocol === 'open_dmx_break' ||
        usb.protocol === 'open_dmx_baud' ||
        usb.protocol === 'enttec_pro'
      ) {
        setKey('lightrider_usb_dmx_protocol_v1', usb.protocol, false);
      }
      const ch = Number(usb.channelCount);
      if (ch === 64 || ch === 128 || ch === 256 || ch === 512) {
        setKey('lightrider_usb_dmx_channels_v1', String(ch), false);
      }
    }
    if (
      payload.consoleState &&
      typeof payload.consoleState === 'object' &&
      !Array.isArray(payload.consoleState)
    ) {
      const cs = payload.consoleState as Record<string, unknown>;
      const safeFlash = {
        ...(cs.flashFx && typeof cs.flashFx === 'object' ? (cs.flashFx as Record<string, unknown>) : {}),
        blackout: true,
        blinder: false,
        strobe: false,
        wow: false,
        smoke: false,
        freeze: false,
      };
      setKey(
        'lightrider_console_state_v1',
        JSON.stringify({...cs, flashFx: safeFlash}),
        false,
      );
    }

    // Mark already-migrated packs as applied only when their banks/presets/chases were seeded
    if (overwriteAll && Array.isArray(payload.banks) && payload.banks.length > 0) {
      window.localStorage.setItem('lightviana_4min_banks_pack_v1', 'applied');
      window.localStorage.setItem('lightviana_club_four_pack_v1', 'applied');
      window.localStorage.setItem('lightviana_tric_tric_8banks_v1', 'applied');
    }
    if (overwriteAll && Array.isArray(payload.chases)) {
      window.localStorage.setItem('lightviana_4min_chases_pack_v1', 'applied');
    }
    if (overwriteAll && Array.isArray(payload.presets) && payload.presets.length > 0) {
      window.localStorage.setItem('lightviana_rig_presets_pack_v1', 'applied');
      window.localStorage.setItem('lightviana_beams_xy_0_25_v1', 'applied');
    }

    window.localStorage.setItem(BAKED_SHOW_SEED_KEY, seedId);
  } catch {
    // Ignore storage quota/serialization issues so boot never fails
  }
}

hydrateBakedShowBackup();

const isHttpContext =
  typeof window !== 'undefined' &&
  (window.location.protocol === 'http:' || window.location.protocol === 'https:');
const isProdBuild =
  typeof import.meta !== 'undefined' &&
  Boolean((import.meta as unknown as {env?: {PROD?: boolean}}).env?.PROD);

if (isHttpContext && 'serviceWorker' in navigator) {
  if (isProdBuild) {
    try {
      registerSW({
        immediate: true,
        onOfflineReady() {
          window.__lightvianaOfflineReady = true;
          window.dispatchEvent(new CustomEvent('lightviana:offline-ready'));
        },
      });
    } catch {
      // Ignore Service Worker registration errors in restricted environments
    }
  } else {
    void navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {});
    if (typeof caches !== 'undefined') {
      void caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .catch(() => {});
    }
  }
}

class ConsoleErrorBoundary extends Component<
  {children: ReactNode},
  {error: Error | null}
> {
  state: {error: Error | null} = {error: null};

  static getDerivedStateFromError(error: Error) {
    return {error};
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('LightViana render error:', error, info);
  }

  handleResetLocalAndReload = () => {
    try {
      const keysToClear = [
        'lightrider_console_state_v1',
        'lightrider_presets_v1',
        'lightrider_banks_v1',
        'lightrider_fixtures_v1',
        'lightviana_custom_pad_palette_v1',
        'lightviana_pad_rig_group_overrides_v1',
      ];
      keysToClear.forEach((k) => localStorage.removeItem(k));
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#090C12] p-6 text-slate-100">
          <div className="w-full max-w-md rounded-xl border border-rose-500/30 bg-[#13161E] p-6 shadow-2xl">
            <div className="flex items-center gap-2.5">
              <LightVianaLogo size={32} variant="lockup" />
              <span className="font-mono-tabular text-xs font-semibold text-sky-300">DMX</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {this.state.error.message || 'Ocorreu um erro inesperado ao carregar a consola.'}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-lg bg-[#00B4FF] px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-[#38C5FF]"
              >
                Recarregar
              </button>
              <button
                type="button"
                onClick={this.handleResetLocalAndReload}
                className="rounded-lg border border-white/15 bg-[#1B202C] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-[#232938]"
              >
                Limpar Cache Local e Recarregar
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <ConsoleErrorBoundary>
    <ThemeProvider>
      <LanguageProvider>
        <App />
      </LanguageProvider>
    </ThemeProvider>
  </ConsoleErrorBoundary>,
);
