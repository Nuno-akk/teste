import {useEffect, useRef, useState} from 'react';
import {Activity, EyeOff, Hand, Radio, Settings, Usb} from 'lucide-react';
import {type UsbDmxStatus} from '../engine/usbDmxEngine';
import {type SyncStatus} from '../hooks/useRealtimeSync';
import {useLanguage} from '../i18n/LanguageContext';
import {AudioSourceMode, ConsoleTab} from '../types/dmx';
import {LightVianaLogo} from './LightVianaLogo';

interface TopBarProps {
  activeTab: ConsoleTab;
  onSelectTab: (tab: ConsoleTab) => void;
  onOpenWelcome?: () => void;
  onOpenSavePreset: () => void;
  onOpenSettings: () => void;
  appVersion?: string;
  usbDmxStatus?: UsbDmxStatus;
  syncStatus?: SyncStatus;
  audioMode?: AudioSourceMode;
  bpm?: number;
  onTapBpm?: () => void;
  blackoutActive?: boolean;
  onToggleBlackout?: () => void;
}

export function TopBar({
  activeTab,
  onSelectTab,
  onOpenWelcome,
  onOpenSavePreset,
  onOpenSettings,
  appVersion = 'V.001',
  usbDmxStatus = 'disconnected',
  syncStatus = 'standalone',
  audioMode = 'off',
  bpm = 120,
  onTapBpm,
  blackoutActive = false,
  onToggleBlackout,
}: TopBarProps) {
  const {t, language} = useLanguage();
  const [tapFlash, setTapFlash] = useState(false);
  const tapTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current !== null) {
        window.clearTimeout(tapTimerRef.current);
      }
    };
  }, []);

  const handleTapClick = () => {
    if (!onTapBpm) return;
    onTapBpm();
    setTapFlash(true);
    if (tapTimerRef.current !== null) {
      window.clearTimeout(tapTimerRef.current);
    }
    tapTimerRef.current = window.setTimeout(() => {
      setTapFlash(false);
      tapTimerRef.current = null;
    }, 150);
  };

  const navItems: Array<{id: ConsoleTab; label: string}> = [
    {id: 'live', label: t.navLive},
    {id: 'pad', label: t.navPad},
    {id: 'bank', label: t.navBank},
    {id: 'pads', label: t.navPads},
    {id: 'programmer', label: t.navProgrammer},
    {id: 'fixtures', label: t.navFixtures},
    {id: 'edit', label: t.navEdit},
    {id: 'audio', label: t.navAudio},
    {id: 'network', label: t.navNetwork},
  ];

  const isUsbLive = usbDmxStatus === 'streaming';
  const isUsbConnecting = usbDmxStatus === 'connecting';
  const isUsbError = usbDmxStatus === 'error';
  const isNetConnected = syncStatus === 'connected';
  const isNetConnecting = syncStatus === 'connecting' || syncStatus === 'reconnecting';
  const isAudioLive = audioMode !== 'off';

  const dmxStatusLabel = isUsbLive
    ? 'DMX USB'
    : isUsbConnecting
      ? 'USB...'
      : isUsbError
        ? 'DMX ERR'
        : isNetConnected
          ? 'NET SYNC'
          : isNetConnecting
            ? 'SYNC...'
            : 'DMX LOCAL';

  const audioShortLabel =
    audioMode === 'mic'
      ? t.audioModeMic
      : audioMode === 'synth'
        ? t.audioModeSynth
        : t.audioModeOff;

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0A0B0E]/95 backdrop-blur-md">
      {/* Top Row: Brand Lockup + Console Status & Quick Hardware Actions */}
      <div className="mx-auto flex max-w-[1640px] items-center justify-between gap-3 px-3 py-1.5 sm:gap-5 sm:px-6">
        {/* Console Brand Lockup */}
        <button
          type="button"
          onClick={() => (onOpenWelcome ? onOpenWelcome() : onSelectTab('live'))}
          title={
            language === 'pt-PT'
              ? 'Voltar à janela inicial'
              : 'Return to welcome screen'
          }
          aria-label={
            language === 'pt-PT'
              ? 'LightViana — Voltar à janela inicial'
              : 'LightViana — Return to welcome screen'
          }
          className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-md py-0.5 whitespace-nowrap transition-all hover:opacity-85 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4FF]"
        >
          <LightVianaLogo size={38} variant="lockup" />
          <span
            data-testid="app-version-tag"
            className="font-mono-tabular text-[11px] font-semibold tracking-wide text-[#7AD8FF]"
          >
            · {appVersion}
          </span>
        </button>

        {/* Console Status Strip & Quick Hardware Actions */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Real DMX USB / Network Sync Status */}
          <button
            type="button"
            onClick={() => onSelectTab('network')}
            title={t.navNetwork}
            className={`hidden md:inline-flex min-h-[34px] shrink-0 items-center gap-2 rounded-lg border px-2.5 py-1 font-mono-tabular text-[11px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4FF] ${
              isUsbLive || isNetConnected
                ? 'border-emerald-500/40 bg-[#12151C] text-emerald-300 hover:border-emerald-400/70'
                : isUsbError
                  ? 'border-rose-500/45 bg-[#12151C] text-rose-300 hover:border-rose-400'
                  : 'border-white/[0.08] bg-[#12151C] text-slate-200 hover:border-white/25 hover:text-white'
            }`}
          >
            <span className="relative flex h-2 w-2 shrink-0">
              {(isUsbLive || isNetConnected) && (
                <span
                  aria-hidden="true"
                  className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"
                />
              )}
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${
                  isUsbLive || isNetConnected
                    ? 'bg-emerald-400 shadow-[0_0_8px_#10B981]'
                    : isUsbConnecting || isNetConnecting
                      ? 'bg-amber-400'
                      : isUsbError
                        ? 'bg-rose-500'
                        : 'bg-slate-400'
                }`}
              />
            </span>
            {isUsbLive ? (
              <Usb className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            ) : (
              <Radio
                className={`h-3.5 w-3.5 shrink-0 ${
                  isNetConnected ? 'text-emerald-400' : 'text-slate-300'
                }`}
              />
            )}
            <span>{dmxStatusLabel}</span>
          </button>

          {/* Real Audio Sync / BPM Readout */}
          <button
            type="button"
            onClick={() => onSelectTab('audio')}
            title={`${t.tempoSync} · ${t.audioPulse}`}
            className={`hidden lg:inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono-tabular text-[11px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4FF] ${
              isAudioLive
                ? 'border-amber-500/45 bg-[#12151C] text-amber-200 hover:border-amber-400'
                : 'border-white/[0.08] bg-[#12151C] text-slate-200 hover:border-white/25 hover:text-white'
            }`}
          >
            <Activity
              className={`h-3.5 w-3.5 shrink-0 ${
                isAudioLive ? 'text-amber-400' : 'text-[#00B4FF]'
              }`}
            />
            <span className="text-white">{Math.round(bpm)}</span>
            <span className="text-[10px] text-slate-300">BPM</span>
            <span aria-hidden="true" className="text-white/20">
              |
            </span>
            <span
              className={`text-[10px] uppercase ${
                isAudioLive ? 'text-amber-300' : 'text-slate-300'
              }`}
            >
              {audioShortLabel}
            </span>
          </button>

          {/* Global TAP Tempo Button */}
          {onTapBpm && (
            <button
              type="button"
              onClick={handleTapClick}
              title={
                language === 'pt-PT'
                  ? `Marcar tempo da música (TAP) · ${Math.round(bpm)} BPM`
                  : `Tap song tempo · ${Math.round(bpm)} BPM`
              }
              aria-label={
                language === 'pt-PT'
                  ? `TAP tempo ${Math.round(bpm)} BPM`
                  : `TAP tempo ${Math.round(bpm)} BPM`
              }
              className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono-tabular text-[11px] font-bold uppercase tracking-wide whitespace-nowrap transition-all active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                tapFlash
                  ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.7)]'
                  : 'border-amber-500/45 bg-amber-500/15 text-amber-200 hover:border-amber-400 hover:bg-amber-500/25 hover:text-white'
              }`}
            >
              <Hand className="h-3.5 w-3.5 shrink-0" />
              <span>TAP</span>
              <span className="lg:hidden">{Math.round(bpm)}</span>
            </button>
          )}

          {/* Quick Global Blackout Key */}
          {onToggleBlackout && (
            <button
              type="button"
              onClick={onToggleBlackout}
              aria-pressed={blackoutActive}
              title={blackoutActive ? t.blackoutActive : t.blackoutIdle}
              className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold uppercase tracking-wide whitespace-nowrap transition-all active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 sm:px-3 ${
                blackoutActive
                  ? 'border-rose-400 bg-rose-600 text-white shadow-[0_0_18px_rgba(239,68,68,0.5)]'
                  : 'border-rose-500/35 bg-[#12151C] text-rose-200 hover:border-rose-500/70 hover:bg-rose-500/15 hover:text-white'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  blackoutActive
                    ? 'bg-white shadow-[0_0_8px_#ffffff]'
                    : 'bg-rose-500/80'
                }`}
              />
              <EyeOff className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {blackoutActive ? 'BLACKOUT' : t.blackoutIdle}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            title={t.settingsButton}
            aria-label={t.settingsButton}
            className="flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#12151C] px-2.5 py-1 text-xs font-medium text-slate-100 whitespace-nowrap transition-colors hover:border-white/25 hover:bg-[#1A1F29] hover:text-white active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4FF] sm:px-3"
          >
            <Settings className="h-3.5 w-3.5 shrink-0 text-[#00B4FF]" />
            <span className="hidden sm:inline">{t.settingsButton}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSavePreset}
            className="min-h-[34px] shrink-0 rounded-lg bg-[#00B4FF] px-3 py-1 text-xs font-semibold text-slate-950 whitespace-nowrap shadow-[0_0_14px_rgba(0,180,255,0.25)] transition-colors hover:bg-[#38C5FF] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4FF] sm:px-3.5"
          >
            {t.savePresetButton}
          </button>
        </div>
      </div>

      {/* Dedicated Full-Width Navigation Row: All Tabs in One Bright Row, Zero Scrollbar */}
      <div className="border-t border-white/[0.06] bg-[#0D1119]/95">
        <nav
          className="mx-auto flex max-w-[1640px] flex-wrap items-center justify-center gap-1.5 px-3 py-1.5 sm:px-6 lg:flex-nowrap lg:justify-between lg:gap-1.5"
          aria-label={t.navAriaLabel}
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative inline-flex min-h-[34px] items-center justify-center rounded-md border px-[clamp(0.5rem,0.85vw,1rem)] py-1.5 text-[clamp(0.74rem,0.88vw,0.86rem)] font-bold tracking-[0.01em] whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] lg:min-w-fit lg:flex-1 ${
                  isActive
                    ? 'border-[#38BDF8]/80 bg-[#00B4FF]/22 text-white shadow-[0_0_18px_rgba(0,180,255,0.34)] [text-shadow:0_0_12px_rgba(122,216,255,0.85)]'
                    : 'border-white/[0.09] bg-[#141A26] text-white/95 [text-shadow:0_0_8px_rgba(255,255,255,0.22)] hover:border-[#38BDF8]/50 hover:bg-[#1A2334] hover:text-white hover:shadow-[0_0_12px_rgba(56,189,248,0.2)]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-2.5 right-2.5 h-[2.5px] rounded-full bg-[#7AD8FF] shadow-[0_0_12px_rgba(56,189,248,1)]"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
