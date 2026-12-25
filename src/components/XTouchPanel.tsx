import {useState} from 'react';
import {
  Activity,
  CheckCircle2,
  Cpu,
  Radio,
  Sliders,
  Sparkles,
  Usb,
  Zap,
} from 'lucide-react';
import {
  detectXTouchDevice,
  getTargetNormalizedValue,
  XTOUCH_COLOR_HEX,
  XTOUCH_MCU_STRIPS,
} from '../engine/xtouchEngine';
import {type MidiAccessStatus} from '../hooks/useMidiMapping';
import {useLanguage} from '../i18n/LanguageContext';
import {
  MidiDeviceInfo,
  MidiOutputDeviceInfo,
  XTouchConfig,
  XTouchLiveState,
  XTouchMode,
} from '../types/dmx';

interface XTouchPanelProps {
  config: XTouchConfig;
  onUpdateConfig: (partial: Partial<XTouchConfig>) => void;
  onApplyPreset: (variant: 'mcu' | 'compact_cc' | 'mini_cc') => void;
  onTestHardware: () => boolean;
  onScanDevices: () => void;
  inputDevices: MidiDeviceInfo[];
  outputDevices: MidiOutputDeviceInfo[];
  activeOutputName: string | null;
  sysexEnabled: boolean;
  accessStatus: MidiAccessStatus;
  touchedFaders: number[];
  liveState: XTouchLiveState;
}

