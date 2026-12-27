import { isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';

import { enforceArray } from '#utils/array.mjs';
import { importModule } from '#utils/loaders.mjs';

import { allGenerators } from './index.mjs';
import { validateGenerator } from './validation.mjs';

// The module each loaded generator comes from
const generatorModules = new WeakMap();

/**
 * Resolves a CLI/configuration target into an import specifier. Shorthand
 * names map through the alias table; filesystem paths become file URLs;
 * anything else is treated as an import specifier already.
 *
 * Resolution is idempotent, so already-resolved specifiers pass through.
 *
 * @param {string} target - Shorthand name, path, or import specifier
 * @returns {string} The import specifier to load the generator from
 */
export const resolveGeneratorSpecifier = target => {
  if (target in allGenerators) {
    return allGenerators[target];
  }

  if (target.startsWith('.') || isAbsolute(target)) {
    return pathToFileURL(target).href;
  }

  return target;
};

/**
 * Imports a generator by specifier and returns its default export.
 *
 * @param {string} specifier - Shorthand name, path, or import specifier
 * @returns {Promise<GeneratorMetadata>}
 */
export const loadGenerator = async specifier => {
  const resolved = resolveGeneratorSpecifier(specifier);

  const { default: generator } = await importModule(resolved);

  validateGenerator(generator, `generator "${specifier}"`);

  generatorModules.set(generator, import.meta.resolve(resolved));

  return generator;
};

/**
 * The URL of the module a generator was loaded from, which the specifiers of
 * its Markdown pipeline resolve against.
 *
 * @param {GeneratorMetadata} generator - A generator loaded by `loadGenerator`
 * @returns {string | undefined}
 */
export const getGeneratorModule = generator => generatorModules.get(generator);

/**
 * Loads the given generators plus the transitive closure of their
 * dependencies (via `dependsOn`) and dependents (via `dependent`).
 *
 * @param {string[]} targets - Shorthand names, paths, or import specifiers
 * @returns {Promise<Map<string, GeneratorMetadata>>} Loaded generators keyed
 * by their resolved specifier
 */
export const loadGenerators = async targets => {
  const generators = new Map();
  const queue = targets.map(resolveGeneratorSpecifier);

  while (queue.length > 0) {
    const specifier = queue.shift();

    if (generators.has(specifier)) {
      continue;
    }

    const generator = await loadGenerator(specifier);
    generators.set(specifier, generator);

    for (const related of [
      ...enforceArray(generator.dependsOn ?? []),
      ...enforceArray(generator.dependent ?? []),
    ]) {
      queue.push(resolveGeneratorSpecifier(related));
    }
  }

  return generators;
};
