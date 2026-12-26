import fs from 'node:fs';
import path from 'node:path';

export type PackageDownloadTarget =
  | 'windows'
  | 'windows-exe'
  | 'android'
  | 'android-offline';

const ALL_TARGETS: PackageDownloadTarget[] = [
  'windows-exe',
  'windows',
  'android',
  'android-offline',
];

export interface PackageVersionRecord {
  versionNumber: number;
  downloadedTargets: PackageDownloadTarget[];
  lastDownloadedAt: number;
  lastTarget?: string;
}

export interface PackageVersionStatus {
  currentVersionNumber: number;
  currentVersionTag: string;
  lastVersionNumber: number;
  lastVersionTag: string | null;
  nextVersionNumber: number;
  nextVersionTag: string;
  downloadedTargets: PackageDownloadTarget[];
}

export function formatAppVersionTag(versionNumber: number): string {
  const safeNum = Math.max(1, Math.floor(versionNumber));
  return `V.${String(safeNum).padStart(3, '0')}`;
}

function getVersionFilePath(rootDir: string): string {
  return path.join(rootDir, '.data', 'package-version.json');
}

function isValidTarget(value: unknown): value is PackageDownloadTarget {
  return (
    value === 'windows' ||
    value === 'windows-exe' ||
    value === 'android' ||
    value === 'android-offline'
  );
}

const memoryVersionRecords = new Map<string, PackageVersionRecord>();

function readVersionRecord(rootDir: string): PackageVersionRecord {
  const mem = memoryVersionRecords.get(rootDir);
  if (mem) return mem;
  const filePath = getVersionFilePath(rootDir);
  try {
    if (!fs.existsSync(filePath)) {
      return {versionNumber: 1, downloadedTargets: [], lastDownloadedAt: 0};
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PackageVersionRecord>;
    const rawNum =
      typeof parsed.versionNumber === 'number' &&
      Number.isFinite(parsed.versionNumber) &&
      parsed.versionNumber >= 1
        ? Math.floor(parsed.versionNumber)
        : 1;
    const lastDownloadedAt =
      typeof parsed.lastDownloadedAt === 'number' ? parsed.lastDownloadedAt : 0;

    // Migrate legacy version records (without downloadedTargets) so the next batch
    // of 4 downloads starts cleanly on a single unified version number.
    const downloadedTargets: PackageDownloadTarget[] = Array.isArray(
      parsed.downloadedTargets,
    )
      ? Array.from(new Set(parsed.downloadedTargets.filter(isValidTarget)))
      : lastDownloadedAt > 0
        ? [...ALL_TARGETS]
        : [];

    return {
      versionNumber: rawNum,
      downloadedTargets,
      lastDownloadedAt,
      lastTarget:
        typeof parsed.lastTarget === 'string' ? parsed.lastTarget : undefined,
    };
  } catch {
    return {versionNumber: 1, downloadedTargets: [], lastDownloadedAt: 0};
  }
}

function writeVersionRecord(rootDir: string, record: PackageVersionRecord): void {
  memoryVersionRecords.set(rootDir, record);
  const filePath = getVersionFilePath(rootDir);
  const dir = path.dirname(filePath);
  try {
    fs.mkdirSync(dir, {recursive: true, mode: 0o755});
    const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(record, null, 2), {
      encoding: 'utf8',
      mode: 0o644,
    });
    fs.renameSync(tmpPath, filePath);
  } catch {
    // Fallback to memoryVersionRecords when container filesystem is read-only
  }
}

function recordToStatus(rec: PackageVersionRecord): PackageVersionStatus {
  const allDoneInCurrent =
    rec.downloadedTargets.length >= ALL_TARGETS.length ||
    ALL_TARGETS.every((t) => rec.downloadedTargets.includes(t));
  const activeNum = allDoneInCurrent ? rec.versionNumber + 1 : rec.versionNumber;
  const activeTag = formatAppVersionTag(activeNum);
  const hasAnyDownload = rec.lastDownloadedAt > 0;
  return {
    currentVersionNumber: activeNum,
    currentVersionTag: activeTag,
    lastVersionNumber: hasAnyDownload ? rec.versionNumber : 0,
    lastVersionTag: hasAnyDownload ? formatAppVersionTag(rec.versionNumber) : null,
    nextVersionNumber: activeNum,
    nextVersionTag: activeTag,
    downloadedTargets: allDoneInCurrent ? [] : rec.downloadedTargets,
  };
}

export function getPackageVersionStatus(rootDir: string): PackageVersionStatus {
  const rec = readVersionRecord(rootDir);
  return recordToStatus(rec);
}

