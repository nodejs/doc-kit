import { stat } from 'node:fs/promises';
import { join } from 'node:path';

import { BASE, HEAD, TITLE } from '../constants.mjs';
import { listOutputFiles } from './files.mjs';

const UNITS = ['B', 'KB', 'MB', 'GB'];

// Only report when a change crosses either threshold, to avoid noisy comments
const MIN_RELATIVE_CHANGE = 0.05;
const MIN_ABSOLUTE_CHANGE = 10 * 1024;

// Bundled assets are named `assets/[name]-[hash][extname]`, so strip the hash
// to compare the same asset across builds instead of reporting a rename
const HASHED_ASSET = /^(assets[\\/].+)-[\w-]{8}(\.\w+)$/;
const normalizeName = file => file.replace(HASHED_ASSET, '$1-[hash]$2');

/**
 * Formats bytes into human-readable format
 * @param {number} bytes - Number of bytes
 * @returns {string} Formatted string (e.g., "1.50 KB")
 */
const formatBytes = bytes => {
  if (!bytes) {
    return '0 B';
  }

  const i = Math.floor(Math.log(Math.abs(bytes)) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${UNITS[i]}`;
};

/**
 * Gets the size of each file, keyed by its comparison name
 * @param {string} dir - Directory path to scan
 * @param {string[]} files - Files within the directory
 * @returns {Promise<Map<string, number>>} Map of comparison name to size in bytes
 */
const getStats = async (dir, files) =>
  new Map(
    await Promise.all(
      files.map(async f => {
        const { size } = await stat(join(dir, f));

        return [toKey(f), size];
      })
    )
  );

const [baseFiles, headFiles] = await Promise.all(
  [BASE, HEAD].map(listOutputFiles)
);

const countNames = files => {
  const counts = new Map();
  for (const name of files.map(normalizeName)) {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return counts;
};

const [baseCounts, headCounts] = [baseFiles, headFiles].map(countNames);

// Only pair hashed assets when exactly one file has the name on each side,
// otherwise an added or removed asset would be hidden
const toKey = file => {
  const name = normalizeName(file);
  return baseCounts.get(name) === 1 && headCounts.get(name) === 1 ? name : file;
};

// Fetch stats for both directories in parallel
const [baseStats, headStats] = await Promise.all([
  getStats(BASE, baseFiles),
  getStats(HEAD, headFiles),
]);

const didChange = f => baseStats.get(f) !== headStats.get(f);

const toDiffObject = f => ({
  file: f,
  base: baseStats.get(f) ?? 0,
  head: headStats.get(f) ?? 0,
  diff: (headStats.get(f) ?? 0) - (baseStats.get(f) ?? 0),
});

// Find files whose presence or size changed, then show the largest changes first.
const changed = [...new Set([...baseStats.keys(), ...headStats.keys()])]
  .filter(didChange)
  .map(toDiffObject)
  .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));

const isSignificant = (base, diff) =>
  diff !== 0 &&
  (Math.abs(diff) >= MIN_ABSOLUTE_CHANGE ||
    Math.abs(diff) >= base * MIN_RELATIVE_CHANGE);

const baseTotal = [...baseStats.values()].reduce((a, b) => a + b, 0);
const totalDiff = changed.reduce((total, { diff }) => total + diff, 0);

const shouldReport =
  isSignificant(baseTotal, totalDiff) ||
  changed.some(
    ({ file, base, diff }) =>
      !baseStats.has(file) || !headStats.has(file) || isSignificant(base, diff)
  );

const sections = [];

// Output markdown table if there are significant changes
if (shouldReport) {
  const totalSign = totalDiff > 0 ? '+' : '';
  const rows = changed.map(({ file, base, head, diff }) => {
    const sign = diff > 0 ? '+' : '';
    const percent =
      base === 0 ? '' : ` (${sign}${((diff / base) * 100).toFixed(1)}%)`;
    const diffFormatted = `${sign}${formatBytes(diff)}${percent}`;

    return `| \`${file}\` | ${baseStats.has(file) ? formatBytes(base) : '—'} | ${headStats.has(file) ? formatBytes(head) : '—'} | ${diffFormatted} |`;
  });

  sections.push(
    [
      `**Output size:** ${changed.length} ${changed.length === 1 ? 'file' : 'files'} changed · net ${totalSign}${formatBytes(totalDiff)}`,
      '',
      '<details>',
      '<summary>File size details</summary>',
      '',
      '| File | Main | PR | Change |',
      '| --- | ---: | ---: | ---: |',
      rows.join('\n'),
      '',
      '</details>',
    ].join('\n')
  );
}

if (sections.length) {
  console.log(`${TITLE}\n\n${sections.join('\n\n')}\n`);
}
