import {DEFAULT_FIXTURES} from '../engine/dmxEngine.ts';
import {buildOflJsonFromFixture} from '../engine/fixtureImporter.ts';
import type {Fixture, FixtureGroup, FixtureType} from '../types/dmx.ts';

export interface GeneratedFixtureFile {
  relativePath: string; // e.g. "fixtures/ch001-probeam-16ch.json"
  content: string;
}

const VALID_TYPES = new Set<FixtureType>([
  'moving_head',
  'led_par',
  'pixel_bar',
  'blinder',
  'fogger',
]);

const VALID_GROUPS = new Set<FixtureGroup>(['beam', 'wash', 'fx']);

export function sanitizeFixturesForPackage(input: unknown): Fixture[] {
  if (!Array.isArray(input) || input.length === 0) {
    return DEFAULT_FIXTURES;
  }

  const sanitized: Fixture[] = [];
  for (let i = 0; i < input.length && i < 128; i += 1) {
    const raw = input[i];
    if (!raw || typeof raw !== 'object') continue;
    const obj = raw as Record<string, unknown>;

    const dmxStartRaw = Number(obj.dmxStart);
    const channelCountRaw = Number(obj.channelCount);
    const dmxStart = Number.isFinite(dmxStartRaw)
      ? Math.max(1, Math.min(512, Math.floor(dmxStartRaw)))
      : 1;
    const channelCount = Number.isFinite(channelCountRaw)
      ? Math.max(1, Math.min(64, Math.floor(channelCountRaw)))
      : 7;

    const type: FixtureType =
      typeof obj.type === 'string' && VALID_TYPES.has(obj.type as FixtureType)
        ? (obj.type as FixtureType)
        : 'led_par';
    const group: FixtureGroup =
      typeof obj.group === 'string' && VALID_GROUPS.has(obj.group as FixtureGroup)
        ? (obj.group as FixtureGroup)
        : type === 'moving_head'
          ? 'beam'
          : type === 'blinder' || type === 'fogger'
            ? 'fx'
            : 'wash';

    const id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim().slice(0, 64)
        : `fix-${i + 1}`;
    const name =
      typeof obj.name === 'string' && obj.name.trim()
        ? obj.name.trim().slice(0, 80)
        : `Fixture #${i + 1}`;
    const model =
      typeof obj.model === 'string' && obj.model.trim()
        ? obj.model.trim().slice(0, 80)
        : name;
    const manufacturer =
      typeof obj.manufacturer === 'string' && obj.manufacturer.trim()
        ? obj.manufacturer.trim().slice(0, 64)
        : undefined;

    const channelLabels = Array.isArray(obj.channelLabels)
      ? obj.channelLabels
          .filter((lbl): lbl is string => typeof lbl === 'string')
          .slice(0, 64)
          .map((lbl) => lbl.slice(0, 48))
      : undefined;

    const xPosRaw = Number(obj.xPos);
    const yPosRaw = Number(obj.yPos);

    sanitized.push({
      id,
      name,
      model,
      ...(manufacturer ? {manufacturer} : {}),
      type,
      group,
      dmxStart,
      channelCount,
      ...(channelLabels && channelLabels.length > 0 ? {channelLabels} : {}),
      xPos: Number.isFinite(xPosRaw) ? Math.max(0, Math.min(1, xPosRaw)) : 0.5,
      yPos: Number.isFinite(yPosRaw) ? Math.max(0, Math.min(1, yPosRaw)) : 0.2,
      panInvert: Boolean(obj.panInvert),
      tiltInvert: Boolean(obj.tiltInvert),
      ...(typeof obj.rdmUid === 'string' && obj.rdmUid.trim()
        ? {rdmUid: obj.rdmUid.trim().slice(0, 32)}
        : {}),
    });
  }

  return sanitized.length > 0 ? sanitized : DEFAULT_FIXTURES;
}

