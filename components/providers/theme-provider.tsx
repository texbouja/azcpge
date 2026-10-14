"use client";

import { useEffect } from 'react';
import { useThemeStore } from '@/stores/theme-store';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const initializeTheme = useThemeStore((state) => state.initializeTheme);

  useEffect(() => {
    initializeTheme();
  }, [initializeTheme]);

  // **Les thèmes de l'administration, sur tout écran** (15 oct. 2026) : l'amont
  // ne les synchronise qu'au montage du courrier, son écran d'accueil ; dans le
  // socle, on arrive à l'Accueil, au LMS ou au SIS, et un thème installé pour
  // tous n'arrivait jamais. `/api/plugins` se lit sans session.
  useEffect(() => {
    void useThemeStore.getState().syncServerThemes();
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        const { resolvedTheme, setTheme } = useThemeStore.getState();
        setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return <>{children}</>;
}