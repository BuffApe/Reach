// The pieces of cleaning an email (C-112) that both the HTML and the plain-text paths share: what a
// cleaned mail is, how its text is made safe to show, the real address behind a link, and where a
// reply's repeated history begins.

/** One part of a cleaned mail: only what Reach's mail view can draw. Nothing in it can run. */
export type MailBlock =
  | { kind: 'heading'; id: string; text: string }
  | { kind: 'para'; id: string; text: string }
  /** A picture from the sender's server. Only its words are kept, never its address, so it can't load. */
  | { kind: 'image'; id: string; alt: string }
  /** A link: its words, the address it really goes to (to show), and where a tap takes it (`href`). */
  | { kind: 'link'; id: string; text: string; address: string; href: string };

/** An email as it reads: its blocks, and the history it repeats, folded. */
export interface CleanMail {
  blocks: MailBlock[];
  /** The earlier mail it repeats, as plain paragraphs; none when it repeats nothing. */
  quoted?: string;
  /** What `quoted` holds is a mail that was forwarded, not a reply's history. */
  forwarded?: boolean;
}

/** The most one mail keeps: blocks, one paragraph's characters, and the folded history's. */
export const MAX_BLOCKS = 400;
export const MAX_PARAGRAPH = 5_000;
export const MAX_QUOTED = 20_000;
/** The most HTML (or text) read from one mail: anything past it is left out. */
export const MAX_SOURCE = 2_000_000;

type Ranges = readonly (readonly [number, number])[];

// Characters that hide, reorder or spoof text: the C0 and C1 controls but tab and newline, soft
// hyphens, joiners and zero-width characters, and the bidirectional overrides and isolates. Each is
// a first and a last code point (the same one for a single character), written as numbers so no tool
// turns them into the invisible characters themselves.
const UNSEEN: Ranges = [
  [0x00, 0x08],
  [0x0b, 0x0c],
  [0x0e, 0x1f],
  [0x7f, 0x9f],
  [0xad, 0xad],
  [0x34f, 0x34f],
  [0x61c, 0x61c],
  [0x115f, 0x1160],
  [0x17b4, 0x17b5],
  [0x180b, 0x180e],
  [0x200b, 0x200f],
  [0x202a, 0x202e],
  [0x2060, 0x206f],
  [0x3164, 0x3164],
  [0xfe00, 0xfe0f],
  [0xfeff, 0xfeff],
  [0xffa0, 0xffa0],
];

/** Spaces of other widths and no-break spaces: each is an ordinary space. */
const SPACES: Ranges = [
  [0xa0, 0xa0],
  [0x1680, 0x1680],
  [0x2000, 0x200a],
  [0x202f, 0x202f],
  [0x205f, 0x205f],
  [0x3000, 0x3000],
];

const within = (ranges: Ranges, code: number) =>
  ranges.some(([first, last]) => code >= first && code <= last);

/** Text as it may be shown: nothing unseen, no odd spaces, never longer than `max`. */
export function safeText(text: string, max = MAX_PARAGRAPH): string {
  let out = '';
  for (const char of text) {
    const code = char.codePointAt(0) as number;
    if (!within(UNSEEN, code)) out += within(SPACES, code) ? ' ' : char;
    if (out.length >= max) break;
  }
  return out.slice(0, max);
}

/** One paragraph's lines, each with its spaces collapsed, and no empty ones. */
export function tidy(text: string): string {
  return text
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

/**
 * Where a link really goes, as it is shown: the host and the path, without what it tracks, so a
 * `https://paypal.com@evil.example/` says `evil.example`. Null for anything that is not a web address
 * (a `javascript:` or `data:` link is no link at all).
 */
export function linkOf(raw: string): { href: string; address: string } | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (!url.hostname || url.href.length > 2_000) return null;
  const path = url.pathname === '/' ? '' : url.pathname;
  return { href: url.href, address: safeText(`${url.host}${path}`, 200) };
}

/** What marks the start of a mail that was forwarded or replied to, inside the text itself. */
export const FORWARD_MARK =
  /^(-{2,}\s*(forwarded message|original message)\s*-{2,}|begin forwarded message:?)$/i;

/** The line a reply starts its history with: "On Monday, Dana wrote:" in any of a few languages. */
export const WROTE = /(wrote|a écrit|escribió|schrieb|ha scritto|escreveu)\s*:?\s*$/i;
