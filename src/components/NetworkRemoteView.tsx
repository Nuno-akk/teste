import {useCallback, useEffect, useRef, useState} from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Laptop,
  Radio,
  RefreshCw,
  Send,
  Tablet,
  Wifi,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  ConnectedDevice,
  normalizeHostServerUrl,
  SyncStatus,
} from '../hooks/useRealtimeSync';
import {useOnlineStatus} from '../hooks/usePWAInstall';
import {UsbDmxController} from '../hooks/useUsbDmxOutput';
import {PWAInstallButton} from './PWAInstallButton';
import {UsbDmxPanel} from './UsbDmxPanel';
import {useLanguage} from '../i18n/LanguageContext';
import {AppLanguage, LANGUAGE_LABELS} from '../i18n/translations';

interface NetworkInfoResponse {
  hostname: string;
  platform: string;
  port: number;
  lanIps: Array<{name: string; address: string}>;
  selectedIp?: string | null;
  appUrl?: string;
  tabletUrl: string;
  qrTargetKind?: 'lan' | 'cloud' | 'blocked-dev-proxy' | 'no-network';
  devProxyBlocked?: boolean;
  sharedCandidateUrl?: string;
  qrSvg: string;
  qrDataUrl?: string;
}

function isUnreachableMobileUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (/^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(trimmed)) {
    return true;
  }
  return false;
}

interface ArtNetConfigResponse {
  enabled: boolean;
  targetIp: string;
  universe: number;
  roomId: string;
  packetsSent: number;
  lastError: string | null;
}

interface NetworkRemoteViewProps {
  roomId: string;
  onChangeRoomId: (next: string) => void;
  deviceName: string;
  onChangeDeviceName: (next: string) => void;
  deviceRole: 'windows' | 'android' | 'web';
  onChangeDeviceRole: (role: 'windows' | 'android' | 'web') => void;
  syncStatus: SyncStatus;
  devices: ConnectedDevice[];
  selfId: string | null;
  apiBaseUrl: string;
  hostServerUrl: string;
  onChangeHostServerUrl: (next: string) => void;
  mixedContentBlocked: boolean;
  onForceSyncRoom: () => void;
  tabletMode: boolean;
  onToggleTabletMode: () => void;
  usbDmx: UsbDmxController;
}

