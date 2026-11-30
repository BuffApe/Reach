import { DRAFT_MAX } from './ai-vocabulary.ts';

/**
 * Words only the AI's inputs may carry: an address or a phone number is refused by the gateway, so each
 * is taken out of a mail before the AI reads it, and a web link too (it says nothing the words don't).
 */
export const scrub = (text: string, max: number): string =>
  text
    .replace(/https?:\/\/\S+/gi, '[link]')
    .replace(/[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+/g, '[address]')
    .replace(/\+?\d[\d\s().-]{6,}\d/g, '[number]')
    .replace(/\s+\n/g, '\n')
    .trim()
    .slice(0, max);

/**
 * The person's name out of words the AI reads: each part of it becomes `{name}`, so it never reaches
 * the model and the draft puts it back (`fillName`).
 */
export function mask(text: string, name: string | null): string {
  const parts = (name ?? '').split(/\s+/).filter((part) => part.length > 1);
  // Letters only are matched whole, so a name with a dot or a bracket in it can't break the pattern.
  return parts
    .filter((part) => /^[\p{L}'-]+$/u.test(part))
    .reduce(
      (said, part) => said.replace(new RegExp(`(?<![\\p{L}])${part}(?![\\p{L}])`, 'giu'), '{name}'),
      text,
    );
}

/** `{name}` as their first name, or "there" when nobody knows it ("Hi there,"). */
export const fillName = (text: string, name: string | null): string =>
  text.replace(/\{name\}/g, name?.split(/\s+/)[0] || 'there');

/** Money a draft would be promising: nobody on the team offered it, so the draft may not. */
const MONEY =
  /\b(refund\w*|reimburs\w*|money back|credit(?:ed)? (?:you|your)|waiv\w+|discount\w*|compensat\w*|free (?:month|year|of charge))\b/i;

/**
 * A day or a time a draft would be promising. "Today" and "soon" are not dates; a weekday, a month,
 * "tomorrow", "next week", a clock time or a numbered date is.
 */
const DATE =
  /\b(mon|tues?|wednes|thurs?|fri|satur|sun)day\b|\b(january|february|march|april|may|june|july|august|september|october|november|december)\b|\b(tomorrow|tonight|next (?:week|month|year)|by (?:monday|friday|end of))\b|\b\d{1,2}(?::\d{2})?\s?(?:am|pm)\b|\b\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?\b/i;

/** The words of each pattern a draft uses, lower-cased. */
const hits = (pattern: RegExp, text: string): string[] =>
  [...text.matchAll(new RegExp(pattern.source, 'gi'))].map((m) => m[0].toLowerCase());

/**
 * "A draft says only what the thread shows": the reason a draft is refused, or nothing when it is fine.
 * A promise of money, or a day or a time, is allowed only when `shown` already has the same words (what
 * the team wrote in the thread, or what the business taught the AI); a mail's own request for a refund
 * is not an offer, so it is never part of `shown`. Braces and an empty or overlong draft are refused too.
 */
export function promisesTooMuch(draft: string, shown: string): string | undefined {
  const text = draft.trim();
  if (!text) return 'empty';
  if (text.length > DRAFT_MAX) return 'long';
  if (/\{[^}]*\}/.test(text)) return 'variable';
  const known = shown.toLowerCase();
  for (const word of [...hits(MONEY, text), ...hits(DATE, text)]) {
    if (!known.includes(word)) return 'promise';
  }
  return undefined;
}

/** A one-line "why", cut at a word when it is long and with line breaks taken out. */
export function lineOf(text: string, max: number): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (line.length <= max) return line;
  const cut = line.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 1))}…`;
}
