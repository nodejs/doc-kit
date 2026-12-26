/**
 * This script is designed to be inlined in the <head> of the HTML template.
 * It must execute BEFORE the body renders to prevent a Flash of Unstyled Content (FOUC).
 * Where the browser blocks storage, reading it throws, and the system's theme is used.
 */
function initializeTheme() {
  const THEME_STORAGE_KEY = 'theme';
  const THEME_DATA_ATTRIBUTE = 'data-theme';
  const DARK_QUERY = '(prefers-color-scheme: dark)';

  let savedUserPreference;

  try {
    savedUserPreference = localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    savedUserPreference = null;
  }

  const systemSupportsDarkMode = window.matchMedia(DARK_QUERY).matches;

  const shouldApplyDark =
    savedUserPreference === 'dark' ||
    (savedUserPreference === 'system' && systemSupportsDarkMode) ||
    (!savedUserPreference && systemSupportsDarkMode);

  const themeToApply = shouldApplyDark ? 'dark' : 'light';

  document.documentElement.setAttribute(THEME_DATA_ATTRIBUTE, themeToApply);
  document.documentElement.style.colorScheme = themeToApply;
}

export default `(${initializeTheme.toString()})();`;
