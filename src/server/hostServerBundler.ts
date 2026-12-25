import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';

interface CachedBundle {
  cacheKey: string;
  buffer: Buffer;
}

let cachedBundle: CachedBundle | null = null;

function loadEsbuild(): {
  buildSync: (options: Record<string, unknown>) => {
    outputFiles?: Array<{contents: Uint8Array; text: string}>;
  };
} | null {
  try {
    const baseFilename =
      typeof __filename === 'string' && __filename.length > 0
        ? __filename
        : path.join(process.cwd(), 'src', 'server', 'hostServerBundler.ts');
    const req = createRequire(baseFilename);
    return req('esbuild') as {
      buildSync: (options: Record<string, unknown>) => {
        outputFiles?: Array<{contents: Uint8Array; text: string}>;
      };
    };
  } catch {
    return null;
  }
}

/**
 * Bundles server.ts into a single zero-dependency CommonJS executable script
 * (`host-server.cjs`) so Windows users can start the Wi-Fi + Art-Net Host Server
 * instantaneously with Node.js without running npm install or requiring internet.
 */
export function buildStandaloneHostServerBundle(rootDir: string): Buffer | null {
  const prebuiltPath = path.join(rootDir, 'host-server.cjs');
  const serverEntry = path.join(rootDir, 'server.ts');

  if (!fs.existsSync(serverEntry)) {
    return fs.existsSync(prebuiltPath) ? fs.readFileSync(prebuiltPath) : null;
  }

  const stat = fs.statSync(serverEntry);
  const pkgPath = path.join(rootDir, 'package.json');
  const pkgMtime = fs.existsSync(pkgPath) ? fs.statSync(pkgPath).mtimeMs : 0;
  const cacheKey = `${serverEntry}:${stat.mtimeMs}:${stat.size}:${pkgMtime}`;

  if (cachedBundle && cachedBundle.cacheKey === cacheKey) {
    return cachedBundle.buffer;
  }

  const esbuild = loadEsbuild();
  if (!esbuild) {
    return fs.existsSync(prebuiltPath) ? fs.readFileSync(prebuiltPath) : null;
  }

  try {
    const result = esbuild.buildSync({
      entryPoints: [serverEntry],
      bundle: true,
      platform: 'node',
      target: 'node18',
      format: 'cjs',
      write: false,
      minify: true,
      external: ['vite', 'esbuild'],
      define: {
        'import.meta.url': '"file:///app/server.ts"',
      },
      logLevel: 'silent',
    });

    const out = result.outputFiles?.[0];
    if (!out) {
      return fs.existsSync(prebuiltPath) ? fs.readFileSync(prebuiltPath) : null;
    }

    const buffer = Buffer.from(out.contents);
    cachedBundle = {cacheKey, buffer};
    return buffer;
  } catch {
    return fs.existsSync(prebuiltPath) ? fs.readFileSync(prebuiltPath) : null;
  }
}
