import {useEffect, useState} from 'react';
import {
  Activity,
  Music2,
  Play,
  Power,
  Radio,
  Square,
  Sun,
} from 'lucide-react';
import {
  detectKorgPaDevice,
  type KorgPa4xConfig,
  type KorgPa4xTelemetry,
} from '../engine/korgPa4xEngine';
import {useLanguage} from '../i18n/LanguageContext';
import {MidiDeviceInfo} from '../types/dmx';
import {getConsoleSliderStyle, getFaderLevelColor} from '../utils/faderColor';

interface KorgPa4xPanelProps {
  config: KorgPa4xConfig;
  onUpdateConfig: (partial: Partial<KorgPa4xConfig>) => void;
  telemetryRef: React.MutableRefObject<KorgPa4xTelemetry>;
  inputDevices: MidiDeviceInfo[];
  onScanDevices: () => void;
  onStartDemo: () => void;
  onTriggerWhiteEnd: () => void;
}

export function KorgPa4xPanel({
  config,
  onUpdateConfig,
  telemetryRef,
  inputDevices,
  onScanDevices,
  onStartDemo,
  onTriggerWhiteEnd,
}: KorgPa4xPanelProps) {
  const {t} = useLanguage();
  const [tel, setTel] = useState<KorgPa4xTelemetry>(() => ({...telemetryRef.current}));

  // Smooth ~15fps telemetry polling so Kick/Snare/Crash LEDs feel instantaneous without React thrashing
  useEffect(() => {
    const id = window.setInterval(() => {
      setTel({...telemetryRef.current});
    }, 65);
    return () => window.clearInterval(id);
  }, [telemetryRef]);

  const connectedInputs = inputDevices.filter((d) => d.state === 'connected');
  const detectedKorg = connectedInputs.find((d) => detectKorgPaDevice(d.name).isKorg);

  const statusBadge = (() => {
    if (!config.enabled) {
      return {
        label: t.korgStatusOff,
        cls: 'border-white/10 bg-[#1A1F29] text-slate-400',
        dot: 'bg-slate-500',
      };
    }
    if (tel.status === 'playing') {
      return {
        label: tel.simulating ? t.korgStatusDemo : t.korgStatusPlaying,
        cls: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300',
        dot: 'bg-emerald-400 shadow-[0_0_8px_#10B981]',
      };
    }
    if (tel.status === 'ended_white') {
      return {
        label: t.korgStatusEndedWhite,
        cls: 'border-white/60 bg-white/15 text-white',
        dot: 'bg-white shadow-[0_0_10px_#FFFFFF]',
      };
    }
    return {
      label: detectedKorg
        ? t.korgStatusDetected(detectKorgPaDevice(detectedKorg.name).familyLabel)
        : t.korgStatusWaiting,
      cls: 'border-[#00B4FF]/45 bg-[#00B4FF]/12 text-[#7AD8FF]',
      dot: 'bg-[#00B4FF] shadow-[0_0_6px_#00B4FF]',
    };
  })();

  const sensPct = Math.round(config.sensitivity * 100);

  return (
    <section className="rounded-xl border border-white/[0.08] bg-[#12151C] p-4 shadow-[0_8px_24px_rgba(0,0,0,0.4)] lg:col-span-12">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/12 text-amber-300">
            <Music2 className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-semibold text-white">
                {t.korgTitle}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono-tabular text-[11px] font-semibold whitespace-nowrap ${statusBadge.cls}`}
              >
                <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${statusBadge.dot}`} />
                {statusBadge.label}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">{t.korgSubtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onUpdateConfig({enabled: !config.enabled})}
            aria-pressed={config.enabled}
            className={`flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              config.enabled
                ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200 shadow-[0_0_14px_rgba(16,185,129,0.25)]'
                : 'border-white/[0.12] bg-[#1A1F29] text-slate-200 hover:border-amber-400/50 hover:text-white'
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            <span>{config.enabled ? t.korgEnabledBtn : t.korgEnableBtn}</span>
          </button>

          <button
            type="button"
            onClick={onScanDevices}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#1A1F29] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#00B4FF]/50 hover:text-white whitespace-nowrap shrink-0"
          >
            <Radio className="h-3.5 w-3.5 text-amber-400" />
            <span>{t.scanMidiBtn}</span>
          </button>

          <button
            type="button"
            onClick={onStartDemo}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#00B4FF]/45 bg-[#00B4FF]/15 px-3 py-1.5 text-xs font-semibold text-[#7AD8FF] hover:bg-[#00B4FF]/25 whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{t.korgTestPlayBtn}</span>
          </button>

          <button
            type="button"
            onClick={onTriggerWhiteEnd}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/40 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap shrink-0"
          >
            <Square className="h-3.5 w-3.5" />
            <span>{t.korgTestWhiteBtn}</span>
          </button>
        </div>
      </div>

      {/* Live Telemetry & Drum Hit Strip */}
      <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-white/[0.08] bg-[#0A0B0E] px-3.5 py-2.5 lg:col-span-6">
          <div className="min-w-[180px] flex-1">
            <label
              htmlFor="korg-input-select"
              className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400"
            >
              {t.korgInputLabel}
            </label>
            <select
              id="korg-input-select"
              value={config.inputDeviceId}
              onChange={(e) => onUpdateConfig({inputDeviceId: e.target.value})}
              className="mt-0.5 w-full rounded border border-white/10 bg-[#12151C] px-2 py-1 text-xs font-medium text-white focus:border-[#00B4FF] focus:outline-none"
            >
              <option value="auto">
                {t.korgInputAuto}
                {detectedKorg ? ` (${detectedKorg.name})` : ''}
              </option>
              <option value="all">{t.korgInputAll}</option>
              {inputDevices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} {d.state === 'disconnected' ? t.midiDisconnectedTag : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="flex shrink-0 items-center gap-2 font-mono-tabular text-[11px]">
            <div className="rounded border border-white/10 bg-[#12151C] px-2.5 py-1 text-center">
              <div className="text-[10px] font-semibold text-slate-400">CLOCK</div>
              <div className="text-xs font-bold text-[#7AD8FF] whitespace-nowrap">
                {tel.detectedBpm ? `${tel.detectedBpm} BPM` : '—'}
              </div>
            </div>
            <div className="rounded border border-white/10 bg-[#12151C] px-2.5 py-1 text-center">
              <div className="text-[10px] font-semibold text-slate-400">{t.korgNotesLabel}</div>
              <div className="text-xs font-bold text-white whitespace-nowrap">
                {tel.activeNotesCount}
              </div>
            </div>
          </div>
        </div>

        {/* Drum & Melodic Activity Indicators */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#0A0B0E] px-3.5 py-2.5 lg:col-span-6">
          {(
            [
              {label: 'KICK', val: tel.kickPulse, color: '#f59e0b'},
              {label: 'SNARE', val: tel.snarePulse, color: '#00b4ff'},
              {label: 'CRASH', val: tel.crashPulse, color: '#f8fafc'},
              {label: 'ENERGY', val: tel.energy, color: '#10b981'},
            ] as const
          ).map((meter) => (
            <div key={meter.label} className="flex min-w-[78px] flex-1 flex-col gap-1">
              <div className="flex items-center justify-between font-mono-tabular text-[11px]">
                <span className="font-semibold text-slate-300">{meter.label}</span>
                <span className="text-slate-400">{Math.round(meter.val * 100)}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full border border-white/[0.08] bg-[#12151C]">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${Math.round(meter.val * 100)}%`,
                    backgroundColor: meter.color,
                    boxShadow: meter.val > 0.25 ? `0 0 8px ${meter.color}` : 'none',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Controls: White on End + Sensitivity + Timeout + Toggles */}
      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Sliders */}
        <div className="grid grid-cols-1 gap-3 rounded-lg border border-white/[0.08] bg-[#0A0B0E] p-3 sm:grid-cols-2 lg:col-span-6">
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label htmlFor="korg-sens" className="font-medium text-slate-300">
                {t.korgSensitivityLabel}
              </label>
              <span
                className="font-mono-tabular font-semibold"
                style={{
                  color: getFaderLevelColor(sensPct, 20, 100, {accent: 'amber'}).rgb,
                }}
              >
                {sensPct}%
              </span>
            </div>
            <input
              id="korg-sens"
              type="range"
              min={20}
              max={100}
              value={sensPct}
              onChange={(e) => onUpdateConfig({sensitivity: Number(e.target.value) / 100})}
              style={getConsoleSliderStyle(sensPct, 20, 100, {accent: 'amber'})}
              className="console-slider w-full"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label htmlFor="korg-white-level" className="flex items-center gap-1.5 font-medium text-slate-200">
                <Sun className="h-3.5 w-3.5 text-white" />
                <span>{t.korgWhiteLevelLabel}</span>
              </label>
              <span className="font-mono-tabular font-semibold text-white">
                {config.whiteEndLevel}%
              </span>
            </div>
            <input
              id="korg-white-level"
              type="range"
              min={20}
              max={100}
              value={config.whiteEndLevel}
              disabled={!config.whiteOnEnd}
              onChange={(e) => onUpdateConfig({whiteEndLevel: Number(e.target.value)})}
              style={getConsoleSliderStyle(config.whiteEndLevel, 20, 100, {accent: 'white'})}
              className="console-slider w-full disabled:opacity-40"
            />
          </div>
        </div>

        {/* Toggle Pills + Idle Timeout */}
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.08] bg-[#0A0B0E] p-3 lg:col-span-6">
          {(
            [
              {
                key: 'whiteOnEnd' as const,
                label: t.korgOptWhiteOnEnd,
                active: config.whiteOnEnd,
                activeCls: 'border-white/70 bg-white/15 text-white',
              },
              {
                key: 'autoBpmFromClock' as const,
                label: t.korgOptAutoBpm,
                active: config.autoBpmFromClock,
                activeCls: 'border-[#00B4FF]/60 bg-[#00B4FF]/15 text-[#7AD8FF]',
              },
              {
                key: 'autoColorChanges' as const,
                label: t.korgOptAutoColors,
                active: config.autoColorChanges,
                activeCls: 'border-emerald-500/55 bg-emerald-500/15 text-emerald-200',
              },
              {
                key: 'drumFlashAccents' as const,
                label: t.korgOptDrumFlashes,
                active: config.drumFlashAccents,
                activeCls: 'border-amber-500/55 bg-amber-500/15 text-amber-200',
              },
              {
                key: 'calmMoveOnEnd' as const,
                label: t.korgOptStopMoveOnEnd,
                active: config.calmMoveOnEnd,
                activeCls: 'border-sky-500/50 bg-sky-500/15 text-sky-200',
              },
            ] as const
          ).map((btn) => (
            <button
              key={btn.key}
              type="button"
              aria-pressed={btn.active}
              onClick={() => onUpdateConfig({[btn.key]: !btn.active})}
              className={`min-h-[32px] rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                btn.active
                  ? btn.activeCls
                  : 'border-white/[0.08] bg-[#12151C] text-slate-400 hover:text-white'
              }`}
            >
              {btn.label}
            </button>
          ))}

          <label className="ml-auto flex items-center gap-1.5 text-[11px] text-slate-400 whitespace-nowrap">
            <span>{t.korgIdleTimeoutLabel}</span>
            <select
              value={config.idleEndTimeoutMs}
              onChange={(e) => onUpdateConfig({idleEndTimeoutMs: Number(e.target.value)})}
              className="font-mono-tabular rounded border border-white/10 bg-[#12151C] px-2 py-1 text-[11px] text-white focus:border-[#00B4FF] focus:outline-none"
            >
              <option value={1500}>1.5s</option>
              <option value={2500}>2.5s</option>
              <option value={4000}>4.0s</option>
              <option value={6000}>6.0s</option>
            </select>
          </label>
        </div>
      </div>

      {/* Quick Setup Guide */}
      <div className="mt-3 flex flex-wrap items-start gap-2 rounded-lg border border-white/[0.06] bg-[#0D1119] px-3.5 py-2.5 text-[11px] text-slate-300">
        <Activity className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
        <div className="leading-relaxed">
          <strong className="font-semibold text-white">{t.korgGuideTitle}</strong>{' '}
          {t.korgGuideBody}
        </div>
      </div>
    </section>
  );
}
