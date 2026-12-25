import {useCallback, useEffect, useState} from 'react';
import {Globe, Loader2, RefreshCw, Search, WifiOff} from 'lucide-react';
import {ParsedFixtureProfile, parseOflJsonProfile} from '../engine/fixtureImporter';
import {useOnlineStatus} from '../hooks/usePWAInstall';
import {useLanguage} from '../i18n/LanguageContext';

interface OnlineManufacturer {
  key: string;
  name: string;
}

interface OnlineSearchEntry {
  path: string;
  manufacturerKey: string;
  manufacturerName: string;
  fixtureSlug: string;
  displayName: string;
}

interface OnlineFixtureSearchProps {
  onSelectProfile: (profile: ParsedFixtureProfile) => void;
}

export function OnlineFixtureSearch({onSelectProfile}: OnlineFixtureSearchProps) {
  const {t} = useLanguage();
  const isOnline = useOnlineStatus();
  const [query, setQuery] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [manufacturers, setManufacturers] = useState<OnlineManufacturer[]>([]);
  const [results, setResults] = useState<OnlineSearchEntry[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [matchCount, setMatchCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingPath, setLoadingPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isFileProtocol =
    typeof window !== 'undefined' && window.location.protocol === 'file:';

  const runSearch = useCallback(
    async (q: string, mfg: string) => {
      const browserOnline =
        typeof navigator !== 'undefined' ? navigator.onLine && isOnline : isOnline;
      if (!browserOnline) {
        setResults([]);
        setManufacturers([]);
        setTotalCount(0);
        setMatchCount(0);
        setError(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        if (isFileProtocol) {
          const [mfgRes, treeRes] = await Promise.all([
            fetch(
              'https://raw.githubusercontent.com/OpenLightingProject/open-fixture-library/master/fixtures/manufacturers.json',
            ),
            fetch(
              'https://api.github.com/repos/OpenLightingProject/open-fixture-library/git/trees/master?recursive=1',
            ),
          ]);
          if (!mfgRes.ok || !treeRes.ok) {
            throw new Error(t.oflSearchError);
          }
          const mfgJson = (await mfgRes.json()) as Record<string, {name?: string}>;
          const treeJson = (await treeRes.json()) as {
            tree?: Array<{path?: string; type?: string}>;
          };
          const entries: OnlineSearchEntry[] = [];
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
          const mfgList = Object.entries(mfgJson)
            .filter(([k]) => k !== '$schema')
            .map(([key, v]) => ({key, name: v?.name || key}))
            .sort((a, b) => a.name.localeCompare(b.name));

          const qLower = q.trim().toLowerCase();
          const mfgLower = mfg.trim().toLowerCase();
          const filtered = entries.filter((entry) => {
            if (mfgLower && entry.manufacturerKey !== mfgLower) return false;
            if (!qLower) return true;
            return (
              entry.displayName.toLowerCase().includes(qLower) ||
              entry.manufacturerName.toLowerCase().includes(qLower) ||
              entry.fixtureSlug.toLowerCase().includes(qLower)
            );
          });
          setTotalCount(entries.length);
          setMatchCount(filtered.length);
          setManufacturers(mfgList);
          setResults(filtered.slice(0, 40));
          return;
        }

        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        if (mfg) params.set('manufacturer', mfg);

        const res = await fetch(`/api/fixtures/online/search?${params.toString()}`);
        const data = (await res.json()) as {
          totalCount?: number;
          matchCount?: number;
          manufacturers?: OnlineManufacturer[];
          results?: OnlineSearchEntry[];
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || t.oflSearchError);
        }
        const fetchedResults = Array.isArray(data.results) ? data.results : [];
        const fetchedMfgs = Array.isArray(data.manufacturers)
          ? data.manufacturers
          : [];

        setTotalCount(data.totalCount ?? 0);
        setMatchCount(data.matchCount ?? 0);
        if (fetchedMfgs.length > 0) {
          setManufacturers(fetchedMfgs);
        }
        setResults(fetchedResults);
      } catch (err) {
        setResults([]);
        setError(err instanceof Error ? err.message : t.oflSearchError);
      } finally {
        setLoading(false);
      }
    },
    [isFileProtocol, isOnline, t.oflSearchError],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void runSearch(query, manufacturer);
    }, 240);
    return () => window.clearTimeout(timer);
  }, [query, manufacturer, runSearch]);

  const handleLoadFixture = async (entry: OnlineSearchEntry) => {
    if (!isOnline) {
      setError(t.oflOnlineOnlyNotice);
      return;
    }

    setLoadingPath(entry.path);
    setError(null);
    try {
      if (isFileProtocol) {
        if (!/^fixtures\/[a-z0-9-]+\/[a-z0-9-]+\.json$/.test(entry.path)) {
          throw new Error(t.oflDownloadError);
        }
        const rawRes = await fetch(
          `https://raw.githubusercontent.com/OpenLightingProject/open-fixture-library/master/${entry.path}`,
        );
        if (!rawRes.ok) {
          throw new Error(t.oflDownloadError);
        }
        const rawText = await rawRes.text();
        const parsed = parseOflJsonProfile(rawText, `${entry.fixtureSlug}.json`);
        parsed.manufacturer = entry.manufacturerName;
        onSelectProfile(parsed);
        return;
      }

      const res = await fetch(
        `/api/fixtures/online/profile?path=${encodeURIComponent(entry.path)}`,
      );
      const data = (await res.json()) as {
        manufacturerName?: string;
        profile?: Record<string, unknown>;
        error?: string;
      };
      if (!res.ok || !data.profile) {
        throw new Error(data.error || t.oflDownloadError);
      }

      const parsed = parseOflJsonProfile(
        JSON.stringify(data.profile),
        `${entry.fixtureSlug}.json`,
      );
      parsed.manufacturer = data.manufacturerName || entry.manufacturerName;
      onSelectProfile(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.oflDownloadError);
    } finally {
      setLoadingPath(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex items-center gap-1.5">
          {isOnline ? (
            <Globe className="h-3.5 w-3.5 text-sky-400" />
          ) : (
            <WifiOff className="h-3.5 w-3.5 text-amber-400" />
          )}
          <span>{t.oflTitle}</span>
        </div>
        {isOnline && totalCount > 0 && (
          <span className="font-mono-tabular text-[11px] text-slate-400">
            {matchCount} / {totalCount}
          </span>
        )}
      </div>

      {!isOnline ? (
        <div className="space-y-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-100">
          <div className="flex items-start gap-2.5">
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div className="space-y-1">
              <div className="font-semibold text-amber-200">{t.oflOnlineOnlyTitle}</div>
              <p className="text-[11px] leading-relaxed text-amber-100/90">
                {t.oflOnlineOnlyNotice}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void runSearch(query, manufacturer)}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/25"
          >
            <RefreshCw className="h-3 w-3" />
            <span>{t.oflRetry}</span>
          </button>
        </div>
      ) : (
        <>
          <div className="space-y-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.oflSearchPlaceholder}
                aria-label={t.oflSearchPlaceholder}
                className="h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <select
              value={manufacturer}
              onChange={(e) => setManufacturer(e.target.value)}
              aria-label={t.oflAllManufacturers}
              className="h-9 w-full rounded-lg border border-white/10 bg-[#0B101B] px-2.5 text-xs text-white focus:border-sky-500 focus:outline-none"
            >
              <option value="">
                {t.oflAllManufacturers} ({manufacturers.length || '...'})
              </option>
              {manufacturers.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              <span className="truncate">{error}</span>
              <button
                type="button"
                onClick={() => void runSearch(query, manufacturer)}
                className="inline-flex shrink-0 items-center gap-1 text-rose-100 underline"
              >
                <RefreshCw className="h-3 w-3" />
                <span>{t.oflRetry}</span>
              </button>
            </div>
          )}

          {loading && results.length === 0 ? (
            <div className="space-y-1.5">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-12 animate-pulse rounded-lg border border-white/5 bg-[#0B101B]"
                />
              ))}
            </div>
          ) : results.length === 0 ? (
            <div className="rounded-lg border border-white/8 bg-[#0B101B] py-6 text-center text-xs text-slate-400">
              {t.oflEmpty}
            </div>
          ) : (
            <div className="max-h-[260px] space-y-1.5 overflow-y-auto pr-1">
              {results.map((entry) => {
                const isPicking = loadingPath === entry.path;
                return (
                  <button
                    key={entry.path}
                    type="button"
                    disabled={Boolean(loadingPath)}
                    onClick={() => void handleLoadFixture(entry)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/8 bg-[#0B101B] px-3 py-2 text-left transition-colors hover:border-sky-500/50 hover:bg-[#151D2E] disabled:opacity-60"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-white">
                        {entry.displayName}
                      </div>
                      <div className="truncate text-[11px] text-slate-400">
                        {entry.manufacturerName}
                      </div>
                    </div>
                    {isPicking ? (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-sky-400" />
                    ) : (
                      <span className="shrink-0 text-[11px] font-medium text-sky-400">
                        {t.oflLoad}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
