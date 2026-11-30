/** The most text the AI is given from one page, in characters. */
export const MAX_TEXT = 20_000;

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name.startsWith('#')) {
      const code =
        name[1]?.toLowerCase() === 'x' ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1));
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : ' ';
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}

/** The content of `<meta name="description">` or the page's `og:description`, when it has one. */
function description(html: string): string {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    if (!/(?:name|property)\s*=\s*["'](?:og:)?description["']/i.test(tag)) continue;
    const content = /content\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    if (content) return content[1] ?? content[2] ?? '';
  }
  return '';
}

/**
 * The words on a page, for the AI to read: its title and description, then what a reader sees.
 * Scripts, styles and markup are dropped; the text is never shown as HTML, so this need not be a
 * perfect parser. Plain text passes through.
 */
export function pageText(body: string, contentType: string): string {
  const squeeze = (text: string) => text.replace(/\s+/g, ' ').trim();
  if (!/html/i.test(contentType)) return squeeze(body).slice(0, MAX_TEXT);
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(body)?.[1] ?? '';
  const visible = body
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|head)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(
      /<\/?(?:p|div|br|li|ul|ol|h[1-6]|section|article|header|footer|nav|main|tr|td|th)\b[^>]*>/gi,
      '\n',
    )
    .replace(/<[^>]*>/g, ' ');
  return squeeze(decode([title, description(body), visible].join('\n'))).slice(0, MAX_TEXT);
}
