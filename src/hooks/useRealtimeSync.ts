import {useCallback, useEffect, useRef, useState} from 'react';
import {
  BeamFxState,
  ChaseSequence,
  ColorFxState,
  Fixture,
  FixtureOperatingMode,
  FixtureType,
  FlashFxState,
  GroupDimmerState,
  MoveFxState,
  SceneBank,
  ShowPreset,
} from '../types/dmx';
import type {PadPaletteSwatch, PadRigGroupId} from '../utils/padPalette';

export interface SyncedShowState {
  moveFx: MoveFxState;
  beamCenter?: {centerPan: number; centerTilt: number};
  colorFx: ColorFxState;
  flashFx: FlashFxState;
  beamFx: BeamFxState;
  bpm: number;
  masterDimmer: number;
  groupDimmers?: GroupDimmerState;
  fixtureDimmers?: Record<string, number>;
  fixtureMutes?: Record<string, boolean>;
  fixtureFlashes?: Record<string, boolean>;
  fixtureColors?: Record<string, string>;
  fixtureUvs?: Record<string, boolean>;
  fixtureModes?: Record<string, FixtureOperatingMode>;
  rawDmxOverrides?: Record<number, number>;
  padPalette?: PadPaletteSwatch[];
  padRigGroups?: Record<string, PadRigGroupId>;
  fixtures: Fixture[];
  presets: ShowPreset[];
  activePresetId: string | null;
  banks?: SceneBank[];
  activeBankId?: string | null;
  activeSceneId?: string | null;
  autoCycleBeats?: number;
  chases?: ChaseSequence[];
  selectedChaseId?: string | null;
}

export interface RemoteProbePayload {
  fixtureId: string;
  dmxStart: number;
  channelCount: number;
  label: string;
  channelLabels?: string[];
  type: FixtureType;
  durationMs?: number;
}

export interface ConnectedDevice {
  id: string;
  name: string;
  role: 'windows' | 'android' | 'web';
  connectedAt: number;
  hostHardware?: {
    usbDmxConnected?: boolean;
    audioMode?: string;
  };
}

export type SyncStatus = 'connecting' | 'connected' | 'reconnecting' | 'standalone';

export function normalizeHostServerUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (!parsed.port && parsed.protocol === 'http:' && /^(\d{1,3}\.){3}\d{1,3}$/.test(parsed.hostname)) {
      parsed.port = '3000';
    }
    return parsed.origin;
  } catch {
    return '';
  }
}

export function detectDeviceRole(): {
  role: 'windows' | 'android' | 'web';
  defaultName: string;
} {
  const ua = navigator.userAgent.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  if (params.get('mode') === 'tablet' || ua.includes('android')) {
    return {role: 'android', defaultName: 'Android Tablet'};
  }
  if (ua.includes('windows')) {
    return {role: 'windows', defaultName: 'Windows PC'};
  }
  return {role: 'web', defaultName: 'Web Console'};
}

interface UseRealtimeSyncOptions {
  roomId: string;
  deviceName: string;
  deviceRole: 'windows' | 'android' | 'web';
  hostServerUrl?: string;
  getSeedState: () => SyncedShowState;
  onRemoteInit: (state: SyncedShowState) => void;
  onRemotePatch: (patch: Partial<SyncedShowState>) => void;
  onRemoteProbe?: (probe: RemoteProbePayload) => void;
  onRemoteAudioSync?: (energy: number, beatPulse: boolean) => void;
}

