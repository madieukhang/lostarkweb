import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export const ADMIN_THEME_STORAGE_KEY = 'la_admin_theme_v1';
export const ADMIN_SCALE_STORAGE_KEY = 'la_admin_font_scale_v1';

export const ADMIN_THEMES = ['graphite', 'light'];
export const ADMIN_SCALES = ['compact', 'medium', 'large'];

export function normalizeAdminTheme(value) {
  return value === 'light' ? 'light' : 'graphite';
}

export function normalizeAdminScale(value) {
  if (value === 'compact' || value === 'large') return value;
  return 'medium';
}

export function loadAdminTheme() {
  if (typeof window === 'undefined' || !window.localStorage) return 'graphite';
  try {
    return normalizeAdminTheme(window.localStorage.getItem(ADMIN_THEME_STORAGE_KEY));
  } catch {
    return 'graphite';
  }
}

export function saveAdminTheme(theme) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(ADMIN_THEME_STORAGE_KEY, normalizeAdminTheme(theme));
  } catch {
    // Ignore storage quota or privacy-mode failures
  }
}

export function loadAdminScale() {
  if (typeof window === 'undefined' || !window.localStorage) return 'medium';
  try {
    return normalizeAdminScale(window.localStorage.getItem(ADMIN_SCALE_STORAGE_KEY));
  } catch {
    return 'medium';
  }
}

export function saveAdminScale(scale) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(ADMIN_SCALE_STORAGE_KEY, normalizeAdminScale(scale));
  } catch {
    // Ignore storage quota or privacy-mode failures
  }
}

const AdminPreferencesContext = createContext({
  theme: 'graphite',
  setTheme: () => {},
  toggleTheme: () => {},
  scale: 'medium',
  setScale: () => {},
});

export function AdminPreferencesProvider({ children }) {
  const [theme, setThemeState] = useState(() => loadAdminTheme());
  const [scale, setScaleState] = useState(() => loadAdminScale());

  const setTheme = useCallback((nextValue) => {
    const normalized = normalizeAdminTheme(nextValue);
    setThemeState(normalized);
    saveAdminTheme(normalized);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === 'light' ? 'graphite' : 'light';
      saveAdminTheme(next);
      return next;
    });
  }, []);

  const setScale = useCallback((nextValue) => {
    const normalized = normalizeAdminScale(nextValue);
    setScaleState(normalized);
    saveAdminScale(normalized);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined' || !document.body) return undefined;
    document.body.dataset.adminActive = 'true';
    document.body.dataset.adminTheme = theme;
    document.body.dataset.adminScale = scale;
    return undefined;
  }, [theme, scale]);

  useEffect(() => {
    if (typeof document === 'undefined' || !document.body) return undefined;
    return () => {
      delete document.body.dataset.adminActive;
      delete document.body.dataset.adminTheme;
      delete document.body.dataset.adminScale;
    };
  }, []);

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme, scale, setScale }),
    [theme, setTheme, toggleTheme, scale, setScale],
  );

  return createElement(AdminPreferencesContext.Provider, { value }, children);
}

export function useAdminPreferences() {
  return useContext(AdminPreferencesContext);
}
