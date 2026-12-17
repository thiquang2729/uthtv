import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'uth_studio_theme_v1';

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  isDark: false,
  setTheme: () => {},
  toggleTheme: () => {},
});

function readStoredTheme(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') {
      return stored;
    }
  } catch {
    // Ignore storage restriction
  }
  return 'light';
}

export function ThemeProvider({
  active,
  children,
}: {
  active: boolean;
  children: React.ReactNode;
}) {
  const [theme, setThemeState] = useState<ThemeMode>(() => readStoredTheme());

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage restriction
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage restriction
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (!active) {
      root.removeAttribute('data-uth-shell');
      root.removeAttribute('data-theme');
      root.classList.remove('dark');
      root.style.colorScheme = '';
      return;
    }

    root.setAttribute('data-uth-shell', 'active');
    root.setAttribute('data-theme', theme);
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;

    return () => {
      root.removeAttribute('data-uth-shell');
      root.removeAttribute('data-theme');
      root.classList.remove('dark');
      root.style.colorScheme = '';
    };
  }, [active, theme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      isDark: active && theme === 'dark',
      setTheme,
      toggleTheme,
    }),
    [theme, active, setTheme, toggleTheme]
  );

  return React.createElement(ThemeContext.Provider, { value }, children);
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
