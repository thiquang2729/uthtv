import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { DepartmentThemeKey } from '@/core/departmentTheme';

export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'uth_studio_theme_v1';

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  departmentTheme: DepartmentThemeKey;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  isDark: false,
  departmentTheme: 'default',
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
  departmentTheme = 'default',
  children,
}: {
  active: boolean;
  departmentTheme?: DepartmentThemeKey;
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
      root.removeAttribute('data-uth-dept');
      root.classList.remove('dark');
      root.style.colorScheme = '';
      return;
    }

    root.setAttribute('data-uth-shell', 'active');
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-uth-dept', departmentTheme);
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;

    return () => {
      root.removeAttribute('data-uth-shell');
      root.removeAttribute('data-theme');
      root.removeAttribute('data-uth-dept');
      root.classList.remove('dark');
      root.style.colorScheme = '';
    };
  }, [active, theme, departmentTheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      isDark: active && theme === 'dark',
      departmentTheme: active ? departmentTheme : 'default',
      setTheme,
      toggleTheme,
    }),
    [theme, active, departmentTheme, setTheme, toggleTheme]
  );

  return React.createElement(ThemeContext.Provider, { value }, children);
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
