'use strict';

import { resolve } from 'node:path';

import { loadManifest, saveManifest } from './manifest.mjs';
import { createSection, DISABLED_SECTION } from './section.mjs';

/**
 * Creates the incremental state for a run: one manifest per output directory.
 *
 * @param {{ enabled: boolean }} options
 * @returns {import('./types').IncrementalStore}
 */
export const createIncrementalStore = ({ enabled }) => {
  /** @type {Map<string, { manifest: ReturnType<typeof loadManifest>, sections: Map<string, ReturnType<typeof createSection>> }>} */
  const directories = new Map();

  return {
    /** @type {import('./types').IncrementalStore['section']} */
    async section({ name }, config) {
      if (!enabled || !config?.output) {
        return DISABLED_SECTION;
      }

      const output = resolve(config.output);

      if (!directories.has(output)) {
        directories.set(output, {
          manifest: loadManifest(output),
          sections: new Map(),
        });
      }

      const { manifest, sections } = directories.get(output);
      const previous = await manifest;

      if (!sections.has(name)) {
        sections.set(name, createSection(name, config, output, previous[name]));
      }

      const { section } = await sections.get(name);

      return section;
    },

    /** @type {import('./types').IncrementalStore['save']} */
    async save() {
      for (const [output, { manifest, sections }] of directories) {
        // Generators that did not run keep their entries
        const generators = { ...(await manifest) };

        for (const [name, section] of sections) {
          const { close } = await section;

          generators[name] = await close();
        }

        await saveManifest(output, generators);
      }
    },
  };
};
