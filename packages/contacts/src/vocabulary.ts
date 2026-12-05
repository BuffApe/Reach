/** What an address is for: an email address or a phone number. Consent has its own channels (C-007). */
export const CHANNELS = ['email', 'phone'] as const;
export type Channel = (typeof CHANNELS)[number];

/**
 * The channels consent is kept for (C-007): email and texts. An address's channel is `phone` for a
 * number, but what a person agrees to is "texts"; push comes with its own change.
 */
export const CONSENT_CHANNELS = ['email', 'text'] as const;
export type ConsentChannel = (typeof CONSENT_CHANNELS)[number];

/**
 * What a person said, as a row records it. Having said nothing is no row at all and reads as
 * `unknown`: nothing is ever a yes by default.
 */
export const CONSENT_STATES = ['agreed', 'not-agreed', 'stopped'] as const;
/** What consent reads as for a person and channel: what they said, or that they have not. */
export type Standing = (typeof CONSENT_STATES)[number] | 'unknown';

/**
 * Where an answer came from: an import file, a sign-up, a reply, her product's event, the owner's own
 * word, or the person's own page (C-064: the link in an email's footer). The person's page is the
 * one source that may lift a stop, and only a stop that page wrote.
 */
export const CONSENT_SOURCES = ['import', 'signup', 'reply', 'event', 'owner', 'page'] as const;
export type ConsentSource = (typeof CONSENT_SOURCES)[number];

/** The three topics every business starts with (C-059): they can be renamed and described, never removed. */
export const STARTER_TOPICS = ['newsletter', 'updates', 'offers'] as const;
/**
 * The starters a yes to "did they agree to email?" counts for, from a spreadsheet or an event. Offers
 * and every topic she adds ask first: nobody is ever a yes by default.
 */
export const ASKED_BY_THE_FILE = ['newsletter', 'updates'] as const;

/** How long a topic's name and its line may be, and how many people a topic's page names. */
export const TOPIC_NAME_MAX = 60;
export const TOPIC_ABOUT_MAX = 200;
export const TOPIC_PEOPLE_SHOWN = 500;
/** How many of the people an ask would skip are named (all of them are counted). */
export const ASK_SKIPPED_SHOWN = 200;

/** Where a topic's count comes from: her import, her product's events, their own answers, or nobody yet. */
export const TOPIC_FROMS = ['import', 'events', 'answers', 'none'] as const;
export type TopicFrom = (typeof TOPIC_FROMS)[number];

/** Where a person came from: a spreadsheet, Stripe, a product's events, a sign-up, or her waitlist (C-136). */
export const ORIGIN_SOURCES = ['spreadsheet', 'stripe', 'events', 'signup', 'waitlist'] as const;
export type OriginSource = (typeof ORIGIN_SOURCES)[number];

/**
 * Who an event came from (C-136): her product, with its key; Stripe, read through her connection; or her
 * waitlist, when someone confirms a place. A flow's start names one, so Stripe's `order_paid` and her
 * product's are two starts and one payment never thanks twice.
 */
export const EVENT_ORIGINS = ['product', 'stripe', 'waitlist'] as const;
export type EventOrigin = (typeof EVENT_ORIGINS)[number];

/**
 * What a person is to the business (C-115, Q18), in the order the picker lists them. A person has
 * one, or none while nobody has chosen: that reads as New. Tags hold the rest.
 */
export const KINDS = [
  'customer',
  'investor',
  'partner',
  'supplier',
  'candidate',
  'advisor',
  'press',
  'personal',
  'other',
] as const;
export type Kind = (typeof KINDS)[number];

/** A kind, or New (no kind yet): what the list's filter asks for. */
export const KINDS_OR_NEW = [...KINDS, 'new'] as const;
/** How long the words Reach gives for a suggestion may be. */
export const KIND_WHY_MAX = 300;
/**
 * Where a person who is new here is a customer from the start: Stripe says they pay, and her own
 * product's events say they use it. Anyone else starts as New.
 */
export const CUSTOMER_FROM = ['stripe', 'events'] as const;
/** How many people one ask for kinds answers. */
export const KINDS_ASKED_MAX = 100;

/** What a column of a file can mean (C-008); `none` is a column we leave out. */
export const IMPORT_FIELDS = [
  'email',
  'name',
  'phone',
  'signedUp',
  'consent',
  'kind',
  'none',
] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];

/** Where an import stands: matching its columns, running on the worker, or done. */
export const IMPORT_STATUSES = ['matching', 'running', 'done'] as const;
export type ImportStatus = (typeof IMPORT_STATUSES)[number];

/** Why a row cannot be used. */
export const IMPORT_PROBLEMS = ['noEmail', 'notAnEmail'] as const;
export type ImportProblem = (typeof IMPORT_PROBLEMS)[number];

/** What she said about the people who left the consent question blank: a yes, or that she is not sure. */
export const IMPORT_ANSWERS = ['yes', 'unsure'] as const;

/** The tag everyone from a spreadsheet gets (Journey 1, step 5). */
export const SPREADSHEET_TAG = 'beta user';

