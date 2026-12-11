import { vaultGet, vaultSet, vaultRemove } from '@/lib/vaultStorage';
// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ThemeContext: toggle manuale chiaro/scuro (omino/donnina) + prefers-color-scheme
/** @typedef {'light'|'dark'|'system'} ThemeMode */

/** @typedef {{theme: ThemeMode, resolvedTheme: 'light'|'dark', setTheme: (mode: ThemeMode)=>void, toggleTheme: ()=>void}} ThemeContextValue */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const ThemeContext = createContext(null);

/** @param {{children: React.ReactNode}} props */
export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    if (typeof window !== 'undefined') {
      return vaultGet('h2w-theme') || 'system';
    }
    return 'system';
  });

  const [resolvedTheme, setResolvedTheme] = useState('light');

  // Calcola il tema risolto basato su system preference o scelta manuale
  const computeResolvedTheme = useCallback((mode) => {
    if (mode === 'system') {
      if (typeof window !== 'undefined') {
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      }
      return 'light';
    }
    return mode;
  }, []);

  // Applica il tema al document.documentElement per Tailwind 'class' strategy
  const applyTheme = useCallback((mode) => {
    const resolved = computeResolvedTheme(mode);
    setResolvedTheme(resolved);
    if (typeof window !== 'undefined') {
      const root = document.documentElement;
      if (resolved === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
      vaultSet('h2w-theme', mode);
    }
  }, [computeResolvedTheme]);

  // Inizializza all'avvio
  useEffect(() => {
    applyTheme(theme);
  }, [theme, applyTheme]);

  // Ascolta cambiamenti di prefers-color-scheme quando in modalità 'system'
  useEffect(() => {
    if (theme !== 'system' || typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      const resolved = mediaQuery.matches ? 'dark' : 'light';
      setResolvedTheme(resolved);
      const root = document.documentElement;
      if (resolved === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [theme]);

  const setTheme = (mode) => {
    setThemeState(mode);
  };

  const toggleTheme = () => {
    const modes = ['light', 'dark', 'system'];
    const currentIndex = modes.indexOf(theme);
    const nextIndex = (currentIndex + 1) % modes.length;
    setThemeState(modes[nextIndex]);
  };

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

/** @returns {ThemeContextValue} */
export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

export default ThemeContext;
