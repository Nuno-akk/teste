import {Component, type ErrorInfo, type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {LightVianaLogo} from './components/LightVianaLogo.tsx';
import {LanguageProvider} from './i18n/LanguageContext.tsx';
import {ThemeProvider} from './theme/ThemeContext.tsx';
import './index.css';

declare global {
  interface Window {
    __lightvianaOfflineReady?: boolean;
  }
}

const isHttpContext =
  typeof window !== 'undefined' &&
  (window.location.protocol === 'http:' || window.location.protocol === 'https:');
const isProdBuild =
  typeof import.meta !== 'undefined' &&
  Boolean((import.meta as unknown as {env?: {PROD?: boolean}}).env?.PROD);

if (isHttpContext && 'serviceWorker' in navigator) {
  if (isProdBuild) {
    try {
      registerSW({
        immediate: true,
        onOfflineReady() {
          window.__lightvianaOfflineReady = true;
          window.dispatchEvent(new CustomEvent('lightviana:offline-ready'));
        },
      });
    } catch {
      // Ignore Service Worker registration errors in restricted environments
    }
  } else {
    void navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {});
    if (typeof caches !== 'undefined') {
      void caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .catch(() => {});
    }
  }
}

class ConsoleErrorBoundary extends Component<
  {children: ReactNode},
  {error: Error | null}
> {
  state: {error: Error | null} = {error: null};

  static getDerivedStateFromError(error: Error) {
    return {error};
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('LightViana render error:', error, info);
  }

  handleResetLocalAndReload = () => {
    try {
      const keysToClear = [
        'lightrider_console_state_v1',
        'lightrider_presets_v1',
        'lightrider_banks_v1',
        'lightrider_fixtures_v1',
        'lightviana_custom_pad_palette_v1',
        'lightviana_pad_rig_group_overrides_v1',
      ];
      keysToClear.forEach((k) => localStorage.removeItem(k));
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#090C12] p-6 text-slate-100">
          <div className="w-full max-w-md rounded-xl border border-rose-500/30 bg-[#13161E] p-6 shadow-2xl">
            <div className="flex items-center gap-2.5">
              <LightVianaLogo size={32} variant="lockup" />
              <span className="font-mono-tabular text-xs font-semibold text-sky-300">DMX</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {this.state.error.message || 'Ocorreu um erro inesperado ao carregar a consola.'}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-lg bg-[#00B4FF] px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-[#38C5FF]"
              >
                Recarregar
              </button>
              <button
                type="button"
                onClick={this.handleResetLocalAndReload}
                className="rounded-lg border border-white/15 bg-[#1B202C] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-[#232938]"
              >
                Limpar Cache Local e Recarregar
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <ConsoleErrorBoundary>
    <ThemeProvider>
      <LanguageProvider>
        <App />
      </LanguageProvider>
    </ThemeProvider>
  </ConsoleErrorBoundary>,
);
