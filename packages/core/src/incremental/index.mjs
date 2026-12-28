import { resolve } from 'node:path';

import { DISABLED_SECTION } from './constants.mjs';
import { loadManifest, saveManifest } from './manifest.mjs';
import { createSection } from './section.mjs';

/**
 * @param {{ enabled: boolean, directory?: string }} options - `directory` is
 * where to keep the state, instead of in each generator's output directory
 * @returns {import('./types').IncrementalStore}
 */
export const createIncrementalStore = ({ enabled, directory }) => {
  /** @type {Map<string, { manifest: ReturnType<typeof loadManifest>, sections: Map<string, ReturnType<typeof createSection>> }>} */
  const directories = new Map();

  return {
    /** @type {import('./types').IncrementalStore['section']} */
    async section({ name }, config) {
      if (!enabled || !config?.output) {
        return DISABLED_SECTION;
      }

      const output = resolve(directory ?? config.output);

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
          const opened = await section;

          generators[name] = await opened.close();
        }

        await saveManifest(output, generators);
      }
    },
  };
};
