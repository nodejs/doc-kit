import { toChildArray } from 'preact';

import { server } from '#theme/config';

import { ISLAND_NAME_ATTRIBUTE } from '../constants.mjs';

/**
 * The names of the islands in the server build, exported by the component
 * library so the client is built with the same ones.
 *
 * @type {Set<string>}
 */
export const islands = new Set();

/**
 * Serializes island props for the inline `application/json` script.
 *
 * @param {Record<string, unknown>} props
 * @returns {string}
 */
const serializeProps = props =>
  JSON.stringify(props).replaceAll('<', '\\u003c');

/**
 * Marks a component as an island
 *
 * Children are server-rendered inside an `<island-slot>` and adopted as-is on
 * hydration, so static markup is never shipped as JavaScript to be rebuilt.
 *
 * @param {import('preact').ComponentType} Component
 * @param {object} options
 * @param {string} options.name - The name the client loads the component by.
 * @param {Record<string, string|true>} options.on - is-land loading conditions
 *   without the `on:` prefix, e.g. `{ idle: true }`.
 * @see https://is-land.11ty.dev/
 */
export default (Component, { name, on }) => {
  if (!server) {
    return Component;
  }

  islands.add(name);

  const conditions = Object.fromEntries(
    Object.entries(on).map(([condition, value]) => [
      `on:${condition}`,
      value === true ? '' : value,
    ])
  );

  return ({ children, ...props }) => (
    <is-land
      {...conditions}
      type="preact"
      {...{ [ISLAND_NAME_ATTRIBUTE]: name }}
    >
      {Object.keys(props).length > 0 && (
        <script
          type="application/json"
          data-island-props
          dangerouslySetInnerHTML={{ __html: serializeProps(props) }}
        />
      )}

      <Component {...props}>
        {toChildArray(children).map((child, index) => (
          // eslint-disable-next-line react-x/no-array-index-key -- static server-rendered children never reorder
          <island-slot defer-hydration key={index}>
            {child}
          </island-slot>
        ))}
      </Component>
    </is-land>
  );
};
