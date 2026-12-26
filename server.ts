import {spawn} from 'node:child_process';
import crypto from 'node:crypto';
import dgram from 'node:dgram';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import QRCode from 'qrcode';
import {WebSocket, WebSocketServer} from 'ws';
import {GoogleGenAI, Type} from '@google/genai';
import {
  buildAndroidPackageZip,
  buildWindowsPackageZip,
  ensureBuiltDist,
  ensureBuiltDistReady,
} from './src/server/packageBuilder.ts';
import {
  buildWindowsInstallerExe,
  getWindowsInstallerCapabilities,
} from './src/server/windowsExeBuilder.ts';
import {
  allocateNextPackageVersion,
  bumpPackageVersion,
  getPackageVersionStatus,
  peekVersionForTarget,
  stampHtmlWithVersion,
} from './src/server/packageVersion.ts';
import {
  buildBakedWindowScript,
  sanitizeFixturesForPackage,
} from './src/server/packageFixtures.ts';
import {buildAppSourceBackupZip} from './src/server/sourceBackup.ts';
import {
  computeDmxFrame,
  DEFAULT_BANKS,
  DEFAULT_FIXTURES,
  DEFAULT_GROUP_DIMMERS,
  DEFAULT_PRESETS,
} from './src/engine/dmxEngine.ts';
import {DEFAULT_CHASES} from './src/engine/chaseEngine.ts';
import {
  buildArtPollPacket,
  buildArtRdmPacket,
  buildArtTodControlFlushPacket,
  buildArtTodRequestPacket,
  buildRdmPacket,
  decodeRdmAsciiString,
  mapRdmCategoryToFixture,
  parseArtPollReply,
  parseArtRdmResponse,
  parseArtTodData,
  parseRdmDeviceInfo,
  RDM_COMMAND_CLASS,
  RDM_PID,
  type RdmDiscoveredDevice,
  type RdmDiscoveryResult,
  type RdmNodeInfo,
  type RdmProtocolLogEntry,
} from './src/engine/rdmDiscovery.ts';
import type {
  BeamFxState,
  ChaseSequence,
  ColorFxState,
  Fixture,
  FixtureOperatingMode,
  FlashFxState,
  GroupDimmerState,
  MoveFxState,
  SceneBank,
  ShowPreset,
} from './src/types/dmx.ts';

const APP_ROOT_DIR =
  typeof __dirname === 'string' && __dirname.length > 0
    ? __dirname
    : path.dirname(fileURLToPath(import.meta.url));

for (const envFile of [
  path.join(APP_ROOT_DIR, '.env.local'),
  path.join(APP_ROOT_DIR, '.env'),
  path.join(process.cwd(), '.env.local'),
  path.join(process.cwd(), '.env'),
]) {
  if (fs.existsSync(envFile)) {
    dotenv.config({path: envFile, override: false, quiet: true});
  }
}

const DIST_DIR = path.join(APP_ROOT_DIR, 'dist');
const HAS_BUILT_DIST = fs.existsSync(path.join(DIST_DIR, 'index.html'));
const IS_TSX_RUNNER =
  process.env.npm_lifecycle_event === 'dev' ||
  process.execArgv.some((arg) => arg.includes('tsx'));
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  (!IS_TSX_RUNNER && HAS_BUILT_DIST);
const USE_DEV_PROXY_PORT =
  !IS_PROD &&
  Boolean(process.env.NGINX_PORT && process.env.PORT === process.env.NGINX_PORT);

let PORT = Number(
  (USE_DEV_PROXY_PORT
    ? process.env.DEFAULT_APP_PORT || 3000
    : process.env.PORT || process.env.DEFAULT_APP_PORT) || 3000,
);

// Administrator Mode Auth (credentials verified strictly on server using scrypt + timingSafeEqual)
const DEFAULT_ADMIN_USER = 'ondaviva';
const DEFAULT_ADMIN_SALT = 'lv-admin-v2-426a3c56fefb';
const DEFAULT_ADMIN_HASH =
  '4f1ad13d2240bf1cb287a825a5d7fb533d90c443e25b8331d883a7faa2592b02f990df857c7370a23373ea869c727ca844223b790d589140dc47bb8dc95620d1';
const ADMIN_SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ADMIN_TOKEN_TTL_MS = 8 * 60 * 60 * 1000;
const ENV_ADMIN_SALT = crypto.randomBytes(16).toString('hex');
const ENV_ADMIN_HASH = process.env.ADMIN_PASSWORD
  ? crypto.scryptSync(process.env.ADMIN_PASSWORD, ENV_ADMIN_SALT, 64)
  : null;

const adminLoginAttempts = new Map<string, {count: number; resetAt: number}>();
const MAX_ADMIN_ATTEMPTS = 8;
const ADMIN_RATE_WINDOW_MS = 10 * 60 * 1000;

const ADMIN_CREDENTIALS_FILE = path.join(
  APP_ROOT_DIR,
  '.data',
  'admin-credentials.json',
);

const APP_ACCESS_FILE = path.join(APP_ROOT_DIR, '.data', 'app-access.json');
const ENV_APP_ACCESS_RAW = (process.env.APP_ACCESS_PASSWORD || '').trim();
const ENV_APP_ACCESS_SALT = crypto.randomBytes(16).toString('hex');
const ENV_APP_ACCESS_HASH = ENV_APP_ACCESS_RAW
  ? crypto.scryptSync(ENV_APP_ACCESS_RAW, ENV_APP_ACCESS_SALT, 64)
  : null;
const APP_ACCESS_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const appAccessAttempts = new Map<string, {count: number; resetAt: number}>();

const MANUAL_CONFIG_FILE = path.join(
  APP_ROOT_DIR,
  '.data',
  'manual-config.json',
);

interface StoredManualConfig {
  venueName: string;
  operatorName: string;
  customNotes: string;
  updatedAt: string;
}

const DEFAULT_STORED_MANUAL_CONFIG: StoredManualConfig = {
  venueName: 'ONDAVIVA - Espetaculo Principal',
  operatorName: 'Tecnico de Iluminacao',
  customNotes:
    'Verificar sempre o terminador DMX de 120 Ohm no ultimo equipamento da linha (AF-250 CH 153). Manter o portatil ligado a corrente eletrica com suspensao desativada durante o espetaculo.',
  updatedAt: '',
};