/** The tag everyone from Stripe gets, and the name Stripe goes by as where they came from (C-010). */
export const STRIPE_TAG = 'paying';
export const STRIPE_NAME = 'Stripe';

/** The job the worker runs for an import. */
export const IMPORT_JOB = 'contacts.run_import';
/** Runs a forget once its hold is over (C-042). */
export const FORGET_JOB = 'contacts.run_forget';

/** How big a file may be: its text (a request is at most a megabyte), and how many rows. */
export const IMPORT_MAX_CHARS = 700_000;
export const IMPORT_MAX_ROWS = 10_000;

/** Whether a product's key still works: a revoked key is refused at once. */
export const EVENT_SOURCE_STATUSES = ['active', 'revoked'] as const;

/** What her product says about a person's consent in an event: an answer, or that it says nothing. */
export const EVENT_SAYS = [...CONSENT_STATES, 'unknown'] as const;
export type EventSays = (typeof EVENT_SAYS)[number];

/** A product's key starts with this, then random letters and numbers; nothing keeps it but its hash. */
export const EVENT_KEY_PREFIX = 'rn_';

/** An event's name as her product writes it (`signed_up`): lower case with underscores, never a sentence. */
export const EVENT_NAME = /^[a-z][a-z0-9_]{0,59}$/;

/**
 * A property's name (`order_total`): strict, as an event's name is. A text value is a fact about the
 * person (C-135: "Pro plan", "$24.00", a link to her app), up to 200 characters on one line; a link
 * counts only when it is https, so a value that starts with any other address scheme is refused.
 */
export const EVENT_PROP_NAME = /^[a-z][a-z0-9_]{0,39}$/;
export const EVENT_PROP_TEXT_MAX = 200;
export const EVENT_PROPS_MAX = 20;

/** Names that would carry a message, not a fact about a person (C-009's promise): refused as properties. */
export const FREE_TEXT_PROPS = [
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
] as const;

/** Schemes that run or carry something rather than lead somewhere: never a value. */
const UNSAFE_SCHEMES = /^\s*(javascript|data|vbscript|file):/i;
/** A value that is an address of any kind: `scheme://…`. */
const ADDRESS = /^\s*([a-z][a-z0-9+.-]*):\/\//i;

/** A text value: printable, on one line, and an address only when it is an https link. */
export function isPropText(value: string): boolean {
  if (value.trim() === '' || value.length > EVENT_PROP_TEXT_MAX) return false;
  // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what it refuses.
  if (/[\u0000-\u001f\u007f]/.test(value) || UNSAFE_SCHEMES.test(value)) return false;
  const scheme = ADDRESS.exec(value)?.[1]?.toLowerCase();
  return scheme === undefined || (scheme === 'https' && URL.canParse(value.trim()));
}

/** A name a property may have: strict, and never one that reads as free text. */
export const isPropName = (name: string): boolean =>
  EVENT_PROP_NAME.test(name) && !(FREE_TEXT_PROPS as readonly string[]).includes(name);

/** The name the test event goes by, how many events the screen lists, and how many a template reads. */
export const TEST_EVENT = 'test_event';
export const EVENTS_SHOWN = 10;
export const EVENTS_READ_MAX = 50;

/** What BuffCore's events carry onward for each event received, for `flows` to listen to. */
export const EVENT_RECEIVED = 'contacts.event_received';

/**
 * The hook point every event received is handed to, in the write that took it, with its name (BuffCore's
 * events carry IDs, never text, so the name cannot ride on `contacts.event_received`). Whoever listens
 * adds an answer by this name in its `contributes` (`flows` starts flows from it); with no one listening
 * it does nothing, and it needs no package to be there.
 */
export const EVENT_TAKEN = 'contacts.event_taken';

/** Where a time zone came from (Q8): the file or event, a US area code, or the business's own. */
export const ZONE_FROMS = ['file', 'area-code', 'business'] as const;
export type ZoneFrom = (typeof ZONE_FROMS)[number];

/** Who a member is here (Q9): a watcher reads, an owner and a teammate also change people. */
export const ROLES = ['owner', 'teammate', 'watcher'] as const;
export type Role = (typeof ROLES)[number];

/** How long a merge can be undone. */
export const UNDO_MINUTES = 10;

/** The sentence for two writes to one person at the same moment (its key is in the catalog). */
export const AGAIN = 'contacts.errors.again';

/**
 * The pages a business's own people open from an email (C-064). A link's token is random, kept only as
 * a hash, and works this many days; a stop is never refused for age. A link says which message it
 * came from (data, never a sentence), and the business's name as the sender knew it.
 */
export const LINK_DAYS = 90;
export const LINK_BYTES = 32;
export const LINK_TOKEN_MIN = 20;
export const LINK_TOKEN_MAX = 100;
export const LINK_MESSAGE_MAX = 200;
export const LINK_BUSINESS_MAX = 120;
/** What a page says for a token: choosing, stopped, out of date, or never one of ours. */
export const LINK_STATES = ['open', 'stopped', 'expired', 'unknown'] as const;
export type LinkState = (typeof LINK_STATES)[number];

/** The business's own zone when the host says nothing else. */
export const FALLBACK_ZONE = 'America/New_York';
