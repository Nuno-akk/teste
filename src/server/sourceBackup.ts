import fs from 'node:fs';
import path from 'node:path';
import {ZipBuilder} from './zipBuilder.ts';

const EXCLUDED_DIRS = new Set([
  'node_modules',
  'dist',
  'dev-dist',
  'build',
  'coverage',
  '.git',
  '.vite',
  'dist-ssr',
  '.data',
  '.next',
  '.turbo',
  '.cache',
  'tmp',
  'temp',
]);

const EXCLUDED_EXTS = new Set([
  '.log',
  '.pem',
  '.key',
  '.pfx',
  '.p12',
  '.zip',
  '.tar',
  '.gz',
]);

function isExcludedFile(filename: string): boolean {
  const lower = filename.toLowerCase();
  if (lower === '.ds_store' || lower === 'thumbs.db') return true;
  if (lower.startsWith('.env') && lower !== '.env.example') return true;
  if (
    (lower.includes('credential') || lower.includes('secret')) &&
    lower.endsWith('.json')
  ) {
    return true;
  }
  const ext = path.extname(lower);
  if (EXCLUDED_EXTS.has(ext)) return true;
  return false;
}

function assertInsideRoot(rootDir: string, candidatePath: string): string {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedCandidate = path.resolve(candidatePath);
  if (
    resolvedCandidate !== resolvedRoot &&
    !resolvedCandidate.startsWith(resolvedRoot + path.sep)
  ) {
    throw new Error(`Unsafe path outside application root: ${candidatePath}`);
  }
  return resolvedCandidate;
}

function collectSourceFiles(
  rootDir: string,
  currentDir: string,
  relPrefix: string,
  zip: ZipBuilder,
): number {
  const safeDir = assertInsideRoot(rootDir, currentDir);
  if (!fs.existsSync(safeDir)) return 0;

  let fileCount = 0;
  const entries = fs
    .readdirSync(safeDir, {withFileTypes: true})
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue;

    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      const nextDir = path.join(safeDir, entry.name);
      const nextPrefix = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      fileCount += collectSourceFiles(rootDir, nextDir, nextPrefix, zip);
      continue;
    }

    if (!entry.isFile()) continue;
    if (isExcludedFile(entry.name)) continue;

    const fullPath = assertInsideRoot(rootDir, path.join(safeDir, entry.name));
    const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    const stat = fs.statSync(fullPath);
    const data = fs.readFileSync(fullPath);
    zip.addFile(relPath, data, stat.mtime);
    fileCount += 1;
  }

  return fileCount;
}

function buildBackupRestoreReadme(options: {
  versionTag: string;
  exportedAtIso: string;
  fileCount: number;
  hasShowSnapshot: boolean;
}): string {
  return `================================================================================
  LightViana DMX - Backup Completo da Aplicacao (Full Source Checkpoint)
================================================================================

Versao / Version   : ${options.versionTag}
Data / Exported At : ${options.exportedAtIso}
Ficheiros / Files  : ${options.fileCount} ficheiros de codigo-fonte e recursos
Estado do Show     : ${
    options.hasShowSnapshot
      ? 'Incluido em "lightviana-show-backup.json"'
      : 'Nao incluido (use Definicoes -> Descarregar Backup .json)'
  }

O QUE ESTA INCLUIDO NESTE ZIP:
  - Todo o codigo-fonte frontend React + TypeScript ("src/")
  - Servidor Express + WebSocket + Art-Net / RDM / DMX ("server.ts" e "src/server/")
  - Assets PWA, icones, e recursos Windows ("public/", "resources/")
  - Configuracoes de build e dependencias ("package.json", "vite.config.ts",
    "tsconfig.json", "index.html", "metadata.json", ".env.example")
  - Sem pastas pesadas ou segredos locais ("node_modules/", "dist/", ".data/", ".env"
    foram omitidos de proposito para manter o backup seguro e portatil).

COMO RECOMECAR A PARTIR DESTE PONTO:
  1. Em AI Studio / Novo Projeto:
     Extrai este ZIP e importa ou envia os ficheiros deste projeto (ou pede para
     continuar a partir deste codigo-fonte) e carrega "lightviana-show-backup.json"
     em Definicoes -> Carregar Backup (.json) para repor as tuas luzes, cenas e pads.

  2. Localmente num PC (Windows / Mac / Linux com Node.js 18+):
     a) Extrai todos os ficheiros para uma pasta.
     b) Abre o terminal nessa pasta e executa:
          npm install
          npm run build
          npm run dev
     c) Abre http://localhost:3000 no navegador.
     d) (Opcional) Copia ".env.example" para ".env" se quiseres configurar
        chaves de API ou password de administrador personalizada.
`;
}

export interface SourceBackupOptions {
  versionTag?: string;
  showBackupPayload?: Record<string, unknown> | null;
}

export function buildAppSourceBackupZip(
  rootDir: string,
  options?: SourceBackupOptions,
): {buffer: Buffer; fileCount: number; hasShowSnapshot: boolean} {
  const zip = new ZipBuilder();
  const fileCount = collectSourceFiles(rootDir, rootDir, '', zip);

  let hasShowSnapshot = false;
  if (
    options?.showBackupPayload &&
    typeof options.showBackupPayload === 'object' &&
    !Array.isArray(options.showBackupPayload)
  ) {
    try {
      const serialized = JSON.stringify(options.showBackupPayload, null, 2);
      if (Buffer.byteLength(serialized, 'utf8') <= 8 * 1024 * 1024) {
        zip.addFile('lightviana-show-backup.json', serialized);
        hasShowSnapshot = true;
      }
    } catch {
      // Skip unserializable show snapshot rather than failing the source backup ZIP
      hasShowSnapshot = false;
    }
  }

  const versionTag = options?.versionTag || 'V.001';
  const exportedAtIso = new Date().toISOString();
  zip.addFile(
    'BACKUP-RESTORE-README.txt',
    buildBackupRestoreReadme({
      versionTag,
      exportedAtIso,
      fileCount,
      hasShowSnapshot,
    }),
  );

  return {
    buffer: zip.toBuffer(),
    fileCount,
    hasShowSnapshot,
  };
}
