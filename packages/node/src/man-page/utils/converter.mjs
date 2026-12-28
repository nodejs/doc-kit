/**
 * Converts an Abstract Syntax Tree (AST) node to the Mandoc format for Unix manual pages.
 * This function processes the node recursively, converting each supported node type
 * to its corresponding Mandoc markup representation. Unsupported node types will be ignored.
 *
 * @param {import('mdast').Node} node - The AST node to be converted to Mandoc format.
 * @returns {string} The Mandoc formatted string representing the given node and its children.
 */
export function convertNodeToMandoc(node) {
  /**
   * Converts the children of a node to Mandoc format, skipping ignored nodes.
   * @param {string} separator
   */
  const convertChildren = (separator = '') =>
    node.children.map(convertNodeToMandoc).filter(Boolean).join(separator);

  /**
   * Escapes backslashes, and a `.` or `'` opening a line, which roff would
   * read as a macro.
   * @param {string} [text]
   * @returns {string}
   */
  const escapeText = (text = node.value) =>
    text.replace(/\\/g, '\\\\').replace(/\n(?=[.'])/g, '\n\\&');

  switch (node.type) {
    case 'root':
      // Process the root node by converting all children and separating them with new lines.
      return convertChildren('\n');

    case 'heading':
      // Convert to a Mandoc heading section (.Sh).
      return `.Sh ${convertChildren()}`;

    case 'link':
    case 'paragraph':
      // Convert to Mandoc paragraph, which may start with a `.` or `'` too.
      return convertChildren().replace(/^(?=[.'])/, '\\&');

    case 'listItem':
      // .It denotes a list item in Mandoc. Its children (e.g. nested lists) go on their own lines.
      return `.It\n${convertChildren('\n')}`;

    case 'text':
      // Escape any special characters in plain text content.
      return escapeText();

    case 'inlineCode':
      // Format inline code using Mandoc's bold markup (\\fB ... \\fR).
      return `\\fB${escapeText()}\\fR`;

    case 'typeAnnotation':
      // Type annotations render like inline code, in their `{...}` form.
      return `\\fB{${escapeText()}}\\fR`;

    case 'strong':
      // Format inline code + strong using Mandoc's bold markup (\\fB ... \\fR).
      return `\\fB${convertChildren()}\\fR`;

    case 'code':
      // Format code blocks as literal text using .Bd -literal and .Ed for start and end.
      return `.Bd -literal${escapeText(`\n${node.value}`)}\n.Ed`;

    case 'list':
      // Convert to a list in Mandoc, starting with .Bl and ending with .El.
      return `.Bl -${node.ordered ? 'enum' : 'bullet'}\n${convertChildren('\n')}\n.El`;

    case 'break':
      return '\n.br\n\\&';

    case 'emphasis':
      // Format emphasized text in Mandoc using italic markup (\\fI ... \\fR).
      return `\\fI${convertChildren()}\\fR`;

    default:
      // Ignore `html`, `blockquote`, etc.
      return '';
  }
}

/**
 * Converts a command-line flag to its Mandoc representation.
 * This function splits the flag into its name and optional value (if present),
 * formatting them appropriately for Mandoc manual pages.
 *
 * @param {string} flag - The command-line flag to be formatted. It may include a value
 * specified with either an equals sign (=) or a space.
 * @returns {string} The Mandoc formatted representation of the flag and its value.
 */
export function flagValueToMandoc(flag) {
  // Split at the first '=' or ' ', as the value may hold more of them.
  const [, separator, value] = flag.match(/([= ])(.+)/) ?? [];

  if (!value) {
    return '';
  }

  const prefix = separator === ' ' ? '' : ' Ns = Ns';

  // If the value ends with ']', the flag's argument is optional.
  return `${prefix} Ar ${value.endsWith(']') ? '[' : ''}${value}`;
}

/**
 * Formats a command-line flag for Mandoc representation.
 * @param {string} flag
 */
const formatFlag = flag =>
  // 'Fl' denotes a flag, followed by an optional 'Ar' (argument).
  `Fl ${flag.split(/\[?[= ]/)[0].slice(1)}${flagValueToMandoc(flag)}`;

/**
 * Converts the content of an entry, without the header itself.
 *
 * @param {import('@doc-kit/core/generators/metadata/types').MetadataEntry} element
 */
const convertContent = ({ content }) =>
  convertNodeToMandoc({ ...content, children: content.children.slice(1) });

/**
 * Converts an API option metadata entry into the Mandoc format.
 * This function formats command-line options, including flags and descriptions,
 * for display in Unix manual pages using Mandoc.
 *
 * @param {import('@doc-kit/core/generators/metadata/types').MetadataEntry} element - The metadata entry containing details about the API option.
 * @returns {string} The Mandoc formatted string representing the API option, including flags and content.
 */
export function convertOptionToMandoc(element) {
  // Format the option flags by splitting them, removing backticks, and converting each flag.
  const formattedFlags = element.heading.data.text
    .replace(/`/g, '')
    .split(', ')
    .map(formatFlag)
    .join(' , ')
    .trim();

  // Return the formatted flags and content, separated by Mandoc markers.
  return `.It ${formattedFlags}\n${convertContent(element).trim()}\n.\n`;
}

/**
 * Converts an API environment variable metadata entry into the Mandoc format.
 * This function formats environment variables for Unix manual pages, converting
 * the variable name and value, along with any associated descriptions, into Mandoc.
 *
 * @param {import('@doc-kit/core/generators/metadata/types').MetadataEntry} element - The metadata entry containing details about the environment variable.
 * @returns {string} The Mandoc formatted representation of the environment variable and its content.
 */
export function convertEnvVarToMandoc(element) {
  // Split the environment variable into name and optional value.
  const [, varName, varValue] = element.heading.data.text
    .replace(/`/g, '')
    .match(/^([^=]*)=?(.*)$/);

  // Format the variable value if present.
  const formattedValue = varValue ? ` Ar ${varValue}` : '';

  // Return the formatted environment variable and content, using Mandoc's .It (List item) and .Ev (Env Var) macros.
  return `.It Ev ${varName}${formattedValue}\n${convertContent(element)}\n.\n`;
}
