import { useLocalStorage } from './useLocalStorage.mjs';

// nodejs.org uses the same key for the global banner
const STORAGE_KEY = 'banner-dismissal';

/**
 * @typedef {object} BannerEntry
 * @property {string} text
 * @property {string} [startDate]
 * @property {string} [endDate]
 * @property {string} [link]
 * @property {'default' | 'warning' | 'error'} [type]
 */

/**
 * @typedef {BannerEntry & { section: string }} ActiveBanner
 */

/**
 * Checks whether a banner should be displayed based on its date range.
 *
 * @param {BannerEntry} banner
 */
const isBannerActive = ({ startDate, endDate }) => {
  const now = Date.now();

  return (
    (!startDate || now >= new Date(startDate)) &&
    (!endDate || now <= new Date(endDate))
  );
};

/**
 * Selects the announcement banner to show: the global one, then the version's,
 * unless its current text was dismissed.
 *
 * @param {Record<string, BannerEntry> | undefined} websiteBanners
 * @param {number | null} versionMajor
 * @returns {[ActiveBanner | undefined, () => void]}
 */
export default (websiteBanners = {}, versionMajor) => {
  const version = `v${versionMajor}`;

  const [globalDismissal, dismissGlobal] = useLocalStorage(STORAGE_KEY);
  const [versionDismissal, dismissVersion] = useLocalStorage(
    `${STORAGE_KEY}-${version}`
  );

  const [section, , dismiss] =
    [
      ['index', globalDismissal, dismissGlobal],
      [version, versionDismissal, dismissVersion],
    ].find(([section, dismissal]) => {
      const banner = websiteBanners[section];

      return banner && isBannerActive(banner) && banner.text !== dismissal;
    }) ?? [];

  const banner = section && { ...websiteBanners[section], section };

  return [banner, () => dismiss(banner.text)];
};