function loadManualConfig(): StoredManualConfig {
  try {
    if (!fs.existsSync(MANUAL_CONFIG_FILE)) {
      return {...DEFAULT_STORED_MANUAL_CONFIG};
    }
    const raw = fs.readFileSync(MANUAL_CONFIG_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredManualConfig>;
    return {
      venueName:
        typeof parsed.venueName === 'string' && parsed.venueName.trim()
          ? parsed.venueName.trim().slice(0, 120)
          : DEFAULT_STORED_MANUAL_CONFIG.venueName,
      operatorName:
        typeof parsed.operatorName === 'string' && parsed.operatorName.trim()
          ? parsed.operatorName.trim().slice(0, 120)
          : DEFAULT_STORED_MANUAL_CONFIG.operatorName,
      customNotes:
        typeof parsed.customNotes === 'string'
          ? parsed.customNotes.slice(0, 1500)
          : DEFAULT_STORED_MANUAL_CONFIG.customNotes,
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return {...DEFAULT_STORED_MANUAL_CONFIG};
  }
}

function saveManualConfig(config: StoredManualConfig): void {
  const dir = path.dirname(MANUAL_CONFIG_FILE);
  fs.mkdirSync(dir, {recursive: true, mode: 0o755});
  const tmpPath = `${MANUAL_CONFIG_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(config, null, 2), 'utf8');
  fs.renameSync(tmpPath, MANUAL_CONFIG_FILE);
}

interface StoredAdminCredentials {
  username: string;
  salt: string;
  hash: string;
  updatedAt: number;
}

function loadAdminCredentialOverride(): StoredAdminCredentials | null {
  try {
    if (!fs.existsSync(ADMIN_CREDENTIALS_FILE)) return null;
    const raw = fs.readFileSync(ADMIN_CREDENTIALS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminCredentials>;
    if (
      typeof parsed.username === 'string' &&
      parsed.username.trim().length >= 2 &&
      typeof parsed.salt === 'string' &&
      parsed.salt.length >= 16 &&
      typeof parsed.hash === 'string' &&
      /^[0-9a-f]{128}$/i.test(parsed.hash) &&
      typeof parsed.updatedAt === 'number'
    ) {
      return {
        username: parsed.username.trim(),
        salt: parsed.salt,
        hash: parsed.hash,
        updatedAt: parsed.updatedAt,
      };
    }
  } catch {
    // Ignore malformed override file and fall back to default/env credentials
  }
  return null;
}

function saveAdminCredentialOverride(record: StoredAdminCredentials): void {
  const dir = path.dirname(ADMIN_CREDENTIALS_FILE);
  fs.mkdirSync(dir, {recursive: true, mode: 0o755});
  const tmpPath = `${ADMIN_CREDENTIALS_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(record, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.renameSync(tmpPath, ADMIN_CREDENTIALS_FILE);
}

let adminCredentialOverride = loadAdminCredentialOverride();
let adminMinTokenIat = adminCredentialOverride?.updatedAt ?? 0;

interface StoredAppAccessCredential {
  salt: string;
  hash: string;
  updatedAt: number;
}

function loadAppAccessCredential(): StoredAppAccessCredential | null {
  try {
    if (!fs.existsSync(APP_ACCESS_FILE)) return null;
    const raw = fs.readFileSync(APP_ACCESS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAppAccessCredential>;
    if (
      typeof parsed.salt === 'string' &&
      parsed.salt.length >= 16 &&
      typeof parsed.hash === 'string' &&
      /^[0-9a-f]{128}$/i.test(parsed.hash) &&
      typeof parsed.updatedAt === 'number'
    ) {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        updatedAt: parsed.updatedAt,
      };
    }
  } catch {
    // Ignore malformed file; treat as unconfigured until set up
  }
  return null;
}

function saveAppAccessCredential(record: StoredAppAccessCredential): void {
  const dir = path.dirname(APP_ACCESS_FILE);
  fs.mkdirSync(dir, {recursive: true, mode: 0o755});
  const tmpPath = `${APP_ACCESS_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(record, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.renameSync(tmpPath, APP_ACCESS_FILE);
}

let appAccessCredential = loadAppAccessCredential();
let appAccessMinTokenIat = appAccessCredential?.updatedAt ?? 0;

function getAppAccessStatusPayload() {
  const usesEnvPassword = Boolean(ENV_APP_ACCESS_HASH);
  const configured = usesEnvPassword || Boolean(appAccessCredential);
  return {
    configured,
    usesEnvPassword,
    requiresSetup: !configured,
    updatedAt: usesEnvPassword ? null : (appAccessCredential?.updatedAt ?? null),
  };
}

function verifyAppAccessPassword(password: string): boolean {
  if (!password) return false;
  if (ENV_APP_ACCESS_HASH) {
    const candidate = crypto.scryptSync(password, ENV_APP_ACCESS_SALT, 64);
    return (
      candidate.length === ENV_APP_ACCESS_HASH.length &&
      crypto.timingSafeEqual(candidate, ENV_APP_ACCESS_HASH)
    );
  }
  if (!appAccessCredential) return false;
  const candidate = crypto.scryptSync(password, appAccessCredential.salt, 64);
  const expected = Buffer.from(appAccessCredential.hash, 'hex');
  return (
    candidate.length === expected.length &&
    crypto.timingSafeEqual(candidate, expected)
  );
}

function createAppAccessToken(scope: 'user' | 'admin', issuedAt = Date.now()): string {
  const iat = Math.max(issuedAt, appAccessMinTokenIat);
  const payload = Buffer.from(
    JSON.stringify({scope, iat, exp: iat + APP_ACCESS_TOKEN_TTL_MS}),
    'utf8',
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', ADMIN_SESSION_SECRET)
    .update(`app-access.${payload}`)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function getActiveAdminUsername(): string {
  if (adminCredentialOverride) {
    return adminCredentialOverride.username;
  }
  const envUser = (process.env.ADMIN_USERNAME || '').trim();
  return envUser || DEFAULT_ADMIN_USER;
}

function getRecoveryCode(): string {
  return (process.env.ADMIN_RECOVERY_CODE || '').trim();
}

function isDirectLoopbackRequest(req: express.Request): boolean {
  const hasProxyHeader = Boolean(
    req.headers['x-forwarded-for'] ||
      req.headers['x-forwarded-host'] ||
      req.headers['forwarded'],
  );
  if (hasProxyHeader) return false;
  const remoteIp = String(req.socket.remoteAddress || '').trim();
  return (
    remoteIp === '127.0.0.1' ||
    remoteIp === '::1' ||
    remoteIp === '::ffff:127.0.0.1'
  );
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyAdminCredentials(username: string, password: string): boolean {
  const normalizedInputUser = username.trim().toLowerCase();
  if (!normalizedInputUser || !password) return false;

  if (adminCredentialOverride) {
    if (
      !timingSafeTextEqual(
        normalizedInputUser,
        adminCredentialOverride.username.toLowerCase(),
      )
    ) {
      return false;
    }
    const candidate = crypto.scryptSync(
      password,
      adminCredentialOverride.salt,
      64,
    );
    const expected = Buffer.from(adminCredentialOverride.hash, 'hex');
    return (
      candidate.length === expected.length &&
      crypto.timingSafeEqual(candidate, expected)
    );
  }

  const expectedUser = (process.env.ADMIN_USERNAME || DEFAULT_ADMIN_USER).trim();
  if (!timingSafeTextEqual(normalizedInputUser, expectedUser.toLowerCase())) {
    return false;
  }

  if (ENV_ADMIN_HASH) {
    const candidate = crypto.scryptSync(password, ENV_ADMIN_SALT, 64);
    return crypto.timingSafeEqual(candidate, ENV_ADMIN_HASH);
  }

  const candidate = crypto.scryptSync(password, DEFAULT_ADMIN_SALT, 64);
  const expected = Buffer.from(DEFAULT_ADMIN_HASH, 'hex');
  return (
    candidate.length === expected.length &&
    crypto.timingSafeEqual(candidate, expected)
  );
}

function createAdminSessionToken(
  username: string,
  issuedAt = Date.now(),
): string {
  const iat = Math.max(issuedAt, adminMinTokenIat);
  const payload = Buffer.from(
    JSON.stringify({sub: username, iat, exp: iat + ADMIN_TOKEN_TTL_MS}),
    'utf8',
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', ADMIN_SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminSessionToken(token: string): {sub: string} | null {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', ADMIN_SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    ) as {sub?: string; iat?: number; exp?: number};
    if (
      !parsed.sub ||
      typeof parsed.iat !== 'number' ||
      parsed.iat < adminMinTokenIat ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return {sub: parsed.sub};
  } catch {
    return null;
  }
}

function requireAdminAuth(
  req: express.Request,
  res: express.Response,
): {sub: string} | null {
  const authHeader = String(req.headers.authorization || '');
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (!match) {
    res.status(401).json({error: 'Administrator authentication required.'});
    return null;
  }
  const session = verifyAdminSessionToken(match[1].trim());
  if (!session) {
    res.status(401).json({error: 'Invalid or expired administrator session.'});
    return null;
  }
  return session;
}

export interface SyncedShowState {
  moveFx: MoveFxState;
  colorFx: ColorFxState;
  flashFx: FlashFxState;
  beamFx: BeamFxState;
  bpm: number;
  masterDimmer: number;
  groupDimmers: GroupDimmerState;
  fixtureDimmers: Record<string, number>;
  fixtureMutes: Record<string, boolean>;
  fixtureFlashes?: Record<string, boolean>;
  fixtureColors: Record<string, string>;
  fixtureUvs?: Record<string, boolean>;
  fixtureModes?: Record<string, FixtureOperatingMode>;
  rawDmxOverrides: Record<number, number>;
  padPalette?: Array<{
    id: string;
    hex: string;
    en: string;
    pt: string;
    customName?: string;
  }>;
  padRigGroups?: Record<string, string>;
  fixtures: Fixture[];
  presets: ShowPreset[];
  activePresetId: string | null;
  banks: SceneBank[];
  activeBankId: string | null;
  activeSceneId: string | null;
  autoCycleBeats?: number;
  chases?: ChaseSequence[];
  selectedChaseId?: string | null;
}

export interface ConnectedDeviceInfo {
  id: string;
  name: string;
  role: 'windows' | 'android' | 'web';
  connectedAt: number;
  hostHardware?: {
    usbDmxConnected?: boolean;
    audioMode?: string;
  };
}

interface RoomRecord {
  id: string;
  hasAuthoritativeState: boolean;
  state: SyncedShowState;
  clients: Map<WebSocket, ConnectedDeviceInfo>;
}

function createInitialShowState(): SyncedShowState {
  const initialPreset = DEFAULT_PRESETS[0];
  return {
    moveFx: structuredClone(initialPreset.moveFx),
    colorFx: structuredClone(initialPreset.colorFx),
    beamFx: structuredClone(initialPreset.beamFx),
    flashFx: {
      blinder: false,
      strobe: false,
      strobeRate: 14,
      smoke: false,
      freeze: false,
      blackout: true,
    },
    bpm: initialPreset.bpm,
    masterDimmer: initialPreset.masterDimmer,
    groupDimmers: structuredClone(DEFAULT_GROUP_DIMMERS),
    fixtureDimmers: {},
    fixtureMutes: {},
    fixtureFlashes: {},
    fixtureColors: {},
    fixtureUvs: {},
    fixtureModes: {},
    rawDmxOverrides: {},
    fixtures: structuredClone(DEFAULT_FIXTURES),
    presets: structuredClone(DEFAULT_PRESETS),
    activePresetId: initialPreset.id,
    banks: structuredClone(DEFAULT_BANKS),
    activeBankId: DEFAULT_BANKS[0]?.id ?? null,
    activeSceneId: null,
    autoCycleBeats: 0,
    chases: structuredClone(DEFAULT_CHASES),
    selectedChaseId: DEFAULT_CHASES[0]?.id ?? null,
  };
}

const rooms = new Map<string, RoomRecord>();

function getOrCreateRoom(roomId: string): RoomRecord {
  const cleanId = (roomId || 'MAIN-SHOW').trim().toUpperCase().slice(0, 24) || 'MAIN-SHOW';
  let room = rooms.get(cleanId);
  if (!room) {
    room = {
      id: cleanId,
      hasAuthoritativeState: false,
      state: createInitialShowState(),
      clients: new Map(),
    };
    rooms.set(cleanId, room);
  }
  return room;
}

function getLanAddresses(): Array<{name: string; address: string}> {
  const ifaces = os.networkInterfaces();
  const list: Array<{name: string; address: string}> = [];
  for (const [name, entries] of Object.entries(ifaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (
        entry.family === 'IPv4' &&
        !entry.internal &&
        !entry.address.startsWith('169.254.')
      ) {
        list.push({name, address: entry.address});
      }
    }
  }
  const virtualPattern = /(vethernet|virtualbox|vbox|vmware|hyper-v|wsl|tailscale|zerotier|docker|br-|veth|tun|tap|hamachi|loopback|nordlynx|wireguard|protonvpn|cisco|anyconnect)/i;
  const wifiPattern = /(wi-?fi|wlan|wireless|sem\s*fios|airport|en0)/i;
  const score = (entry: {name: string; address: string}) => {
    let s = 0;
    if (entry.address.startsWith('192.168.')) s += 30;
    else if (entry.address.startsWith('10.')) s += 20;
    else s += 10;
    if (wifiPattern.test(entry.name)) s += 25;
    if (virtualPattern.test(entry.name) || entry.address.startsWith('192.168.56.')) s -= 40;
    return s;
  };
  list.sort((a, b) => score(b) - score(a));
  return list;
}

// Art-Net UDP Transmitter (Port 6454) for Windows -> Physical DMX Nodes
interface ArtNetConfig {
  enabled: boolean;
  targetIp: string;
  universe: number;
  roomId: string;
  packetsSent: number;
  lastError: string | null;
}

const artNetConfig: ArtNetConfig = {
  enabled: false,
  targetIp: '255.255.255.255',
  universe: 0,
  roomId: 'MAIN-SHOW',
  packetsSent: 0,
  lastError: null,
};

let artNetSocket: dgram.Socket | null = null;
let artNetSequence = 1;
const serverStartTime = Date.now();

function ensureArtNetSocket(): dgram.Socket {
  if (!artNetSocket) {
    artNetSocket = dgram.createSocket('udp4');
    artNetSocket.on('error', (err) => {
      artNetConfig.lastError = err.message;
    });
    artNetSocket.bind(() => {
      try {
        artNetSocket?.setBroadcast(true);
      } catch {
        // Ignore broadcast flag errors on restricted sandboxes
      }
    });
  }
  return artNetSocket;
}

function buildArtDmxPacket(universe: number, dmx512: Uint8Array, sequence: number): Buffer {
  // Art-Net 4 ArtDmx packet: 18-byte header + 512 bytes DMX data = 530 bytes
  const packet = Buffer.alloc(18 + 512);
  packet.write('Art-Net\0', 0, 'ascii'); // ID (8 bytes)
  packet.writeUInt16LE(0x5000, 8); // OpDmx (0x5000 little-endian)
  packet.writeUInt16BE(14, 10); // Protocol version 14 (big-endian)
  packet[12] = sequence & 0xff; // Sequence (1..255)
  packet[13] = 0; // Physical port
  packet.writeUInt16LE(universe & 0x7fff, 14); // SubUni + Net
  packet.writeUInt16BE(512, 16); // Data length (512)
  Buffer.from(dmx512).copy(packet, 18, 0, 512);
  return packet;
}

let artNetTimer: ReturnType<typeof setInterval> | null = null;

function syncArtNetLoop() {
  if (artNetConfig.enabled && !artNetTimer) {
    artNetTimer = setInterval(() => {
      if (!artNetConfig.enabled) return;
      const room = rooms.get(artNetConfig.roomId);
      if (!room) return;
      const s = room.state;
      if (s.flashFx.freeze) return;

      const elapsedSec = (Date.now() - serverStartTime) / 1000;
      const {universe} = computeDmxFrame({
        fixtures: s.fixtures,
        moveFx: s.moveFx,
        colorFx: s.colorFx,
        flashFx: s.flashFx,
        beamFx: s.beamFx,
        bpm: s.bpm,
        masterDimmer: s.masterDimmer,
        groupDimmers: s.groupDimmers,
        fixtureDimmers: s.fixtureDimmers,
        fixtureMutes: s.fixtureMutes,
        fixtureFlashes: s.fixtureFlashes,
        fixtureColors: s.fixtureColors,
        fixtureUvs: s.fixtureUvs,
        fixtureModes: s.fixtureModes,
        rawDmxOverrides: s.rawDmxOverrides,
        timeSec: elapsedSec,
        audioEnergy: 0,
        audioPulseActive: false,
      });

      const sock = ensureArtNetSocket();
      const pkt = buildArtDmxPacket(artNetConfig.universe, universe, artNetSequence);
      artNetSequence = artNetSequence >= 255 ? 1 : artNetSequence + 1;

      sock.send(pkt, 0, pkt.length, 6454, artNetConfig.targetIp, (err) => {
        if (err) {
          artNetConfig.lastError = err.message;
        } else {
          artNetConfig.lastError = null;
          artNetConfig.packetsSent += 1;
        }
      });
    }, 25);
  } else if (!artNetConfig.enabled && artNetTimer) {
    clearInterval(artNetTimer);
    artNetTimer = null;
  }
}

function openWindowsAppWindow(targetUrl: string): void {
  if (process.platform !== 'win32') return;
  const profileDir = path.join(APP_ROOT_DIR, 'WebProfile');
  try {
    fs.mkdirSync(profileDir, {recursive: true});
  } catch {
    // ignore
  }
  const launcherExe = path.join(APP_ROOT_DIR, 'LightVianaDMX.exe');
  if (fs.existsSync(launcherExe)) {
    const child = spawn(launcherExe, [], {
      cwd: APP_ROOT_DIR,
      detached: true,
      stdio: 'ignore',
    });
    child.unref();
    return;
  }
  const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
  const programFilesX86 =
    process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const localAppData = process.env.LocalAppData || '';
  const candidates = [
    path.join(programFiles, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(programFilesX86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(programFiles, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(programFilesX86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    localAppData
      ? path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe')
      : '',
  ].filter(Boolean);
  const browser = candidates.find((p) => fs.existsSync(p));
  if (browser) {
    const child = spawn(
      browser,
      [`--app=${targetUrl}`, `--user-data-dir=${profileDir}`, '--new-window'],
      {
        cwd: APP_ROOT_DIR,
        detached: true,
        stdio: 'ignore',
      },
    );
    child.unref();
    return;
  }
  const fallback = spawn('explorer.exe', [targetUrl], {
    cwd: APP_ROOT_DIR,
    detached: true,
    stdio: 'ignore',
  });
  fallback.unref();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  const standardJsonParser = express.json({limit: '2mb'});
  const largeJsonParser = express.json({limit: '16mb'});
  app.use((req, res, next) => {
    if (
      req.path === '/api/ai/parse-fixture-manual' ||
      req.path.startsWith('/api/admin/download/') ||
      req.path === '/api/admin/backup-archive-prepare'
    ) {
      largeJsonParser(req, res, next);
      return;
    }
    standardJsonParser(req, res, next);
  });

  // Allow Android tablets running offline/standalone to talk to local LAN host APIs,
  // while keeping admin and package download routes restricted from wildcard CORS.
  app.use('/api', (req, res, next) => {
    const isSensitiveRoute =
      req.path.startsWith('/admin') || req.path.startsWith('/download');
    const origin = String(req.headers.origin || '').trim();
    if (isSensitiveRoute) {
      const reqHost = String(
        req.headers['x-forwarded-host'] || req.headers.host || '',
      )
        .split(',')[0]
        .trim()
        .toLowerCase();
      let isSameOrLoopbackOrigin = false;
      if (origin) {
        try {
          const parsed = new URL(origin);
          const originHost = parsed.host.toLowerCase();
          isSameOrLoopbackOrigin =
            (Boolean(reqHost) && originHost === reqHost) ||
            parsed.hostname === 'localhost' ||
            parsed.hostname === '127.0.0.1';
        } catch {
          isSameOrLoopbackOrigin = false;
        }
      }
      if (isSameOrLoopbackOrigin && origin) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
      }
    } else {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader(
      'Access-Control-Expose-Headers',
      'Content-Disposition, X-App-Version, X-Next-App-Version, X-Installer-Method, X-Backup-File-Count',
    );
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({status: 'ok', app: 'lightviana-host', platform: os.platform(), port: PORT});
  });

  app.post('/api/host/shutdown', (req, res) => {
    const remoteIp = String(req.socket.remoteAddress || '').trim();
    const isLocal =
      remoteIp === '127.0.0.1' ||
      remoteIp === '::1' ||
      remoteIp === '::ffff:127.0.0.1';
    if (!isLocal) {
      res.status(403).json({error: 'Forbidden'});
      return;
    }
    res.json({status: 'shutting-down'});
    setTimeout(() => {
      process.emit('SIGTERM');
    }, 100);
  });

  const isAisDevHost = (hostOrUrl: string): boolean =>
    /^(?:https?:\/\/)?ais-dev-/i.test(hostOrUrl.trim());

  const isLoopbackHost = (hostOrUrl: string): boolean =>
    /^(?:https?:\/\/)?(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(
      hostOrUrl.trim(),
    );

  const toSharedPreUrl = (devHostOrUrl: string): string => {
    const cleanHost = devHostOrUrl
      .trim()
      .replace(/^https?:\/\//i, '')
      .replace(/\/.*$/, '')
      .replace(/^ais-dev-/i, 'ais-pre-');
    return cleanHost ? `https://${cleanHost}` : '';
  };

  let sharedProbeCache: {url: string; reachable: boolean; checkedAt: number} | null =
    null;

  const probeSharedCloudUrl = async (candidateBase: string): Promise<boolean> => {
    const now = Date.now();
    if (
      sharedProbeCache &&
      sharedProbeCache.url === candidateBase &&
      now - sharedProbeCache.checkedAt < 30_000
    ) {
      return sharedProbeCache.reachable;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1200);
    let reachable = false;
    try {
      const r = await fetch(`${candidateBase}/api/health`, {
        signal: ctrl.signal,
        headers: {Accept: 'application/json'},
      });
      reachable = r.ok;
    } catch {
      reachable = false;
    } finally {
      clearTimeout(timer);
    }
    sharedProbeCache = {url: candidateBase, reachable, checkedAt: now};
    return reachable;
  };

  app.get('/api/network-info', async (req, res) => {
    const roomId = String(req.query.room || 'MAIN-SHOW').toUpperCase();
    const lanIps = getLanAddresses();
    const requestedIp = typeof req.query.ip === 'string' ? req.query.ip.trim() : '';
    const matchedIp = lanIps.find((entry) => entry.address === requestedIp)?.address;
    const primaryLan = matchedIp || lanIps[0]?.address || null;
    const reqHost = String(
      req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`,
    )
      .split(',')[0]
      .trim();
    const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const protocol = forwardedProto === 'https' ? 'https' : 'http';
    const rawEnvAppUrl = (process.env.APP_URL || '').trim();
    const envAppUrl =
      rawEnvAppUrl && rawEnvAppUrl !== 'MY_APP_URL'
        ? rawEnvAppUrl.replace(/\/+$/, '')
        : '';

    const sharedCandidateUrl =
      envAppUrl && isAisDevHost(envAppUrl)
        ? toSharedPreUrl(envAppUrl)
        : isAisDevHost(reqHost)
          ? toSharedPreUrl(reqHost)
          : '';

    let publicOrigin = '';
    if (!isAisDevHost(reqHost) && !isLoopbackHost(reqHost)) {
      publicOrigin = `${protocol}://${reqHost}`;
    } else if (envAppUrl && !isAisDevHost(envAppUrl) && !isLoopbackHost(envAppUrl)) {
      publicOrigin = envAppUrl;
    }

    let tabletUrl = '';
    let qrTargetKind: 'lan' | 'cloud' | 'blocked-dev-proxy' | 'no-network' = 'no-network';
    let devProxyBlocked = false;

    if (primaryLan) {
      tabletUrl = `http://${primaryLan}:${PORT}/?room=${encodeURIComponent(roomId)}&mode=tablet`;
      qrTargetKind = 'lan';
    } else if (publicOrigin) {
      tabletUrl = `${publicOrigin}/?room=${encodeURIComponent(roomId)}&mode=tablet`;
      qrTargetKind = 'cloud';
    } else if (sharedCandidateUrl && (await probeSharedCloudUrl(sharedCandidateUrl))) {
      publicOrigin = sharedCandidateUrl;
      tabletUrl = `${sharedCandidateUrl}/?room=${encodeURIComponent(roomId)}&mode=tablet`;
      qrTargetKind = 'cloud';
    } else if (isAisDevHost(reqHost) || isAisDevHost(envAppUrl)) {
      const fallbackPreviewOrigin =
        envAppUrl || `${protocol}://${reqHost}`;
      tabletUrl = `${fallbackPreviewOrigin.replace(/\/+$/, '')}/?room=${encodeURIComponent(roomId)}&mode=tablet`;
      devProxyBlocked = true;
      qrTargetKind = 'blocked-dev-proxy';
    }

    let qrSvg = '';
    let qrDataUrl = '';
    if (tabletUrl) {
      try {
        qrSvg = await QRCode.toString(tabletUrl, {
          type: 'svg',
          margin: 2,
          width: 220,
          color: {dark: '#090C12', light: '#FFFFFF'},
        });
      } catch {
        qrSvg = '';
      }
      try {
        qrDataUrl = await QRCode.toDataURL(tabletUrl, {
          margin: 2,
          width: 220,
          color: {dark: '#090C12', light: '#FFFFFF'},
        });
      } catch {
        qrDataUrl = '';
      }
    }

    res.json({
      hostname: os.hostname(),
      platform: os.platform(),
      port: PORT,
      lanIps,
      selectedIp: primaryLan,
      appUrl: publicOrigin,
      tabletUrl,
      qrTargetKind,
      devProxyBlocked,
      sharedCandidateUrl,
      qrSvg,
      qrDataUrl,
    });
  });

  app.get('/api/artnet/config', (_req, res) => {
    res.json(artNetConfig);
  });

  app.post('/api/artnet/config', (req, res) => {
    const body = req.body as Partial<ArtNetConfig>;
    if (typeof body.enabled === 'boolean') artNetConfig.enabled = body.enabled;
    if (typeof body.targetIp === 'string' && body.targetIp.trim()) {
      artNetConfig.targetIp = body.targetIp.trim();
    }
    if (typeof body.universe === 'number') {
      artNetConfig.universe = Math.max(0, Math.min(15, Math.floor(body.universe)));
    }
    if (typeof body.roomId === 'string' && body.roomId.trim()) {
      artNetConfig.roomId = body.roomId.trim().toUpperCase();
    }
    if (artNetConfig.enabled) {
      ensureArtNetSocket();
    }
    syncArtNetLoop();
    res.json(artNetConfig);
  });

  // Art-Net 4 / ANSI E1.20 RDM Autodiscovery Endpoint
  app.post('/api/rdm/discover', async (req, res) => {
    const body = (req.body || {}) as {
      targetIp?: string;
      universe?: number;
      flushTod?: boolean;
      timeoutMs?: number;
    };
    const targetIp =
      typeof body.targetIp === 'string' && body.targetIp.trim()
        ? body.targetIp.trim()
        : artNetConfig.targetIp || '255.255.255.255';
    const universe = Math.max(
      0,
      Math.min(15, Math.floor(Number(body.universe ?? artNetConfig.universe ?? 0))),
    );
    const flushTod = Boolean(body.flushTod);
    const timeoutMs = Math.max(400, Math.min(4000, Number(body.timeoutMs ?? 1100)));

    const startedAt = Date.now();
    const protocolLog: RdmProtocolLogEntry[] = [];
    const pushLog = (
      direction: RdmProtocolLogEntry['direction'],
      protocol: RdmProtocolLogEntry['protocol'],
      summary: string,
    ) => {
      protocolLog.push({
        id: `log-${protocolLog.length}-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('pt-PT', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        direction,
        protocol,
        summary,
      });
    };

    const nodesByIp = new Map<string, RdmNodeInfo>();
    const uidOrigin = new Map<string, {nodeIp: string; universe: number}>();
    const deviceMeta = new Map<
      string,
      {
        info?: ReturnType<typeof parseRdmDeviceInfo>;
        manufacturerLabel?: string;
        modelDescription?: string;
        deviceLabel?: string;
      }
    >();

    const sock = dgram.createSocket({type: 'udp4', reuseAddr: true});
    let txCounter = 1;
    const nextTx = () => {
      txCounter = (txCounter % 254) + 1;
      return txCounter;
    };

    const sendUdp = (payload: Uint8Array, ip: string) =>
      new Promise<void>((resolve) => {
        sock.send(Buffer.from(payload), 0, payload.length, 6454, ip, () => resolve());
      });

    try {
      await new Promise<void>((resolve) => {
        const onError = () => {
          // Fallback to ephemeral port if 6454 is already bound
          try {
            sock.bind(0, () => {
              try {
                sock.setBroadcast(true);
              } catch {
                // ignore
              }
              resolve();
            });
          } catch {
            resolve();
          }
        };
        sock.once('error', onError);
        sock.bind(6454, () => {
          sock.removeListener('error', onError);
          try {
            sock.setBroadcast(true);
          } catch {
            // ignore
          }
          resolve();
        });
      });

      const queryUidDetails = async (uid: string, nodeIp: string, uni: number) => {
        const pids = [
          RDM_PID.DEVICE_INFO,
          RDM_PID.MANUFACTURER_LABEL,
          RDM_PID.DEVICE_MODEL_DESCRIPTION,
          RDM_PID.DEVICE_LABEL,
        ];
        for (const pid of pids) {
          const rdmPayload = buildRdmPacket({
            destUid: uid,
            transactionNumber: nextTx(),
            commandClass: RDM_COMMAND_CLASS.GET_COMMAND,
            pid,
            includeStartCode: false,
          });
          const artRdm = buildArtRdmPacket(uni, rdmPayload);
          await sendUdp(artRdm, nodeIp);
        }
        pushLog(
          'TX',
          'RDM',
          `GET:DEVICE_INFO + LABELS para UID ${uid} via ${nodeIp} (Uni ${uni})`,
        );
      };

      sock.on('message', (msg, rinfo) => {
        const bytes = new Uint8Array(msg);

        const pollReply = parseArtPollReply(bytes, rinfo.address);
        if (pollReply) {
          nodesByIp.set(rinfo.address, pollReply);
          pushLog(
            'RX',
            'ArtPoll',
            `ArtPollReply de ${rinfo.address} (${pollReply.shortName} · RDM=${
              pollReply.rdmSupported ? 'Sim' : 'Não'
            })`,
          );
          return;
        }

        const todData = parseArtTodData(bytes);
        if (todData) {
          pushLog(
            'RX',
            'ArtTod',
            `OpTodData de ${rinfo.address} · Uni ${todData.universe} · ${todData.uids.length} UID(s)`,
          );
          for (const uid of todData.uids) {
            if (!uidOrigin.has(uid)) {
              uidOrigin.set(uid, {nodeIp: rinfo.address, universe: todData.universe});
              void queryUidDetails(uid, rinfo.address, todData.universe);
            }
          }
          return;
        }

        const rdmResp = parseArtRdmResponse(bytes);
        if (rdmResp && rdmResp.checksumValid) {
          const entry = deviceMeta.get(rdmResp.sourceUid) || {};
          if (rdmResp.pid === RDM_PID.DEVICE_INFO) {
            entry.info = parseRdmDeviceInfo(rdmResp.data);
            pushLog(
              'RX',
              'RDM',
              `DEVICE_INFO ${rdmResp.sourceUid}: ${entry.info?.dmxFootprint ?? '?'}ch @ CH ${
                entry.info?.dmxStartAddress ?? '?'
              }`,
            );
          } else if (rdmResp.pid === RDM_PID.MANUFACTURER_LABEL) {
            entry.manufacturerLabel = decodeRdmAsciiString(rdmResp.data);
          } else if (rdmResp.pid === RDM_PID.DEVICE_MODEL_DESCRIPTION) {
            entry.modelDescription = decodeRdmAsciiString(rdmResp.data);
          } else if (rdmResp.pid === RDM_PID.DEVICE_LABEL) {
            entry.deviceLabel = decodeRdmAsciiString(rdmResp.data);
          }
          deviceMeta.set(rdmResp.sourceUid, entry);
        }
      });

      await sendUdp(buildArtPollPacket(), targetIp);
      pushLog('TX', 'ArtPoll', `OpPoll enviado para ${targetIp}:6454`);

      if (flushTod) {
        await sendUdp(buildArtTodControlFlushPacket(universe), targetIp);
        pushLog('TX', 'ArtTod', `OpTodControl (AtcFlush) enviado para Universo ${universe}`);
        await new Promise((r) => setTimeout(r, 150));
      }

      await sendUdp(buildArtTodRequestPacket(universe), targetIp);
      pushLog('TX', 'ArtTod', `OpTodRequest (TodFull) enviado para Universo ${universe}`);

      await new Promise((r) => setTimeout(r, timeoutMs));

      if (uidOrigin.size === 0) {
        pushLog(
          'INFO',
          'ArtTod',
          `Sem respostas RDM em ${targetIp}:6454 (${timeoutMs} ms). Verifica se o nó Art-Net/RDM está ligado na mesma rede.`,
        );
      }
    } catch (err) {
      pushLog(
        'INFO',
        'RDM',
        err instanceof Error ? err.message : 'Erro na sondagem UDP Art-RDM.',
      );
    } finally {
      try {
        sock.close();
      } catch {
        // ignore
      }
    }

    const devices: RdmDiscoveredDevice[] = Array.from(uidOrigin.entries()).map(
      ([uid, origin]) => {
        const meta = deviceMeta.get(uid);
        const info = meta?.info;
        const mfgId = parseInt(uid.slice(0, 4), 16) || 0;
        const cat = mapRdmCategoryToFixture(info?.productCategory ?? 0x0104);
        return {
          uid,
          manufacturerId: mfgId,
          manufacturerLabel: meta?.manufacturerLabel || `Mfg 0x${uid.slice(0, 4)}`,
          modelId: info?.modelId ?? 0,
          modelDescription: meta?.modelDescription || 'RDM Responder',
          deviceLabel: meta?.deviceLabel || '',
          productCategory: info?.productCategory ?? 0x0104,
          productCategoryName: cat.categoryName,
          dmxFootprint: info?.dmxFootprint ?? 7,
          dmxStartAddress: info?.dmxStartAddress ?? 1,
          currentPersonality: info?.currentPersonality ?? 1,
          personalityCount: info?.personalityCount ?? 1,
          softwareVersion: info?.softwareVersion ?? 'v1.0',
          suggestedType: cat.type,
          suggestedGroup: cat.group,
          identifying: false,
          sourceNodeIp: origin.nodeIp,
          sourceUniverse: origin.universe,
        };
      },
    );

    const response: RdmDiscoveryResult = {
      transport: 'artnet-rdm',
      targetIp,
      universe,
      elapsedMs: Date.now() - startedAt,
      nodesFound: Array.from(nodesByIp.values()),
      devices,
      protocolLog,
    };

    res.json(response);
  });

  app.post('/api/rdm/identify', async (req, res) => {
    const body = (req.body || {}) as {
      targetIp?: string;
      universe?: number;
      uid?: string;
      active?: boolean;
    };
    if (!body.uid) {
      res.status(400).json({error: 'UID RDM obrigatório.'});
      return;
    }
    const targetIp =
      typeof body.targetIp === 'string' && body.targetIp.trim()
        ? body.targetIp.trim()
        : artNetConfig.targetIp || '255.255.255.255';
    const universe = Math.max(0, Math.min(15, Math.floor(Number(body.universe ?? 0))));
    const sock = ensureArtNetSocket();
    const pkt = buildArtRdmPacket(
      universe,
      buildRdmPacket({
        destUid: body.uid,
        transactionNumber: 1,
        commandClass: RDM_COMMAND_CLASS.SET_COMMAND,
        pid: RDM_PID.IDENTIFY_DEVICE,
        data: new Uint8Array([body.active ? 1 : 0]),
        includeStartCode: false,
      }),
    );
    sock.send(Buffer.from(pkt), 0, pkt.length, 6454, targetIp, (err) => {
      if (err) {
        res.status(502).json({error: err.message});
      } else {
        res.json({ok: true, uid: body.uid, active: Boolean(body.active)});
      }
    });
  });

  app.post('/api/rdm/set-address', async (req, res) => {
    const body = (req.body || {}) as {
      targetIp?: string;
      universe?: number;
      uid?: string;
      startAddress?: number;
    };
    const startAddress = Math.max(1, Math.min(512, Math.floor(Number(body.startAddress ?? 1))));
    if (!body.uid) {
      res.status(400).json({error: 'UID RDM obrigatório.'});
      return;
    }
    const targetIp =
      typeof body.targetIp === 'string' && body.targetIp.trim()
        ? body.targetIp.trim()
        : artNetConfig.targetIp || '255.255.255.255';
    const universe = Math.max(0, Math.min(15, Math.floor(Number(body.universe ?? 0))));
    const sock = ensureArtNetSocket();
    const pkt = buildArtRdmPacket(
      universe,
      buildRdmPacket({
        destUid: body.uid,
        transactionNumber: 2,
        commandClass: RDM_COMMAND_CLASS.SET_COMMAND,
        pid: RDM_PID.DMX_START_ADDRESS,
        data: new Uint8Array([(startAddress >> 8) & 0xff, startAddress & 0xff]),
        includeStartCode: false,
      }),
    );
    sock.send(Buffer.from(pkt), 0, pkt.length, 6454, targetIp, (err) => {
      if (err) {
        res.status(502).json({error: err.message});
      } else {
        res.json({ok: true, uid: body.uid, startAddress});
      }
    });
  });

  app.get('/api/windows-launcher', (req, res) => {
    if (!requireAdminAuth(req, res)) return;
    const batPath = path.join(APP_ROOT_DIR, 'Start-LightViana-Windows.bat');
    if (fs.existsSync(batPath)) {
      res.download(batPath, 'Start-LightViana-Windows.bat');
    } else {
      res.status(404).json({error: 'Launcher file not found'});
    }
  });

  const resolveFixturesForDownload = (req: express.Request) => {
    const bodyFixtures = (req.body as {fixtures?: unknown} | undefined)?.fixtures;
    if (Array.isArray(bodyFixtures) && bodyFixtures.length > 0) {
      return sanitizeFixturesForPackage(bodyFixtures);
    }
    const room = getOrCreateRoom('MAIN-SHOW');
    return sanitizeFixturesForPackage(room.state.fixtures);
  };

  const resolveShowBackupForDownload = (
    req: express.Request,
  ): Record<string, unknown> | null => {
    const raw = (req.body as {showBackup?: unknown} | undefined)?.showBackup;
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      return raw as Record<string, unknown>;
    }
    return null;
  };

  const buildAndroidOfflineHtmlWithMeta = (
    versionTag: string,
    fixturesList: ReturnType<typeof resolveFixturesForDownload>,
    showBackupPayload?: Record<string, unknown> | null,
  ): Buffer => {
    const distDir = ensureBuiltDist(APP_ROOT_DIR);
    const htmlPath = path.join(distDir, 'index.html');
    const html = fs.readFileSync(htmlPath, 'utf8');
    const room = getOrCreateRoom('MAIN-SHOW');
    const bakedScript = buildBakedWindowScript({
      fixtures: fixturesList,
      showBackupPayload,
      padPalette: room.state.padPalette,
      padRigGroups: room.state.padRigGroups,
    });
    const stamped = stampHtmlWithVersion(html, versionTag, bakedScript);
    return Buffer.from(stamped, 'utf8');
  };

  app.get('/api/installer/capabilities', (_req, res) => {
    const verStatus = getPackageVersionStatus(APP_ROOT_DIR);
    res.json({
      ...getWindowsInstallerCapabilities(APP_ROOT_DIR, verStatus.nextVersionTag),
      versionStatus: verStatus,
    });
  });

  app.get('/api/download/windows-exe', async (req, res) => {
    if (!requireAdminAuth(req, res)) return;
    try {
      await ensureBuiltDistReady(APP_ROOT_DIR);
      const standaloneOnly = req.query.mode === 'standalone';
      const pendingVer = peekVersionForTarget(APP_ROOT_DIR, 'windows-exe');
      const fixturesList = resolveFixturesForDownload(req);
      const built = buildWindowsInstallerExe(APP_ROOT_DIR, {
        autoLaunch: true,
        includeServerSource: !standaloneOnly,
        fixtures: fixturesList,
        versionNumber: pendingVer.versionNumber,
        versionTag: pendingVer.versionTag,
      });
      const committed = allocateNextPackageVersion(APP_ROOT_DIR, 'windows-exe');
      res.setHeader(
        'Content-Type',
        'application/vnd.microsoft.portable-executable',
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${built.filename}"`,
      );
      res.setHeader('X-Installer-Method', built.method);
      res.setHeader('X-App-Version', committed.versionTag);
      res.setHeader('X-Next-App-Version', committed.nextVersionTag);
      res.setHeader(
        'Access-Control-Expose-Headers',
        'Content-Disposition, X-App-Version, X-Next-App-Version, X-Installer-Method',
      );
      res.setHeader('Cache-Control', 'no-store');
      res.send(built.buffer);
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to generate Windows .exe installer.',
      });
    }
  });

  app.get('/api/download/android-offline', async (req, res) => {
    if (!requireAdminAuth(req, res)) return;
    try {
      await ensureBuiltDistReady(APP_ROOT_DIR);
      const pendingVer = peekVersionForTarget(APP_ROOT_DIR, 'android-offline');
      const fixturesList = resolveFixturesForDownload(req);
      const htmlBuf = buildAndroidOfflineHtmlWithMeta(
        pendingVer.versionTag,
        fixturesList,
      );
      const committed = allocateNextPackageVersion(APP_ROOT_DIR, 'android-offline');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="LightViana-DMX-Android-${committed.versionTag}.html"`,
      );
      res.setHeader('X-App-Version', committed.versionTag);
      res.setHeader('X-Next-App-Version', committed.nextVersionTag);
      res.setHeader(
        'Access-Control-Expose-Headers',
        'Content-Disposition, X-App-Version, X-Next-App-Version',
      );
      res.setHeader('Cache-Control', 'no-store');
      res.send(htmlBuf);
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to export standalone Android console.',
      });
    }
  });

  // App Entry Password Gate (WelcomeScreen) — verified strictly on server
  app.get('/api/app-access/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(getAppAccessStatusPayload());
  });

  app.post('/api/app-access/setup', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const record = appAccessAttempts.get(clientIp);
    if (record && record.resetAt > now && record.count >= MAX_ADMIN_ATTEMPTS) {
      res
        .status(429)
        .json({error: 'Too many attempts. Try again in a few minutes.'});
      return;
    }

    if (ENV_APP_ACCESS_HASH || appAccessCredential) {
      res.status(403).json({
        code: 'ALREADY_CONFIGURED',
        error: 'App entry password is already configured.',
      });
      return;
    }

    const body = (req.body || {}) as {password?: unknown};
    const password = typeof body.password === 'string' ? body.password : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({
        code: 'INVALID_PASSWORD',
        error: 'Password must be between 6 and 128 characters.',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    const updatedAt = Math.max(now, appAccessMinTokenIat + 1);
    const nextRecord: StoredAppAccessCredential = {salt, hash, updatedAt};

    try {
      saveAppAccessCredential(nextRecord);
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to save app entry password.',
      });
      return;
    }

    appAccessCredential = nextRecord;
    appAccessMinTokenIat = updatedAt;
    appAccessAttempts.delete(clientIp);
    const token = createAppAccessToken('user', updatedAt);
    res.json({
      ok: true,
      token,
      expiresAt: updatedAt + APP_ACCESS_TOKEN_TTL_MS,
      ...getAppAccessStatusPayload(),
    });
  });

  app.post('/api/app-access/verify', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const record = appAccessAttempts.get(clientIp);
    if (record && record.resetAt > now && record.count >= MAX_ADMIN_ATTEMPTS) {
      res
        .status(429)
        .json({error: 'Too many attempts. Try again in a few minutes.'});
      return;
    }

    const body = (req.body || {}) as {
      mode?: unknown;
      username?: unknown;
      password?: unknown;
    };
    const mode = body.mode === 'admin' ? 'admin' : 'password';
    const username = typeof body.username === 'string' ? body.username : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (mode === 'admin') {
      if (!verifyAdminCredentials(username, password)) {
        const nextRecord =
          record && record.resetAt > now
            ? {count: record.count + 1, resetAt: record.resetAt}
            : {count: 1, resetAt: now + ADMIN_RATE_WINDOW_MS};
        appAccessAttempts.set(clientIp, nextRecord);
        res.status(401).json({
          code: 'INVALID_ADMIN',
          error: 'Invalid administrator credentials.',
        });
        return;
      }
      appAccessAttempts.delete(clientIp);
      const token = createAppAccessToken('admin', now);
      res.json({
        ok: true,
        scope: 'admin',
        token,
        expiresAt: now + APP_ACCESS_TOKEN_TTL_MS,
      });
      return;
    }

    if (!ENV_APP_ACCESS_HASH && !appAccessCredential) {
      res.status(409).json({
        code: 'SETUP_REQUIRED',
        error: 'App entry password has not been set up yet.',
      });
      return;
    }

    if (!verifyAppAccessPassword(password)) {
      const nextRecord =
        record && record.resetAt > now
          ? {count: record.count + 1, resetAt: record.resetAt}
          : {count: 1, resetAt: now + ADMIN_RATE_WINDOW_MS};
      appAccessAttempts.set(clientIp, nextRecord);
      res.status(401).json({
        code: 'INVALID_PASSWORD',
        error: 'Incorrect password.',
      });
      return;
    }

    appAccessAttempts.delete(clientIp);
    const token = createAppAccessToken('user', now);
    res.json({
      ok: true,
      scope: 'user',
      token,
      expiresAt: now + APP_ACCESS_TOKEN_TTL_MS,
    });
  });

  app.get('/api/admin/app-password/status', (req, res) => {
    const session = requireAdminAuth(req, res);
    if (!session) return;
    res.setHeader('Cache-Control', 'no-store');
    res.json(getAppAccessStatusPayload());
  });

  app.post('/api/admin/app-password', (req, res) => {
    const session = requireAdminAuth(req, res);
    if (!session) return;
    res.setHeader('Cache-Control', 'no-store');

    if (ENV_APP_ACCESS_HASH) {
      res.status(409).json({
        code: 'ENV_OVERRIDE_ACTIVE',
        error:
          'APP_ACCESS_PASSWORD is set in server environment Secrets and overrides saved changes.',
      });
      return;
    }

    const body = (req.body || {}) as {newPassword?: unknown};
    const newPassword =
      typeof body.newPassword === 'string' ? body.newPassword : '';
    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({
        code: 'INVALID_PASSWORD',
        error: 'New password must be between 6 and 128 characters.',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(newPassword, salt, 64).toString('hex');
    const updatedAt = Math.max(Date.now(), appAccessMinTokenIat + 1);
    const nextRecord: StoredAppAccessCredential = {salt, hash, updatedAt};

    try {
      saveAppAccessCredential(nextRecord);
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to save app entry password.',
      });
      return;
    }

    appAccessCredential = nextRecord;
    appAccessMinTokenIat = updatedAt;
    res.json({
      ok: true,
      ...getAppAccessStatusPayload(),
    });
  });

  // Administrator Mode: Authentication + Windows / Android full package downloads
  app.get('/api/admin/auth-info', (req, res) => {
    res.json({
      usernameHint: getActiveAdminUsername(),
      hasCustomCredentials: Boolean(adminCredentialOverride),
      hasEnvPassword: Boolean(ENV_ADMIN_HASH),
      canLocalReset: isDirectLoopbackRequest(req),
      hasRecoveryCode: Boolean(getRecoveryCode()),
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const record = adminLoginAttempts.get(clientIp);
    if (record && record.resetAt > now && record.count >= MAX_ADMIN_ATTEMPTS) {
      res
        .status(429)
        .json({error: 'Too many login attempts. Try again in a few minutes.'});
      return;
    }

    const body = (req.body || {}) as {username?: unknown; password?: unknown};
    const username = typeof body.username === 'string' ? body.username : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!verifyAdminCredentials(username, password)) {
      const nextRecord =
        record && record.resetAt > now
          ? {count: record.count + 1, resetAt: record.resetAt}
          : {count: 1, resetAt: now + ADMIN_RATE_WINDOW_MS};
      adminLoginAttempts.set(clientIp, nextRecord);
      res.status(401).json({error: 'Invalid administrator credentials.'});
      return;
    }

    adminLoginAttempts.delete(clientIp);
    const canonicalUser = getActiveAdminUsername();
    const token = createAdminSessionToken(canonicalUser);
    res.json({
      token,
      username: canonicalUser,
      expiresAt: now + ADMIN_TOKEN_TTL_MS,
      versionStatus: getPackageVersionStatus(APP_ROOT_DIR),
    });
  });

  app.get('/api/admin/status', (req, res) => {
    const session = requireAdminAuth(req, res);
    if (!session) return;
    res.json({
      authenticated: true,
      username: session.sub,
      versionStatus: getPackageVersionStatus(APP_ROOT_DIR),
    });
  });

  app.post('/api/admin/version/bump', (req, res) => {
    const session = requireAdminAuth(req, res);
    if (!session) return;
    const versionStatus = bumpPackageVersion(APP_ROOT_DIR);
    res.json({versionStatus});
  });

  app.get('/api/admin/manual-config', (req, res) => {
    const session = requireAdminAuth(req, res);
    if (!session) return;
    res.json({config: loadManualConfig()});
  });

  app.post('/api/admin/manual-config', (req, res) => {
    const session = requireAdminAuth(req, res);
    if (!session) return;
    const body = (req.body || {}) as {
      venueName?: unknown;
      operatorName?: unknown;
      customNotes?: unknown;
    };
    const nextConfig: StoredManualConfig = {
      venueName:
        typeof body.venueName === 'string' && body.venueName.trim()
          ? body.venueName.trim().slice(0, 120)
          : DEFAULT_STORED_MANUAL_CONFIG.venueName,
      operatorName:
        typeof body.operatorName === 'string' && body.operatorName.trim()
          ? body.operatorName.trim().slice(0, 120)
          : DEFAULT_STORED_MANUAL_CONFIG.operatorName,
      customNotes:
        typeof body.customNotes === 'string'
          ? body.customNotes.slice(0, 1500)
          : '',
      updatedAt: new Date().toISOString(),
    };
    try {
      saveManualConfig(nextConfig);
      res.json({config: nextConfig});
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to save manual configuration.',
      });
    }
  });

  app.post('/api/admin/change-password', (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const record = adminLoginAttempts.get(clientIp);
    if (record && record.resetAt > now && record.count >= MAX_ADMIN_ATTEMPTS) {
      res
        .status(429)
        .json({error: 'Too many attempts. Try again in a few minutes.'});
      return;
    }

    const body = (req.body || {}) as {
      mode?: unknown;
      username?: unknown;
      currentPassword?: unknown;
      recoveryCode?: unknown;
      newUsername?: unknown;
      newPassword?: unknown;
    };

    const mode =
      body.mode === 'recovery' || body.mode === 'local-reset'
        ? body.mode
        : 'current';
    const loginUsername =
      typeof body.username === 'string' && body.username.trim()
        ? body.username.trim()
        : getActiveAdminUsername();
    const currentPassword =
      typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const recoveryCode =
      typeof body.recoveryCode === 'string' ? body.recoveryCode.trim() : '';
    const requestedNewUsername =
      typeof body.newUsername === 'string' ? body.newUsername.trim() : '';
    const resolvedUsername = requestedNewUsername || getActiveAdminUsername();
    const newPassword =
      typeof body.newPassword === 'string' ? body.newPassword : '';

    if (
      resolvedUsername.length < 2 ||
      resolvedUsername.length > 32 ||
      /[\r\n\t\0]/.test(resolvedUsername)
    ) {
      res.status(400).json({
        code: 'INVALID_USERNAME',
        error: 'Username must be between 2 and 32 characters.',
      });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({
        code: 'INVALID_PASSWORD',
        error: 'New password must be between 6 and 128 characters.',
      });
      return;
    }

    if (mode === 'local-reset') {
      if (!isDirectLoopbackRequest(req)) {
        res.status(403).json({
          code: 'LOCAL_RESET_FORBIDDEN',
          error:
            'Direct reset is only permitted from the local Windows host console.',
        });
        return;
      }
    } else if (mode === 'recovery') {
      const configuredRecovery = getRecoveryCode();
      if (!configuredRecovery) {
        res.status(403).json({
          code: 'RECOVERY_NOT_CONFIGURED',
          error: 'Recovery code is not configured on this server.',
        });
        return;
      }
      if (!recoveryCode || !timingSafeTextEqual(recoveryCode, configuredRecovery)) {
        const nextRecord =
          record && record.resetAt > now
            ? {count: record.count + 1, resetAt: record.resetAt}
            : {count: 1, resetAt: now + ADMIN_RATE_WINDOW_MS};
        adminLoginAttempts.set(clientIp, nextRecord);
        res.status(401).json({
          code: 'INVALID_RECOVERY_CODE',
          error: 'Recovery code is invalid.',
        });
        return;
      }
    } else {
      if (!verifyAdminCredentials(loginUsername, currentPassword)) {
        const nextRecord =
          record && record.resetAt > now
            ? {count: record.count + 1, resetAt: record.resetAt}
            : {count: 1, resetAt: now + ADMIN_RATE_WINDOW_MS};
        adminLoginAttempts.set(clientIp, nextRecord);
        res.status(401).json({
          code: 'INVALID_CURRENT_PASSWORD',
          error: 'Current username or password is incorrect.',
        });
        return;
      }
    }

    adminLoginAttempts.delete(clientIp);
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(newPassword, salt, 64).toString('hex');
    const rotatedAt = Math.max(Date.now(), adminMinTokenIat + 1);
    const updatedRecord: StoredAdminCredentials = {
      username: resolvedUsername,
      salt,
      hash,
      updatedAt: rotatedAt,
    };

    try {
      saveAdminCredentialOverride(updatedRecord);
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to persist administrator credentials.',
      });
      return;
    }

    adminCredentialOverride = updatedRecord;
    adminMinTokenIat = rotatedAt;
    const token = createAdminSessionToken(resolvedUsername, rotatedAt);
    res.json({
      token,
      username: resolvedUsername,
      expiresAt: rotatedAt + ADMIN_TOKEN_TTL_MS,
      versionStatus: getPackageVersionStatus(APP_ROOT_DIR),
    });
  });

  app.post('/api/admin/credentials', (req, res) => {
    const session = requireAdminAuth(req, res);
    if (!session) return;

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const record = adminLoginAttempts.get(clientIp);
    if (record && record.resetAt > now && record.count >= MAX_ADMIN_ATTEMPTS) {
      res
        .status(429)
        .json({error: 'Too many attempts. Try again in a few minutes.'});
      return;
    }

    const body = (req.body || {}) as {
      currentPassword?: unknown;
      newUsername?: unknown;
      newPassword?: unknown;
    };
    const currentPassword =
      typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newUsername =
      typeof body.newUsername === 'string' ? body.newUsername.trim() : '';
    const newPassword =
      typeof body.newPassword === 'string' ? body.newPassword : '';

    if (
      newUsername.length < 2 ||
      newUsername.length > 32 ||
      /[\r\n\t\0]/.test(newUsername)
    ) {
      res.status(400).json({
        code: 'INVALID_USERNAME',
        error: 'Username must be between 2 and 32 characters.',
      });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({
        code: 'INVALID_PASSWORD',
        error: 'New password must be between 6 and 128 characters.',
      });
      return;
    }

    if (!verifyAdminCredentials(session.sub, currentPassword)) {
      const nextRecord =
        record && record.resetAt > now
          ? {count: record.count + 1, resetAt: record.resetAt}
          : {count: 1, resetAt: now + ADMIN_RATE_WINDOW_MS};
      adminLoginAttempts.set(clientIp, nextRecord);
      res.status(401).json({
        code: 'INVALID_CURRENT_PASSWORD',
        error: 'Current password is incorrect.',
      });
      return;
    }

    adminLoginAttempts.delete(clientIp);
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(newPassword, salt, 64).toString('hex');
    const rotatedAt = Math.max(Date.now(), adminMinTokenIat + 1);
    const updatedRecord: StoredAdminCredentials = {
      username: newUsername,
      salt,
      hash,
      updatedAt: rotatedAt,
    };

    try {
      saveAdminCredentialOverride(updatedRecord);
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to persist administrator credentials.',
      });
      return;
    }

    adminCredentialOverride = updatedRecord;
    adminMinTokenIat = rotatedAt;
    const token = createAdminSessionToken(newUsername, rotatedAt);
    res.json({
      token,
      username: newUsername,
      expiresAt: rotatedAt + ADMIN_TOKEN_TTL_MS,
    });
  });

  const handleAdminDownloadWindowsZip = async (
    req: express.Request,
    res: express.Response,
  ) => {
    if (!requireAdminAuth(req, res)) return;
    try {
      await ensureBuiltDistReady(APP_ROOT_DIR);
      const pendingVer = peekVersionForTarget(APP_ROOT_DIR, 'windows');
      const fixturesList = resolveFixturesForDownload(req);
      const showBackupPayload = resolveShowBackupForDownload(req);
      const zipBuf = buildWindowsPackageZip(APP_ROOT_DIR, {
        fixtures: fixturesList,
        showBackupPayload,
        versionTag: pendingVer.versionTag,
        versionNumber: pendingVer.versionNumber,
        includeLauncherExe: false,
      });
      const committed = allocateNextPackageVersion(APP_ROOT_DIR, 'windows');
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="LightViana-DMX-Windows-${committed.versionTag}.zip"`,
      );
      res.setHeader('X-App-Version', committed.versionTag);
      res.setHeader('X-Next-App-Version', committed.nextVersionTag);
      res.setHeader(
        'Access-Control-Expose-Headers',
        'Content-Disposition, X-App-Version, X-Next-App-Version',
      );
      res.setHeader('Cache-Control', 'no-store');
      res.send(zipBuf);
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to build Windows package.',
      });
    }
  };
  app.get('/api/admin/download/windows', handleAdminDownloadWindowsZip);
  app.post('/api/admin/download/windows', handleAdminDownloadWindowsZip);

  const handleAdminDownloadWindowsExe = async (
    req: express.Request,
    res: express.Response,
  ) => {
    if (!requireAdminAuth(req, res)) return;
    try {
      await ensureBuiltDistReady(APP_ROOT_DIR);
      const pendingVer = peekVersionForTarget(APP_ROOT_DIR, 'windows-exe');
      const fixturesList = resolveFixturesForDownload(req);
      const showBackupPayload = resolveShowBackupForDownload(req);
      const built = buildWindowsInstallerExe(APP_ROOT_DIR, {
        autoLaunch: true,
        includeServerSource: true,
        fixtures: fixturesList,
        showBackupPayload,
        versionNumber: pendingVer.versionNumber,
        versionTag: pendingVer.versionTag,
      });
      const committed = allocateNextPackageVersion(APP_ROOT_DIR, 'windows-exe');
      res.setHeader(
        'Content-Type',
        'application/vnd.microsoft.portable-executable',
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${built.filename}"`,
      );
      res.setHeader('X-Installer-Method', built.method);
      res.setHeader('X-App-Version', committed.versionTag);
      res.setHeader('X-Next-App-Version', committed.nextVersionTag);
      res.setHeader(
        'Access-Control-Expose-Headers',
        'Content-Disposition, X-App-Version, X-Next-App-Version, X-Installer-Method',
      );
      res.setHeader('Cache-Control', 'no-store');
      res.send(built.buffer);
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to build Windows .exe installer.',
      });
    }
  };
  app.get('/api/admin/download/windows-exe', handleAdminDownloadWindowsExe);
  app.post('/api/admin/download/windows-exe', handleAdminDownloadWindowsExe);

  const handleAdminDownloadAndroidZip = async (
    req: express.Request,
    res: express.Response,
  ) => {
    if (!requireAdminAuth(req, res)) return;
    try {
      await ensureBuiltDistReady(APP_ROOT_DIR);
      const pendingVer = peekVersionForTarget(APP_ROOT_DIR, 'android');
      const fixturesList = resolveFixturesForDownload(req);
      const showBackupPayload = resolveShowBackupForDownload(req);
      const zipBuf = buildAndroidPackageZip(APP_ROOT_DIR, {
        fixtures: fixturesList,
        showBackupPayload,
        versionTag: pendingVer.versionTag,
        versionNumber: pendingVer.versionNumber,
      });
      const committed = allocateNextPackageVersion(APP_ROOT_DIR, 'android');
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="LightViana-DMX-Android-${committed.versionTag}.zip"`,
      );
      res.setHeader('X-App-Version', committed.versionTag);
      res.setHeader('X-Next-App-Version', committed.nextVersionTag);
      res.setHeader(
        'Access-Control-Expose-Headers',
        'Content-Disposition, X-App-Version, X-Next-App-Version',
      );
      res.setHeader('Cache-Control', 'no-store');
      res.send(zipBuf);
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to build Android package.',
      });
    }
  };
  app.get('/api/admin/download/android', handleAdminDownloadAndroidZip);
  app.post('/api/admin/download/android', handleAdminDownloadAndroidZip);

  const handleAdminDownloadAndroidOffline = async (
    req: express.Request,
    res: express.Response,
  ) => {
    if (!requireAdminAuth(req, res)) return;
    try {
      await ensureBuiltDistReady(APP_ROOT_DIR);
      const pendingVer = peekVersionForTarget(APP_ROOT_DIR, 'android-offline');
      const fixturesList = resolveFixturesForDownload(req);
      const showBackupPayload = resolveShowBackupForDownload(req);
      const htmlBuf = buildAndroidOfflineHtmlWithMeta(
        pendingVer.versionTag,
        fixturesList,
        showBackupPayload,
      );
      const committed = allocateNextPackageVersion(APP_ROOT_DIR, 'android-offline');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="LightViana-DMX-Android-${committed.versionTag}.html"`,
      );
      res.setHeader('X-App-Version', committed.versionTag);
      res.setHeader('X-Next-App-Version', committed.nextVersionTag);
      res.setHeader(
        'Access-Control-Expose-Headers',
        'Content-Disposition, X-App-Version, X-Next-App-Version',
      );
      res.setHeader('Cache-Control', 'no-store');
      res.send(htmlBuf);
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to export standalone Android console.',
      });
    }
  };
  app.get('/api/admin/download/android-offline', handleAdminDownloadAndroidOffline);
  app.post('/api/admin/download/android-offline', handleAdminDownloadAndroidOffline);

  const handleAdminDownloadSourceBackup = (
    req: express.Request,
    res: express.Response,
  ) => {
    if (!requireAdminAuth(req, res)) return;
    try {
      const verStatus = getPackageVersionStatus(APP_ROOT_DIR);
      const versionTag =
        verStatus.currentVersionTag || verStatus.nextVersionTag || 'V.001';
      const bodyObj =
        req.body && typeof req.body === 'object' && !Array.isArray(req.body)
          ? (req.body as {showBackup?: unknown})
          : undefined;
      const rawShowBackup = bodyObj?.showBackup;
      const showBackupPayload =
        rawShowBackup &&
        typeof rawShowBackup === 'object' &&
        !Array.isArray(rawShowBackup)
          ? (rawShowBackup as Record<string, unknown>)
          : null;

      const built = buildAppSourceBackupZip(APP_ROOT_DIR, {
        versionTag,
        showBackupPayload,
      });

      const dateTag = new Date().toISOString().slice(0, 10);
      const safeVer = versionTag.replace(/[^a-zA-Z0-9._-]/g, '');
      const filename = `LightViana-DMX-FullApp-Backup-${dateTag}-${safeVer}.zip`;

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Length', String(built.buffer.length));
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${filename}"`,
      );
      res.setHeader('X-App-Version', versionTag);
      res.setHeader('X-Backup-File-Count', String(built.fileCount));
      res.setHeader(
        'Access-Control-Expose-Headers',
        'Content-Disposition, X-App-Version, X-Backup-File-Count',
      );
      res.setHeader('Cache-Control', 'no-store');
      res.end(built.buffer);
    } catch (err) {
      console.error('[source-backup] Failed to build full source backup:', err);
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to build full application source backup.',
      });
    }
  };
  app.get('/api/admin/download/source-backup', handleAdminDownloadSourceBackup);
  app.post('/api/admin/download/source-backup', handleAdminDownloadSourceBackup);

  // Resilient chunked JSON + single-use ticket download endpoints for the full source backup.
  // Avoids proxy/extension/iframe issues with large single binary POST/fetch responses.
  const SOURCE_BACKUP_CHUNK_BYTES = 384 * 1024;
  const SOURCE_BACKUP_ARCHIVE_TTL_MS = 5 * 60 * 1000;
  const SOURCE_BACKUP_TICKET_TTL_MS = 2 * 60 * 1000;
  const MAX_CACHED_ARCHIVES = 3;

  interface CachedSourceArchive {
    id: string;
    username: string;
    filename: string;
    versionTag: string;
    buffer: Buffer;
    fileCount: number;
    hasShowSnapshot: boolean;
    createdAt: number;
    expiresAt: number;
  }

  interface DownloadTicketRecord {
    archiveId: string;
    username: string;
    expiresAt: number;
  }

  const cachedSourceArchives = new Map<string, CachedSourceArchive>();
  const sourceBackupTickets = new Map<string, DownloadTicketRecord>();

  const pruneSourceArchiveCaches = () => {
    const now = Date.now();
    for (const [id, entry] of cachedSourceArchives.entries()) {
      if (entry.expiresAt <= now) {
        cachedSourceArchives.delete(id);
      }
    }
    for (const [ticket, entry] of sourceBackupTickets.entries()) {
      if (entry.expiresAt <= now || !cachedSourceArchives.has(entry.archiveId)) {
        sourceBackupTickets.delete(ticket);
      }
    }
    if (cachedSourceArchives.size > MAX_CACHED_ARCHIVES) {
      const oldest = [...cachedSourceArchives.values()].sort(
        (a, b) => a.createdAt - b.createdAt,
      );
      while (cachedSourceArchives.size > MAX_CACHED_ARCHIVES && oldest.length > 0) {
        const drop = oldest.shift();
        if (drop) cachedSourceArchives.delete(drop.id);
      }
    }
  };

  app.post('/api/admin/backup-archive-prepare', (req, res) => {
    const session = requireAdminAuth(req, res);
    if (!session) return;
    try {
      pruneSourceArchiveCaches();
      const verStatus = getPackageVersionStatus(APP_ROOT_DIR);
      const versionTag =
        verStatus.currentVersionTag || verStatus.nextVersionTag || 'V.001';
      const bodyObj =
        req.body && typeof req.body === 'object' && !Array.isArray(req.body)
          ? (req.body as {showBackup?: unknown})
          : undefined;
      const rawShowBackup = bodyObj?.showBackup;
      const showBackupPayload =
        rawShowBackup &&
        typeof rawShowBackup === 'object' &&
        !Array.isArray(rawShowBackup)
          ? (rawShowBackup as Record<string, unknown>)
          : null;

      const built = buildAppSourceBackupZip(APP_ROOT_DIR, {
        versionTag,
        showBackupPayload,
      });

      const dateTag = new Date().toISOString().slice(0, 10);
      const safeVer = versionTag.replace(/[^a-zA-Z0-9._-]/g, '');
      const filename = `LightViana-DMX-FullApp-Backup-${dateTag}-${safeVer}.zip`;
      const now = Date.now();
      const archiveId = crypto.randomBytes(16).toString('base64url');
      const downloadTicket = crypto.randomBytes(24).toString('base64url');

      cachedSourceArchives.set(archiveId, {
        id: archiveId,
        username: session.sub,
        filename,
        versionTag,
        buffer: built.buffer,
        fileCount: built.fileCount,
        hasShowSnapshot: built.hasShowSnapshot,
        createdAt: now,
        expiresAt: now + SOURCE_BACKUP_ARCHIVE_TTL_MS,
      });
      sourceBackupTickets.set(downloadTicket, {
        archiveId,
        username: session.sub,
        expiresAt: now + SOURCE_BACKUP_TICKET_TTL_MS,
      });
      pruneSourceArchiveCaches();

      const chunkCount = Math.max(
        1,
        Math.ceil(built.buffer.length / SOURCE_BACKUP_CHUNK_BYTES),
      );
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        archiveId,
        downloadTicket,
        filename,
        totalBytes: built.buffer.length,
        chunkSize: SOURCE_BACKUP_CHUNK_BYTES,
        chunkCount,
        fileCount: built.fileCount,
        hasShowSnapshot: built.hasShowSnapshot,
        versionTag,
      });
    } catch (err) {
      console.error('[source-backup] Failed to prepare backup archive:', err);
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to prepare full application source backup.',
      });
    }
  });

  app.get('/api/admin/backup-archive-chunk', (req, res) => {
    const session = requireAdminAuth(req, res);
    if (!session) return;
    pruneSourceArchiveCaches();
    const archiveId = String(req.query.id || '').trim();
    const partRaw = String(req.query.part ?? '').trim();
    const partIndex = /^\d+$/.test(partRaw) ? Number.parseInt(partRaw, 10) : -1;

    const archive = cachedSourceArchives.get(archiveId);
    if (!archive || archive.username !== session.sub) {
      res.status(404).json({error: 'Backup archive expired or not found.'});
      return;
    }

    const chunkCount = Math.max(
      1,
      Math.ceil(archive.buffer.length / SOURCE_BACKUP_CHUNK_BYTES),
    );
    if (partIndex < 0 || partIndex >= chunkCount) {
      res.status(400).json({error: 'Invalid backup chunk index.'});
      return;
    }

    const start = partIndex * SOURCE_BACKUP_CHUNK_BYTES;
    const end = Math.min(archive.buffer.length, start + SOURCE_BACKUP_CHUNK_BYTES);
    const slice = archive.buffer.subarray(start, end);

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      index: partIndex,
      chunkCount,
      byteLength: slice.length,
      data: slice.toString('base64'),
    });
  });

  app.get('/api/admin/backup-archive-file', (req, res) => {
    pruneSourceArchiveCaches();
    const ticket = String(req.query.ticket || '').trim();
    const ticketRecord = ticket ? sourceBackupTickets.get(ticket) : undefined;
    if (ticketRecord) {
      // Single-use ticket: consume immediately so it cannot be replayed
      sourceBackupTickets.delete(ticket);
      const archive = cachedSourceArchives.get(ticketRecord.archiveId);
      if (!archive || archive.username !== ticketRecord.username) {
        res.status(404).json({error: 'Backup archive expired or not found.'});
        return;
      }
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Length', String(archive.buffer.length));
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${archive.filename}"`,
      );
      res.setHeader('Cache-Control', 'no-store');
      res.end(archive.buffer);
      return;
    }
    const session = requireAdminAuth(req, res);
    if (!session) return;
    const archiveId = String(req.query.id || '').trim();
    const archive = cachedSourceArchives.get(archiveId);
    if (!archive || archive.username !== session.sub) {
      res.status(404).json({error: 'Backup archive expired or not found.'});
      return;
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Length', String(archive.buffer.length));
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${archive.filename}"`,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.end(archive.buffer);
  });

  // Online Open Fixture Library (OFL) index cache + live search
  interface OflIndexEntry {
    path: string;
    manufacturerKey: string;
    manufacturerName: string;
    fixtureSlug: string;
    displayName: string;
  }

  let oflCache: {
    fetchedAt: number;
    manufacturers: Array<{key: string; name: string}>;
    entries: OflIndexEntry[];
  } | null = null;

  async function ensureOflIndex() {
    const ONE_HOUR = 60 * 60 * 1000;
    if (oflCache && Date.now() - oflCache.fetchedAt < ONE_HOUR) {
      return oflCache;
    }
    const headers = {'User-Agent': 'LightViana-DMX-Console'};
    const [mfgRes, treeRes] = await Promise.all([
      fetch(
        'https://raw.githubusercontent.com/OpenLightingProject/open-fixture-library/master/fixtures/manufacturers.json',
        {headers},
      ),
      fetch(
        'https://api.github.com/repos/OpenLightingProject/open-fixture-library/git/trees/master?recursive=1',
        {headers},
      ),
    ]);

    if (!mfgRes.ok || !treeRes.ok) {
      throw new Error('Could not reach Open Fixture Library repository.');
    }

    const mfgJson = (await mfgRes.json()) as Record<string, {name?: string}>;
    const treeJson = (await treeRes.json()) as {
      tree?: Array<{path?: string; type?: string}>;
    };

    const entries: OflIndexEntry[] = [];
    for (const item of treeJson.tree || []) {
      if (item.type !== 'blob' || !item.path) continue;
      const match = /^fixtures\/([^/]+)\/([^/]+)\.json$/.exec(item.path);
      if (!match) continue;
      const [, mfgKey, slug] = match;
      const mfgName = mfgJson[mfgKey]?.name || mfgKey;
      const displayName = slug
        .split('-')
        .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
        .join(' ');
      entries.push({
        path: item.path,
        manufacturerKey: mfgKey,
        manufacturerName: mfgName,
        fixtureSlug: slug,
        displayName,
      });
    }

    const manufacturers = Object.entries(mfgJson)
      .filter(([k]) => k !== '$schema')
      .map(([key, v]) => ({key, name: v?.name || key}))
      .sort((a, b) => a.name.localeCompare(b.name));

    oflCache = {
      fetchedAt: Date.now(),
      manufacturers,
      entries,
    };
    return oflCache;
  }

  app.get('/api/fixtures/online/search', async (req, res) => {
    try {
      const q = String(req.query.q || '').trim().toLowerCase();
      const mfgFilter = String(req.query.manufacturer || '').trim().toLowerCase();
      const index = await ensureOflIndex();

      const filtered = index.entries.filter((entry) => {
        if (mfgFilter && entry.manufacturerKey !== mfgFilter) return false;
        if (!q) return true;
        return (
          entry.displayName.toLowerCase().includes(q) ||
          entry.manufacturerName.toLowerCase().includes(q) ||
          entry.fixtureSlug.toLowerCase().includes(q)
        );
      });

      res.json({
        totalCount: index.entries.length,
        matchCount: filtered.length,
        manufacturers: index.manufacturers,
        results: filtered.slice(0, 40),
      });
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : 'Online fixture search is currently unavailable.',
      });
    }
  });

  app.get('/api/fixtures/online/profile', async (req, res) => {
    try {
      const fixturePath = String(req.query.path || '').trim();
      if (!/^fixtures\/[a-z0-9-]+\/[a-z0-9-]+\.json$/.test(fixturePath)) {
        res.status(400).json({error: 'Invalid fixture path.'});
        return;
      }

      const rawUrl = `https://raw.githubusercontent.com/OpenLightingProject/open-fixture-library/master/${fixturePath}`;
      const resp = await fetch(rawUrl, {
        headers: {'User-Agent': 'LightViana-DMX-Console'},
      });
      if (!resp.ok) {
        res.status(resp.status).json({error: 'Failed to fetch fixture profile.'});
        return;
      }
      const json = (await resp.json()) as Record<string, unknown>;
      const mfgKey = fixturePath.split('/')[1] || '';
      const index = oflCache;
      const mfgName =
        index?.manufacturers.find((m) => m.key === mfgKey)?.name || mfgKey;

      res.json({
        manufacturerName: mfgName,
        profile: json,
      });
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error ? err.message : 'Failed to load fixture profile.',
      });
    }
  });

  // Server-side AI Preset Generator using @google/genai (Gemini API key stays strictly on server)
  const VALID_MOVE_PATTERNS = new Set([
    'circle',
    'figure8',
    'pan_sweep',
    'tilt_wave',
    'cross',
    'ballyhoo',
    'diamond',
    'snap_home',
  ]);
  const VALID_COLOR_PATTERNS = new Set([
    'rainbow',
    'dual_chase',
    'pulse_fade',
    'ember',
    'ocean',
    'sparkle',
    'split',
    'static_wash',
  ]);

  const clampInt = (val: unknown, min: number, max: number, fallback: number): number => {
    const n = typeof val === 'number' ? val : Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n)));
  };

  const NAMED_DMX_COLORS: Record<string, string> = {
    RED: '#FF1E1E',
    CRIMSON: '#DC143C',
    ORANGE: '#FF6B00',
    AMBER: '#FF9E00',
    GOLD: '#FFD700',
    YELLOW: '#FFE600',
    LIME: '#84CC16',
    GREEN: '#10B981',
    EMERALD: '#10B981',
    TURQUOISE: '#14B8A6',
    TEAL: '#0D9488',
    CYAN: '#00E5FF',
    AQUA: '#00E5FF',
    SKY: '#0EA5E9',
    BLUE: '#2563EB',
    COBALT: '#1D4ED8',
    INDIGO: '#4F46E5',
    VIOLET: '#8B5CF6',
    PURPLE: '#9333EA',
    UV: '#6D28D9',
    ULTRAVIOLET: '#6D28D9',
    MAGENTA: '#D946EF',
    PINK: '#EC4899',
    ROSE: '#F43F5E',
    CORAL: '#FB7185',
    WHITE: '#F8FAFC',
    ICE: '#E0F2FE',
    WARM: '#FDE68A',
  };

  const normalizeHex = (val: unknown, fallback: string): string => {
    if (typeof val !== 'string') return fallback;
    const raw = val.trim().toUpperCase();
    if (/^#[0-9A-F]{6}$/.test(raw)) return raw;
    if (/^[0-9A-F]{6}$/.test(raw)) return `#${raw}`;
    if (/^#[0-9A-F]{3}$/.test(raw)) {
      return `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`;
    }
    if (/^[0-9A-F]{3}$/.test(raw)) {
      return `#${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`;
    }
    const hexMatch = raw.match(/#?[0-9A-F]{6}/);
    if (hexMatch) {
      return hexMatch[0].startsWith('#') ? hexMatch[0] : `#${hexMatch[0]}`;
    }
    for (const [token, hex] of Object.entries(NAMED_DMX_COLORS)) {
      if (raw.includes(token)) return hex;
    }
    return fallback;
  };

  const getServerGeminiApiKey = (): string => {
    const raw = (process.env.GEMINI_API_KEY || '').trim();
    if (
      !raw ||
      /^(?:MY_GEMINI_API_KEY|YOUR_GEMINI_API_KEY|REPLACE_WITH_.*)$/i.test(raw)
    ) {
      return '';
    }
    return raw;
  };

  const createServerGeminiClient = (apiKey: string): GoogleGenAI =>
    new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {'User-Agent': 'aistudio-build'},
      },
    });

  const extractGeminiErrorInfo = (
    err: unknown,
    fallbackMsg: string,
  ): {statusCode: number; code: string; message: string; transient: boolean} => {
    const apiErr = err as {status?: number; message?: string; code?: string};
    let statusCode =
      typeof apiErr?.status === 'number' && apiErr.status >= 400 && apiErr.status < 600
        ? apiErr.status
        : 0;
    let cleanMessage =
      typeof apiErr?.message === 'string' && apiErr.message.trim()
        ? apiErr.message.trim()
        : err instanceof Error
          ? err.message
          : fallbackMsg;

    if (cleanMessage.startsWith('{')) {
      try {
        const parsed = JSON.parse(cleanMessage) as {
          error?: {code?: number; message?: string; status?: string};
        };
        if (typeof parsed.error?.code === 'number' && !statusCode) {
          statusCode = parsed.error.code;
        }
        if (typeof parsed.error?.message === 'string' && parsed.error.message.trim()) {
          cleanMessage = parsed.error.message.trim();
        }
      } catch {
        // Keep raw message if not JSON
      }
    }

    if (!statusCode) {
      if (/429|RESOURCE_EXHAUSTED|quota/i.test(cleanMessage)) statusCode = 429;
      else if (/401|403|API_KEY_INVALID|PERMISSION_DENIED/i.test(cleanMessage)) statusCode = 403;
      else if (/503|UNAVAILABLE|high demand/i.test(cleanMessage)) statusCode = 503;
      else statusCode = 502;
    }

    const code =
      statusCode === 429
        ? 'AI_RATE_LIMIT'
        : statusCode === 401 || statusCode === 403
          ? 'AI_AUTH_ERROR'
          : statusCode === 503
            ? 'AI_SERVICE_UNAVAILABLE'
            : 'AI_GENERATION_FAILED';

    const transient =
      statusCode === 429 ||
      statusCode === 500 ||
      statusCode === 502 ||
      statusCode === 503 ||
      statusCode === 504 ||
      /UNAVAILABLE|ECONNRESET|ETIMEDOUT|fetch failed|high demand/i.test(cleanMessage);

    return {statusCode, code, message: cleanMessage, transient};
  };

  const generateContentWithRetry = async (
    ai: GoogleGenAI,
    params: Parameters<GoogleGenAI['models']['generateContent']>[0],
    maxAttempts = 3,
  ) => {
    let lastErr: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        return await ai.models.generateContent(params);
      } catch (err) {
        lastErr = err;
        const info = extractGeminiErrorInfo(err, 'Gemini request failed');
        if (!info.transient) {
          throw err;
        }
        if (attempt >= maxAttempts) {
          if (info.statusCode === 503 && params.model === 'gemini-4-hydrogen') {
            return await ai.models.generateContent({
              ...params,
              model: 'gemini-3.1-flash-lite',
            });
          }
          throw err;
        }
        const delayMs = 650 * attempt + Math.floor(Math.random() * 250);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
    throw lastErr;
  };

  app.get('/api/ai/status', (_req, res) => {
    res.json({
      configured: Boolean(getServerGeminiApiKey()),
      model: 'gemini-4-hydrogen',
    });
  });

  app.post('/api/ai/generate-preset', async (req, res) => {
    const apiKey = getServerGeminiApiKey();
    if (!apiKey) {
      res.status(503).json({
        code: 'GEMINI_API_KEY_MISSING',
        error: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const body = (req.body || {}) as {
      prompt?: unknown;
      energy?: unknown;
      language?: unknown;
      currentBpm?: unknown;
      fixtures?: unknown;
    };

    const userPrompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!userPrompt) {
      res.status(400).json({
        code: 'PROMPT_REQUIRED',
        error: 'Please describe the lighting preset you want to create.',
      });
      return;
    }

    const energy =
      body.energy === 'calm' || body.energy === 'medium' || body.energy === 'high'
        ? body.energy
        : 'medium';
    const lang = body.language === 'pt-PT' ? 'pt-PT' : 'en';
    const currentBpm = clampInt(body.currentBpm, 60, 200, 124);

    const rawFixtures = Array.isArray(body.fixtures) ? body.fixtures.slice(0, 32) : [];
    const rigSummary = rawFixtures
      .map((item) => {
        if (!item || typeof item !== 'object') return null;
        const f = item as Record<string, unknown>;
        const name = typeof f.name === 'string' ? f.name.slice(0, 40) : 'Fixture';
        const type = typeof f.type === 'string' ? f.type : 'led_par';
        const group = typeof f.group === 'string' ? f.group : 'wash';
        const chCount = clampInt(f.channelCount, 1, 64, 7);
        const hasUv = Array.isArray(f.channelLabels)
          ? f.channelLabels.some(
              (lbl) => typeof lbl === 'string' && /uv|ultra|black/i.test(lbl),
            )
          : false;
        return `- ${name} (type=${type}, group=${group}, ${chCount}ch${hasUv ? ', hasUV=true' : ''})`;
      })
      .filter((line): line is string => Boolean(line))
      .join('\n');

    try {
      const ai = createServerGeminiClient(apiKey);

      const systemInstruction =
        'You are an expert live DMX lighting programmer for Nightclubs, Festivals, Weddings, and Concerts using LightViana DMX Console. ' +
        'Design one cohesive, production-ready ShowPreset tailored to the user description, energy level, and patched lighting rig. ' +
        `Write "name" (max 28 chars, evocative stage scene title) and "rationale" (1-2 concise sentences explaining why the movement, color palette, and optics fit) in ${
          lang === 'pt-PT' ? 'European Portuguese (pt-PT)' : 'English'
        }. ` +
        'Valid moveFx.pattern values: circle, figure8, pan_sweep, tilt_wave, cross, ballyhoo, diamond, snap_home. ' +
        'Valid colorFx.pattern values: rainbow, dual_chase, pulse_fade, ember, ocean, sparkle, split, static_wash. ' +
        'primaryColor, secondaryColor, and accentColor MUST be vibrant 6-digit uppercase hex codes starting with # (e.g. #FF1E56, #00E5FF, #9333EA) matching the requested mood.';

      const userMessage = [
        `Lighting Request: ${userPrompt}`,
        `Target Energy Level: ${energy}`,
        `Reference Console BPM: ${currentBpm}`,
        rigSummary
          ? `Patched Rig Fixtures:\n${rigSummary}`
          : 'Patched Rig Fixtures: Standard Moving Heads, RGBW LED Pars, Pixel Bars, and Blinders.',
      ].join('\n\n');

      const response = await generateContentWithRetry(ai, {
        model: 'gemini-4-hydrogen',
        contents: userMessage,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: {
                type: Type.STRING,
                description: 'Short evocative preset name (max 28 characters).',
              },
              rationale: {
                type: Type.STRING,
                description: 'Brief 1-2 sentence lighting design note.',
              },
              bpm: {
                type: Type.INTEGER,
                description: 'Tempo in BPM from 60 to 200.',
              },
              masterDimmer: {
                type: Type.INTEGER,
                description: 'Overall dimmer intensity from 35 to 100.',
              },
              moveFx: {
                type: Type.OBJECT,
                properties: {
                  enabled: {type: Type.BOOLEAN},
                  pattern: {
                    type: Type.STRING,
                    enum: [
                      'circle',
                      'figure8',
                      'pan_sweep',
                      'tilt_wave',
                      'cross',
                      'ballyhoo',
                      'diamond',
                      'snap_home',
                    ],
                  },
                  speed: {type: Type.INTEGER},
                  size: {type: Type.INTEGER},
                  fan: {type: Type.INTEGER},
                  centerPan: {type: Type.INTEGER},
                  centerTilt: {type: Type.INTEGER},
                },
                required: [
                  'enabled',
                  'pattern',
                  'speed',
                  'size',
                  'fan',
                  'centerPan',
                  'centerTilt',
                ],
              },
              colorFx: {
                type: Type.OBJECT,
                properties: {
                  enabled: {type: Type.BOOLEAN},
                  pattern: {
                    type: Type.STRING,
                    enum: [
                      'rainbow',
                      'dual_chase',
                      'pulse_fade',
                      'ember',
                      'ocean',
                      'sparkle',
                      'split',
                      'static_wash',
                    ],
                  },
                  speed: {type: Type.INTEGER},
                  fade: {type: Type.INTEGER},
                  shift: {type: Type.INTEGER},
                  primaryColor: {
                    type: Type.STRING,
                    description: '6-digit uppercase hex color starting with #, e.g. #FF1E56.',
                  },
                  secondaryColor: {
                    type: Type.STRING,
                    description: '6-digit uppercase hex color starting with #, e.g. #00E5FF.',
                  },
                  accentColor: {
                    type: Type.STRING,
                    description: '6-digit uppercase hex color starting with #, e.g. #A855F7.',
                  },
                },
                required: [
                  'enabled',
                  'pattern',
                  'speed',
                  'fade',
                  'shift',
                  'primaryColor',
                  'secondaryColor',
                  'accentColor',
                ],
              },
              beamFx: {
                type: Type.OBJECT,
                properties: {
                  beamSpread: {type: Type.INTEGER},
                  goboSpin: {type: Type.BOOLEAN},
                  prism: {type: Type.BOOLEAN},
                  irisPulse: {type: Type.BOOLEAN},
                  uvMode: {type: Type.BOOLEAN},
                },
                required: ['beamSpread', 'goboSpin', 'prism', 'irisPulse', 'uvMode'],
              },
            },
            required: [
              'name',
              'rationale',
              'bpm',
              'masterDimmer',
              'moveFx',
              'colorFx',
              'beamFx',
            ],
          },
        },
      });

      const rawText = response.text;
      if (!rawText) {
        res.status(502).json({
          code: 'EMPTY_AI_RESPONSE',
          error: 'AI returned an empty preset response.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const rawMove = (parsed.moveFx || {}) as Record<string, unknown>;
      const rawColor = (parsed.colorFx || {}) as Record<string, unknown>;
      const rawBeam = (parsed.beamFx || {}) as Record<string, unknown>;

      const movePattern =
        typeof rawMove.pattern === 'string' && VALID_MOVE_PATTERNS.has(rawMove.pattern)
          ? (rawMove.pattern as ShowPreset['moveFx']['pattern'])
          : 'circle';
      const colorPattern =
        typeof rawColor.pattern === 'string' && VALID_COLOR_PATTERNS.has(rawColor.pattern)
          ? (rawColor.pattern as ShowPreset['colorFx']['pattern'])
          : 'dual_chase';

      const presetName =
        typeof parsed.name === 'string' && parsed.name.trim()
          ? parsed.name.trim().slice(0, 32)
          : userPrompt.slice(0, 28);

      const preset: ShowPreset = {
        id: `ai-${Date.now()}`,
        name: presetName,
        bpm: clampInt(parsed.bpm, 60, 200, currentBpm),
        masterDimmer: clampInt(parsed.masterDimmer, 20, 100, 92),
        moveFx: {
          enabled: typeof rawMove.enabled === 'boolean' ? rawMove.enabled : true,
          pattern: movePattern,
          speed: clampInt(rawMove.speed, 0, 100, energy === 'high' ? 68 : energy === 'calm' ? 24 : 46),
          size: clampInt(rawMove.size, 0, 100, energy === 'high' ? 76 : energy === 'calm' ? 36 : 56),
          fan: clampInt(rawMove.fan, 0, 100, 45),
          centerPan: clampInt(rawMove.centerPan, 10, 90, 50),
          centerTilt: clampInt(rawMove.centerTilt, 10, 90, 75),
        },
        colorFx: {
          enabled: typeof rawColor.enabled === 'boolean' ? rawColor.enabled : true,
          pattern: colorPattern,
          speed: clampInt(rawColor.speed, 0, 100, energy === 'high' ? 65 : energy === 'calm' ? 22 : 44),
          fade: clampInt(rawColor.fade, 0, 100, energy === 'calm' ? 75 : 42),
          shift: clampInt(rawColor.shift, 0, 100, 35),
          colors: [
            normalizeHex(rawColor.primaryColor, '#0EA5E9'),
            normalizeHex(rawColor.secondaryColor, '#D946EF'),
            normalizeHex(rawColor.accentColor, '#F59E0B'),
          ],
        },
        beamFx: {
          beamSpread: clampInt(rawBeam.beamSpread, 10, 100, 42),
          goboSpin: Boolean(rawBeam.goboSpin),
          prism: Boolean(rawBeam.prism),
          irisPulse: Boolean(rawBeam.irisPulse),
          uvMode: Boolean(rawBeam.uvMode),
        },
        isCustom: true,
      };

      const rationale =
        typeof parsed.rationale === 'string' && parsed.rationale.trim()
          ? parsed.rationale.trim().slice(0, 280)
          : '';

      res.json({preset, rationale});
    } catch (err: unknown) {
      const info = extractGeminiErrorInfo(err, 'Failed to generate AI preset.');
      res.status(info.statusCode).json({
        code: info.code,
        error: info.message,
      });
    }
  });

  app.post('/api/ai/generate-show-program', async (req, res) => {
    const apiKey = getServerGeminiApiKey();
    if (!apiKey) {
      res.status(503).json({
        code: 'GEMINI_API_KEY_MISSING',
        error: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const body = (req.body || {}) as {
      eventType?: unknown;
      bandRoles?: unknown;
      energy?: unknown;
      language?: unknown;
      currentBpm?: unknown;
      notes?: unknown;
      fixtures?: unknown;
    };

    const eventType =
      typeof body.eventType === 'string' && body.eventType.trim()
        ? body.eventType.trim().slice(0, 40)
        : 'outdoor_festival';
    const validRoles = new Set([
      'keyboard',
      'guitar',
      'concertina',
      'vocal_1',
      'vocal_2',
      'drums',
      'bass',
      'brass',
      'dj',
    ]);
    const bandRoles = Array.isArray(body.bandRoles)
      ? body.bandRoles
          .filter((r): r is string => typeof r === 'string' && validRoles.has(r))
          .slice(0, 9)
      : ['keyboard', 'guitar', 'concertina', 'vocal_1', 'vocal_2'];
    const energy =
      body.energy === 'calm' || body.energy === 'medium' || body.energy === 'high'
        ? body.energy
        : 'medium';
    const lang = body.language === 'pt-PT' ? 'pt-PT' : 'en';
    const currentBpm = clampInt(body.currentBpm, 60, 200, 120);
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 320) : '';

    const rawFixtures = Array.isArray(body.fixtures) ? body.fixtures.slice(0, 40) : [];
    const rigSummary = rawFixtures
      .map((item) => {
        if (!item || typeof item !== 'object') return null;
        const f = item as Record<string, unknown>;
        const name = typeof f.name === 'string' ? f.name.slice(0, 48) : 'Fixture';
        const model = typeof f.model === 'string' ? f.model.slice(0, 48) : '';
        const type = typeof f.type === 'string' ? f.type : 'led_par';
        const group = typeof f.group === 'string' ? f.group : 'wash';
        const xPos = typeof f.xPos === 'number' ? f.xPos.toFixed(2) : '0.50';
        const yPos = typeof f.yPos === 'number' ? f.yPos.toFixed(2) : '0.14';
        const hasUv = Array.isArray(f.channelLabels)
          ? f.channelLabels.some(
              (lbl) => typeof lbl === 'string' && /uv|ultra|black/i.test(lbl),
            )
          : false;
        return `- ${name}${model ? ` [${model}]` : ''} (type=${type}, group=${group}, pos=${xPos},${yPos}${hasUv ? ', hasUV=true' : ''})`;
      })
      .filter((line): line is string => Boolean(line))
      .join('\n');

    try {
      const ai = createServerGeminiClient(apiKey);
      const systemInstruction =
        'You are a senior live concert DMX lighting designer programming an entire cohesive multi-scene Show Program for a live band. ' +
        'Design exactly 8 distinct, practical stage scenes covering a full live set (opening welcome, front vocalists duet/spotlight, dedicated instrumental highlights for the listed band members such as concertina/keyboard/guitar, upbeat dance/party groove, slow ballad, and grand finale). ' +
        'Optimize intensity and saturation for the requested venue (for outdoor events, keep front vocal illumination clean and warm, ensure strong color saturation, and use moving heads for depth without blinding singers). ' +
        `Write "programName" (max 28 chars), "summary" (1-2 concise sentences), and each scene's "name" (max 28 chars), "focusLabel" (max 34 chars), and "rationale" (1-2 short sentences) in ${
          lang === 'pt-PT' ? 'European Portuguese (pt-PT)' : 'English'
        }. ` +
        'Valid moveFx.pattern values: circle, figure8, pan_sweep, tilt_wave, cross, ballyhoo, diamond, snap_home. ' +
        'Valid colorFx.pattern values: rainbow, dual_chase, pulse_fade, ember, ocean, sparkle, split, static_wash. ' +
        'All hex colors must be 6-digit uppercase starting with # (e.g. #F59E0B).';

      const userMessage = [
        `Event Type: ${eventType}`,
        `Band Members: ${bandRoles.join(', ')}`,
        `Target Overall Energy: ${energy}`,
        `Reference BPM: ${currentBpm}`,
        notes ? `Extra Notes: ${notes}` : null,
        rigSummary
          ? `Full Patched Rig (use EVERY fixture thoughtfully across the program):\n${rigSummary}`
          : 'Full Patched Rig: Moving Heads, LED Pars, CLS-4 4xPAR56 bars, Wash Wall bars, and Blinders.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: userMessage,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              programName: {type: 'string'},
              summary: {type: 'string'},
              scenes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: {type: 'string'},
                    focusLabel: {type: 'string'},
                    rationale: {type: 'string'},
                    focusRoles: {type: 'array', items: {type: 'string'}},
                    bpm: {type: 'integer'},
                    masterDimmer: {type: 'integer'},
                    fadePercent: {type: 'integer'},
                    washLevel: {type: 'integer'},
                    beamLevel: {type: 'integer'},
                    backBarLevel: {type: 'integer'},
                    blinderLevel: {type: 'integer'},
                    smokeLevel: {type: 'integer'},
                    spotlightBoost: {type: 'boolean'},
                    frontFillColor: {type: 'string'},
                    movePattern: {type: 'string'},
                    moveSpeed: {type: 'integer'},
                    moveSize: {type: 'integer'},
                    moveFan: {type: 'integer'},
                    centerTilt: {type: 'integer'},
                    colorPattern: {type: 'string'},
                    colorSpeed: {type: 'integer'},
                    colorFade: {type: 'integer'},
                    colorShift: {type: 'integer'},
                    primaryColor: {type: 'string'},
                    secondaryColor: {type: 'string'},
                    accentColor: {type: 'string'},
                    beamSpread: {type: 'integer'},
                    goboSpin: {type: 'boolean'},
                    prism: {type: 'boolean'},
                    irisPulse: {type: 'boolean'},
                    uvMode: {type: 'boolean'},
                  },
                  required: [
                    'name',
                    'focusLabel',
                    'rationale',
                    'focusRoles',
                    'bpm',
                    'masterDimmer',
                    'fadePercent',
                    'washLevel',
                    'beamLevel',
                    'backBarLevel',
                    'blinderLevel',
                    'smokeLevel',
                    'movePattern',
                    'moveSpeed',
                    'moveSize',
                    'moveFan',
                    'centerTilt',
                    'colorPattern',
                    'colorSpeed',
                    'colorFade',
                    'colorShift',
                    'primaryColor',
                    'secondaryColor',
                    'accentColor',
                    'beamSpread',
                    'goboSpin',
                    'prism',
                    'irisPulse',
                    'uvMode',
                  ],
                },
              },
            },
            required: ['programName', 'summary', 'scenes'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          code: 'EMPTY_AI_RESPONSE',
          error: 'AI returned an empty show program.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        programName?: unknown;
        summary?: unknown;
        scenes?: unknown;
      };
      const rawScenes = Array.isArray(parsed.scenes) ? parsed.scenes.slice(0, 12) : [];
      if (rawScenes.length === 0) {
        res.status(502).json({
          code: 'EMPTY_AI_RESPONSE',
          error: 'AI returned zero scenes.',
        });
        return;
      }

      const normalizedScenes = rawScenes.map((entry, idx) => {
        const s = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
        const movePattern =
          typeof s.movePattern === 'string' && VALID_MOVE_PATTERNS.has(s.movePattern)
            ? s.movePattern
            : 'figure8';
        const colorPattern =
          typeof s.colorPattern === 'string' && VALID_COLOR_PATTERNS.has(s.colorPattern)
            ? s.colorPattern
            : 'dual_chase';
        const focusRoles = Array.isArray(s.focusRoles)
          ? s.focusRoles.filter((r): r is string => typeof r === 'string' && validRoles.has(r))
          : bandRoles;
        return {
          name:
            typeof s.name === 'string' && s.name.trim()
              ? s.name.trim().slice(0, 30)
              : `${idx + 1}. Cena`,
          focusLabel:
            typeof s.focusLabel === 'string' ? s.focusLabel.trim().slice(0, 40) : '',
          rationale:
            typeof s.rationale === 'string' ? s.rationale.trim().slice(0, 220) : '',
          focusRoles: focusRoles.length > 0 ? focusRoles : bandRoles,
          bpm: clampInt(s.bpm, 60, 200, currentBpm),
          masterDimmer: clampInt(s.masterDimmer, 45, 100, 95),
          fadePercent: clampInt(s.fadePercent, 0, 100, 45),
          washLevel: clampInt(s.washLevel, 30, 100, 90),
          beamLevel: clampInt(s.beamLevel, 20, 100, 82),
          backBarLevel: clampInt(s.backBarLevel, 20, 100, 88),
          blinderLevel: clampInt(s.blinderLevel, 0, 100, 0),
          smokeLevel: clampInt(s.smokeLevel, 0, 100, 30),
          spotlightBoost: Boolean(s.spotlightBoost),
          frontFillColor: normalizeHex(s.frontFillColor, '#FEF3C7'),
          moveFx: {
            enabled:
              rawFixtures.length === 0 ||
              rawFixtures.some(
                (item) =>
                  Boolean(item) &&
                  typeof item === 'object' &&
                  (item as Record<string, unknown>).type === 'moving_head',
              ) ||
              movePattern !== 'snap_home',
            pattern: movePattern,
            speed: clampInt(s.moveSpeed, 5, 100, 42),
            size: clampInt(s.moveSize, 10, 100, 58),
            fan: clampInt(s.moveFan, -100, 100, 40),
            centerPan: 50,
            centerTilt: clampInt(s.centerTilt, 20, 80, 75),
          },
          colorFx: {
            enabled: true,
            pattern: colorPattern,
            speed: clampInt(s.colorSpeed, 5, 100, 44),
            fade: clampInt(s.colorFade, 0, 100, 48),
            shift: clampInt(s.colorShift, 0, 100, 42),
            colors: [
              normalizeHex(s.primaryColor, '#F59E0B'),
              normalizeHex(s.secondaryColor, '#0EA5E9'),
              normalizeHex(s.accentColor, '#FEF3C7'),
            ] as [string, string, string],
          },
          beamFx: {
            beamSpread: clampInt(s.beamSpread, 15, 95, 48),
            goboSpin: Boolean(s.goboSpin),
            prism: Boolean(s.prism),
            irisPulse: Boolean(s.irisPulse),
            uvMode: Boolean(s.uvMode),
          },
        };
      });

      res.json({
        programName:
          typeof parsed.programName === 'string' && parsed.programName.trim()
            ? parsed.programName.trim().slice(0, 32)
            : lang === 'pt-PT'
              ? 'Ar Livre — Banda'
              : 'Outdoor Band Show',
        summary:
          typeof parsed.summary === 'string' ? parsed.summary.trim().slice(0, 280) : '',
        scenes: normalizedScenes,
      });
    } catch (err: unknown) {
      const info = extractGeminiErrorInfo(err, 'Failed to generate show program.');
      res.status(info.statusCode).json({
        code: info.code,
        error: info.message,
      });
    }
  });

  const FORGE_CHANNEL_TYPES_SET = new Set([
    'Dimmer',
    'Color',
    'Pan',
    'Tilt',
    'Gobo',
    'Strobe',
    'Beam',
    'Effect',
    'Control',
  ]);
  const FORGE_CATEGORIES_SET = new Set([
    'Moving Head',
    'Color Changer',
    'Strobe',
    'Dimmer',
    'Laser',
    'Effect',
    'Smoke',
    'Other',
  ]);

  app.post('/api/ai/parse-fixture-manual', async (req, res) => {
    const apiKey = getServerGeminiApiKey();
    if (!apiKey) {
      res.status(503).json({
        code: 'GEMINI_API_KEY_MISSING',
        error: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const body = (req.body || {}) as {
      manualText?: unknown;
      pdfBase64?: unknown;
      filename?: unknown;
    };

    const manualText =
      typeof body.manualText === 'string' ? body.manualText.trim().slice(0, 120_000) : '';
    const pdfBase64 =
      typeof body.pdfBase64 === 'string' ? body.pdfBase64.trim() : '';
    const filename =
      typeof body.filename === 'string' ? body.filename.trim().slice(0, 140) : '';

    if (!manualText && !pdfBase64) {
      res.status(400).json({
        code: 'MANUAL_REQUIRED',
        error: 'Upload a PDF/TXT manual or paste a DMX channel table first.',
      });
      return;
    }

    try {
      const ai = createServerGeminiClient(apiKey);

      const parts: Array<
        | {text: string}
        | {inlineData: {mimeType: string; data: string}}
      > = [];

      if (pdfBase64) {
        parts.push({
          inlineData: {
            mimeType: 'application/pdf',
            data: pdfBase64,
          },
        });
      }

      const promptLines = [
        'Extract the complete DMX512 fixture definition from the provided lighting equipment manual or DMX table.',
        filename ? `Source filename: ${filename}` : '',
        manualText ? `Pasted manual / DMX channel text:\n${manualText}` : '',
        'Include ALL DMX modes (e.g. 6CH, 10CH, 16CH) found in the manual, with every channel numbered sequentially from 1.',
        'Classify each channel type strictly as one of: Dimmer, Color, Pan, Tilt, Gobo, Strobe, Beam, Effect, Control.',
        'Classify category strictly as one of: Moving Head, Color Changer, Strobe, Dimmer, Laser, Effect, Smoke, Other.',
        'For each channel, extract all DMX value range capabilities (min 0..255, max 0..255, label). If no sub-ranges are specified, include a single capability 0..255 describing the channel function.',
      ]
        .filter(Boolean)
        .join('\n\n');

      parts.push({text: promptLines});

      const response = await generateContentWithRetry(ai, {
        model: 'gemini-4-hydrogen',
        contents: {parts},
        config: {
          systemInstruction:
            'You are a precision DMX512 fixture library engineer. Parse lighting manuals accurately into structured DMX modes, channels, default values, and DMX 0-255 capability ranges.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              manufacturer: {type: Type.STRING},
              model: {type: Type.STRING},
              category: {
                type: Type.STRING,
                enum: [
                  'Moving Head',
                  'Color Changer',
                  'Strobe',
                  'Dimmer',
                  'Laser',
                  'Effect',
                  'Smoke',
                  'Other',
                ],
              },
              powerWatts: {type: Type.NUMBER},
              weightKg: {type: Type.NUMBER},
              modes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: {type: Type.STRING},
                    channels: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          number: {type: Type.INTEGER},
                          name: {type: Type.STRING},
                          type: {
                            type: Type.STRING,
                            enum: [
                              'Dimmer',
                              'Color',
                              'Pan',
                              'Tilt',
                              'Gobo',
                              'Strobe',
                              'Beam',
                              'Effect',
                              'Control',
                            ],
                          },
                          defaultValue: {type: Type.INTEGER},
                          capabilities: {
                            type: Type.ARRAY,
                            items: {
                              type: Type.OBJECT,
                              properties: {
                                min: {type: Type.INTEGER},
                                max: {type: Type.INTEGER},
                                label: {type: Type.STRING},
                              },
                              required: ['min', 'max', 'label'],
                            },
                          },
                        },
                        required: ['number', 'name', 'type', 'defaultValue', 'capabilities'],
                      },
                    },
                  },
                  required: ['name', 'channels'],
                },
              },
            },
            required: ['manufacturer', 'model', 'category', 'modes'],
          },
        },
      });

      const rawText = response.text;
      if (!rawText) {
        res.status(502).json({
          code: 'EMPTY_AI_RESPONSE',
          error: 'AI returned an empty fixture definition.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const manufacturer =
        typeof parsed.manufacturer === 'string' && parsed.manufacturer.trim()
          ? parsed.manufacturer.trim().slice(0, 64)
          : 'Generic';
      const model =
        typeof parsed.model === 'string' && parsed.model.trim()
          ? parsed.model.trim().slice(0, 80)
          : filename.replace(/\.[^.]+$/, '') || 'Custom Fixture';
      const category =
        typeof parsed.category === 'string' && FORGE_CATEGORIES_SET.has(parsed.category)
          ? parsed.category
          : 'Other';
      const powerWatts =
        typeof parsed.powerWatts === 'number' && parsed.powerWatts > 0
          ? Math.round(parsed.powerWatts)
          : undefined;
      const weightKg =
        typeof parsed.weightKg === 'number' && parsed.weightKg > 0
          ? Number(parsed.weightKg.toFixed(1))
          : undefined;

      const rawModes = Array.isArray(parsed.modes) ? parsed.modes : [];
      const modes = rawModes
        .map((m, mIdx) => {
          const modeObj = (m || {}) as Record<string, unknown>;
          const rawChannels = Array.isArray(modeObj.channels) ? modeObj.channels : [];
          const channels = rawChannels.map((c, cIdx) => {
            const chObj = (c || {}) as Record<string, unknown>;
            const name =
              typeof chObj.name === 'string' && chObj.name.trim()
                ? chObj.name.trim().slice(0, 64)
                : `Channel ${cIdx + 1}`;
            const chType =
              typeof chObj.type === 'string' && FORGE_CHANNEL_TYPES_SET.has(chObj.type)
                ? chObj.type
                : 'Effect';
            const defaultValue = clampInt(chObj.defaultValue, 0, 255, 0);
            const rawCaps = Array.isArray(chObj.capabilities) ? chObj.capabilities : [];
            const capabilities =
              rawCaps.length > 0
                ? rawCaps.map((cap) => {
                    const capObj = (cap || {}) as Record<string, unknown>;
                    const min = clampInt(capObj.min, 0, 255, 0);
                    const max = clampInt(capObj.max, min, 255, 255);
                    const label =
                      typeof capObj.label === 'string' && capObj.label.trim()
                        ? capObj.label.trim().slice(0, 80)
                        : name;
                    return {min, max, label};
                  })
                : [{min: 0, max: 255, label: name}];
            return {
              number: cIdx + 1,
              name,
              type: chType,
              defaultValue,
              capabilities,
            };
          });
          return {
            name:
              typeof modeObj.name === 'string' && modeObj.name.trim()
                ? modeObj.name.trim().slice(0, 48)
                : `${channels.length || 1} Canais (Modo ${mIdx + 1})`,
            channels,
          };
        })
        .filter((m) => m.channels.length > 0);

      if (modes.length === 0) {
        res.status(422).json({
          code: 'NO_CHANNELS_FOUND',
          error: 'Could not extract any DMX channels from the provided manual.',
        });
        return;
      }

      res.json({
        manufacturer,
        model,
        category,
        ...(powerWatts !== undefined ? {powerWatts} : {}),
        ...(weightKg !== undefined ? {weightKg} : {}),
        modes,
      });
    } catch (err: unknown) {
      const info = extractGeminiErrorInfo(err, 'Failed to parse fixture manual.');
      res.status(info.statusCode).json({
        code: info.code === 'AI_GENERATION_FAILED' ? 'AI_PARSE_FAILED' : info.code,
        error: info.message,
      });
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({noServer: true});

  server.on('upgrade', (req, socket, head) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  });

  function broadcastToRoom(
    room: RoomRecord,
    payload: unknown,
    excludeWs?: WebSocket,
  ) {
    const raw = JSON.stringify(payload);
    for (const [clientWs] of room.clients) {
      if (clientWs !== excludeWs && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(raw);
      }
    }
  }

  function broadcastPresence(room: RoomRecord) {
    const devices = Array.from(room.clients.values());
    broadcastToRoom(room, {type: 'presence:update', devices});
  }

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/ws', `http://localhost:${PORT}`);
    const roomId = url.searchParams.get('room') || 'MAIN-SHOW';
    const roleParam = url.searchParams.get('role');
    const role: 'windows' | 'android' | 'web' =
      roleParam === 'windows' || roleParam === 'android' ? roleParam : 'web';
    const deviceName =
      url.searchParams.get('name') ||
      (role === 'android'
        ? 'Android Tablet'
        : role === 'windows'
          ? 'Windows Host'
          : 'Web Console');

    const room = getOrCreateRoom(roomId);
    const hadActiveClients = room.clients.size > 0;
    const isStartup = url.searchParams.get('startup') === '1';
    if (isStartup && !hadActiveClients) {
      room.state.flashFx = {
        ...room.state.flashFx,
        blinder: false,
        strobe: false,
        smoke: false,
        freeze: false,
        blackout: true,
      };
    }

    const clientInfo: ConnectedDeviceInfo = {
      id: `dev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: deviceName.slice(0, 32),
      role,
      connectedAt: Date.now(),
    };
    room.clients.set(ws, clientInfo);

    // Initial full authoritative state sync
    ws.send(
      JSON.stringify({
        type: 'state:init',
        roomId: room.id,
        selfId: clientInfo.id,
        hasAuthoritativeState: room.hasAuthoritativeState,
        state: room.state,
        devices: Array.from(room.clients.values()),
      }),
    );
    broadcastPresence(room);

    const applyStatePatch = (p: Partial<SyncedShowState>) => {
      if (p.moveFx) room.state.moveFx = p.moveFx;
      if (p.colorFx) room.state.colorFx = p.colorFx;
      if (p.flashFx) room.state.flashFx = p.flashFx;
      if (p.beamFx) room.state.beamFx = p.beamFx;
      if (typeof p.bpm === 'number') {
        room.state.bpm = Math.max(60, Math.min(200, p.bpm));
      }
      if (typeof p.masterDimmer === 'number') {
        room.state.masterDimmer = Math.max(0, Math.min(100, p.masterDimmer));
      }
      if (p.groupDimmers) room.state.groupDimmers = p.groupDimmers;
      if (p.fixtureDimmers) room.state.fixtureDimmers = p.fixtureDimmers;
      if (p.fixtureMutes) room.state.fixtureMutes = p.fixtureMutes;
      if (p.fixtureFlashes) room.state.fixtureFlashes = p.fixtureFlashes;
      if (p.fixtureColors) room.state.fixtureColors = p.fixtureColors;
      if (p.fixtureUvs) room.state.fixtureUvs = p.fixtureUvs;
      if (
        p.fixtureModes &&
        typeof p.fixtureModes === 'object' &&
        !Array.isArray(p.fixtureModes)
      ) {
        room.state.fixtureModes = p.fixtureModes;
      }
      if (p.rawDmxOverrides) room.state.rawDmxOverrides = p.rawDmxOverrides;
      if (Array.isArray(p.padPalette) && p.padPalette.length > 0) {
        room.state.padPalette = p.padPalette;
      }
      if (
        p.padRigGroups &&
        typeof p.padRigGroups === 'object' &&
        !Array.isArray(p.padRigGroups)
      ) {
        room.state.padRigGroups = p.padRigGroups;
      }
      if (Array.isArray(p.fixtures)) room.state.fixtures = p.fixtures;
      if (Array.isArray(p.presets)) room.state.presets = p.presets;
      if (p.activePresetId !== undefined) room.state.activePresetId = p.activePresetId;
      if (Array.isArray(p.banks)) room.state.banks = p.banks;
      if (p.activeBankId !== undefined) room.state.activeBankId = p.activeBankId;
      if (p.activeSceneId !== undefined) room.state.activeSceneId = p.activeSceneId;
      if (typeof p.autoCycleBeats === 'number') room.state.autoCycleBeats = p.autoCycleBeats;
      if (Array.isArray(p.chases)) room.state.chases = p.chases;
      if (p.selectedChaseId !== undefined) room.state.selectedChaseId = p.selectedChaseId;
    };

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString()) as {
          type?: string;
          patch?: Partial<SyncedShowState>;
          state?: Partial<SyncedShowState>;
          force?: boolean;
          deviceName?: string;
          role?: 'windows' | 'android' | 'web';
          hostHardware?: {usbDmxConnected?: boolean; audioMode?: string};
          probe?: unknown;
          energy?: number;
          beatPulse?: boolean;
        };

        if (msg.type === 'state:seed' && msg.state && typeof msg.state === 'object') {
          if (!room.hasAuthoritativeState || msg.force) {
            applyStatePatch(msg.state);
            room.hasAuthoritativeState = true;
            broadcastToRoom(
              room,
              {
                type: 'state:patch',
                senderId: clientInfo.id,
                patch: room.state,
              },
              ws,
            );
          }
        } else if (msg.type === 'state:patch' && msg.patch && typeof msg.patch === 'object') {
          room.hasAuthoritativeState = true;
          applyStatePatch(msg.patch);

          broadcastToRoom(
            room,
            {
              type: 'state:patch',
              senderId: clientInfo.id,
              patch: msg.patch,
            },
            ws,
          );
        } else if (msg.type === 'device:rename' && msg.deviceName) {
          clientInfo.name = msg.deviceName.slice(0, 32);
          if (msg.role) clientInfo.role = msg.role;
          broadcastPresence(room);
        } else if (msg.type === 'device:status' && msg.hostHardware) {
          clientInfo.hostHardware = {
            ...clientInfo.hostHardware,
            ...msg.hostHardware,
          };
          broadcastPresence(room);
        } else if (msg.type === 'probe:trigger' && msg.probe) {
          broadcastToRoom(
            room,
            {
              type: 'probe:trigger',
              senderId: clientInfo.id,
              probe: msg.probe,
            },
            ws,
          );
        } else if (msg.type === 'audio:sync' && typeof msg.energy === 'number') {
          broadcastToRoom(
            room,
            {
              type: 'audio:sync',
              senderId: clientInfo.id,
              energy: msg.energy,
              beatPulse: Boolean(msg.beatPulse),
            },
            ws,
          );
        }
      } catch {
        // Ignore malformed messages
      }
    });

    ws.on('close', () => {
      room.clients.delete(ws);
      broadcastPresence(room);
    });
  });

  if (!IS_PROD) {
    // In dev/preview mode, replace any previously installed PWA service worker
    // with a self-unregistering cleanup script so stale cached bundles cannot blank the preview.
    const cleanupSwHandler: express.RequestHandler = (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.send(
        [
          "self.addEventListener('install', function() { self.skipWaiting(); });",
          "self.addEventListener('activate', function(event) {",
          '  event.waitUntil((async function() {',
          '    try {',
          '      const keys = await caches.keys();',
          '      await Promise.all(keys.map(function(k) { return caches.delete(k); }));',
          '    } catch (e) {}',
          '    try { await self.registration.unregister(); } catch (e) {}',
          '    try {',
          "      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });",
          '      clients.forEach(function(client) {',
          "        if (client && 'navigate' in client) client.navigate(client.url);",
          '      });',
          '    } catch (e) {}',
          '  })());',
          '});',
        ].join('\n'),
      );
    };
    app.get('/sw.js', cleanupSwHandler);
    app.get('/dev-sw.js', cleanupSwHandler);

    const vitePromise = import('vite').then(({createServer: createViteServer}) =>
      createViteServer({
        server: {
          middlewareMode: true,
          hmr: false,
          watch: null,
          ws: {
            server,
            path: '/__vite_ws',
          },
          allowedHosts: true,
        },
        appType: 'spa',
      }),
    );

    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    app.use(
      express.static(DIST_DIR, {
        setHeaders(res, filePath) {
          if (
            filePath.endsWith('index.html') ||
            filePath.endsWith('sw.js') ||
            filePath.endsWith('manifest.webmanifest')
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      }),
    );
    app.all('/api/*', (_req, res) => {
      res.status(404).json({error: 'Not found'});
    });
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  let triedFallback = false;
  server.on('error', (err: NodeJS.ErrnoException) => {
    const fallbackPort = Number(process.env.DEFAULT_APP_PORT || 3000);
    if (err.code === 'EADDRINUSE' && !triedFallback && PORT !== fallbackPort) {
      triedFallback = true;
      PORT = fallbackPort;
      server.listen(PORT, '0.0.0.0');
      return;
    }
    throw err;
  });

  const shutdown = () => {
    if (artNetTimer) {
      clearInterval(artNetTimer);
      artNetTimer = null;
    }
    try {
      artNetSocket?.close();
    } catch {
      // ignore
    }
    wss.close();
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 2000).unref();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);

  server.listen(PORT, '0.0.0.0', () => {
    const ips = getLanAddresses();
    console.log(`LightViana DMX server listening on http://localhost:${PORT}`);
    if (ips.length > 0) {
      console.log(`Wi-Fi Tablet URL: http://${ips[0].address}:${PORT}/?room=MAIN-SHOW&mode=tablet`);
    }
    if (process.platform === 'win32' && process.env.LIGHTVIANA_AUTO_OPEN === '1') {
      openWindowsAppWindow(`http://localhost:${PORT}`);
    }
  });
}

void startServer();
