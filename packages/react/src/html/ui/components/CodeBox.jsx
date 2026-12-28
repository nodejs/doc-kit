import BaseCodeBox from '@node-core/ui-components/Common/BaseCodeBox';

import withIsland from '../islands/withIsland.jsx';

/** @param {import('react').ComponentProps<typeof BaseCodeBox>} props */
const CodeBox = ({ language = '', ...props }) => (
  <BaseCodeBox
    language={language}
    copyButtonLabel="Copy to clipboard"
    copiedButtonLabel="Copied to clipboard!"
    {...props}
  />
);

// The only interactive part is the copy button; the highlighted code itself is
// static markup, so it stays in the server output and is never re-rendered.
export default withIsland(CodeBox, {
  name: 'CodeBox',
  on: { interaction: 'pointerover,focusin,touchstart' },
});
