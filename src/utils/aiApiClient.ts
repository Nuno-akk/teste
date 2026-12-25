export interface AiApiResult<T> {
  ok: boolean;
  status: number;
  data: T & {code?: string; error?: string};
  networkError: boolean;
}

function cleanBaseUrl(url: string | undefined | null): string {
  if (!url || typeof url !== 'string') return '';
  return url.trim().replace(/\/+$/, '');
}

function isLoopbackOrPrivateBase(url: string): boolean {
  if (!url) return false;
  return /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\]|10\.\d+|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/i.test(
    url,
  );
}

/**
 * Builds ordered base URLs for AI API requests:
 *  1. Primary target (`apiBaseUrl`, or same-origin `""` when on http/https)
 *  2. Same-origin `window.location.origin` if `apiBaseUrl` points elsewhere (e.g. local Windows LAN host while browsing via AI Studio)
 *  3. Baked `VITE_APP_URL` cloud deployment URL if available (for Windows desktop fallback when local host has no GEMINI_API_KEY)
 */
export function getAiCandidateBases(apiBaseUrl: string): string[] {
  const candidates: string[] = [];
  const pushUnique = (base: string) => {
    if (!candidates.includes(base)) {
      candidates.push(base);
    }
  };

  const primary = cleanBaseUrl(apiBaseUrl);
  const isHttpPage =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'http:' || window.location.protocol === 'https:');
  const pageOrigin = isHttpPage ? cleanBaseUrl(window.location.origin) : '';

  if (primary) {
    pushUnique(primary);
  } else if (isHttpPage) {
    pushUnique('');
  }

  if (pageOrigin && primary && primary !== pageOrigin) {
    pushUnique('');
  }

  const envCloudUrl = cleanBaseUrl(
    typeof import.meta !== 'undefined'
      ? (import.meta as unknown as {env?: {VITE_APP_URL?: string}}).env?.VITE_APP_URL
      : undefined,
  );
  if (
    envCloudUrl &&
    envCloudUrl !== primary &&
    envCloudUrl !== pageOrigin &&
    !isLoopbackOrPrivateBase(envCloudUrl) &&
    !/^https?:\/\/ais-dev-/i.test(envCloudUrl)
  ) {
    pushUnique(envCloudUrl);
  }

  return candidates;
}

export async function postAiJson<T>(
  path: string,
  payload: unknown,
  apiBaseUrl: string,
): Promise<AiApiResult<T>> {
  const bases = getAiCandidateBases(apiBaseUrl);
  if (bases.length === 0) {
    return {
      ok: false,
      status: 0,
      data: {code: 'OFFLINE'} as T & {code?: string; error?: string},
      networkError: true,
    };
  }

  let lastResult: AiApiResult<T> | null = null;

  for (let i = 0; i < bases.length; i += 1) {
    const base = bases[i];
    const url = `${base}${path}`;
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as T & {
        code?: string;
        error?: string;
      };
      const result: AiApiResult<T> = {
        ok: response.ok,
        status: response.status,
        data,
        networkError: false,
      };
      if (response.ok) {
        return result;
      }

      lastResult = result;
      const shouldTryFallback =
        i < bases.length - 1 &&
        (data.code === 'GEMINI_API_KEY_MISSING' ||
          response.status === 404 ||
          response.status === 405);
      if (!shouldTryFallback) {
        return result;
      }
    } catch {
      lastResult = {
        ok: false,
        status: 0,
        data: {code: 'NETWORK_ERROR'} as T & {code?: string; error?: string},
        networkError: true,
      };
    }
  }

  return (
    lastResult ?? {
      ok: false,
      status: 0,
      data: {code: 'NETWORK_ERROR'} as T & {code?: string; error?: string},
      networkError: true,
    }
  );
}
