import { useCallback, useEffect, useState } from 'react';

/**
 * A value kept in `localStorage`. It is `null` until mounted, to match the
 * server's render. Where the browser blocks storage, which then throws, the
 * value only lasts for the page.
 *
 * @param {string} key
 * @returns {[string | null, (next: string) => void]}
 */
export const useLocalStorage = key => {
  const [value, setValue] = useState(null);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-x/set-state-in-effect -- deliberate post-hydration state sync
      setValue(localStorage.getItem(key));
    } catch {
      // Blocked
    }
  }, [key]);

  const store = useCallback(
    next => {
      setValue(next);

      try {
        localStorage.setItem(key, next);
      } catch {
        // Blocked
      }
    },
    [key]
  );

  return [value, store];
};
