import { join } from 'node:path';

import getConfig from '@doc-kit/core/utils/configuration/index.mjs';
import { writeFile } from '@doc-kit/core/utils/file.mjs';
import { selectAll } from 'unist-util-select';

import { EXTRACT_CODE_FILENAME_COMMENT } from './constants.mjs';
import { generateFileList } from './utils/generateFileList.mjs';
import {
  generateSectionFolderName,
  isBuildableSection,
  normalizeSectionName,
} from './utils/section.mjs';

/**
 * The code blocks of a section, with the file name each one starts with
 *
 * @param {import('@doc-kit/core/generators/metadata/types').MetadataEntry} entry
 */
const toCodeBlocks = ({ heading, content }) =>
  selectAll('code', content).map(({ value }) => ({
    section: heading.data.name,
    name: value.match(EXTRACT_CODE_FILENAME_COMMENT)?.[1],
    content: value,
  }));

/**
 * Generates a file list from code blocks.
 *
 * @type {import('./types').Generator['generate']}
 */
export async function generate(input) {
  const config = getConfig('addon-verify');

  // Code blocks without a file name aren't part of an example
  const codeBlocks = input.flatMap(toCodeBlocks).filter(({ name }) => name);

  const examples = Map.groupBy(codeBlocks, ({ section }) => section)
    .entries()
    .filter(([, files]) => isBuildableSection(files));

  return Promise.all(
    examples.map(async ([sectionName, sectionBlocks], index) => {
      const files = generateFileList(sectionBlocks);

      if (config.output) {
        const folderName = generateSectionFolderName(
          normalizeSectionName(sectionName),
          index
        );

        for (const file of files) {
          await writeFile(
            join(config.output, folderName, file.name),
            file.content
          );
        }
      }

      return files;
    })
  );
}
