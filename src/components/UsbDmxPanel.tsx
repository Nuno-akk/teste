import {useState} from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  PlugZap,
  Unplug,
  Usb,
  Zap,
} from 'lucide-react';
import {UsbDmxErrorCode, UsbDmxProtocol} from '../engine/usbDmxEngine';
import {UsbDmxController} from '../hooks/useUsbDmxOutput';
import {useLanguage} from '../i18n/LanguageContext';

interface UsbDmxPanelProps {
  usbDmx: UsbDmxController;
  variant?: 'full' | 'compact';
}

function getErrorText(
  code: UsbDmxErrorCode | null,
  detail: string | null,
  t: ReturnType<typeof useLanguage>['t'],
): string | null {
  if (!code) return null;
  switch (code) {
    case 'unsupported':
      return t.usbDmxErrUnsupported;
    case 'iframe_blocked':
      return t.usbDmxErrIframe;
    case 'port_busy':
      return t.usbDmxErrPortBusy;
    case 'driver_hint':
      return t.usbDmxErrDriverHint;
    case 'cancelled':
      return t.usbDmxErrCancelled;
    case 'disconnected':
      return t.usbDmxErrDisconnected;
    case 'unknown':
      return t.usbDmxErrUnknown(detail || 'Unknown error');
  }
}

