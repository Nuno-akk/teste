import {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';

export type ConsoleThemeId =
  | 'stage-dark'
  | 'amber-console'
  | 'emerald-matrix'
  | 'ultraviolet'
  | 'crimson-booth'
  | 'titanium-studio'
  | 'brushed-aluminum'
  | 'gunmetal-rack'
  | 'carbon-desk'
  | 'analog-walnut'
  | 'brass-vintage'
  | 'matte-roadcase';

export interface ConsoleThemeMeta {
  id: ConsoleThemeId;
  category: 'classic' | 'hardware';
  swatchBase: string;
  swatchPanel: string;
  swatchCard: string;
  swatchAccent: string;
  swatchTexture?: string;
}

export const CONSOLE_THEMES: readonly ConsoleThemeMeta[] = [
  {
    id: 'stage-dark',
    category: 'classic',
    swatchBase: '#0A0B0E',
    swatchPanel: '#12151C',
    swatchCard: '#1A1F29',
    swatchAccent: '#00B4FF',
  },
  {
    id: 'amber-console',
    category: 'classic',
    swatchBase: '#0F0B08',
    swatchPanel: '#18120D',
    swatchCard: '#231A13',
    swatchAccent: '#F59E0B',
  },
  {
    id: 'emerald-matrix',
    category: 'classic',
    swatchBase: '#070E0B',
    swatchPanel: '#0E1914',
    swatchCard: '#15251E',
    swatchAccent: '#10B981',
  },
  {
    id: 'ultraviolet',
    category: 'classic',
    swatchBase: '#0B0814',
    swatchPanel: '#140F23',
    swatchCard: '#1E1733',
    swatchAccent: '#C084FC',
  },
  {
    id: 'crimson-booth',
    category: 'classic',
    swatchBase: '#11080A',
    swatchPanel: '#1B0E11',
    swatchCard: '#261419',
    swatchAccent: '#FB7185',
  },
  {
    id: 'titanium-studio',
    category: 'classic',
    swatchBase: '#141923',
    swatchPanel: '#1C2433',
    swatchCard: '#263043',
    swatchAccent: '#38BDF8',
  },
  {
    id: 'brushed-aluminum',
    category: 'hardware',
    swatchBase: '#1D232C',
    swatchPanel: '#2A3340',
    swatchCard: '#364152',
    swatchAccent: '#38BDF8',
    swatchTexture:
      'repeating-linear-gradient(180deg, rgba(255,255,255,0.09) 0px, rgba(255,255,255,0.09) 1px, transparent 1px, transparent 3px), linear-gradient(135deg, rgba(255,255,255,0.16) 0%, transparent 45%, rgba(0,0,0,0.22) 100%)',
  },
  {
    id: 'gunmetal-rack',
    category: 'hardware',
    swatchBase: '#181B20',
    swatchPanel: '#232830',
    swatchCard: '#2F3540',
    swatchAccent: '#F97316',
    swatchTexture:
      'repeating-linear-gradient(180deg, rgba(255,255,255,0.05) 0px, rgba(255,255,255,0.05) 1px, rgba(0,0,0,0.12) 1px, rgba(0,0,0,0.12) 2px), linear-gradient(160deg, rgba(255,255,255,0.10) 0%, transparent 60%)',
  },
  {
    id: 'carbon-desk',
    category: 'hardware',
    swatchBase: '#0E1014',
    swatchPanel: '#171A21',
    swatchCard: '#222732',
    swatchAccent: '#06B6D4',
    swatchTexture:
      'repeating-linear-gradient(45deg, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 2px, transparent 2px, transparent 5px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.35) 0px, rgba(0,0,0,0.35) 2px, transparent 2px, transparent 5px)',
  },
  {
    id: 'analog-walnut',
    category: 'hardware',
    swatchBase: '#1A130F',
    swatchPanel: '#261C16',
    swatchCard: '#34261E',
    swatchAccent: '#EAB308',
    swatchTexture:
      'repeating-linear-gradient(90deg, rgba(161,98,47,0.16) 0px, rgba(161,98,47,0.16) 2px, transparent 2px, transparent 6px), linear-gradient(180deg, rgba(217,119,6,0.10) 0%, rgba(0,0,0,0.28) 100%)',
  },
  {
    id: 'brass-vintage',
    category: 'hardware',
    swatchBase: '#18140D',
    swatchPanel: '#251F14',
    swatchCard: '#332A1B',
    swatchAccent: '#D4AF37',
    swatchTexture:
      'repeating-linear-gradient(180deg, rgba(212,175,55,0.09) 0px, rgba(212,175,55,0.09) 1px, transparent 1px, transparent 3px), linear-gradient(135deg, rgba(212,175,55,0.18) 0%, transparent 55%, rgba(0,0,0,0.24) 100%)',
  },
  {
    id: 'matte-roadcase',
    category: 'hardware',
    swatchBase: '#15181B',
    swatchPanel: '#1F2429',
    swatchCard: '#2B3138',
    swatchAccent: '#84CC16',
    swatchTexture:
      'radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(0,0,0,0.25) 100%)',
  },
] as const;

export const STORAGE_THEME_KEY = 'lightviana_theme_v1';
export const THEME_SYNC_EVENT = 'lightviana-theme-sync';

export const VALID_THEME_IDS = new Set<string>(CONSOLE_THEMES.map((item) => item.id));

function loadStoredTheme(): ConsoleThemeId {
  try {
    const raw = localStorage.getItem(STORAGE_THEME_KEY);
    if (raw && VALID_THEME_IDS.has(raw)) {
      return raw as ConsoleThemeId;
    }
  } catch {
    // Ignore storage errors
  }
  return 'stage-dark';
}

function applyThemeToDocument(themeId: ConsoleThemeId) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = themeId;
}

interface ThemeContextValue {
  theme: ConsoleThemeId;
  setTheme: (next: ConsoleThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'stage-dark',
  setTheme: () => {},
});

export function ThemeProvider({children}: {children: React.ReactNode}) {
  const [theme, setThemeState] = useState<ConsoleThemeId>(() => {
    const initial = loadStoredTheme();
    applyThemeToDocument(initial);
    return initial;
  });

  const setTheme = useCallback((next: ConsoleThemeId) => {
    setThemeState(next);
    applyThemeToDocument(next);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  useEffect(() => {
    const syncThemeFromStorage = () => {
      const next = loadStoredTheme();
      setThemeState(next);
      applyThemeToDocument(next);
    };
    window.addEventListener(THEME_SYNC_EVENT, syncThemeFromStorage);
    window.addEventListener('storage', syncThemeFromStorage);
    return () => {
      window.removeEventListener(THEME_SYNC_EVENT, syncThemeFromStorage);
      window.removeEventListener('storage', syncThemeFromStorage);
    };
  }, []);

  const value = useMemo(() => ({theme, setTheme}), [theme, setTheme]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