export function useRealtimeSync({
  roomId,
  deviceName,
  deviceRole,
  hostServerUrl = '',
  getSeedState,
  onRemoteInit,
  onRemotePatch,
  onRemoteProbe,
  onRemoteAudioSync,
}: UseRealtimeSyncOptions) {
  const normalizedHostUrl = normalizeHostServerUrl(hostServerUrl);
  const [status, setStatus] = useState<SyncStatus>(() =>
    typeof window !== 'undefined' &&
    window.location.protocol === 'file:' &&
    !normalizedHostUrl
      ? 'standalone'
      : 'connecting',
  );
  const [devices, setDevices] = useState<ConnectedDevice[]>([]);
  const [selfId, setSelfId] = useState<string | null>(null);
  const [mixedContentBlocked, setMixedContentBlocked] = useState(false);
  const [detectedLocalHostUrl, setDetectedLocalHostUrl] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const pendingPatchesRef = useRef<Partial<SyncedShowState>[]>([]);
  const reconnectTimerRef = useRef<number | null>(null);
  const heartbeatTimerRef = useRef<number | null>(null);
  const retryAttemptRef = useRef<number>(0);
  const hasConnectedOnceRef = useRef<boolean>(false);

  const deviceNameRef = useRef(deviceName);
  const deviceRoleRef = useRef(deviceRole);
  const getSeedStateRef = useRef(getSeedState);
  const onInitRef = useRef(onRemoteInit);
  const onPatchRef = useRef(onRemotePatch);
  const onProbeRef = useRef(onRemoteProbe);
  const onAudioRef = useRef(onRemoteAudioSync);

  deviceNameRef.current = deviceName;
  deviceRoleRef.current = deviceRole;
  getSeedStateRef.current = getSeedState;
  onInitRef.current = onRemoteInit;
  onPatchRef.current = onRemotePatch;
  onProbeRef.current = onRemoteProbe;
  onAudioRef.current = onRemoteAudioSync;

  useEffect(() => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: 'device:rename',
          deviceName,
          role: deviceRole,
        }),
      );
    }
  }, [deviceName, deviceRole]);

  useEffect(() => {
    const win32Standalone = Boolean(
      (window as unknown as {__lightvianaWin32Standalone?: boolean}).__lightvianaWin32Standalone,
    );

    if (window.location.protocol === 'file:' && !normalizedHostUrl) {
      setStatus('standalone');
      setMixedContentBlocked(false);
      return;
    }

    if (
      typeof window !== 'undefined' &&
      window.location.protocol === 'https:' &&
      normalizedHostUrl.startsWith('http://')
    ) {
      setMixedContentBlocked(true);
      setStatus('standalone');
      return;
    }

    setMixedContentBlocked(false);
    let disposed = false;

    const clearReconnectTimer = () => {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    };

    const clearStandaloneHeartbeat = () => {
      if (heartbeatTimerRef.current !== null) {
        window.clearInterval(heartbeatTimerRef.current);
        heartbeatTimerRef.current = null;
      }
    };

    const startStandaloneHeartbeat = (pollLocalHost = false) => {
      clearStandaloneHeartbeat();
      heartbeatTimerRef.current = window.setInterval(() => {
        if (disposed) return;
        void fetch('/api/health', {cache: 'no-store'}).catch(() => {});
        if (pollLocalHost && !wsRef.current) {
          void fetchJsonWithTimeout<{standalone?: boolean}>(
            'http://127.0.0.1:3000/api/health',
            650,
          ).then((localHost) => {
            if (!disposed && localHost && !localHost.standalone) {
              clearStandaloneHeartbeat();
              void connect();
            }
          });
        }
      }, pollLocalHost ? 5000 : 25000);
    };

    const fetchJsonWithTimeout = async <T,>(
      url: string,
      timeoutMs: number,
    ): Promise<T | null> => {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetch(url, {cache: 'no-store', signal: ctrl.signal});
        if (!res.ok) return null;
        return (await res.json()) as T;
      } catch {
        return null;
      } finally {
        window.clearTimeout(timer);
      }
    };

    const connect = async () => {
      if (disposed) return;
      clearReconnectTimer();

      const isHttpOrigin =
        window.location.protocol === 'http:' || window.location.protocol === 'https:';
      if (!navigator.onLine && !isHttpOrigin && !normalizedHostUrl) {
        setStatus('standalone');
        return;
      }

      let activeHostUrl = normalizedHostUrl;

      if (!activeHostUrl) {
        if (win32Standalone) {
          const localHost = await fetchJsonWithTimeout<{standalone?: boolean}>(
            'http://127.0.0.1:3000/api/health',
            650,
          );
          if (disposed) return;
          if (localHost && !localHost.standalone) {
            activeHostUrl = 'http://127.0.0.1:3000';
            setDetectedLocalHostUrl(activeHostUrl);
          } else {
            setDetectedLocalHostUrl('');
            setStatus('standalone');
            startStandaloneHeartbeat(true);
            return;
          }
        } else {
          const health = await fetchJsonWithTimeout<{standalone?: boolean}>(
            '/api/health',
            1500,
          );
          if (disposed) return;
          if (health?.standalone) {
            (window as unknown as {__lightvianaWin32Standalone?: boolean}).__lightvianaWin32Standalone = true;
            window.dispatchEvent(new CustomEvent('lightviana:standalone-detected'));
            const localHost = await fetchJsonWithTimeout<{standalone?: boolean}>(
              'http://127.0.0.1:3000/api/health',
              650,
            );
            if (disposed) return;
            if (localHost && !localHost.standalone) {
              activeHostUrl = 'http://127.0.0.1:3000';
              setDetectedLocalHostUrl(activeHostUrl);
            } else {
              setDetectedLocalHostUrl('');
              setStatus('standalone');
              startStandaloneHeartbeat(true);
              return;
            }
          }
        }
      } else {
        setDetectedLocalHostUrl('');
      }

      if (win32Standalone) {
        startStandaloneHeartbeat(false);
      }

      if (disposed) return;

      let wsBase = '';
      if (activeHostUrl) {
        const target = new URL(activeHostUrl);
        const wsProto = target.protocol === 'https:' ? 'wss:' : 'ws:';
        wsBase = `${wsProto}//${target.host}`;
      } else {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        wsBase = `${proto}//${window.location.host}`;
      }

      const isStartupConnect = !hasConnectedOnceRef.current;
      const wsUrl = `${wsBase}/ws?room=${encodeURIComponent(
        roomId,
      )}&role=${encodeURIComponent(deviceRoleRef.current)}&name=${encodeURIComponent(
        deviceNameRef.current,
      )}${isStartupConnect ? '&startup=1' : ''}`;

      setStatus(hasConnectedOnceRef.current ? 'reconnecting' : 'connecting');

      let ws: WebSocket;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        setStatus('standalone');
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) return;
        hasConnectedOnceRef.current = true;
        retryAttemptRef.current = 0;
        setStatus('connected');
        while (pendingPatchesRef.current.length > 0) {
          const patch = pendingPatchesRef.current.shift();
          if (patch) {
            ws.send(JSON.stringify({type: 'state:patch', patch}));
          }
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type: string;
            selfId?: string;
            hasAuthoritativeState?: boolean;
            state?: SyncedShowState;
            patch?: Partial<SyncedShowState>;
            devices?: ConnectedDevice[];
            probe?: RemoteProbePayload;
            energy?: number;
            beatPulse?: boolean;
          };

          if (msg.type === 'state:init' && msg.state) {
            if (msg.selfId) setSelfId(msg.selfId);
            if (Array.isArray(msg.devices)) setDevices(msg.devices);
            if (msg.hasAuthoritativeState) {
              onInitRef.current(msg.state);
            } else if (deviceRoleRef.current !== 'android') {
              ws.send(
                JSON.stringify({
                  type: 'state:seed',
                  state: getSeedStateRef.current(),
                  force: false,
                }),
              );
            }
          } else if (msg.type === 'state:patch' && msg.patch) {
            onPatchRef.current(msg.patch);
          } else if (msg.type === 'presence:update' && Array.isArray(msg.devices)) {
            setDevices(msg.devices);
          } else if (msg.type === 'probe:trigger' && msg.probe) {
            onProbeRef.current?.(msg.probe);
          } else if (msg.type === 'audio:sync' && typeof msg.energy === 'number') {
            onAudioRef.current?.(msg.energy, Boolean(msg.beatPulse));
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        wsRef.current = null;
        const isHttpOrigin =
          window.location.protocol === 'http:' || window.location.protocol === 'https:';
        if (!navigator.onLine && !isHttpOrigin && !normalizedHostUrl) {
          setStatus('standalone');
          return;
        }
        retryAttemptRef.current += 1;
        if (!hasConnectedOnceRef.current && retryAttemptRef.current >= 2) {
          setStatus('standalone');
        } else {
          setStatus('reconnecting');
        }
        const delayMs = Math.min(
          15000,
          1500 * Math.pow(2, Math.min(retryAttemptRef.current - 1, 3)),
        );
        reconnectTimerRef.current = window.setTimeout(connect, delayMs);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    const handleOnline = () => {
      if (disposed) return;
      retryAttemptRef.current = 0;
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        void connect();
      }
    };

    const handleOffline = () => {
      if (disposed) return;
      const isHttpOrigin =
        window.location.protocol === 'http:' || window.location.protocol === 'https:';
      // On LAN Wi-Fi without internet (navigator.onLine === false), keep HTTP/WS connected to the local host server
      if (isHttpOrigin || normalizedHostUrl) {
        if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
          void connect();
        }
        return;
      }
      clearReconnectTimer();
      wsRef.current?.close();
      wsRef.current = null;
      setStatus('standalone');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    void connect();

    return () => {
      disposed = true;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearReconnectTimer();
      clearStandaloneHeartbeat();
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [roomId, normalizedHostUrl]);

  const sendPatch = useCallback((patch: Partial<SyncedShowState>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({type: 'state:patch', patch}));
    } else {
      pendingPatchesRef.current.push(patch);
      if (pendingPatchesRef.current.length > 20) {
        pendingPatchesRef.current.shift();
      }
    }
  }, []);

  const sendSeed = useCallback((state: SyncedShowState, force = true) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({type: 'state:seed', state, force}));
    }
  }, []);

  const sendProbe = useCallback((probe: RemoteProbePayload) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({type: 'probe:trigger', probe}));
    }
  }, []);

  const sendAudioSync = useCallback((energy: number, beatPulse: boolean) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({type: 'audio:sync', energy, beatPulse}));
    }
  }, []);

  const sendDeviceStatus = useCallback(
    (hostHardware: {usbDmxConnected?: boolean; audioMode?: string}) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({type: 'device:status', hostHardware}));
      }
    },
    [],
  );

  return {
    status,
    devices,
    selfId,
    apiBaseUrl: normalizedHostUrl || detectedLocalHostUrl,
    mixedContentBlocked,
    sendPatch,
    sendSeed,
    sendProbe,
    sendAudioSync,
    sendDeviceStatus,
  };
}
