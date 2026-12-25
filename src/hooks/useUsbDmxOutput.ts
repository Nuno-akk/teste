import {useCallback, useEffect, useRef, useState} from 'react';
import {
  buildEnttecProDmxPacket,
  buildOpenDmxFrame,
  classifySerialError,
  describeUsbSerialDevice,
  getWebSerial,
  SerialPortLike,
  UsbDmxDeviceInfo,
  UsbDmxErrorCode,
  UsbDmxProtocol,
  UsbDmxStatus,
} from '../engine/usbDmxEngine';
import {workerSleepMs} from './useBackgroundKeepAlive';
import {Fixture} from '../types/dmx';
import {resolveFixtureChannelRole} from '../engine/dmxEngine';

const STORAGE_USB_PROTOCOL_KEY = 'lightrider_usb_dmx_protocol_v1';
const STORAGE_USB_CHANNELS_KEY = 'lightrider_usb_dmx_channels_v1';

function loadStoredProtocol(): UsbDmxProtocol {
  try {
    const val = localStorage.getItem(STORAGE_USB_PROTOCOL_KEY);
    if (val === 'open_dmx_break' || val === 'open_dmx_baud' || val === 'enttec_pro') {
      return val;
    }
  } catch {
    // Ignore storage errors
  }
  return 'open_dmx_break';
}

function loadStoredChannelCount(): number {
  try {
    const raw = Number(localStorage.getItem(STORAGE_USB_CHANNELS_KEY));
    if (raw === 64 || raw === 128 || raw === 256 || raw === 512) return raw;
  } catch {
    // Ignore storage errors
  }
  return 512;
}

export interface UsbDmxController {
  isSupported: boolean;
  status: UsbDmxStatus;
  errorCode: UsbDmxErrorCode | null;
  errorDetail: string | null;
  deviceInfo: UsbDmxDeviceInfo | null;
  protocol: UsbDmxProtocol;
  channelCount: number;
  framesSent: number;
  fps: number;
  testPulseActive: boolean;
  autoFallbackToBaud: boolean;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  setProtocol: (next: UsbDmxProtocol) => void;
  setChannelCount: (next: number) => void;
  triggerTestPulse: () => void;
}

