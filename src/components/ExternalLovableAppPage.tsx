import {useEffect, useRef, useState} from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import {useLanguage} from '../i18n/LanguageContext';

export const DEFAULT_LOVABLE_PROJECT_URL =
  'https://beam-manual-to-fixture.lovable.app';

const PREVIOUS_EDITOR_URL =
  'https://lovable.dev/projects/a2130d2e-d5c1-5f54-9ee6-8b88cc1106d2';

const STORAGE_KEY = 'lightviana_external_app_url_v1';

function sanitizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function ExternalLovableAppPage() {
  const {t} = useLanguage();

  const [activeUrl, setActiveUrl] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && saved.trim() === PREVIOUS_EDITOR_URL) {
        return DEFAULT_LOVABLE_PROJECT_URL;
      }
      const valid = saved ? sanitizeHttpUrl(saved) : null;
      return valid ?? DEFAULT_LOVABLE_PROJECT_URL;
    } catch {
      return DEFAULT_LOVABLE_PROJECT_URL;
    }
  });

  const [urlInput, setUrlInput] = useState<string>(activeUrl);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [frameKey, setFrameKey] = useState(0);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, activeUrl);
    } catch {
      // Ignore storage quota / private mode failures
    }
  }, [activeUrl]);

  const handleApplyUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const valid = sanitizeHttpUrl(urlInput);
    if (!valid) {
      setUrlError(t.extAppInvalidUrlErr);
      return;
    }
    setUrlError(null);
    setActiveUrl(valid);
    setUrlInput(valid);
    setFrameKey((prev) => prev + 1);
  };

  const handleResetDefault = () => {
    setUrlError(null);
    setActiveUrl(DEFAULT_LOVABLE_PROJECT_URL);
    setUrlInput(DEFAULT_LOVABLE_PROJECT_URL);
    setFrameKey((prev) => prev + 1);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(activeUrl);
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 1800);
    } catch {
      // Clipboard API unavailable in non-HTTPS iframe contexts
    }
  };

  const isDefaultEditorUrl = activeUrl === DEFAULT_LOVABLE_PROJECT_URL;

  return (
    <div className="space-y-3">
      <section className="rounded-xl border border-white/10 bg-[#0F1522] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              {t.extAppTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {t.extAppSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/12 bg-[#151D2E] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-500/45 hover:text-white whitespace-nowrap shrink-0"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-slate-400" />
              )}
              <span>{copied ? t.extAppCopiedBtn : t.extAppCopyUrlBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => setFrameKey((prev) => prev + 1)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/12 bg-[#151D2E] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-500/45 hover:text-white whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5 text-slate-400" />
              <span>{t.extAppReloadFrameBtn}</span>
            </button>

            <a
              href={activeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{t.extAppOpenNewTabBtn}</span>
            </a>
          </div>
        </div>

        <form
          onSubmit={handleApplyUrl}
          className="mt-3.5 flex flex-col gap-2 sm:flex-row sm:items-end"
        >
          <div className="min-w-0 flex-1">
            <label
              htmlFor="external-lovable-url"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              {t.extAppUrlLabel}
            </label>
            <div className="relative">
              <Globe className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                id="external-lovable-url"
                type="url"
                value={urlInput}
                onChange={(e) => {
                  setUrlError(null);
                  setUrlInput(e.target.value);
                }}
                placeholder={t.extAppUrlPlaceholder}
                className="h-10 w-full rounded-lg border border-white/10 bg-[#0B101B] pl-9 pr-3 font-mono-tabular text-xs text-sky-200 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="min-h-[40px] rounded-lg border border-sky-500/40 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 whitespace-nowrap shrink-0"
            >
              {t.extAppApplyUrlBtn}
            </button>

            {!isDefaultEditorUrl && (
              <button
                type="button"
                onClick={handleResetDefault}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#0B101B] px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:text-white whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t.extAppResetDefaultBtn}</span>
              </button>
            )}
          </div>
        </form>

        {urlError && (
          <p className="mt-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {urlError}
          </p>
        )}

        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          {t.extAppLovableHint}
        </p>
      </section>

      <section className="overflow-hidden rounded-xl border border-white/10 bg-[#0F1522]">
        <div className="flex items-center justify-between border-b border-white/8 px-4 py-2.5">
          <span className="text-xs font-medium text-slate-300">
            {t.extAppPreviewTitle}
          </span>
          <span className="max-w-[65%] truncate font-mono-tabular text-[11px] text-slate-400">
            {activeUrl}
          </span>
        </div>

        <div className="h-[68vh] min-h-[540px] w-full bg-[#090C12]">
          <iframe
            key={`${activeUrl}-${frameKey}`}
            src={activeUrl}
            title={t.extAppTitle}
            className="h-full w-full border-0"
            referrerPolicy="no-referrer"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
          />
        </div>
      </section>
    </div>
  );
}
