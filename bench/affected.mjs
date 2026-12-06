// Prints, as a JSON array, the targets of `doc-kit.config.mjs` that the changes
// since a commit can affect, or all of them without one.
//
//   node bench/affected.mjs [commit]

import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { loadGenerators } from '@doc-kit/core/generators/loader.mjs';

import config from './doc-kit.config.mjs';

const ROOT = join(import.meta.dirname, '..');

// Changes to these can affect every target
const SHARED =
  /^(bench|docs\/showcase)\/|^(package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|\.nvmrc|\.github\/workflows\/codspeed\.yml)$/;

// Changes to these affect no target
const INERT = /(^|\/)__tests__\/|\.(md|d\.ts)$/;

const [since] = process.argv.slice(2);
let affected = config.target;

if (since) {
  const changed = execFileSync(
    'git',
    ['diff', '--name-only', '--no-renames', since],
    { cwd: ROOT, encoding: 'utf-8' }
  )
    .split('\n')
    .filter(Boolean);

  if (!changed.some(file => SHARED.test(file))) {
    const relevant = changed.filter(file => !INERT.test(file));

    // Each workspace package's directory, by package name
    const directories = new Map(
      readdirSync(join(ROOT, 'packages')).map(dir => [
        JSON.parse(
          readFileSync(join(ROOT, 'packages', dir, 'package.json'), 'utf-8')
        ).name,
        `packages/${dir}/`,
      ])
    );

    affected = [];

    for (const target of config.target) {
      // The packages of the target's generator and of those it depends on
      const generators = await loadGenerators([target]);
      const owners = [...generators.keys()].map(specifier =>
        directories.get(specifier.split('/', 2).join('/'))
      );

      if (relevant.some(file => owners.some(dir => file.startsWith(dir)))) {
        affected.push(target);
      }
    }
  }
}

console.log(JSON.stringify(affected));