export function useUsbDmxOutput(
  universeRef: React.MutableRefObject<Uint8Array>,
  fixtures: Fixture[],
  onBeforeConnect?: () => void,
): UsbDmxController {
  const isSupported = Boolean(getWebSerial());
  const [status, setStatus] = useState<UsbDmxStatus>('disconnected');
  const [errorCode, setErrorCode] = useState<UsbDmxErrorCode | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [deviceInfo, setDeviceInfo] = useState<UsbDmxDeviceInfo | null>(null);
  const [protocol, setProtocolState] = useState<UsbDmxProtocol>(loadStoredProtocol);
  const [channelCount, setChannelCountState] = useState<number>(loadStoredChannelCount);
  const [framesSent, setFramesSent] = useState(0);
  const [fps, setFps] = useState(0);
  const [testPulseActive, setTestPulseActive] = useState(false);
  const [autoFallbackToBaud, setAutoFallbackToBaud] = useState(false);

  const portRef = useRef<SerialPortLike | null>(null);
  const runningRef = useRef(false);
  const protocolRef = useRef<UsbDmxProtocol>(protocol);
  const channelCountRef = useRef<number>(channelCount);
  const testPulseRef = useRef(false);
  const fixturesRef = useRef<Fixture[]>(fixtures);
  const testTimerRef = useRef<number | null>(null);
  const onBeforeConnectRef = useRef(onBeforeConnect);

  protocolRef.current = protocol;
  channelCountRef.current = channelCount;
  fixturesRef.current = fixtures;
  onBeforeConnectRef.current = onBeforeConnect;

  const setProtocol = useCallback((next: UsbDmxProtocol) => {
    setProtocolState(next);
    protocolRef.current = next;
    setAutoFallbackToBaud(false);
    try {
      localStorage.setItem(STORAGE_USB_PROTOCOL_KEY, next);
    } catch {
      // Ignore
    }
  }, []);

  const setChannelCount = useCallback((next: number) => {
    const safe = next === 64 || next === 128 || next === 256 || next === 512 ? next : 512;
    setChannelCountState(safe);
    channelCountRef.current = safe;
    try {
      localStorage.setItem(STORAGE_USB_CHANNELS_KEY, String(safe));
    } catch {
      // Ignore
    }
  }, []);

  const buildTestUniverse = useCallback((): Uint8Array => {
    const buf = new Uint8Array(512);
    // Direct test on CH 1..7 so an unpatched fixture at DMX addr 001 lights up immediately (6CH & 10CH safe)
    for (let i = 0; i < 7; i += 1) {
      buf[i] = 255;
    }
    // Also light up all patched fixtures cleanly without triggering strobe/auto programs
    for (const fx of fixturesRef.current) {
      const start = fx.dmxStart - 1;
      if (start < 0 || start >= 512) continue;
      if (fx.channelLabels && fx.channelLabels.length > 0) {
        for (let i = 0; i < fx.channelCount && start + i < 512; i += 1) {
          const role = resolveFixtureChannelRole(fx.channelLabels[i] || '');
          if (
            role === 'dimmer' ||
            role === 'red' ||
            role === 'green' ||
            role === 'blue' ||
            role === 'white' ||
            role === 'amber' ||
            role === 'uv'
          ) {
            buf[start + i] = 255;
          } else if (role === 'pan' || role === 'tilt') {
            buf[start + i] = 128;
          }
        }
      } else if (fx.type === 'moving_head') {
        if (start < 512) buf[start] = 128;
        if (start + 2 < 512) buf[start + 2] = 128;
        if (start + 4 < 512) buf[start + 4] = 255;
        for (let i = 6; i <= 9 && start + i < 512; i += 1) {
          buf[start + i] = 255;
        }
      } else if (fx.type === 'led_par' || fx.type === 'pixel_bar') {
        const testLen =
          fx.type === 'led_par' && fx.channelCount === 6
            ? 6
            : fx.type === 'led_par' && fx.channelCount >= 8
              ? 7
              : Math.min(5, fx.channelCount);
        for (let i = 0; i < testLen && start + i < 512; i += 1) {
          buf[start + i] = 255;
        }
      } else if (fx.type === 'blinder') {
        if (start < 512) buf[start] = 255;
        if (start + 1 < 512) buf[start + 1] = 255;
      }
    }
    return buf;
  }, []);

  const triggerTestPulse = useCallback(() => {
    if (testTimerRef.current !== null) {
      window.clearTimeout(testTimerRef.current);
      testTimerRef.current = null;
    }
    if (testPulseRef.current) {
      testPulseRef.current = false;
      setTestPulseActive(false);
      return;
    }
    testPulseRef.current = true;
    setTestPulseActive(true);
    testTimerRef.current = window.setTimeout(() => {
      testPulseRef.current = false;
      setTestPulseActive(false);
      testTimerRef.current = null;
    }, 2200);
  }, []);

  const disconnect = useCallback(async () => {
    runningRef.current = false;
    const port = portRef.current;
    portRef.current = null;
    if (port) {
      try {
        await port.close();
      } catch {
        // Port may already be closed
      }
    }
    setStatus('disconnected');
    setFps(0);
  }, []);

  const startTxLoop = useCallback(
    async (port: SerialPortLike) => {
      runningRef.current = true;
      setStatus('streaming');
      setErrorCode(null);
      setErrorDetail(null);

      let localFrames = 0;
      let fpsFrames = 0;
      let lastFpsTick = performance.now();
      let writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
      let currentOpenBaud = 250000;

      const ensureWriter = () => {
        if (!writer && port.writable) {
          writer = port.writable.getWriter();
        }
        return writer;
      };

      const releaseWriter = async () => {
        if (writer) {
          try {
            writer.releaseLock();
          } catch {
            // Ignore release errors
          }
          writer = null;
        }
      };

      try {
        while (runningRef.current && portRef.current === port) {
          const activeProtocol = protocolRef.current;
          const activeChCount = channelCountRef.current;
          const activeUniverse = testPulseRef.current
            ? buildTestUniverse()
            : universeRef.current;

          if (activeProtocol === 'enttec_pro') {
            if (currentOpenBaud !== 250000) {
              await releaseWriter();
              await port.close();
              await port.open({
                baudRate: 250000,
                dataBits: 8,
                stopBits: 2,
                parity: 'none',
                bufferSize: 1024,
                flowControl: 'none',
              });
              currentOpenBaud = 250000;
            }
            const w = ensureWriter();
            if (!w) throw new Error('Serial writable stream unavailable');
            const pkt = buildEnttecProDmxPacket(activeUniverse, activeChCount);
            await w.write(pkt);
            await workerSleepMs(26);
          } else if (activeProtocol === 'open_dmx_break') {
            if (currentOpenBaud !== 250000) {
              await releaseWriter();
              await port.close();
              await port.open({
                baudRate: 250000,
                dataBits: 8,
                stopBits: 2,
                parity: 'none',
                bufferSize: 1024,
                flowControl: 'none',
              });
              currentOpenBaud = 250000;
            }

            if (typeof port.setSignals !== 'function') {
              setAutoFallbackToBaud(true);
              setProtocolState('open_dmx_baud');
              protocolRef.current = 'open_dmx_baud';
              continue;
            }

            try {
              // DMX512 BREAK (>= 88 us) -> MAB (>= 8 us) -> Start Code 0x00 + 512 slots @ 250kbps 8N2
              await port.setSignals({break: true});
              await workerSleepMs(2);
              await port.setSignals({break: false});
            } catch (sigErr) {
              const classified = classifySerialError(sigErr);
              if (classified.code === 'disconnected') {
                throw sigErr;
              }
              // Driver/chipset does not support setSignals break: fall back cleanly to baud-drop break
              setAutoFallbackToBaud(true);
              setProtocolState('open_dmx_baud');
              protocolRef.current = 'open_dmx_baud';
              continue;
            }

            const w = ensureWriter();
            if (!w) throw new Error('Serial writable stream unavailable');
            const frame = buildOpenDmxFrame(activeUniverse, activeChCount);
            await w.write(frame);

            // Wait for 250 kbps UART wire shift-out before asserting next BREAK
            // (1 + chCount) * 11 bits / 250 bits per ms + 4 ms safety margin
            const wireDelayMs = Math.ceil(((1 + activeChCount) * 11) / 250) + 4;
            await workerSleepMs(wireDelayMs);
          } else {
            // 'open_dmx_baud': Break generated by sending 0x00 at 57,600 baud (~156 us LOW + 17 us MAB)
            await releaseWriter();
            await port.close();
            await port.open({
              baudRate: 57600,
              dataBits: 8,
              stopBits: 1,
              parity: 'none',
              bufferSize: 64,
              flowControl: 'none',
            });
            currentOpenBaud = 57600;
            const breakWriter = ensureWriter();
            if (!breakWriter) throw new Error('Serial writable stream unavailable');
            await breakWriter.write(new Uint8Array([0x00]));
            await workerSleepMs(2);
            await releaseWriter();
            await port.close();

            if (!runningRef.current || portRef.current !== port) break;

            await port.open({
              baudRate: 250000,
              dataBits: 8,
              stopBits: 2,
              parity: 'none',
              bufferSize: 1024,
              flowControl: 'none',
            });
            currentOpenBaud = 250000;
            const dataWriter = ensureWriter();
            if (!dataWriter) throw new Error('Serial writable stream unavailable');
            const frame = buildOpenDmxFrame(activeUniverse, activeChCount);
            await dataWriter.write(frame);
            const wireDelayMs = Math.ceil(((1 + activeChCount) * 11) / 250) + 3;
            await workerSleepMs(wireDelayMs);
          }

          localFrames += 1;
          fpsFrames += 1;
          const now = performance.now();
          if (now - lastFpsTick >= 500) {
            const elapsedSec = (now - lastFpsTick) / 1000;
            setFps(Math.round(fpsFrames / Math.max(0.1, elapsedSec)));
            setFramesSent(localFrames);
            fpsFrames = 0;
            lastFpsTick = now;
          }
        }
      } catch (err) {
        if (!runningRef.current) return;
        const classified = classifySerialError(err);
        setErrorCode(classified.code);
        setErrorDetail(classified.detail);
        setStatus('error');
        setFps(0);
      } finally {
        runningRef.current = false;
        await releaseWriter();
        if (portRef.current === port) {
          portRef.current = null;
          try {
            await port.close();
          } catch {
            // Ignore close errors
          }
        }
      }
    },
    [buildTestUniverse, universeRef],
  );

  const connect = useCallback(async () => {
    const serial = getWebSerial();
    if (!serial) {
      setStatus('error');
      setErrorCode('unsupported');
      setErrorDetail(null);
      return;
    }

    if (testTimerRef.current !== null) {
      window.clearTimeout(testTimerRef.current);
      testTimerRef.current = null;
    }
    testPulseRef.current = false;
    setTestPulseActive(false);

    // Guarantee strict blackout (all channels = 0) before activating USB-DMX hardware
    onBeforeConnectRef.current?.();
    universeRef.current.fill(0);

    if (runningRef.current) {
      await disconnect();
    }

    setStatus('connecting');
    setErrorCode(null);
    setErrorDetail(null);
    setAutoFallbackToBaud(false);

    try {
      // Unfiltered picker shows all connected USB-DMX adapters (DOREMiDi FTDI, CH340, CP210x, Enttec)
      const port = await serial.requestPort();
      await port.open({
        baudRate: 250000,
        dataBits: 8,
        stopBits: 2,
        parity: 'none',
        bufferSize: 1024,
        flowControl: 'none',
      });

      // Re-enforce blackout and zero DMX buffer immediately before streaming the first DMX frame
      onBeforeConnectRef.current?.();
      universeRef.current.fill(0);

      const info = typeof port.getInfo === 'function' ? port.getInfo() : undefined;
      setDeviceInfo(describeUsbSerialDevice(info));
      portRef.current = port;
      setFramesSent(0);

      void startTxLoop(port);
    } catch (err) {
      const classified = classifySerialError(err);
      if (classified.code === 'cancelled') {
        setStatus('disconnected');
        setErrorCode('cancelled');
        setErrorDetail(null);
      } else {
        setStatus('error');
        setErrorCode(classified.code);
        setErrorDetail(classified.detail);
      }
    }
  }, [disconnect, startTxLoop, universeRef]);

  // Listen for physical USB cable unplugging
  useEffect(() => {
    const serial = getWebSerial();
    if (!serial?.addEventListener) return;

    const handleDisconnectEvent = (ev: Event) => {
      const targetPort = (ev as unknown as {target?: SerialPortLike}).target;
      if (portRef.current && (!targetPort || targetPort === portRef.current)) {
        runningRef.current = false;
        portRef.current = null;
        setStatus('error');
        setErrorCode('disconnected');
        setFps(0);
      }
    };

    serial.addEventListener('disconnect', handleDisconnectEvent);
    return () => {
      serial.removeEventListener?.('disconnect', handleDisconnectEvent);
    };
  }, []);

  // Cleanup only on app unmount
  useEffect(() => {
    return () => {
      if (testTimerRef.current !== null) {
        window.clearTimeout(testTimerRef.current);
      }
      runningRef.current = false;
      const port = portRef.current;
      portRef.current = null;
      if (port) {
        void port.close().catch(() => {});
      }
    };
  }, []);

  return {
    isSupported,
    status,
    errorCode,
    errorDetail,
    deviceInfo,
    protocol,
    channelCount,
    framesSent,
    fps,
    testPulseActive,
    autoFallbackToBaud,
    connect,
    disconnect,
    setProtocol,
    setChannelCount,
    triggerTestPulse,
  };
}