export function buildPackageFixturesFiles(
  fixturesInput: Fixture[],
  versionTag: string,
): GeneratedFixtureFile[] {
  const fixtures = fixturesInput.length > 0 ? fixturesInput : DEFAULT_FIXTURES;
  const files: GeneratedFixtureFile[] = [];
  const usedNames = new Set<string>();

  for (let i = 0; i < fixtures.length; i += 1) {
    const f = fixtures[i];
    const {fileName, json} = buildOflJsonFromFixture(f, 'en');
    const addrPrefix = `ch${String(f.dmxStart).padStart(3, '0')}`;
    let candidate = `${addrPrefix}-${fileName}`;
    let dupIdx = 2;
    while (usedNames.has(candidate)) {
      candidate = `${addrPrefix}-${dupIdx}-${fileName}`;
      dupIdx += 1;
    }
    usedNames.add(candidate);

    files.push({
      relativePath: `fixtures/${candidate}`,
      content: json,
    });
  }

  const rigSnapshot = {
    app: 'LightViana DMX',
    version: versionTag,
    exportedAt: new Date().toISOString(),
    fixtureCount: fixtures.length,
    fixtures,
  };

  files.push({
    relativePath: 'fixtures/lightviana-rig-fixtures.json',
    content: JSON.stringify(rigSnapshot, null, 2),
  });

  const summaryLines = [
    `LightViana DMX (${versionTag}) — Saved Fixtures Backup`,
    `Exported: ${rigSnapshot.exportedAt}`,
    `Total fixtures saved: ${fixtures.length}`,
    '',
    ...fixtures.map(
      (f) =>
        `CH ${String(f.dmxStart).padStart(3, '0')}-${String(
          Math.min(512, f.dmxStart + f.channelCount - 1),
        ).padStart(3, '0')} | ${f.name} | ${f.manufacturer ? `${f.manufacturer} ` : ''}${f.model} (${f.channelCount}ch)`,
    ),
    '',
    'Each individual *.json file can be re-imported directly in Fixtures & DMX.',
  ];

  files.push({
    relativePath: 'fixtures/README-FIXTURES.txt',
    content: summaryLines.join('\n'),
  });

  return files;
}

export const MAX_BAKED_SHOW_BACKUP_BYTES = 8 * 1024 * 1024;

export function serializeShowBackupJson(
  showBackupPayload?: Record<string, unknown> | null,
): string | null {
  if (
    !showBackupPayload ||
    typeof showBackupPayload !== 'object' ||
    Array.isArray(showBackupPayload)
  ) {
    return null;
  }
  try {
    const serialized = JSON.stringify(showBackupPayload, null, 2);
    if (Buffer.byteLength(serialized, 'utf8') > MAX_BAKED_SHOW_BACKUP_BYTES) {
      return null;
    }
    return serialized;
  } catch {
    return null;
  }
}

export function buildBakedWindowScript(options: {
  fixtures?: Fixture[];
  showBackupPayload?: Record<string, unknown> | null;
  padPalette?: unknown;
  padRigGroups?: unknown;
}): string {
  const scripts: string[] = [];
  if (Array.isArray(options.fixtures) && options.fixtures.length > 0) {
    const safeFixtures = JSON.stringify(options.fixtures).replace(/</g, '\\u003c');
    scripts.push(`window.__LIGHTVIANA_SAVED_FIXTURES__=${safeFixtures};`);
  }
  if (Array.isArray(options.padPalette) && options.padPalette.length > 0) {
    const safePalette = JSON.stringify(options.padPalette).replace(/</g, '\\u003c');
    scripts.push(`window.__LIGHTVIANA_SAVED_PAD_PALETTE__=${safePalette};`);
  }
  if (
    options.padRigGroups &&
    typeof options.padRigGroups === 'object' &&
    !Array.isArray(options.padRigGroups)
  ) {
    const safeGroups = JSON.stringify(options.padRigGroups).replace(/</g, '\\u003c');
    scripts.push(`window.__LIGHTVIANA_SAVED_PAD_GROUPS__=${safeGroups};`);
  }
  if (
    options.showBackupPayload &&
    typeof options.showBackupPayload === 'object' &&
    !Array.isArray(options.showBackupPayload)
  ) {
    try {
      const compact = JSON.stringify(options.showBackupPayload).replace(/</g, '\\u003c');
      if (Buffer.byteLength(compact, 'utf8') <= MAX_BAKED_SHOW_BACKUP_BYTES) {
        scripts.push(`window.__LIGHTVIANA_SAVED_SHOW_BACKUP__=${compact};`);
      }
    } catch {
      // Skip unserializable show snapshot rather than failing package generation
    }
  }
  return scripts.join('');
}