/**
 * Returns the version number/tag that the specified target will receive if downloaded right now.
 * If this target was NOT yet downloaded for the current version batch, it reuses the current
 * shared version so all 4 download formats share the exact same version.
 * If this target WAS already downloaded in the current version batch, it advances to versionNumber + 1.
 */
export function peekVersionForTarget(
  rootDir: string,
  target: PackageDownloadTarget,
): {versionNumber: number; versionTag: string} {
  const rec = readVersionRecord(rootDir);
  const needsBump =
    rec.downloadedTargets.includes(target) ||
    ALL_TARGETS.every((t) => rec.downloadedTargets.includes(t));
  const versionNumber = needsBump ? rec.versionNumber + 1 : rec.versionNumber;
  return {
    versionNumber,
    versionTag: formatAppVersionTag(versionNumber),
  };
}

/**
 * Persists a completed download for `target`. Shares the same version across all 4 targets
 * in a release batch, and automatically increments to version + 1 if a target is downloaded again.
 */
export function allocateNextPackageVersion(
  rootDir: string,
  target: PackageDownloadTarget,
): {
  versionNumber: number;
  versionTag: string;
  nextVersionNumber: number;
  nextVersionTag: string;
  status: PackageVersionStatus;
} {
  const current = readVersionRecord(rootDir);
  const needsBump =
    current.downloadedTargets.includes(target) ||
    ALL_TARGETS.every((t) => current.downloadedTargets.includes(t));

  const versionNumber = needsBump ? current.versionNumber + 1 : current.versionNumber;
  const downloadedTargets: PackageDownloadTarget[] = needsBump
    ? [target]
    : Array.from(new Set([...current.downloadedTargets, target]));

  const record: PackageVersionRecord = {
    versionNumber,
    downloadedTargets,
    lastDownloadedAt: Date.now(),
    lastTarget: target,
  };
  writeVersionRecord(rootDir, record);

  const status = recordToStatus(record);
  return {
    versionNumber,
    versionTag: formatAppVersionTag(versionNumber),
    nextVersionNumber: status.nextVersionNumber,
    nextVersionTag: status.nextVersionTag,
    status,
  };
}

/**
 * Manually advances to the next unified release version (V.001 -> V.002) for all 4 download formats.
 */
export function bumpPackageVersion(rootDir: string): PackageVersionStatus {
  const current = readVersionRecord(rootDir);
  const statusNow = recordToStatus(current);
  const nextNumber =
    statusNow.downloadedTargets.length === 0 && current.lastDownloadedAt > 0
      ? statusNow.currentVersionNumber + 1
      : current.versionNumber + 1;

  const record: PackageVersionRecord = {
    versionNumber: nextNumber,
    downloadedTargets: [],
    lastDownloadedAt: Date.now(),
    lastTarget: 'manual-bump',
  };
  writeVersionRecord(rootDir, record);
  return recordToStatus(record);
}

export function stampHtmlWithVersion(
  html: string,
  versionTag: string,
  extraWindowScript = '',
): string {
  let out = html;
  out = out.replace(
    /<meta\s+name=["']lightviana-version["'][^>]*>\s*/gi,
    '',
  );
  out = out.replace(
    /<script\b[^>]*data-lightviana-version="true"[^>]*>[\s\S]*?<\/script>\s*/gi,
    '',
  );
  out = out.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>LightViana DMX ${versionTag} — Live Lighting Console</title>`,
  );

  const rawEnvAppUrl = (process.env.APP_URL || '').trim();
  const normalizedEnvAppUrl =
    rawEnvAppUrl && rawEnvAppUrl !== 'MY_APP_URL'
      ? rawEnvAppUrl.replace(/\/+$/, '')
      : '';
  const safeAppUrl = /:\/\/ais-dev-/i.test(normalizedEnvAppUrl)
    ? ''
    : normalizedEnvAppUrl;
  const appUrlScript = safeAppUrl
    ? `window.__LIGHTVIANA_APP_URL__=${JSON.stringify(safeAppUrl)};`
    : '';

  const injection = `<meta name="lightviana-version" content="${versionTag}" />\n    <script data-lightviana-version="true">window.__LIGHTVIANA_VERSION__=${JSON.stringify(
    versionTag,
  )};${appUrlScript}${extraWindowScript}</script>`;

  if (/<\/head>/i.test(out)) {
    out = out.replace(/<\/head>/i, () => `    ${injection}\n  </head>`);
  } else {
    out = `${injection}\n${out}`;
  }
  return out;
}
