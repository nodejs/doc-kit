import { useEffect, useCallback } from 'react';

import { useLocalStorage } from './useLocalStorage.mjs';

/** @returns {'dark'|'light'} The current OS-level color scheme. */
const getSystemTheme = () =>
  matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

/**
 * Applies a theme to the document root.
 * Resolves 'system' to the actual OS preference before applying.
 * @param {'system'|'light'|'dark'} pref - The theme preference.
 */
const applyTheme = pref => {
  const theme = pref === 'system' ? getSystemTheme() : pref;
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.style.colorScheme = theme;
};

/**
 * Applies the system theme to the document root.
 */
const applySystemTheme = () => applyTheme('system');

/**
 * React hook for managing theme preference.
 * Persists the choice to localStorage and listens for OS theme changes
 * when set to 'system'.
 * @returns {['system'|'light'|'dark', (next: 'system'|'light'|'dark') => void]}
 */
export const useTheme = () => {
  const [stored, store] = useLocalStorage('theme');
  const pref = stored ?? 'system';

  // If 'system', follow OS-level color scheme changes. The script in the
  // `<head>` has already applied the stored preference.
  useEffect(() => {
    if (pref !== 'system') {
      return;
    }

    const mql = matchMedia('(prefers-color-scheme: dark)');
    mql.addEventListener('change', applySystemTheme);
    return () => mql.removeEventListener('change', applySystemTheme);
  }, [pref]);

  const setTheme = useCallback(
    next => {
      applyTheme(next);
      store(next);
    },
    [store]
  );

  return [pref, setTheme];
};