export function UsbDmxPanel({usbDmx, variant = 'full'}: UsbDmxPanelProps) {
  const {t} = useLanguage();
  const [driversOpen, setDriversOpen] = useState(false);

  const isStreaming = usbDmx.status === 'streaming';
  const isConnecting = usbDmx.status === 'connecting';
  const errorMessage = getErrorText(usbDmx.errorCode, usbDmx.errorDetail, t);

  if (variant === 'compact') {
    return (
      <section className="flex h-full flex-col justify-between space-y-2.5 rounded-xl border border-white/10 bg-[#0F1522] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#0B101B]">
              <Usb
                className={`h-4 w-4 ${
                  isStreaming
                    ? 'text-emerald-400'
                    : usbDmx.status === 'error'
                      ? 'text-rose-400'
                      : 'text-sky-400'
                }`}
              />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-sm font-semibold text-white">
                  {t.usbDmxTitle}
                </h2>
                {usbDmx.deviceInfo && isStreaming && (
                  <span className="font-mono-tabular text-[11px] text-emerald-300">
                    {usbDmx.deviceInfo.label}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 font-mono-tabular truncate">
                {isStreaming
                  ? t.usbDmxStatusStreaming(usbDmx.fps, usbDmx.framesSent)
                  : isConnecting
                    ? t.usbDmxStatusConnecting
                    : t.usbDmxStatusDisconnected}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isStreaming && (
              <button
                type="button"
                onClick={usbDmx.triggerTestPulse}
                className={`flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  usbDmx.testPulseActive
                    ? 'border-amber-400 bg-amber-500 text-slate-950'
                    : 'border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                <span>{usbDmx.testPulseActive ? t.usbDmxTestingBtn : t.usbDmxTestBtn}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setDriversOpen((v) => !v)}
              className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#151D2E] px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-white whitespace-nowrap shrink-0"
            >
              <span>{t.usbDmxDriversToggle}</span>
              {driversOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {isStreaming ? (
              <button
                type="button"
                onClick={() => void usbDmx.disconnect()}
                className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 whitespace-nowrap shrink-0"
              >
                <Unplug className="h-3.5 w-3.5" />
                <span>{t.usbDmxDisconnectBtn}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isConnecting}
                onClick={() => void usbDmx.connect()}
                className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <PlugZap className="h-3.5 w-3.5" />
                <span>{isConnecting ? t.usbDmxConnectingBtn : t.usbDmxConnectBtn}</span>
              </button>
            )}
          </div>
        </div>

        {errorMessage && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        {driversOpen && <UsbDmxDriverGuide usbDmx={usbDmx} />}
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-white/10 bg-[#101624] p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-white">
            {t.usbDmxTitle}
          </h2>
          <p className="text-xs text-slate-400">{t.usbDmxSubtitle}</p>
        </div>

        {isStreaming ? (
          <button
            type="button"
            onClick={() => void usbDmx.disconnect()}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 whitespace-nowrap shrink-0"
          >
            <Unplug className="h-3.5 w-3.5" />
            <span>{t.usbDmxDisconnectBtn}</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={isConnecting}
            onClick={() => void usbDmx.connect()}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Usb className="h-3.5 w-3.5" />
            <span>{isConnecting ? t.usbDmxConnectingBtn : t.usbDmxConnectBtn}</span>
          </button>
        )}
      </div>

      {/* Live Status Readout */}
      <div className="rounded-lg border border-white/8 bg-[#0B101B] px-3 py-2.5 text-xs space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`font-mono-tabular font-medium ${
              isStreaming
                ? 'text-emerald-300'
                : isConnecting
                  ? 'text-sky-300'
                  : 'text-slate-300'
            }`}
          >
            {isStreaming
              ? t.usbDmxStatusStreaming(usbDmx.fps, usbDmx.framesSent)
              : isConnecting
                ? t.usbDmxStatusConnecting
                : t.usbDmxStatusDisconnected}
          </span>
          {usbDmx.deviceInfo && (
            <span className="font-mono-tabular text-[11px] text-slate-400">
              {usbDmx.deviceInfo.label} · {usbDmx.deviceInfo.chipsetHint}
            </span>
          )}
        </div>
      </div>

      {/* Protocol & DMX Frame Size Controls */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label htmlFor="usb-dmx-protocol" className="mb-1 block text-xs text-slate-300">
            {t.usbDmxProtocolLabel}
          </label>
          <select
            id="usb-dmx-protocol"
            value={usbDmx.protocol}
            onChange={(e) => usbDmx.setProtocol(e.target.value as UsbDmxProtocol)}
            className="h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
          >
            <option value="open_dmx_break">{t.usbDmxProtoOpenBreak}</option>
            <option value="open_dmx_baud">{t.usbDmxProtoOpenBaud}</option>
            <option value="enttec_pro">{t.usbDmxProtoEnttecPro}</option>
          </select>
        </div>

        <div>
          <label htmlFor="usb-dmx-channels" className="mb-1 block text-xs text-slate-300">
            {t.usbDmxFootprintLabel}
          </label>
          <select
            id="usb-dmx-channels"
            value={usbDmx.channelCount}
            onChange={(e) => usbDmx.setChannelCount(Number(e.target.value))}
            className="font-mono-tabular h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-sky-300 focus:border-sky-500 focus:outline-none"
          >
            <option value={512}>512 ch</option>
            <option value={256}>256 ch</option>
            <option value={128}>128 ch</option>
            <option value={64}>64 ch</option>
          </select>
        </div>
      </div>

      {usbDmx.autoFallbackToBaud && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
          {t.usbDmxFallbackBaudNotice}
        </div>
      )}

      {errorMessage && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => setDriversOpen((v) => !v)}
          className="flex min-h-[34px] items-center gap-1.5 text-xs font-medium text-sky-400 hover:text-sky-300"
        >
          <span>{t.usbDmxDriversToggle}</span>
          {driversOpen ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>

        {isStreaming && (
          <button
            type="button"
            onClick={usbDmx.triggerTestPulse}
            className={`flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              usbDmx.testPulseActive
                ? 'border-amber-400 bg-amber-500 text-slate-950'
                : 'border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            <span>{usbDmx.testPulseActive ? t.usbDmxTestingBtn : t.usbDmxTestBtn}</span>
          </button>
        )}
      </div>

      {driversOpen && <UsbDmxDriverGuide usbDmx={usbDmx} />}
    </section>
  );
}

function UsbDmxDriverGuide({usbDmx}: {usbDmx: UsbDmxController}) {
  const {t} = useLanguage();

  return (
    <div className="rounded-lg border border-white/10 bg-[#0B101B] p-3 text-xs leading-relaxed text-slate-300 space-y-2">
      <div className="font-semibold text-white">{t.usbDmxDriverTitle}</div>
      <p className="text-[11px] text-slate-300">{t.usbDmxDriverStep1}</p>
      <p className="text-[11px] text-slate-300">{t.usbDmxDriverStep2}</p>
      <p className="text-[11px] text-slate-300">{t.usbDmxDriverStep3}</p>
      <p className="text-[11px] text-slate-300">{t.usbDmxDriverStep4}</p>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-2">
        <a
          href="https://ftdichip.com/drivers/vcp-drivers/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-sky-500/40 bg-sky-500/15 px-3 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>{t.usbDmxFtdiLinkLabel}</span>
        </a>

        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          <span>{t.usbDmxProtocolLabel}:</span>
          <select
            value={usbDmx.protocol}
            onChange={(e) => usbDmx.setProtocol(e.target.value as UsbDmxProtocol)}
            aria-label={t.usbDmxProtocolLabel}
            className="h-7 rounded border border-white/10 bg-[#151D2E] px-2 text-[11px] text-white focus:border-sky-500 focus:outline-none"
          >
            <option value="open_dmx_break">{t.usbDmxProtoOpenBreak}</option>
            <option value="open_dmx_baud">{t.usbDmxProtoOpenBaud}</option>
            <option value="enttec_pro">{t.usbDmxProtoEnttecPro}</option>
          </select>
        </div>
      </div>
    </div>
  );
}
