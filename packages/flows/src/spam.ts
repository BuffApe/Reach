/** What looks like spam in a marketing email (C-063): fixed rules, each one a signal the owner can fix. */
export interface Signals {
  /** The subject shouts: a word in capital letters, or `!!`. */
  subject: boolean;
  /** The words include a phrase many inboxes treat as spam ("free money", "act now"). */
  words: boolean;
  /** A link goes through a shortener, which hides where it leads. */
  links: boolean;
}

const SHORTENERS = [
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'buff.ly',
  'cutt.ly',
  'rebrand.ly',
];
const PHRASES = /\b(?:free money|act now|100% free|winner)\b/i;
/** The host of every link in the words. */
const LINKS = /https?:\/\/([^\s/?#"'<>)]+)/gi;

/** A word of four letters or digits or more in capital letters (a short one, like "USA" or "FAQ", is fine; digits alone are not shouting). */
const shouts = (subject: string) =>
  subject
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ''))
    .some((word) => word.length > 3 && /\p{L}/u.test(word) && word === word.toUpperCase());

/** The host without a leading `www.`, lower-cased, and without a port. */
const hostOf = (host: string) =>
  host
    .toLowerCase()
    .replace(/:\d+$/, '')
    .replace(/^www\./, '');

/** What looks like spam in the subject and the words of an email. Pure: the same words, the same signals. */
export function spamSignals(subject: string, body: string): Signals {
  const hosts = [...body.matchAll(LINKS)].map((link) => hostOf(link[1] as string));
  return {
    subject: shouts(subject) || /!{2,}/.test(subject),
    words: PHRASES.test(`${subject} ${body}`),
    links: hosts.some((host) => SHORTENERS.includes(host)),
  };
}
