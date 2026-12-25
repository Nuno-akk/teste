import {useEffect, useRef, useState} from 'react';

const TIMER_WORKER_SOURCE = `
const intervals = new Map();
const timeouts = new Map();

self.onmessage = function(e) {
  const data = e.data || {};
  if (data.type === 'setTimeout') {
    const id = data.id;
    const delay = Math.max(0, Number(data.delay) || 0);
    const handle = setTimeout(function() {
      timeouts.delete(id);
      self.postMessage({ type: 'timeout', id: id });
    }, delay);
    timeouts.set(id, handle);
  } else if (data.type === 'clearTimeout') {
    const handle = timeouts.get(data.id);
    if (handle !== undefined) {
      clearTimeout(handle);
      timeouts.delete(data.id);
    }
  } else if (data.type === 'startInterval') {
    const id = data.id;
    const prev = intervals.get(id);
    if (prev !== undefined) clearInterval(prev);
    const delay = Math.max(10, Number(data.delay) || 33);
    const handle = setInterval(function() {
      self.postMessage({ type: 'interval', id: id });
    }, delay);
    intervals.set(id, handle);
  } else if (data.type === 'stopInterval') {
    const handle = intervals.get(data.id);
    if (handle !== undefined) {
      clearInterval(handle);
      intervals.delete(data.id);
    }
  }
};
`;

let sharedWorker: Worker | null = null;
let workerUnavailable = false;
let nextTimerId = 1;
const pendingTimeouts = new Map<number, () => void>();
const intervalHandlers = new Map<string, () => void>();

function getTimerWorker(): Worker | null {
  if (typeof window === 'undefined' || typeof Worker === 'undefined' || workerUnavailable) {
    return null;
  }
  if (sharedWorker) return sharedWorker;

  try {
    const blob = new Blob([TIMER_WORKER_SOURCE], {type: 'application/javascript'});
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    URL.revokeObjectURL(url);

    worker.onmessage = (event: MessageEvent<{type?: string; id?: number | string}>) => {
      const msg = event.data;
      if (!msg) return;
      if (msg.type === 'timeout' && typeof msg.id === 'number') {
        const resolve = pendingTimeouts.get(msg.id);
        if (resolve) {
          pendingTimeouts.delete(msg.id);
          resolve();
        }
      } else if (msg.type === 'interval' && typeof msg.id === 'string') {
        const cb = intervalHandlers.get(msg.id);
        if (cb) cb();
      }
    };

    worker.onerror = () => {
      workerUnavailable = true;
      sharedWorker = null;
      // Flush any pending timeouts cleanly via setTimeout fallback
      pendingTimeouts.forEach((resolve) => resolve());
      pendingTimeouts.clear();
    };

    sharedWorker = worker;
    return worker;
  } catch {
    workerUnavailable = true;
    return null;
  }
}

/**
 * Unthrottled sleep backed by a Web Worker so backgrounded / minimized tabs
 * continue transmitting DMX-512 frames at ~40 Hz without Chromium timer throttling.
 */
export function workerSleepMs(ms: number): Promise<void> {
  const safeMs = Math.max(0, ms);
  const worker = getTimerWorker();
  if (!worker) {
    return new Promise((resolve) => {
      window.setTimeout(resolve, safeMs);
    });
  }

  return new Promise((resolve) => {
    const id = nextTimerId;
    nextTimerId = (nextTimerId + 1) % 2_000_000_000;
    pendingTimeouts.set(id, resolve);
    try {
      worker.postMessage({type: 'setTimeout', id, delay: safeMs});
    } catch {
      pendingTimeouts.delete(id);
      window.setTimeout(resolve, safeMs);
    }
  });
}

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: string, listener: () => void) => void;
}

interface NavigatorWithWakeLockAndLocks {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
  locks?: {
    request: (
      name: string,
      options: {mode: 'exclusive' | 'shared'; ifAvailable?: boolean},
      callback: () => Promise<void>,
    ) => Promise<void>;
  };
}

export interface BackgroundKeepAliveStatus {
  wakeLockActive: boolean;
  isHidden: boolean;
}

/**
 * Keeps the DMX console alive when minimized or when the laptop/tablet screen might sleep:
 * 1. Screen Wake Lock API (auto re-acquired on visibility change & user gesture)
 * 2. Web Locks API (prevents Chrome/Edge background tab discarding)
 * 3. Silent AudioContext keep-alive (prevents Chromium background timer suspension)
 * 4. Web Worker background ticker at ~30Hz whenever document.hidden === true
 */
