/**
 * The written lines of a generated API reference page. Each page is an operation component plus generated
 * boilerplate, and the only prose a person can add is the text between the front matter and the first generated
 * line (a comment, an import or an export). The Markdown form of the page carries it ahead of the operation text.
 */

/** The prose of a generated API page's MDX source; an empty string when there is none. */
export function apiPageProse(raw) {
  let text = raw;
  if (text.startsWith("---")) {
    const end = text.indexOf("\n---", 3);
    text = end >= 0 ? text.slice(end + 4) : "";
  }
  const lines = [];
  for (const line of text.split("\n")) {
    if (/^(\{\/\*|import |export )/.test(line)) break;
    lines.push(line);
  }
  return lines.join("\n").trim();
}

/** The prose, then the operation text, separated by a blank line. */
export function withProse(prose, body) {
  return prose ? `${prose}\n\n${body}` : body;
}
