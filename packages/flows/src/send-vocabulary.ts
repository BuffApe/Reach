/**
 * The words of one email her product sends (C-137). Its data follows C-135's rules for an event's
 * properties, kept here as `contacts` keeps them, since a package never reads another's code.
 */

/**
 * Where one email her product asked for stands (C-137): waiting for the worker, sent, held (it is
 * tried again until a day has passed: the balance, a spam signal), or skipped for good (no address,
 * a refusal, or a day passed without it going), each said with the step's own reason. Kept here, not beside its table: the app reads the
 * contract, and a contract that imports an entity pulls the database into the app's bundle.
 */
export const SEND_STATUSES = ['queued', 'sent', 'held', 'skipped'] as const;
export type SendStatus = (typeof SEND_STATUSES)[number];

/** Calls a minute for each key, as the events route takes them; the worker queues as many a minute. */
export const SEND_PER_MINUTE = 300;

/** How long the same `idempotencyKey` answers the first answer, and how long a held send is tried. */
export const SAME_FOR_MS = 24 * 60 * 60_000;

/**
 * Why a request that could not go within that day was skipped (C-142): its own reason, not a run step's,
 * with the gate's reason it waited for kept in its detail.
 */
export const DAY_PASSED = 'dayPassed';

/** How long a request is kept, then deleted. */
export const KEPT_DAYS = 30;

/** How soon a held send is tried again. */
export const RETRY_MS = 10 * 60_000;

export const DATA_MAX = 20;
const DATA_NAME = /^[a-z][a-z0-9_]{0,39}$/;
const DATA_TEXT_MAX = 200;

/** Names that would carry a message, not a fact about a person (C-009's promise). */
const FREE_TEXT = [
  'message',
  'messages',
  'body',
  'note',
  'notes',
  'text',
  'comment',
  'comments',
  'content',
  'description',
  'subject',
  'reply',
];

/** Reach's own words in a run's data (`run-data.ts`): never one her product sets. */
const OWN = ['event', 'welcome', 'nudge', 'welcomePlan', 'waitWhy', 'investor', 'round', 'zone'];

/** A name her data may have: strict, never free text, never one of Reach's own. */
export const isDataName = (name: string): boolean =>
  DATA_NAME.test(name) && !FREE_TEXT.includes(name) && !OWN.includes(name);

const UNSAFE_SCHEMES = /^\s*(javascript|data|vbscript|file):/i;
const ADDRESS = /^\s*([a-z][a-z0-9+.-]*):\/\//i;

/** A text value: printable, on one line, and an address only when it is an https link. */
export function isDataText(value: string): boolean {
  if (value.trim() === '' || value.length > DATA_TEXT_MAX) return false;
  // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what it refuses.
  if (/[\u0000-\u001f\u007f]/.test(value) || UNSAFE_SCHEMES.test(value)) return false;
  const scheme = ADDRESS.exec(value)?.[1]?.toLowerCase();
  return scheme === undefined || (scheme === 'https' && URL.canParse(value.trim()));
}
