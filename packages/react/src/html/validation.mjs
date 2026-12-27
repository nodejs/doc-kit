import {
  boolean,
  matching,
  object,
  record,
  string,
  stringOr,
} from '@doc-kit/core/utils/validation.mjs';
import * as v from 'valibot';

// The attributes of a tag. `true` becomes a valueless one (e.g. `crossorigin`);
// `false`, `null` and `undefined` are left out.
export const attributes = record(
  v.nullish(v.union([v.string(), v.number(), v.boolean()]))
);

// How a JSX component is imported, or only its source
export const component = stringOr(
  object({
    // Its tag by default
    name: string(),
    source: v.string(),
    isDefaultExport: boolean(),
  })
);

const componentName = matching(/^[A-Za-z_$][\w$]*$/, 'a component name');

// Maps JSX tag names to component imports
export const components = record(component, {}, componentName);

/**
 * @typedef {{ label: string, link?: string, items?: Array<SidebarItem> | null }} SidebarItem
 * @type {import('valibot').GenericSchema<SidebarItem>}
 */
const sidebarItem = object({
  label: v.string(),
  link: string(),
  items: v.nullish(v.array(v.lazy(() => sidebarItem))),
});

// Sidebar links are page paths resolved per page (absolute URLs pass through)
export const sidebar = v.nullish(
  v.array(object({ groupName: v.string(), items: v.array(sidebarItem) }))
);

// Navigation-bar links are used as they are
export const navbar = v.nullish(
  v.array(object({ text: v.string(), link: v.string() }))
);

/** @type {import('valibot').GenericSchema<import('./types').WebBundler | null | undefined>} */
export const bundler = v.nullish(
  v.custom(
    value =>
      ['buildServer', 'compile', 'buildClient'].every(
        method => typeof value?.[method] === 'function'
      ),
    'Expected a bundler with `buildServer`, `compile` and `buildClient` functions'
  )
);
