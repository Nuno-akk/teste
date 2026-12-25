export type UsbDmxProtocol = 'open_dmx_break' | 'open_dmx_baud' | 'enttec_pro';

export type UsbDmxStatus = 'disconnected' | 'connecting' | 'streaming' | 'error';

export type UsbDmxErrorCode =
  | 'unsupported'
  | 'iframe_blocked'
  | 'port_busy'
  | 'driver_hint'
  | 'cancelled'
  | 'disconnected'
  | 'unknown';

export interface UsbDmxDeviceInfo {
  vendorId?: number;
  productId?: number;
  label: string;
  chipsetHint: string;
}

export interface SerialPortLike {
  open: (options: {
    baudRate: number;
    dataBits?: 7 | 8;
    stopBits?: 1 | 2;
    parity?: 'none' | 'even' | 'odd';
    bufferSize?: number;
    flowControl?: 'none' | 'hardware';
  }) => Promise<void>;
  close: () => Promise<void>;
  setSignals?: (signals: {
    break?: boolean;
    dataTerminalReady?: boolean;
    requestToSend?: boolean;
  }) => Promise<void>;
  getInfo?: () => {usbVendorId?: number; usbProductId?: number};
  writable: WritableStream<Uint8Array> | null;
  readable: ReadableStream<Uint8Array> | null;
}

export interface SerialNavigatorLike {
  requestPort: (options?: {
    filters?: Array<{usbVendorId?: number; usbProductId?: number}>;
  }) => Promise<SerialPortLike>;
  getPorts?: () => Promise<SerialPortLike[]>;
  addEventListener?: (type: string, listener: (event: Event) => void) => void;
  removeEventListener?: (type: string, listener: (event: Event) => void) => void;
}

export function getWebSerial(): SerialNavigatorLike | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as unknown as {serial?: SerialNavigatorLike};
  return nav.serial ?? null;
}

export function describeUsbSerialDevice(info?: {
  usbVendorId?: number;
  usbProductId?: number;
}): UsbDmxDeviceInfo {
  const vid = info?.usbVendorId;
  const pid = info?.usbProductId;
  const hexVid = vid !== undefined ? `0x${vid.toString(16).toUpperCase().padStart(4, '0')}` : '';
  const hexPid = pid !== undefined ? `0x${pid.toString(16).toUpperCase().padStart(4, '0')}` : '';

  if (vid === 0x0403) {
    const pidLabel =
      pid === 0x6001
        ? 'FT232R'
        : pid === 0x6014
          ? 'FT232H'
          : pid === 0x6015
            ? 'FT-X'
            : 'FTDI';
    return {
      vendorId: vid,
      productId: pid,
      label: `DOREMiDi / Open DMX (${pidLabel})`,
      chipsetHint: `FTDI VCP (${hexVid}:${hexPid})`,
    };
  }

  if (vid === 0x1a86) {
    return {
      vendorId: vid,
      productId: pid,
      label: 'USB-DMX Serial (WCH CH340/CH341)',
      chipsetHint: `WCH CH34x (${hexVid}:${hexPid})`,
    };
  }

  if (vid === 0x10c4) {
    return {
      vendorId: vid,
      productId: pid,
      label: 'USB-DMX Serial (CP210x)',
      chipsetHint: `Silicon Labs (${hexVid}:${hexPid})`,
    };
  }

  if (vid === 0x067b) {
    return {
      vendorId: vid,
      productId: pid,
      label: 'USB-DMX Serial (Prolific PL2303)',
      chipsetHint: `Prolific (${hexVid}:${hexPid})`,
    };
  }

  if (vid === 0x16c0 || vid === 0x2341 || vid === 0x04d8) {
    return {
      vendorId: vid,
      productId: pid,
      label: 'USB-DMX / Enttec Pro Compatible',
      chipsetHint: `USB (${hexVid}:${hexPid})`,
    };
  }

  return {
    vendorId: vid,
    productId: pid,
    label: hexVid ? `USB-DMX (${hexVid}:${hexPid})` : 'USB-DMX Serial Port',
    chipsetHint: hexVid ? `${hexVid}:${hexPid}` : 'Web Serial COM',
  };
}

export function classifySerialError(err: unknown): {
  code: UsbDmxErrorCode;
  detail: string;
} {
  const name = err instanceof Error ? err.name : '';
  const message = err instanceof Error ? err.message : String(err || '');
  const lower = message.toLowerCase();

  if (
    name === 'SecurityError' ||
    lower.includes('permissions policy') ||
    lower.includes('feature policy') ||
    lower.includes('disallow')
  ) {
    return {code: 'iframe_blocked', detail: message};
  }

  if (name === 'NotFoundError' || lower.includes('no port selected')) {
    return {code: 'cancelled', detail: message};
  }

  if (
    name === 'InvalidStateError' ||
    name === 'NetworkError' ||
    lower.includes('failed to open') ||
    lower.includes('already open') ||
    lower.includes('access denied') ||
    lower.includes('busy')
  ) {
    return {code: 'port_busy', detail: message};
  }

  if (
    lower.includes('disconnect') ||
    lower.includes('device has been lost') ||
    lower.includes('device lost')
  ) {
    return {code: 'disconnected', detail: message};
  }

  if (lower.includes('baud') || lower.includes('serial') || lower.includes('driver')) {
    return {code: 'driver_hint', detail: message};
  }

  return {code: 'unknown', detail: message};
}

export function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export function buildEnttecProDmxPacket(
  universe: Uint8Array,
  channelCount: number,
): Uint8Array {
  const chCount = Math.max(24, Math.min(512, channelCount));
  const payloadLen = chCount + 1; // start code (0x00) + channels
  const packet = new Uint8Array(payloadLen + 5);
  packet[0] = 0x7e; // Enttec Start Delimiter
  packet[1] = 0x06; // Label 6: Output Only Send DMX Packet Request
  packet[2] = payloadLen & 0xff; // Length LSB
  packet[3] = (payloadLen >> 8) & 0xff; // Length MSB
  packet[4] = 0x00; // DMX Start Code
  packet.set(universe.subarray(0, chCount), 5);
  packet[packet.length - 1] = 0xe7; // Enttec End Delimiter
  return packet;
}

export function buildOpenDmxFrame(
  universe: Uint8Array,
  channelCount: number,
): Uint8Array {
  const chCount = Math.max(24, Math.min(512, channelCount));
  const frame = new Uint8Array(chCount + 1);
  frame[0] = 0x00; // DMX512 Null Start Code
  frame.set(universe.subarray(0, chCount), 1);
  return frame;
}