export function NetworkRemoteView({
  roomId,
  onChangeRoomId,
  deviceName,
  onChangeDeviceName,
  deviceRole,
  onChangeDeviceRole,
  syncStatus,
  devices,
  selfId,
  apiBaseUrl,
  hostServerUrl,
  onChangeHostServerUrl,
  mixedContentBlocked,
  onForceSyncRoom,
  tabletMode,
  onToggleTabletMode,
  usbDmx,
}: NetworkRemoteViewProps) {
  const {t, language, setLanguage} = useLanguage();
  useOnlineStatus();
  const [netInfo, setNetInfo] = useState<NetworkInfoResponse | null>(null);
  const [clientQrDataUrl, setClientQrDataUrl] = useState<string>('');
  const [selectedLanIp, setSelectedLanIp] = useState<string>('');
  const [artNet, setArtNet] = useState<ArtNetConfigResponse | null>(null);
  const [targetIpInput, setTargetIpInput] = useState('255.255.255.255');
  const [universeInput, setUniverseInput] = useState(0);
  const [roomInput, setRoomInput] = useState(roomId);
  const [hostIpInput, setHostIpInput] = useState(hostServerUrl);
  const [copied, setCopied] = useState(false);
  const [pushedFeedback, setPushedFeedback] = useState(false);

  const [win32Standalone, setWin32Standalone] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as {__lightvianaWin32Standalone?: boolean})
        .__lightvianaWin32Standalone,
    ),
  );

  useEffect(() => {
    const onDetected = () => setWin32Standalone(true);
    window.addEventListener('lightviana:standalone-detected', onDetected);
    return () =>
      window.removeEventListener('lightviana:standalone-detected', onDetected);
  }, []);

  useEffect(() => {
    setRoomInput(roomId);
  }, [roomId]);

  useEffect(() => {
    setHostIpInput(hostServerUrl);
  }, [hostServerUrl]);

  const selectedLanIpRef = useRef(selectedLanIp);
  selectedLanIpRef.current = selectedLanIp;
  const mountedRef = useRef(true);
  const copyTimerRef = useRef<number | null>(null);
  const pushTimerRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (pushTimerRef.current !== null) window.clearTimeout(pushTimerRef.current);
    };
  }, []);

  const isFileProtocol =
    (typeof window !== 'undefined' && window.location.protocol === 'file:') ||
    win32Standalone;

  const canReachHostApi = Boolean(apiBaseUrl) || !isFileProtocol;

  const fetchNetworkInfo = useCallback(
    async (preferredIp?: string) => {
      const baseToProbe =
        apiBaseUrl || (isFileProtocol ? 'http://127.0.0.1:3000' : '');
      if (mixedContentBlocked && apiBaseUrl) return;
      if (
        typeof window !== 'undefined' &&
        window.location.protocol === 'https:' &&
        baseToProbe.startsWith('http://')
      ) {
        return;
      }
      try {
        const ipToUse = preferredIp ?? selectedLanIpRef.current;
        const ipParam = ipToUse ? `&ip=${encodeURIComponent(ipToUse)}` : '';
        const res = await fetch(
          `${baseToProbe}/api/network-info?room=${encodeURIComponent(roomId)}${ipParam}`,
        );
        if (res.ok && mountedRef.current) {
          const data = (await res.json()) as NetworkInfoResponse;
          if (!mountedRef.current) return;
          setNetInfo(data);
          if (data.selectedIp && !selectedLanIpRef.current) {
            selectedLanIpRef.current = data.selectedIp;
            setSelectedLanIp(data.selectedIp);
          }
        }
      } catch {
        // Ignore transient network errors or unavailable local host
      }
    },
    [apiBaseUrl, isFileProtocol, mixedContentBlocked, roomId],
  );

  const fetchArtNet = useCallback(async () => {
    if (!canReachHostApi || mixedContentBlocked) return;
    try {
      const res = await fetch(`${apiBaseUrl}/api/artnet/config`);
      if (res.ok && mountedRef.current) {
        const data = (await res.json()) as ArtNetConfigResponse;
        if (!mountedRef.current) return;
        setArtNet(data);
        setTargetIpInput(data.targetIp);
        setUniverseInput(data.universe);
      }
    } catch {
      // Ignore
    }
  }, [apiBaseUrl, canReachHostApi, mixedContentBlocked]);

  useEffect(() => {
    void fetchNetworkInfo();
    if (canReachHostApi && !mixedContentBlocked) {
      void fetchArtNet();
    }
  }, [canReachHostApi, mixedContentBlocked, fetchNetworkInfo, fetchArtNet]);

  // Poll Art-Net packet counter when Art-Net is enabled
  useEffect(() => {
    if (!canReachHostApi || mixedContentBlocked || !artNet?.enabled) return;
    const id = window.setInterval(() => {
      void fetchArtNet();
    }, 1000);
    return () => window.clearInterval(id);
  }, [canReachHostApi, mixedContentBlocked, artNet?.enabled, fetchArtNet]);

  const updateArtNet = async (patch: Partial<ArtNetConfigResponse>) => {
    if (!canReachHostApi || mixedContentBlocked) return;
    try {
      const res = await fetch(`${apiBaseUrl}/api/artnet/config`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({...patch, roomId}),
      });
      if (res.ok && mountedRef.current) {
        const data = (await res.json()) as ArtNetConfigResponse;
        if (mountedRef.current) setArtNet(data);
      }
    } catch {
      // Ignore
    }
  };

  const normalizedEnteredHost = normalizeHostServerUrl(hostIpInput || hostServerUrl);
  const directTabletHttpHref =
    normalizedEnteredHost && !isUnreachableMobileUrl(normalizedEnteredHost)
      ? `${normalizedEnteredHost}/?room=${encodeURIComponent(roomId)}&mode=tablet`
      : '';

  const rawEnvOrInjectedAppUrl =
    (typeof window !== 'undefined' &&
      (window as unknown as {__LIGHTVIANA_APP_URL__?: string})
        .__LIGHTVIANA_APP_URL__) ||
    (typeof import.meta !== 'undefined' ? import.meta.env?.VITE_APP_URL : undefined) ||
    '';
  const envOrInjectedAppUrl = isUnreachableMobileUrl(rawEnvOrInjectedAppUrl)
    ? ''
    : rawEnvOrInjectedAppUrl;

  const browserOriginUrl =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'http:' || window.location.protocol === 'https:') &&
    !isFileProtocol &&
    !isUnreachableMobileUrl(window.location.origin)
      ? window.location.origin
      : '';

  const netInfoAppUrl =
    netInfo?.appUrl && !isUnreachableMobileUrl(netInfo.appUrl)
      ? netInfo.appUrl
      : '';

  const resolvedAppBaseUrl = (
    netInfoAppUrl ||
    envOrInjectedAppUrl ||
    browserOriginUrl
  ).replace(/\/+$/, '');

  const appUrlTabletHref = resolvedAppBaseUrl
    ? `${resolvedAppBaseUrl}/?room=${encodeURIComponent(roomId)}&mode=tablet`
    : '';

  const serverTabletUrl =
    netInfo?.tabletUrl && !isUnreachableMobileUrl(netInfo.tabletUrl)
      ? netInfo.tabletUrl
      : '';

  const resolvedTabletUrl = hostServerUrl
    ? directTabletHttpHref
    : serverTabletUrl || directTabletHttpHref || appUrlTabletHref;

  const qrModeLabel = hostServerUrl || (!serverTabletUrl && directTabletHttpHref)
    ? t.netQrModeManual
    : netInfo?.qrTargetKind === 'lan' || Boolean(netInfo?.selectedIp)
      ? t.netQrModeLan
      : resolvedTabletUrl
        ? t.netQrModeCloud
        : '';

  const isDevProxyWarning =
    !hostServerUrl &&
    !netInfo?.selectedIp &&
    (Boolean(netInfo?.devProxyBlocked) ||
      (typeof window !== 'undefined' && /^ais-dev-/i.test(window.location.hostname)));

  useEffect(() => {
    if (!resolvedTabletUrl) {
      setClientQrDataUrl('');
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(resolvedTabletUrl, {
      margin: 2,
      width: 220,
      color: {dark: '#090C12', light: '#FFFFFF'},
    })
      .then((dataUrl) => {
        if (!cancelled) setClientQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setClientQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedTabletUrl]);

  const handleCopyUrl = async () => {
    if (!resolvedTabletUrl) return;
    try {
      await navigator.clipboard.writeText(resolvedTabletUrl);
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleConnectHost = () => {
    const normalized = normalizeHostServerUrl(hostIpInput);
    onChangeHostServerUrl(normalized);
  };

  const qrImageSrc = !resolvedTabletUrl
    ? ''
    : clientQrDataUrl ||
      (!hostServerUrl ? netInfo?.qrDataUrl : '') ||
      (!hostServerUrl && netInfo?.qrSvg
        ? `data:image/svg+xml;utf8,${encodeURIComponent(netInfo.qrSvg)}`
        : '');

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: Wi-Fi Pairing & QR Code for Android Tablet */}
      <section className="rounded-xl border border-white/10 bg-[#101624] p-4 lg:col-span-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-3">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              {t.wifiPairingTitle}
            </h2>
            <p className="text-xs text-slate-400">{t.wifiPairingSubtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`font-medium ${
                syncStatus === 'connected'
                  ? 'text-emerald-400'
                  : syncStatus === 'connecting'
                    ? 'text-sky-400'
                    : syncStatus === 'standalone'
                      ? 'text-slate-300'
                      : 'text-amber-400'
              }`}
            >
              {syncStatus === 'connected'
                ? t.syncConnected
                : syncStatus === 'connecting'
                  ? t.syncConnecting
                  : syncStatus === 'standalone'
                    ? t.syncStandalone
                    : t.syncReconnecting}
            </span>
            {syncStatus === 'connected' && (
              <button
                type="button"
                onClick={() => {
                  onForceSyncRoom();
                  setPushedFeedback(true);
                  if (pushTimerRef.current !== null) window.clearTimeout(pushTimerRef.current);
                  pushTimerRef.current = window.setTimeout(() => {
                    pushTimerRef.current = null;
                    setPushedFeedback(false);
                  }, 1800);
                }}
                className="flex min-h-[32px] items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-sky-500/25"
              >
                <Send className="h-3 w-3 shrink-0" />
                <span>
                  {pushedFeedback ? t.netPushedShowFeedback : t.netPushShowBtn}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void fetchNetworkInfo()}
              aria-label={t.refreshWifiAria}
              className="rounded-lg border border-white/10 bg-[#151D2E] p-2 text-slate-300 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {syncStatus === 'connected' && (
          <div className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs leading-relaxed text-emerald-100">
            {t.netRemoteFullControlActive}
          </div>
        )}

        {isFileProtocol && !apiBaseUrl && (
          <div className="mb-4 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-sky-100">
            {t.standaloneNetworkNotice}
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
          {/* QR Code Box */}
          <div className="flex flex-col items-center justify-center rounded-xl border border-white/8 bg-[#090C12] p-4 md:col-span-5">
            {qrModeLabel && (
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                {qrModeLabel}
              </div>
            )}
            {qrImageSrc ? (
              <div className="overflow-hidden rounded-xl bg-white p-2 shadow-lg">
                <img
                  src={qrImageSrc}
                  alt={t.scanQrHint}
                  className="block h-[204px] w-[204px]"
                />
              </div>
            ) : isFileProtocol && !apiBaseUrl && !netInfo?.tabletUrl ? (
              <div className="flex max-w-[240px] flex-col items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 p-4 text-center">
                <span className="mb-1.5 text-xs font-semibold text-sky-200">
                  {t.syncStandalone}
                </span>
                <p className="text-[11px] leading-relaxed text-sky-100/85">
                  {t.netWindowsHostOfflineHint}
                </p>
              </div>
            ) : (
              <div className="flex h-44 w-44 items-center justify-center text-center text-xs text-slate-500">
                {t.generatingQr}
              </div>
            )}
            {qrImageSrc && (
              <p className="mt-2.5 text-center text-xs text-slate-300">
                {t.scanQrHint}
              </p>
            )}
            {isDevProxyWarning && (
              <div className="mt-2.5 max-w-[240px] rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-center text-[11px] leading-relaxed text-amber-100/90">
                <div className="font-semibold text-amber-200">{t.netQrBlockedDevTitle}</div>
                <div className="mt-0.5">{t.netQrBlockedDevHint}</div>
              </div>
            )}
            <div className="mt-3 flex justify-center">
              <PWAInstallButton />
            </div>
          </div>

          {/* Wi-Fi URL, Host Connect IP, Room & Connected Devices */}
          <div className="flex flex-col justify-between gap-4 md:col-span-7">
            <div className="space-y-3">
              <div>
                <div className="mb-1 text-xs font-medium text-slate-300">
                  {t.tabletUrlLabel}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={
                      resolvedTabletUrl ||
                      (isFileProtocol && !apiBaseUrl
                        ? t.syncStandalone
                        : t.detectingIp)
                    }
                    aria-label={t.tabletUrlLabel}
                    className="font-mono-tabular h-10 flex-1 rounded-lg border border-white/10 bg-[#0B101B] px-3 text-xs text-sky-300 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!resolvedTabletUrl}
                    onClick={() => void handleCopyUrl()}
                    className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-[#151D2E] px-3 text-xs font-medium text-white hover:border-sky-500/40 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>{t.copiedBtn}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-slate-300" />
                        <span>{t.copyBtn}</span>
                      </>
                    )}
                  </button>
                  {resolvedTabletUrl && (
                    <a
                      href={resolvedTabletUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-[40px] shrink-0 items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/15 px-3 text-xs font-medium text-sky-200 hover:bg-sky-500/25 whitespace-nowrap"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>{t.netOpenTestLinkBtn}</span>
                    </a>
                  )}
                </div>

                {netInfo && Array.isArray(netInfo.lanIps) && netInfo.lanIps.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    <div className="text-[11px] text-slate-400">
                      {netInfo.lanIps.length > 1
                        ? t.netSelectLanIpHint
                        : t.detectedLanIps}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {netInfo.lanIps.map((entry) => {
                        const isPicked =
                          (netInfo.selectedIp || selectedLanIp) === entry.address;
                        return (
                          <button
                            key={entry.address}
                            type="button"
                            onClick={() => {
                              setSelectedLanIp(entry.address);
                              void fetchNetworkInfo(entry.address);
                            }}
                            className={`font-mono-tabular rounded border px-2 py-1 text-[11px] transition-colors ${
                              isPicked
                                ? 'border-sky-500 bg-sky-500/20 text-sky-200'
                                : 'border-white/10 bg-[#0B101B] text-slate-300 hover:border-white/30 hover:text-white'
                            }`}
                          >
                            {entry.address} ({entry.name})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Manual Windows Host IP Pairing Box (for offline Android HTML / APK / browser) */}
              <div className="rounded-lg border border-white/8 bg-[#0B101B] p-3">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">
                    {t.netHostConnectTitle}
                  </span>
                  {hostServerUrl && (
                    <span className="font-mono-tabular text-[11px] text-sky-300">
                      {hostServerUrl}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={hostIpInput}
                    onChange={(e) => setHostIpInput(e.target.value)}
                    placeholder={t.netHostIpPlaceholder}
                    aria-label={t.netHostIpLabel}
                    className="font-mono-tabular h-9 min-w-[180px] flex-1 rounded-lg border border-white/10 bg-[#101624] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleConnectHost}
                    className="min-h-[36px] shrink-0 rounded-lg bg-sky-500 px-3 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                  >
                    {t.netConnectHostBtn}
                  </button>
                  {hostServerUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setHostIpInput('');
                        onChangeHostServerUrl('');
                      }}
                      className="min-h-[36px] shrink-0 rounded-lg border border-white/15 bg-[#151D2E] px-3 text-xs font-medium text-slate-200 hover:text-white"
                    >
                      {t.netClearHostBtn}
                    </button>
                  )}
                </div>
                {mixedContentBlocked && directTabletHttpHref && (
                  <div className="mt-2.5 rounded border border-amber-500/35 bg-amber-500/10 p-2.5 text-xs text-amber-100">
                    <p className="leading-relaxed">{t.netMixedContentHint}</p>
                    <a
                      href={directTabletHttpHref}
                      className="mt-2 inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-amber-400 px-3 text-xs font-semibold text-slate-950 hover:bg-amber-300"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>{t.netOpenHttpConsoleBtn}</span>
                    </a>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="sync-room-id"
                    className="mb-1 block text-xs text-slate-300"
                  >
                    {t.roomCodeLabel}
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      id="sync-room-id"
                      type="text"
                      value={roomInput}
                      onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                      className="font-mono-tabular h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => onChangeRoomId(roomInput.trim() || 'MAIN-SHOW')}
                      className="shrink-0 rounded-lg bg-sky-500 px-3 text-xs font-semibold text-slate-950 hover:bg-sky-400 whitespace-nowrap"
                    >
                      {t.joinBtn}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="device-name-input"
                    className="mb-1 block text-xs text-slate-300"
                  >
                    {t.deviceNameLabel}
                  </label>
                  <input
                    id="device-name-input"
                    type="text"
                    value={deviceName}
                    onChange={(e) => onChangeDeviceName(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1 rounded-lg bg-[#0B101B] p-1">
                  {(['windows', 'android', 'web'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => onChangeDeviceRole(r)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        deviceRole === r
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {r === 'windows'
                        ? t.roleWindows
                        : r === 'android'
                          ? t.roleAndroid
                          : t.roleWeb}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onToggleTabletMode}
                  className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    tabletMode
                      ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                      : 'border-white/10 bg-[#151D2E] text-slate-300 hover:text-white'
                  }`}
                >
                  {tabletMode ? t.tabletModeOn : t.tabletModeOff}
                </button>
              </div>
            </div>

            {/* Connected Devices Presence List */}
            <div className="rounded-lg border border-white/8 bg-[#0B101B] p-3">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-white">
                  {t.connectedDevicesIn(roomId)}
                </span>
                <span className="font-mono-tabular text-slate-400">
                  {t.onlineCount(devices.length)}
                </span>
              </div>
              {devices.length === 0 ? (
                <p className="text-xs text-slate-500">{t.waitingDevices}</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {devices.map((d) => (
                    <li
                      key={d.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded bg-[#151D2E] px-2.5 py-1.5"
                    >
                      <div className="flex items-center gap-2 text-slate-200">
                        {d.role === 'android' ? (
                          <Tablet className="h-3.5 w-3.5 text-amber-400" />
                        ) : d.role === 'windows' ? (
                          <Laptop className="h-3.5 w-3.5 text-sky-400" />
                        ) : (
                          <Wifi className="h-3.5 w-3.5 text-slate-400" />
                        )}
                        <span className="font-medium">{d.name}</span>
                        {d.id === selfId && (
                          <span className="text-[11px] text-sky-400">
                            {t.thisDeviceTag}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {d.hostHardware?.usbDmxConnected && (
                          <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                            {t.netHostUsbDmxBadge}
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400">
                          {d.role === 'windows'
                            ? t.roleWindows
                            : d.role === 'android'
                              ? t.roleAndroid
                              : t.roleWeb}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Right: Application Language + Windows Host Art-Net DMX + USB-DMX */}
      <div className="space-y-4 lg:col-span-5">
        {/* Application Settings (Language Selector) */}
        <section className="space-y-3 rounded-xl border border-white/10 bg-[#101624] p-4">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-sky-400" />
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                {t.netSettingsCardTitle}
              </h2>
              <p className="text-xs text-slate-400">
                {t.netSettingsCardSubtitle}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(['en', 'pt-PT'] as AppLanguage[]).map((langCode) => {
              const selected = language === langCode;
              const labelInfo = LANGUAGE_LABELS[langCode];
              return (
                <button
                  key={langCode}
                  type="button"
                  onClick={() => setLanguage(langCode)}
                  className={`flex min-h-[46px] items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors ${
                    selected
                      ? 'border-sky-500 bg-sky-500/15 text-white'
                      : 'border-white/10 bg-[#0B101B] text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white">
                      {labelInfo.native}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {labelInfo.subtitle}
                    </div>
                  </div>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0 text-sky-400" />}
                </button>
              );
            })}
          </div>
        </section>

        {/* Art-Net UDP DMX Output */}
        <section className="rounded-xl border border-white/10 bg-[#101624] p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                {t.artNetTitle}
              </h2>
              <p className="text-xs text-slate-400">{t.artNetSubtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => void updateArtNet({enabled: !artNet?.enabled})}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                artNet?.enabled
                  ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
                  : 'border-white/10 bg-[#151D2E] text-slate-300 hover:text-white'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              <span>
                {artNet?.enabled ? t.artNetTransmitting : t.artNetDisabled}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2">
              <label
                htmlFor="artnet-ip"
                className="mb-1 block text-xs text-slate-300"
              >
                {t.artNetIpLabel}
              </label>
              <input
                id="artnet-ip"
                type="text"
                value={targetIpInput}
                onChange={(e) => setTargetIpInput(e.target.value)}
                className="font-mono-tabular h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="artnet-uni"
                className="mb-1 block text-xs text-slate-300"
              >
                {t.artNetUniLabel}
              </label>
              <input
                id="artnet-uni"
                type="number"
                min={0}
                max={15}
                value={universeInput}
                onChange={(e) => setUniverseInput(Number(e.target.value) || 0)}
                className="font-mono-tabular h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-sky-300 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="font-mono-tabular text-xs text-slate-400">
              {t.artNetPacketsSent(artNet?.packetsSent ?? 0)}
            </span>
            <button
              type="button"
              onClick={() =>
                void updateArtNet({
                  targetIp: targetIpInput,
                  universe: universeInput,
                })
              }
              className="rounded-lg border border-white/15 bg-[#151D2E] px-3 py-1.5 text-xs font-medium text-white hover:border-sky-500/50"
            >
              {t.artNetApplyBtn}
            </button>
          </div>

          {artNet?.lastError && (
            <p className="mt-2.5 rounded border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-200">
              {artNet.lastError}
            </p>
          )}
        </section>

        {/* Direct USB-DMX Cable Output (DOREMiDi / FTDI / Enttec) */}
        <UsbDmxPanel usbDmx={usbDmx} variant="full" />
      </div>
    </div>
  );
}
