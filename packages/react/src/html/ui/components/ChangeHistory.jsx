import BaseChangeHistory from '@node-core/ui-components/Common/ChangeHistory';
import { toChildArray } from 'preact';

/**
 * The changes of an API: its children, elements with the `versions`, `label`
 * and `url` of a change. Their content is its description, the label by default.
 *
 * @param {import('preact').RenderableProps<{ className?: string }>} props
 */
export default ({ children, ...props }) => (
  <BaseChangeHistory
    changes={toChildArray(children).map(
      ({ props: { children: content, ...change } }) => ({ ...change, content })
    )}
    {...props}
  />
);