export function useBackgroundKeepAlive(
  onBackgroundTick?: (nowMs: number) => void,
): BackgroundKeepAliveStatus {
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [isHidden, setIsHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hidden : false,
  );
  const tickRef = useRef(onBackgroundTick);
  tickRef.current = onBackgroundTick;

  // 1. Screen Wake Lock + silent audio keep-alive
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    let disposed = false;
    let sentinel: WakeLockSentinelLike | null = null;
    let silentAudioCtx: AudioContext | null = null;
    let silentAudioStarted = false;

    const nav = navigator as unknown as NavigatorWithWakeLockAndLocks;

    const acquireWakeLock = async () => {
      if (disposed || document.visibilityState !== 'visible') return;
      if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') return;
      if (sentinel && !sentinel.released) return;
      try {
        const lock = await nav.wakeLock.request('screen');
        if (disposed) {
          void lock.release().catch(() => {});
          return;
        }
        sentinel = lock;
        setWakeLockActive(true);
        lock.addEventListener?.('release', () => {
          if (sentinel === lock) {
            sentinel = null;
          }
          if (!disposed) {
            setWakeLockActive(false);
          }
        });
      } catch {
        if (!disposed) setWakeLockActive(false);
      }
    };

    const ensureSilentAudioKeepAlive = () => {
      if (disposed || silentAudioStarted) return;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext?: typeof AudioContext})
          .webkitAudioContext;
      if (!AudioCtx) return;

      try {
        const ctx = new AudioCtx();
        const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;

        const gain = ctx.createGain();
        gain.gain.value = 0;

        source.connect(gain);
        gain.connect(ctx.destination);
        source.start(0);

        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => {});
        }
        silentAudioCtx = ctx;
        silentAudioStarted = true;
      } catch {
        // Ignore browser audio policy restrictions
      }
    };

    const onUserGesture = () => {
      void acquireWakeLock();
      ensureSilentAudioKeepAlive();
      if (silentAudioCtx && silentAudioCtx.state === 'suspended') {
        void silentAudioCtx.resume().catch(() => {});
      }
    };

    const onVisibilityChange = () => {
      setIsHidden(document.hidden);
      if (document.visibilityState === 'visible') {
        void acquireWakeLock();
        if (silentAudioCtx && silentAudioCtx.state === 'suspended') {
          void silentAudioCtx.resume().catch(() => {});
        }
      }
    };

    void acquireWakeLock();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pointerdown', onUserGesture, {passive: true});
    window.addEventListener('keydown', onUserGesture, {passive: true});

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pointerdown', onUserGesture);
      window.removeEventListener('keydown', onUserGesture);
      if (sentinel) {
        void sentinel.release().catch(() => {});
        sentinel = null;
      }
      if (silentAudioCtx) {
        void silentAudioCtx.close().catch(() => {});
        silentAudioCtx = null;
      }
    };
  }, []);

  // 2. Web Lock API: signals Chromium never to freeze/discard this tab
  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    const nav = navigator as unknown as NavigatorWithWakeLockAndLocks;
    if (!nav.locks || typeof nav.locks.request !== 'function') return;

    let releaseLock: (() => void) | null = null;
    const lockPromise = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });

    void nav.locks
      .request(
        'lightviana_dmx_console_keepalive',
        {mode: 'exclusive', ifAvailable: true},
        () => lockPromise,
      )
      .catch(() => {});

    return () => {
      releaseLock?.();
    };
  }, []);

  // 3. Unthrottled Web Worker background DMX tick when minimized / hidden
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const workerId = 'dmx-bg-loop';
    let fallbackTimer: number | null = null;

    const startBgTicker = () => {
      const worker = getTimerWorker();
      if (worker) {
        intervalHandlers.set(workerId, () => {
          if (document.hidden) {
            tickRef.current?.(performance.now());
          }
        });
        worker.postMessage({type: 'startInterval', id: workerId, delay: 33});
      } else if (fallbackTimer === null) {
        fallbackTimer = window.setInterval(() => {
          if (document.hidden) {
            tickRef.current?.(performance.now());
          }
        }, 33);
      }
    };

    const stopBgTicker = () => {
      intervalHandlers.delete(workerId);
      const worker = getTimerWorker();
      if (worker) {
        worker.postMessage({type: 'stopInterval', id: workerId});
      }
      if (fallbackTimer !== null) {
        window.clearInterval(fallbackTimer);
        fallbackTimer = null;
      }
    };

    const syncTicker = () => {
      if (document.hidden) {
        startBgTicker();
      } else {
        stopBgTicker();
      }
    };

    syncTicker();
    document.addEventListener('visibilitychange', syncTicker);
    return () => {
      document.removeEventListener('visibilitychange', syncTicker);
      stopBgTicker();
    };
  }, []);

  return {wakeLockActive, isHidden};
}
