import {useEffect, useRef, useState} from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import {useLanguage} from '../i18n/LanguageContext';
import type {ConsoleTab} from '../types/dmx';
import {LightVianaLogo} from './LightVianaLogo';

interface WelcomeScreenProps {
  appVersion: string;
  fixtureCount: number;
  presetCount: number;
  bankCount: number;
  onEnter: (
    targetTab?: ConsoleTab,
    options?: {openAiPreset?: boolean; accessToken?: string},
  ) => void;
}

interface AppAccessStatus {
  configured: boolean;
  usesEnvPassword: boolean;
  requiresSetup: boolean;
  updatedAt: number | null;
}

type GateMode = 'password' | 'setup' | 'admin';

const EXIT_DURATION_MS = 380;

export function WelcomeScreen({
  appVersion,
  fixtureCount,
  presetCount,
  bankCount,
  onEnter,
}: WelcomeScreenProps) {
  const {t, language, setLanguage} = useLanguage();
  const isPt = language === 'pt-PT';
  const [isLeaving, setIsLeaving] = useState(false);
  const [showPasswordPrompt, setShowPasswordPrompt] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<{
    tab: ConsoleTab;
    options?: {openAiPreset?: boolean};
  }>({tab: 'live'});

  const [statusLoading, setStatusLoading] = useState(true);
  const [status, setStatus] = useState<AppAccessStatus | null>(null);
  const [mode, setMode] = useState<GateMode>('password');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [adminUsername, setAdminUsername] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const passwordInputRef = useRef<HTMLInputElement | null>(null);
  const isFileProtocol =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'file:' ||
      Boolean(
        (window as unknown as {__lightvianaWin32Standalone?: boolean})
          .__lightvianaWin32Standalone,
      ));

  useEffect(() => {
    if (isFileProtocol) {
      setStatusLoading(false);
      return;
    }
    let cancelled = false;
    void fetch('/api/app-access/status', {cache: 'no-store'})
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AppAccessStatus | null) => {
        if (cancelled) return;
        if (data) {
          setStatus(data);
          setMode(data.requiresSetup ? 'setup' : 'password');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError(
            isPt
              ? 'Não foi possível contactar o servidor de autenticação.'
              : 'Could not reach authentication server.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setStatusLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isFileProtocol, isPt]);

  useEffect(() => {
    if (mode !== 'admin' || isFileProtocol || adminUsername.trim()) return;
    let cancelled = false;
    void fetch('/api/admin/auth-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: {usernameHint?: string} | null) => {
        if (!cancelled && data?.usernameHint) {
          setAdminUsername((prev) => (prev.trim() ? prev : data.usernameHint || ''));
        }
      })
      .catch(() => {
        // Ignore hint lookup failure
      });
    return () => {
      cancelled = true;
    };
  }, [mode, isFileProtocol, adminUsername]);

  useEffect(() => {
    if (!showPasswordPrompt) return;
    const rafId = window.requestAnimationFrame(() => {
      passwordInputRef.current?.focus();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        setShowPasswordPrompt(false);
        setError(null);
        setPassword('');
        setConfirmPassword('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showPasswordPrompt, submitting, statusLoading, mode]);

  const openPasswordPrompt = (
    targetTab: ConsoleTab = 'live',
    options?: {openAiPreset?: boolean},
  ) => {
    setPendingTarget({tab: targetTab, options});
    setError(null);
    setShowPasswordPrompt(true);
  };

  const finishUnlock = (
    accessToken: string,
    targetTab: ConsoleTab = 'live',
    options?: {openAiPreset?: boolean},
  ) => {
    if (isLeaving) return;
    setPassword('');
    setConfirmPassword('');
    setIsLeaving(true);
    window.setTimeout(() => {
      onEnter(targetTab, {...options, accessToken});
    }, EXIT_DURATION_MS);
  };

  const attemptEnter = async (
    targetTab: ConsoleTab = 'live',
    options?: {openAiPreset?: boolean},
  ) => {
    if (submitting || isLeaving) return;

    if (isFileProtocol) {
      setError(
        isPt
          ? 'A verificação de password requer o servidor ativo.'
          : 'Password verification requires the active server.',
      );
      return;
    }

    if (mode === 'setup') {
      if (password.length < 6 || password.length > 128) {
        setError(
          isPt
            ? 'A password inicial deve ter pelo menos 6 caracteres.'
            : 'Initial password must be at least 6 characters.',
        );
        passwordInputRef.current?.focus();
        return;
      }
      if (password !== confirmPassword) {
        setError(
          isPt ? 'As passwords não coincidem.' : 'Passwords do not match.',
        );
        return;
      }
      setSubmitting(true);
      setError(null);
      try {
        const res = await fetch('/api/app-access/setup', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({password}),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          token?: string;
          code?: string;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.token) {
          if (data.code === 'ALREADY_CONFIGURED') {
            setMode('password');
            setStatus((prev) =>
              prev ? {...prev, configured: true, requiresSetup: false} : prev,
            );
            setError(
              isPt
                ? 'A password já foi configurada. Introduz a password para entrar.'
                : 'A password is already configured. Enter it to continue.',
            );
          } else {
            setError(
              data.error ||
                (isPt
                  ? 'Erro ao guardar a password inicial.'
                  : 'Failed to save initial password.'),
            );
          }
          return;
        }
        finishUnlock(data.token, targetTab, options);
      } catch {
        setError(
          isPt
            ? 'Não foi possível contactar o servidor.'
            : 'Could not reach server.',
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!password) {
      setError(
        isPt
          ? 'Introduz a password para entrar na aplicação.'
          : 'Enter the password to access the app.',
      );
      passwordInputRef.current?.focus();
      return;
    }

    if (mode === 'admin' && !adminUsername.trim()) {
      setError(
        isPt
          ? 'Introduz o utilizador de administrador.'
          : 'Enter the administrator username.',
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/app-access/verify', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(
          mode === 'admin'
            ? {mode: 'admin', username: adminUsername.trim(), password}
            : {mode: 'password', password},
        ),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        code?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token) {
        if (data.code === 'SETUP_REQUIRED') {
          setMode('setup');
          setStatus((prev) =>
            prev ? {...prev, configured: false, requiresSetup: true} : prev,
          );
          setError(
            isPt
              ? 'Define primeiro a password inicial de entrada.'
              : 'Please set the initial entry password first.',
          );
        } else if (res.status === 429 && data.error) {
          setError(
            isPt
              ? 'Demasiadas tentativas. Tenta novamente dentro de alguns minutos.'
              : data.error,
          );
        } else if (mode === 'admin') {
          setError(
            isPt
              ? 'Credenciais de administrador inválidas.'
              : 'Invalid administrator credentials.',
          );
        } else {
          setError(isPt ? 'Password incorreta.' : 'Incorrect password.');
        }
        passwordInputRef.current?.focus();
        return;
      }
      finishUnlock(data.token, targetTab, options);
    } catch {
      setError(
        isPt
          ? 'Não foi possível contactar o servidor.'
          : 'Could not reach server.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void attemptEnter(pendingTarget.tab, pendingTarget.options);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.appTitle}
      className={`fixed inset-0 z-[100] flex min-h-screen flex-col justify-between overflow-y-auto bg-[#07080B] text-slate-100 transition-opacity duration-[380ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isLeaving ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Subtle overhead stage-beam atmospheric wash */}
      <div
        aria-hidden="true"
        className="lv-animate-beam pointer-events-none fixed inset-0"
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 46% 38% at 38% 36%, rgba(var(--stage-glow-rgb, 0, 180, 255), 0.16) 0%, rgba(var(--stage-glow-rgb, 0, 180, 255), 0.04) 48%, transparent 74%), radial-gradient(ellipse 42% 36% at 62% 38%, rgba(245, 158, 11, 0.08) 0%, rgba(245, 158, 11, 0.02) 48%, transparent 74%), radial-gradient(ellipse 80% 45% at 50% 100%, rgba(15, 23, 42, 0.45) 0%, transparent 70%)',
          }}
        />
      </div>

      {/* Top quiet bar: version + real language toggle */}
      <header className="relative z-10 flex items-center justify-between px-6 py-5 sm:px-10">
        <span className="font-mono-tabular text-xs tracking-wide text-slate-500">
          {appVersion}
        </span>

        <div
          role="group"
          aria-label={t.settingsLanguageLabel}
          className="inline-flex items-center gap-0.5 rounded-lg border border-white/10 bg-[#10131A]/80 p-0.5"
        >
          <button
            type="button"
            onClick={() => setLanguage('pt-PT')}
            className={`min-h-[32px] rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              language === 'pt-PT'
                ? 'bg-white/12 text-slate-50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            PT
          </button>
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={`min-h-[32px] rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              language === 'en'
                ? 'bg-white/12 text-slate-50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            EN
          </button>
        </div>
      </header>

      {/* Focal Center: Logo fade-in + Wordmark + Password Gate */}
      <div className="relative z-10 mx-auto my-4 flex w-full max-w-md flex-col items-center px-6 text-center">
        {/* Emblem with smooth fade-in and subtle ambient glow */}
        <div className="lv-animate-logo relative flex items-center justify-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-40 w-40 rounded-full opacity-60 blur-3xl sm:h-48 sm:w-48"
            style={{
              background:
                'radial-gradient(circle, rgba(var(--stage-glow-rgb, 56, 189, 248), 0.34) 0%, rgba(245, 158, 11, 0.14) 56%, transparent 78%)',
            }}
          />
          <LightVianaLogo
            size={104}
            variant="mark"
            className="relative drop-shadow-[0_12px_36px_rgba(0,180,255,0.22)]"
          />
        </div>

        {/* Display wordmark & concise subtitle */}
        <div className="lv-animate-wordmark mt-6">
          <h1
            className="font-display text-[clamp(2.15rem,5vw,3.25rem)] font-bold leading-[1.06] tracking-[-0.03em] text-slate-50"
            style={{textWrap: 'balance'}}
          >
            Light
            <span className="bg-gradient-to-r from-[#7AD8FF] via-[#38BDF8] to-[#FBBF24] bg-clip-text text-transparent">
              Viana
            </span>{' '}
            <span className="font-mono-tabular text-[0.58em] font-semibold tracking-[0.06em] text-slate-400">
              DMX
            </span>
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-300 sm:text-[15px]">
            {t.welcomeSubtitle}
          </p>
        </div>

        {/* Precision stage horizon hairline */}
        <div
          aria-hidden="true"
          className="lv-animate-horizon mt-6 h-px w-48 sm:w-64"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(56, 189, 248, 0.45) 35%, rgba(245, 158, 11, 0.38) 65%, transparent 100%)',
          }}
        />

        {/* Quiet unboxed live show metadata */}
        <p className="lv-animate-actions font-mono-tabular mt-3.5 text-xs tracking-wide text-slate-400">
          <span>{t.welcomeFixturesMeta(fixtureCount)}</span>
          <span aria-hidden="true" className="mx-2.5 text-slate-600">
            ·
          </span>
          <span>{t.welcomePresetsMeta(presetCount)}</span>
          <span aria-hidden="true" className="mx-2.5 text-slate-600">
            ·
          </span>
          <span>{t.welcomeBanksMeta(bankCount)}</span>
        </p>

        {/* Initial Enter CTA OR Password Access Gate (revealed after clicking Enter) */}
        {!showPasswordPrompt ? (
          <div className="lv-animate-actions mt-8 flex flex-col items-center gap-5">
            <button
              type="button"
              autoFocus
              onClick={() => openPasswordPrompt('live')}
              className="group inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2.5 rounded-lg bg-[#00B4FF] px-8 py-3 text-sm font-semibold text-slate-950 whitespace-nowrap transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-[#38C5FF] hover:shadow-[0_8px_28px_rgba(0,180,255,0.28)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#07080B]"
            >
              <span>{t.welcomeEnterBtn}</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>

            <nav
              aria-label={t.navAriaLabel}
              className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13px] font-medium text-slate-400"
            >
              <button
                type="button"
                onClick={() => openPasswordPrompt('bank')}
                className="cursor-pointer whitespace-nowrap border-b border-transparent pb-0.5 transition-colors hover:border-sky-400/60 hover:text-slate-100 focus-visible:outline-none focus-visible:text-sky-300"
              >
                {t.welcomeQuickBank}
              </button>
              <button
                type="button"
                onClick={() => openPasswordPrompt('fixtures')}
                className="cursor-pointer whitespace-nowrap border-b border-transparent pb-0.5 transition-colors hover:border-sky-400/60 hover:text-slate-100 focus-visible:outline-none focus-visible:text-sky-300"
              >
                {t.welcomeQuickFixtures}
              </button>
              <button
                type="button"
                onClick={() => openPasswordPrompt('live', {openAiPreset: true})}
                className="cursor-pointer whitespace-nowrap border-b border-transparent pb-0.5 transition-colors hover:border-amber-400/60 hover:text-slate-100 focus-visible:outline-none focus-visible:text-amber-300"
              >
                {t.welcomeQuickAiPreset}
              </button>
            </nav>
          </div>
        ) : (
        <form
          onSubmit={handleSubmit}
          className="lv-animate-actions mt-6 w-full space-y-3 rounded-xl border border-white/10 bg-[#0D1119]/90 p-4 text-left shadow-[0_18px_48px_rgba(0,0,0,0.55)] backdrop-blur-md"
        >
          {statusLoading ? (
            <div className="flex items-center justify-center gap-2 py-4 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
              <span>
                {isPt ? 'A verificar acesso...' : 'Checking access...'}
              </span>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                  {mode === 'admin' ? (
                    <ShieldCheck className="h-4 w-4 shrink-0 text-amber-400" />
                  ) : mode === 'setup' ? (
                    <KeyRound className="h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <Lock className="h-4 w-4 shrink-0 text-sky-400" />
                  )}
                  <span>
                    {mode === 'setup'
                      ? isPt
                        ? 'Configurar password de entrada'
                        : 'Set initial entry password'
                      : mode === 'admin'
                        ? isPt
                          ? 'Acesso de Administrador'
                          : 'Administrator Access'
                        : isPt
                          ? 'Acesso protegido por password'
                          : 'Password-protected access'}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setShowPasswordPrompt(false);
                    setError(null);
                    setPassword('');
                    setConfirmPassword('');
                  }}
                  aria-label={isPt ? 'Voltar' : 'Back'}
                  title={isPt ? 'Voltar' : 'Back'}
                  className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/5 hover:text-slate-100 disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {mode === 'setup' && (
                <p className="text-[11px] leading-relaxed text-slate-400">
                  {isPt
                    ? 'Primeira utilização: define a password necessária para entrar na aplicação. Depois disso, apenas o administrador a pode alterar nas Definições.'
                    : 'First run: create the password required to enter the app. Afterwards, only the administrator can change it in Settings.'}
                </p>
              )}

              {mode === 'admin' && (
                <div>
                  <label
                    htmlFor="welcome-admin-user"
                    className="mb-1 block text-[11px] font-medium text-slate-300"
                  >
                    {t.settingsAdminUsernameLabel}
                  </label>
                  <input
                    id="welcome-admin-user"
                    type="text"
                    autoComplete="username"
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
                    disabled={submitting}
                    className="h-10 w-full rounded-lg border border-white/12 bg-[#070A10] px-3 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none disabled:opacity-50"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="welcome-access-password"
                  className="mb-1 block text-[11px] font-medium text-slate-300"
                >
                  {mode === 'setup'
                    ? isPt
                      ? 'Nova password de entrada (mín. 6 caracteres)'
                      : 'New entry password (min. 6 characters)'
                    : mode === 'admin'
                      ? t.settingsAdminPasswordLabel
                      : isPt
                        ? 'Password'
                        : 'Password'}
                </label>
                <div className="relative">
                  <input
                    ref={passwordInputRef}
                    id="welcome-access-password"
                    type={showPassword ? 'text' : 'password'}
                    autoFocus
                    autoComplete={
                      mode === 'setup' ? 'new-password' : 'current-password'
                    }
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder={
                      mode === 'setup'
                        ? isPt
                          ? 'Escolhe uma password...'
                          : 'Choose a password...'
                        : isPt
                          ? 'Introduz a password...'
                          : 'Enter password...'
                    }
                    disabled={submitting || isFileProtocol}
                    className="h-11 w-full rounded-lg border border-white/12 bg-[#070A10] pl-3.5 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword
                        ? isPt
                          ? 'Ocultar password'
                          : 'Hide password'
                        : isPt
                          ? 'Mostrar password'
                          : 'Show password'
                    }
                    className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/5 hover:text-slate-200"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {mode === 'setup' && (
                <div>
                  <label
                    htmlFor="welcome-confirm-password"
                    className="mb-1 block text-[11px] font-medium text-slate-300"
                  >
                    {isPt ? 'Confirmar password' : 'Confirm password'}
                  </label>
                  <input
                    id="welcome-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder={
                      isPt ? 'Repete a password...' : 'Repeat password...'
                    }
                    disabled={submitting}
                    className="h-11 w-full rounded-lg border border-white/12 bg-[#070A10] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none disabled:opacity-50"
                  />
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || isFileProtocol}
                className={`group inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold whitespace-nowrap transition-all duration-200 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D1119] disabled:cursor-not-allowed disabled:opacity-50 ${
                  mode === 'admin'
                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 focus-visible:ring-amber-300'
                    : mode === 'setup'
                      ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300 focus-visible:ring-emerald-300'
                      : 'bg-[#00B4FF] text-slate-950 hover:bg-[#38C5FF] hover:shadow-[0_8px_28px_rgba(0,180,255,0.28)] focus-visible:ring-sky-300'
                }`}
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : mode === 'setup' ? (
                  <KeyRound className="h-4 w-4" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
                <span>
                  {mode === 'setup'
                    ? isPt
                      ? 'Guardar e Entrar'
                      : 'Save & Enter'
                    : mode === 'admin'
                      ? isPt
                        ? 'Desbloquear como Admin'
                        : 'Unlock as Admin'
                      : t.welcomeEnterBtn}
                </span>
                {!submitting && (
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                )}
              </button>

              {status && !status.requiresSetup && (
                <div className="flex items-center justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setPassword('');
                      setMode((prev) =>
                        prev === 'admin' ? 'password' : 'admin',
                      );
                    }}
                    className="cursor-pointer text-[11px] font-medium text-slate-400 transition-colors hover:text-sky-300"
                  >
                    {mode === 'admin'
                      ? isPt
                        ? 'Voltar à password de entrada'
                        : 'Back to entry password'
                      : isPt
                        ? 'Esqueceste a password? Entrar como Administrador'
                        : 'Forgot password? Sign in as Administrator'}
                  </button>
                </div>
              )}
            </>
          )}
        </form>
        )}
      </div>

      {/* Quiet bottom hint */}
      <footer className="relative z-10 flex items-center justify-center px-6 py-4 text-xs text-slate-500">
        <span>
          {isPt
            ? 'A password de entrada só pode ser alterada pelo administrador nas Definições.'
            : 'The entry password can only be changed by the administrator in Settings.'}
        </span>
      </footer>
    </div>
  );
}
