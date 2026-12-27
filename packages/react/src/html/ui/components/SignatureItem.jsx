import Signature from '@node-core/ui-components/Common/Signature';
import { toChildArray } from 'preact';

/**
 * A parameter, property or return value in a `Signature`. Its children are the
 * items nested in it, and elements whose `slot` is the prop of `Signature`
 * their content is for: `type` or `description`.
 *
 * @param {import('preact').RenderableProps<{ name?: string, kind?: string, optional?: string }>} props
 */
export default ({ children, ...props }) => {
  const items = [];
  const slots = {};

  for (const child of toChildArray(children)) {
    if (child.props.slot) {
      slots[child.props.slot] = child.props.children;
    } else {
      items.push(child);
    }
  }

  return (
    <Signature {...props} {...slots}>
      {items.length > 0 && items}
    </Signature>
  );
};
