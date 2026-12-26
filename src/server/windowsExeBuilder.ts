import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildWindowsPackageZip,
  ensureBuiltDist,
} from './packageBuilder.ts';
import {buildStandaloneHostServerBundle} from './hostServerBundler.ts';
import {
  buildBakedWindowScript,
  buildPackageFixturesFiles,
  serializeShowBackupJson,
} from './packageFixtures.ts';
import {stampHtmlWithVersion} from './packageVersion.ts';
import {
  buildInstallWindowsBat,
  buildSetupPs1,
  buildStartWindowsBat,
  buildUninstallPs1,
  buildUninstallWindowsBat,
} from './windowsScripts.ts';
import type {Fixture} from '../types/dmx.ts';

export interface WindowsInstallerCapabilities {
  windowsExeReady: boolean;
  windowsExeMethod: 'nsis' | 'sfx' | 'unavailable';
  windowsExeFilename: string;
  androidPwaSupported: boolean;
  androidApkProjectIncluded: boolean;
}

export interface BuiltWindowsExeResult {
  buffer: Buffer;
  filename: string;
  method: 'nsis' | 'sfx';
}

const SKIP_COPY_DIRS = new Set(['node_modules', '.git', '.vite', 'dist-ssr', '.data']);

let cachedMakensisAvailable: boolean | null = null;
let cachedExeResult: {
  cacheKey: string;
  result: BuiltWindowsExeResult;
} | null = null;

export function isMakensisAvailable(): boolean {
  if (cachedMakensisAvailable !== null) return cachedMakensisAvailable;
  try {
    execFileSync('makensis', ['-VERSION'], {
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 3000,
    });
    cachedMakensisAvailable = true;
  } catch {
    cachedMakensisAvailable = false;
  }
  return cachedMakensisAvailable;
}

export function getWindowsInstallerCapabilities(
  rootDir: string,
  nextVersionTag = 'V.001',
): WindowsInstallerCapabilities {
  const hasMakensis = isMakensisAvailable();
  const sfxStubPath = path.join(rootDir, 'resources', 'win32', 'sfx-stub.exe');
  const hasSfxStub = fs.existsSync(sfxStubPath);
  const method: 'nsis' | 'sfx' | 'unavailable' = hasMakensis
    ? 'nsis'
    : hasSfxStub
      ? 'sfx'
      : 'unavailable';

  return {
    windowsExeReady: method !== 'unavailable',
    windowsExeMethod: method,
    windowsExeFilename: `LightViana-DMX-Setup-${nextVersionTag}.exe`,
    androidPwaSupported: true,
    androidApkProjectIncluded: true,
  };
}

