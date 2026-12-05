// How many lines a field she writes in shows (C-134): the real line breaks plus the lines her words
// wrap to at the field's measured width, from how wide each character draws, never a fixed number
// of characters a line; then one empty line under them. Pure, so it is tested on its own;
// `WritingField` is its one user.

/**
 * How wide a character draws, against the font's size: Inter's widths by kind, each a little wide,
 * so the field adds a line rather than hiding one. Another script or an emoji counts wider than any
 * Latin letter.
 */
export function emOf(ch: string): number {
  if (/[\s.,;:!'|ijlíìI]/u.test(ch)) return 0.26;
  if (/[frt1()\-/"{}[\]]/u.test(ch)) return 0.4;
  if (/[mwMW@%]/u.test(ch)) return 0.9;
  if (/[\p{Lu}\p{N}$&#?]/u.test(ch)) return 0.68;
  if (/\p{Script=Latin}/u.test(ch)) return 0.57;
  return 1.1;
}

/**
 * The empty line under her words, in every field, until it reaches its most: room for the next
 * line, so it always reads as a place to write, and a margin for text wider than the count.
 */
export const SPARE_LINES = 1;

export interface LinesInput {
  /** What the field holds. */
  text: string;
  /** Its hint: while the field is empty, the hint's lines count, with no empty line under them. */
  hint?: string;
  /** The width the words have, in px: the field's measured width less its padding. 0: not measured. */
  width: number;
  /** The size the field draws its words at, in px. */
  fontSize: number;
  minLines: number;
  maxLines: number;
}

/**
 * The lines one paragraph takes at so many px a line, wrapped by word as the field wraps it: a word
 * that doesn't fit starts the next line, and a word longer than a line is broken.
 */
function wrapped(paragraph: string, width: number, size: number): number {
  const space = emOf(' ') * size;
  let lines = 1;
  let used = 0;
  for (const word of paragraph.split(' ')) {
    const chars = [...word];
    const wide = chars.reduce((sum, ch) => sum + emOf(ch) * size, 0);
    if (used > 0 && used + space + wide <= width) {
      used += space + wide;
      continue;
    }
    if (used > 0) lines += 1;
    used = wide;
    if (wide <= width) continue;
    // A word longer than a line breaks, character by character.
    used = 0;
    for (const ch of chars) {
      const w = emOf(ch) * size;
      if (used > 0 && used + w > width) {
        lines += 1;
        used = 0;
      }
      used += w;
    }
  }
  return lines;
}

/**
 * The rows the field shows: each line break starts a line, each paragraph takes the lines it wraps
 * to, always rounding up, then the empty line under her words, all held between the least and the
 * most. Before the field is measured only the line breaks count.
 */
export function linesFor(p: LinesInput): number {
  const measured = p.width > 0 && p.fontSize > 0;
  const text = p.text || (p.hint ?? '');
  const lines = text
    .split('\n')
    .reduce((n, paragraph) => n + (measured ? wrapped(paragraph, p.width, p.fontSize) : 1), 0);
  const spare = p.text ? SPARE_LINES : 0;
  return Math.min(Math.max(lines + spare, p.minLines), Math.max(p.minLines, p.maxLines));
}