export function XTouchPanel({
  config,
  onUpdateConfig,
  onApplyPreset,
  onTestHardware,
  onScanDevices,
  inputDevices,
  outputDevices,
  activeOutputName,
  sysexEnabled,
  accessStatus,
  touchedFaders,
  liveState,
}: XTouchPanelProps) {
  const {t} = useLanguage();
  const [testStatus, setTestStatus] = useState<'idle' | 'sent' | 'no_output'>('idle');

  const connectedInputs = inputDevices.filter((d) => d.state === 'connected');
  const connectedOutputs = outputDevices.filter((d) => d.state === 'connected');
  const detectedXTouchInput = connectedInputs.find(
    (d) => detectXTouchDevice(d.name).isXTouch,
  );
  const detectedXTouchOutput = connectedOutputs.find(
    (d) => detectXTouchDevice(d.name).isXTouch,
  );

  const isHardwareConnected = Boolean(detectedXTouchInput || detectedXTouchOutput);
  const isMcu = config.mode === 'mcu';

  const handleTest = () => {
    const ok = onTestHardware();
    setTestStatus(ok ? 'sent' : 'no_output');
    window.setTimeout(() => setTestStatus('idle'), 2600);
  };

  const modeOptions: Array<{id: XTouchMode; label: string; desc: string}> = [
    {
      id: 'mcu',
      label: t.xtouchModeMcu,
      desc: t.xtouchModeMcuDesc,
    },
    {
      id: 'compact_cc',
      label: t.xtouchModeCompact,
      desc: t.xtouchModeCompactDesc,
    },
    {
      id: 'mini_cc',
      label: t.xtouchModeMini,
      desc: t.xtouchModeMiniDesc,
    },
    {
      id: 'off',
      label: t.xtouchModeOff,
      desc: t.xtouchModeOffDesc,
    },
  ];

  const masterInfo = getTargetNormalizedValue('master_dimmer', liveState);

  return (
    <section className="rounded-xl border border-white/[0.08] bg-[#12151C] p-4 shadow-[0_8px_24px_rgba(0,0,0,0.4)] lg:col-span-12">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#00B4FF]/35 bg-[#00B4FF]/12 text-[#7AD8FF]">
            <Sliders className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-semibold text-white">
                {t.xtouchTitle}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono-tabular text-[11px] font-semibold whitespace-nowrap ${
                  isHardwareConnected && config.mode !== 'off'
                    ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                    : config.mode !== 'off'
                      ? 'border-[#00B4FF]/40 bg-[#00B4FF]/12 text-[#7AD8FF]'
                      : 'border-white/10 bg-[#1A1F29] text-slate-400'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    isHardwareConnected && config.mode !== 'off'
                      ? 'bg-emerald-400 shadow-[0_0_8px_#10B981]'
                      : config.mode !== 'off'
                        ? 'bg-[#00B4FF]'
                        : 'bg-slate-500'
                  }`}
                />
                {isHardwareConnected
                  ? t.xtouchBadgeDetected(
                      detectXTouchDevice(
                        detectedXTouchInput?.name || detectedXTouchOutput?.name,
                      ).familyLabel,
                    )
                  : config.mode !== 'off'
                    ? t.xtouchBadgeReady
                    : t.xtouchBadgeOff}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">{t.xtouchSubtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onScanDevices}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#1A1F29] px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-[#00B4FF]/50 hover:text-white whitespace-nowrap shrink-0"
          >
            <Radio className="h-3.5 w-3.5 text-amber-400" />
            <span>{t.scanMidiBtn}</span>
          </button>

          <button
            type="button"
            onClick={handleTest}
            disabled={config.mode === 'off'}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#00B4FF]/45 bg-[#00B4FF]/15 px-3 py-1.5 text-xs font-semibold text-[#7AD8FF] transition-colors hover:bg-[#00B4FF]/25 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {testStatus === 'sent'
                ? t.xtouchTestSent
                : testStatus === 'no_output'
                  ? t.xtouchTestNoOut
                  : t.xtouchTestBtn}
            </span>
          </button>
        </div>
      </div>

      {/* Mode Selector Cards */}
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {modeOptions.map((opt) => {
          const active = config.mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                if (opt.id === 'off') {
                  onUpdateConfig({mode: 'off'});
                } else {
                  onApplyPreset(opt.id);
                }
              }}
              className={`flex flex-col items-start rounded-lg border p-3 text-left transition-all ${
                active
                  ? 'border-[#00B4FF]/70 bg-[#00B4FF]/12 shadow-[0_0_16px_rgba(0,180,255,0.16)]'
                  : 'border-white/[0.08] bg-[#1A1F29] hover:border-white/20'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">{opt.label}</span>
                {active && (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                )}
              </div>
              <span className="mt-1 text-[11px] leading-snug text-slate-400">
                {opt.desc}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bidirectional Port & Feedback Options Row */}
      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Output Port Selector & SysEx Telemetry */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#0A0B0E] px-3.5 py-2.5 lg:col-span-6">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Usb className="h-4 w-4 shrink-0 text-[#38BDF8]" />
            <div className="min-w-0 flex-1">
              <label
                htmlFor="xtouch-output-select"
                className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400"
              >
                {t.xtouchOutputLabel}
              </label>
              <select
                id="xtouch-output-select"
                value={config.outputDeviceId}
                onChange={(e) => onUpdateConfig({outputDeviceId: e.target.value})}
                className="mt-0.5 w-full min-w-0 rounded border border-white/10 bg-[#12151C] px-2 py-1 text-xs font-medium text-white focus:border-[#00B4FF] focus:outline-none"
              >
                <option value="auto">
                  {t.xtouchOutputAuto}
                  {activeOutputName ? ` (${activeOutputName})` : ''}
                </option>
                <option value="none">{t.xtouchOutputNone}</option>
                {outputDevices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} {d.state === 'disconnected' ? t.midiDisconnectedTag : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 font-mono-tabular text-[11px]">
            <span
              className={`rounded border px-2 py-1 whitespace-nowrap ${
                sysexEnabled
                  ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
                  : 'border-amber-500/40 bg-amber-500/12 text-amber-200'
              }`}
            >
              SysEx: {sysexEnabled ? 'ON' : 'OFF'}
            </span>
            {touchedFaders.length > 0 && (
              <span className="rounded border border-[#00B4FF]/45 bg-[#00B4FF]/15 px-2 py-1 text-[#7AD8FF] whitespace-nowrap">
                Touch: {touchedFaders.map((i) => (i === 8 ? 'M' : i + 1)).join(',')}
              </span>
            )}
          </div>
        </div>

        {/* Feedback Toggles */}
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.08] bg-[#0A0B0E] px-3 py-2 lg:col-span-6">
          {(
            [
              {
                key: 'autoFeedback' as const,
                label: t.xtouchOptFeedback,
                enabled: config.autoFeedback,
                disabled: config.mode === 'off',
              },
              {
                key: 'touchGuard' as const,
                label: t.xtouchOptTouchGuard,
                enabled: config.touchGuard,
                disabled: !isMcu,
              },
              {
                key: 'scribbleStrips' as const,
                label: t.xtouchOptLcd,
                enabled: config.scribbleStrips,
                disabled: !isMcu || !sysexEnabled,
              },
              {
                key: 'backlightColors' as const,
                label: t.xtouchOptColors,
                enabled: config.backlightColors,
                disabled: !isMcu || !sysexEnabled,
              },
              {
                key: 'bpmDisplay' as const,
                label: t.xtouchOptBpm,
                enabled: config.bpmDisplay,
                disabled: !isMcu,
              },
            ] as const
          ).map((toggle) => (
            <button
              key={toggle.key}
              type="button"
              disabled={toggle.disabled}
              aria-pressed={toggle.enabled}
              onClick={() => onUpdateConfig({[toggle.key]: !toggle.enabled})}
              className={`min-h-[32px] rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-40 ${
                toggle.enabled && !toggle.disabled
                  ? 'border-[#00B4FF]/55 bg-[#00B4FF]/15 text-[#7AD8FF]'
                  : 'border-white/[0.08] bg-[#12151C] text-slate-400 hover:text-white'
              }`}
            >
              {toggle.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Visual Map of the Behringer X-Touch 8-Channel + Master Surface (MCU Mode) */}
      {isMcu && (
        <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#0A0B0E] p-3">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <Cpu className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span className="font-semibold text-white">{t.xtouchMapTitle}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono-tabular text-[11px] text-slate-400">
              <span className="text-emerald-300">PLAY = Move FX</span>
              <span className="text-rose-300">STOP = Blackout</span>
              <span className="text-amber-300">REC = Freeze</span>
              <span className="text-sky-300">CYCLE = Color FX</span>
              <span className="text-slate-200">REW = Tap BPM</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
            {XTOUCH_MCU_STRIPS.map((strip) => {
              const faderInfo = getTargetNormalizedValue(strip.faderTargetId, liveState);
              const vpotInfo = getTargetNormalizedValue(strip.vpotTargetId, liveState);
              const muteActive = getTargetNormalizedValue(strip.muteTargetId, liveState).active;
              const soloActive = getTargetNormalizedValue(strip.soloTargetId, liveState).active;
              const touched = touchedFaders.includes(strip.index);
              const colorHex = liveState.flashFx.blackout
                ? XTOUCH_COLOR_HEX[1]
                : XTOUCH_COLOR_HEX[strip.color];

              return (
                <div
                  key={strip.index}
                  className={`flex flex-col rounded-lg border bg-[#12151C] p-2 transition-colors ${
                    touched
                      ? 'border-[#00B4FF] shadow-[0_0_12px_rgba(0,180,255,0.28)]'
                      : 'border-white/[0.08]'
                  }`}
                >
                  {/* Simulated LCD Scribble Strip */}
                  <div
                    className="rounded border px-1.5 py-1 text-center font-mono-tabular"
                    style={{
                      borderColor: `${colorHex}66`,
                      backgroundColor: `${colorHex}18`,
                    }}
                  >
                    <div
                      className="truncate text-[11px] font-bold tracking-wide"
                      style={{color: colorHex}}
                    >
                      {strip.shortLabel}
                    </div>
                    <div className="text-[11px] font-bold text-white whitespace-nowrap">
                      {faderInfo.readout}
                    </div>
                  </div>

                  {/* V-Pot Encoder Mini Readout */}
                  <div className="mt-1.5 flex items-center justify-between rounded bg-[#0A0B0E] px-1.5 py-1 font-mono-tabular text-[10px] text-slate-300">
                    <span className="truncate">{strip.vpotLabel}</span>
                    <span className="text-[#7AD8FF] whitespace-nowrap">{vpotInfo.pct}%</span>
                  </div>

                  {/* Motorized Fader Bar */}
                  <div className="relative mx-auto my-2 h-14 w-3 overflow-hidden rounded-full border border-white/[0.08] bg-[#06070A]">
                    <div
                      className="absolute bottom-0 left-0 right-0 transition-all duration-75"
                      style={{
                        height: `${faderInfo.pct}%`,
                        backgroundColor: colorHex,
                        boxShadow: `0 0 8px ${colorHex}99`,
                      }}
                    />
                  </div>

                  {/* SOLO / MUTE Live LED Badges */}
                  <div className="grid grid-cols-2 gap-1 font-mono-tabular text-[10px] font-bold">
                    <span
                      className={`truncate rounded py-0.5 text-center ${
                        soloActive
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-[#1A1F29] text-slate-400'
                      }`}
                    >
                      {strip.soloLabel}
                    </span>
                    <span
                      className={`truncate rounded py-0.5 text-center ${
                        muteActive
                          ? 'bg-[#00B4FF] text-slate-950'
                          : 'bg-[#1A1F29] text-slate-400'
                      }`}
                    >
                      {strip.muteLabel}
                    </span>
                  </div>
                  <div className="mt-1 text-center font-mono-tabular text-[10px] text-slate-400">
                    CH {strip.index + 1}
                  </div>
                </div>
              );
            })}

            {/* Master Fader 9 */}
            <div
              className={`flex flex-col rounded-lg border bg-[#12151C] p-2 transition-colors ${
                touchedFaders.includes(8)
                  ? 'border-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.3)]'
                  : 'border-amber-500/30'
              }`}
            >
              <div className="rounded border border-amber-400/50 bg-amber-500/15 px-1.5 py-1 text-center font-mono-tabular">
                <div className="text-[11px] font-bold tracking-wide text-amber-300">
                  MASTER
                </div>
                <div className="text-[11px] font-bold text-white whitespace-nowrap">
                  {masterInfo.readout}
                </div>
              </div>

              <div className="mt-1.5 flex items-center justify-center rounded bg-[#0A0B0E] px-1.5 py-1 font-mono-tabular text-[10px] text-amber-200 whitespace-nowrap">
                <Activity className="mr-1 h-2.5 w-2.5 shrink-0" />
                {Math.round(liveState.bpm)} BPM
              </div>

              <div className="relative mx-auto my-2 h-14 w-3 overflow-hidden rounded-full border border-white/[0.08] bg-[#06070A]">
                <div
                  className="absolute bottom-0 left-0 right-0 bg-amber-400 transition-all duration-75"
                  style={{
                    height: `${masterInfo.pct}%`,
                    boxShadow: '0 0 8px rgba(245,158,11,0.7)',
                  }}
                />
              </div>

              <div className="rounded bg-[#1A1F29] py-0.5 text-center font-mono-tabular text-[10px] font-bold text-amber-300">
                MOTOR 9
              </div>
              <div className="mt-1 text-center font-mono-tabular text-[10px] text-slate-400">
                PB CH9
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Concise Hardware Setup Guide */}
      <div className="mt-3 flex flex-wrap items-start gap-2 rounded-lg border border-white/[0.06] bg-[#0D1119] px-3.5 py-2.5 text-[11px] text-slate-300">
        <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
        <div className="leading-relaxed">
          <strong className="font-semibold text-white">{t.xtouchGuideTitle}</strong>{' '}
          {t.xtouchGuideBody}
          {accessStatus === 'unsupported' && (
            <span className="ml-2 font-semibold text-rose-300">
              {t.midiStatusUnsupported}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