function copyDirFiltered(srcDir: string, destDir: string): void {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, {recursive: true});
  const entries = fs.readdirSync(srcDir, {withFileTypes: true});
  for (const entry of entries) {
    if (SKIP_COPY_DIRS.has(entry.name)) continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirFiltered(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function escapeNsisPath(p: string): string {
  return p.replace(/"/g, '$\\"');
}

function buildNsisScript(params: {
  stageDir: string;
  outExePath: string;
  outFilename: string;
  iconPath: string | null;
  autoLaunch: boolean;
  includeServerSource: boolean;
  versionNumber: number;
  versionTag: string;
}): string {
  const {
    stageDir,
    outExePath,
    outFilename,
    iconPath,
    autoLaunch,
    includeServerSource,
    versionNumber,
    versionTag,
  } = params;
  const iconDefine = iconPath
    ? `!define MUI_ICON "${escapeNsisPath(iconPath)}"\n!define MUI_UNICON "${escapeNsisPath(iconPath)}"`
    : '';
  const viProductVersion = `0.0.${Math.max(1, Math.min(65535, versionNumber))}.0`;

  const optionalFiles = includeServerSource
    ? [
        'Start-LightViana-Windows.bat',
        'Install-LightViana-Windows.bat',
        'Uninstall-LightViana-Windows.bat',
        'Setup-LightViana.ps1',
        'Uninstall-LightViana.ps1',
        'host-server.cjs',
        'Open-LightViana-AppWindow.bat',
        'lightviana-show-backup.json',
        'VERSION.txt',
        'server.ts',
        'package.json',
        'tsconfig.json',
        'vite.config.ts',
        '.env.example',
        'metadata.json',
        'index.html',
      ]
        .filter((f) => fs.existsSync(path.join(stageDir, f)))
        .map((f) => `  File "${escapeNsisPath(path.join(stageDir, f))}"`)
        .join('\n')
    : fs.existsSync(path.join(stageDir, 'VERSION.txt'))
      ? `  File "${escapeNsisPath(path.join(stageDir, 'VERSION.txt'))}"`
      : '';

  const primaryLaunchTarget = includeServerSource
    ? '$INSTDIR\\Start-LightViana-Windows.bat'
    : '$INSTDIR\\LightVianaDMX.exe';

  const hostShortcutLine = fs.existsSync(
    path.join(stageDir, 'Open-LightViana-AppWindow.bat'),
  )
    ? `  CreateShortCut "$SMPROGRAMS\\LightViana DMX\\LightViana DMX (Modo Offline).lnk" "$INSTDIR\\Open-LightViana-AppWindow.bat" "" "$INSTDIR\\LightVianaDMX.exe" 0`
    : '';

  const srcIncludeLine =
    includeServerSource && fs.existsSync(path.join(stageDir, 'src'))
      ? `  SetOutPath "$INSTDIR\\src"\n  File /r "${escapeNsisPath(path.join(stageDir, 'src'))}\\*"`
      : '';

  const fixturesIncludeLine = fs.existsSync(path.join(stageDir, 'fixtures'))
    ? `  SetOutPath "$INSTDIR\\fixtures"\n  File /r "${escapeNsisPath(path.join(stageDir, 'fixtures'))}\\*"`
    : '';

  const launchLine = autoLaunch
    ? `  ClearErrors\n  Exec '"${primaryLaunchTarget}"'`
    : '';

  return `Unicode True
Name "LightViana DMX ${versionTag}"
OutFile "${escapeNsisPath(outExePath)}"
InstallDir "$LOCALAPPDATA\\LightVianaDMX"
InstallDirRegKey HKCU "Software\\LightVianaDMX" "InstallDir"
RequestExecutionLevel user
BrandingText "LightViana DMX ${versionTag}"
SetCompressor /SOLID lzma
AutoCloseWindow true
ShowInstDetails show

!include "MUI2.nsh"
${iconDefine}
!define MUI_ABORTWARNING

!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "Portuguese"
!insertmacro MUI_LANGUAGE "English"

VIProductVersion "${viProductVersion}"
VIAddVersionKey "ProductName" "LightViana DMX"
VIAddVersionKey "CompanyName" "LightViana"
VIAddVersionKey "FileDescription" "LightViana DMX 1-Click Windows Installer"
VIAddVersionKey "FileVersion" "${viProductVersion}"
VIAddVersionKey "ProductVersion" "${versionTag}"
VIAddVersionKey "OriginalFilename" "${outFilename}"

Section "LightViana DMX" SecMain
  nsExec::Exec '"$SYSDIR\\taskkill.exe" /F /IM LightVianaDMX.exe'
  Pop $0
  Sleep 250
  SetOverwrite on
  SetOutPath "$INSTDIR"
  File "${escapeNsisPath(path.join(stageDir, 'LightVianaDMX.exe'))}"
${fs.existsSync(path.join(stageDir, 'lightviana.ico')) ? `  File "${escapeNsisPath(path.join(stageDir, 'lightviana.ico'))}"` : ''}
${optionalFiles}

  SetOutPath "$INSTDIR\\dist"
  File /r "${escapeNsisPath(path.join(stageDir, 'dist'))}\\*"

${fixturesIncludeLine}

${fs.existsSync(path.join(stageDir, 'public')) ? `  SetOutPath "$INSTDIR\\public"\n  File /r "${escapeNsisPath(path.join(stageDir, 'public'))}\\*"` : ''}

${srcIncludeLine}

  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\\Uninstall.exe"

  WriteRegStr HKCU "Software\\LightVianaDMX" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX" "DisplayName" "LightViana DMX ${versionTag}"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX" "DisplayVersion" "${versionTag}"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX" "Publisher" "LightViana"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX" "DisplayIcon" "$INSTDIR\\LightVianaDMX.exe"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX" "UninstallString" '"$INSTDIR\\Uninstall.exe"'
  WriteRegDWORD HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX" "NoModify" 1
  WriteRegDWORD HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX" "NoRepair" 1

  CreateShortCut "$DESKTOP\\LightViana DMX.lnk" "${primaryLaunchTarget}" "" "$INSTDIR\\LightVianaDMX.exe" 0 SW_SHOWMINIMIZED
  CreateDirectory "$SMPROGRAMS\\LightViana DMX"
  CreateShortCut "$SMPROGRAMS\\LightViana DMX\\LightViana DMX.lnk" "${primaryLaunchTarget}" "" "$INSTDIR\\LightVianaDMX.exe" 0 SW_SHOWMINIMIZED
${hostShortcutLine}
  CreateShortCut "$SMPROGRAMS\\LightViana DMX\\Desinstalar LightViana DMX.lnk" "$INSTDIR\\Uninstall.exe" "" "$INSTDIR\\Uninstall.exe" 0

${launchLine}
SectionEnd

Section "Uninstall"
  nsExec::Exec '"$SYSDIR\\taskkill.exe" /F /IM LightVianaDMX.exe'
  Pop $0
  Sleep 250
  Delete "$DESKTOP\\LightViana DMX.lnk"
  RMDir /r "$SMPROGRAMS\\LightViana DMX"
  DeleteRegKey HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\LightVianaDMX"
  DeleteRegKey HKCU "Software\\LightVianaDMX"
  RMDir /r "$INSTDIR"
SectionEnd
`;
}

export function buildWindowsInstallerExe(
  rootDir: string,
  options?: {
    autoLaunch?: boolean;
    includeServerSource?: boolean;
    fixtures?: Fixture[];
    showBackupPayload?: Record<string, unknown> | null;
    versionNumber?: number;
    versionTag?: string;
  },
): BuiltWindowsExeResult {
  const autoLaunch = options?.autoLaunch ?? true;
  const includeServerSource = options?.includeServerSource ?? true;
  const versionNumber = Math.max(1, options?.versionNumber ?? 1);
  const versionTag = options?.versionTag ?? 'V.001';
  const fixtures = options?.fixtures ?? [];
  const showBackupPayload = options?.showBackupPayload ?? null;
  const showBackupJson = serializeShowBackupJson(showBackupPayload);
  const bakedScript = buildBakedWindowScript({
    fixtures,
    showBackupPayload,
  });
  const distDir = ensureBuiltDist(rootDir);
  const distIndexStat = fs.statSync(path.join(distDir, 'index.html'));
  const launcherExePath = path.join(rootDir, 'resources', 'win32', 'LightVianaDMX.exe');
  const iconPath = path.join(rootDir, 'resources', 'win32', 'lightviana.ico');
  const sfxStubPath = path.join(rootDir, 'resources', 'win32', 'sfx-stub.exe');

  if (!fs.existsSync(launcherExePath)) {
    throw new Error('Compiled Windows launcher binary (LightVianaDMX.exe) not found.');
  }

  const launcherStat = fs.statSync(launcherExePath);
  const stubStat = fs.existsSync(sfxStubPath) ? fs.statSync(sfxStubPath) : null;
  const useMakensis = isMakensisAvailable();
  const method: 'nsis' | 'sfx' = useMakensis ? 'nsis' : 'sfx';
  const fixturesHash = crypto
    .createHash('sha1')
    .update(JSON.stringify(fixtures))
    .digest('hex')
    .slice(0, 12);
  const showHash = crypto
    .createHash('sha1')
    .update(showBackupJson ?? '')
    .digest('hex')
    .slice(0, 12);
  const cacheKey = `${distIndexStat.mtimeMs}:${distIndexStat.size}:${launcherStat.mtimeMs}:${launcherStat.size}:${stubStat?.mtimeMs ?? 0}:${method}:${autoLaunch}:${includeServerSource}:${versionTag}:${fixturesHash}:${showHash}`;

  if (cachedExeResult && cachedExeResult.cacheKey === cacheKey) {
    return cachedExeResult.result;
  }

  const filename = `LightViana-DMX-Setup-${versionTag}.exe`;

  if (useMakensis) {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lightviana-nsis-'));
    try {
      const stageDir = path.join(tmpRoot, 'stage');
      fs.mkdirSync(stageDir, {recursive: true});

      copyDirFiltered(distDir, path.join(stageDir, 'dist'));
      const stagedDistHtml = path.join(stageDir, 'dist', 'index.html');
      if (fs.existsSync(stagedDistHtml)) {
        fs.writeFileSync(
          stagedDistHtml,
          stampHtmlWithVersion(fs.readFileSync(stagedDistHtml, 'utf8'), versionTag, bakedScript),
          'utf8',
        );
      }
      copyDirFiltered(path.join(rootDir, 'public'), path.join(stageDir, 'public'));
      fs.copyFileSync(launcherExePath, path.join(stageDir, 'LightVianaDMX.exe'));
      if (fs.existsSync(iconPath)) {
        fs.copyFileSync(iconPath, path.join(stageDir, 'lightviana.ico'));
      }

      // Stage saved fixtures folder with all fixtures currently used in the application
      const fixtureFiles = buildPackageFixturesFiles(fixtures, versionTag);
      for (const ff of fixtureFiles) {
        const destFile = path.join(stageDir, ff.relativePath);
        fs.mkdirSync(path.dirname(destFile), {recursive: true});
        fs.writeFileSync(destFile, ff.content, 'utf8');
      }
      if (showBackupJson) {
        fs.writeFileSync(
          path.join(stageDir, 'lightviana-show-backup.json'),
          showBackupJson,
          'utf8',
        );
      }
      fs.writeFileSync(
        path.join(stageDir, 'VERSION.txt'),
        `LightViana DMX\nVersion: ${versionTag}\nBuilt: ${new Date().toISOString()}\n`,
        'utf8',
      );

      if (includeServerSource) {
        copyDirFiltered(path.join(rootDir, 'src'), path.join(stageDir, 'src'));
        const rootFiles = [
          'Start-LightViana-Windows.bat',
          'server.ts',
          'package.json',
          'tsconfig.json',
          'vite.config.ts',
          '.env.example',
          'metadata.json',
          'index.html',
        ];
        for (const f of rootFiles) {
          const srcFile = path.join(rootDir, f);
          if (fs.existsSync(srcFile) && fs.statSync(srcFile).isFile()) {
            const destFile = path.join(stageDir, f);
            if (f === 'index.html') {
              fs.writeFileSync(
                destFile,
                stampHtmlWithVersion(fs.readFileSync(srcFile, 'utf8'), versionTag),
                'utf8',
              );
            } else {
              fs.copyFileSync(srcFile, destFile);
            }
          }
        }
        const hostBundle = buildStandaloneHostServerBundle(rootDir);
        if (hostBundle) {
          fs.writeFileSync(path.join(stageDir, 'host-server.cjs'), hostBundle);
        }
        fs.writeFileSync(
          path.join(stageDir, 'Start-LightViana-Windows.bat'),
          buildStartWindowsBat(),
          'utf8',
        );
        fs.writeFileSync(
          path.join(stageDir, 'Install-LightViana-Windows.bat'),
          buildInstallWindowsBat(versionTag),
          'utf8',
        );
        fs.writeFileSync(
          path.join(stageDir, 'Uninstall-LightViana-Windows.bat'),
          buildUninstallWindowsBat(versionTag),
          'utf8',
        );
        fs.writeFileSync(
          path.join(stageDir, 'Setup-LightViana.ps1'),
          buildSetupPs1(versionTag),
        );
        fs.writeFileSync(
          path.join(stageDir, 'Uninstall-LightViana.ps1'),
          buildUninstallPs1(versionTag),
        );
        fs.writeFileSync(
          path.join(stageDir, 'Open-LightViana-AppWindow.bat'),
          `@echo off\r\nsetlocal\r\ncd /d "%~dp0"\r\nstart "" "%~dp0LightVianaDMX.exe"\r\n`,
          'utf8',
        );
      }

      const outExePath = path.join(tmpRoot, filename);
      const nsiPath = path.join(tmpRoot, 'installer.nsi');
      const nsiScript = buildNsisScript({
        stageDir,
        outExePath,
        outFilename: filename,
        iconPath: fs.existsSync(iconPath) ? iconPath : null,
        autoLaunch,
        includeServerSource,
        versionNumber,
        versionTag,
      });
      fs.writeFileSync(nsiPath, nsiScript, 'utf8');

      execFileSync('makensis', ['-V2', nsiPath], {
        cwd: tmpRoot,
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 60000,
      });

      const buffer = fs.readFileSync(outExePath);
      const result: BuiltWindowsExeResult = {buffer, filename, method: 'nsis'};
      cachedExeResult = {cacheKey, result};
      return result;
    } finally {
      fs.rmSync(tmpRoot, {recursive: true, force: true});
    }
  }

  if (!fs.existsSync(sfxStubPath)) {
    throw new Error(
      'Windows .EXE installer generator unavailable: neither makensis nor sfx-stub.exe is present.',
    );
  }

function updatePeChecksum(peBuffer: Buffer): Buffer {
  if (peBuffer.length < 0x40 || peBuffer[0] !== 0x4d || peBuffer[1] !== 0x5a) {
    return peBuffer;
  }
  const peOffset = peBuffer.readUInt32LE(0x3c);
  const checksumOffset = peOffset + 24 + 64;
  if (
    peOffset < 0x40 ||
    checksumOffset + 4 > peBuffer.length ||
    peBuffer.toString('ascii', peOffset, peOffset + 4) !== 'PE\0\0'
  ) {
    return peBuffer;
  }

  // Compute standard Win32 PE CheckSum (identical to CheckSumMappedFile)
  let sum = 0;
  const len = peBuffer.length;
  for (let i = 0; i < len; i += 2) {
    if (i === checksumOffset || i === checksumOffset + 2) {
      continue;
    }
    const lo = peBuffer[i];
    const hi = i + 1 < len ? peBuffer[i + 1] : 0;
    sum += lo | (hi << 8);
    sum = (sum & 0xffff) + (sum >>> 16);
  }
  sum = (sum & 0xffff) + (sum >>> 16);
  const finalChecksum = (sum + len) >>> 0;
  peBuffer.writeUInt32LE(finalChecksum, checksumOffset);
  return peBuffer;
}

  const stubBuf = fs.readFileSync(sfxStubPath);
  const zipBuf = buildWindowsPackageZip(rootDir, {
    fixtures,
    showBackupPayload,
    versionTag,
    versionNumber,
    includeLauncherExe: false,
    includeSetupScripts: true,
  });
  const buffer = updatePeChecksum(Buffer.concat([stubBuf, zipBuf]));
  const result: BuiltWindowsExeResult = {buffer, filename, method: 'sfx'};
  cachedExeResult = {cacheKey, result};
  return result;
}
