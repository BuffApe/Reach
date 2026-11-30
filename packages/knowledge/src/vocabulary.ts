/**
 * What a document is: where the business says what it knows. `website` is what it says about
 * itself, `file` a document a person added, `fact` one thing a person said in a sentence.
 */
export const DOCUMENT_KINDS = ['website', 'price', 'policy', 'tone', 'file', 'fact'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

/** The three things it keeps: a document, a memory about a person, an approved answer. */
export const ITEM_TYPES = ['document', 'memory', 'answer'] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

/** What the AI's own record keeps here: the AI's one switch (C-032). Its sorts and drafts are `conversations`'. */
export const AI_ACTION_KINDS = ['switch'] as const;

/**
 * The AI's dial (C-075): one for each kind of decision. Nine are what the sort may decide a mail is
 * (`conversations`' own list), `legal` and `minor` are flags the sort sets on any mail, and `remember`
 * is keeping an answer a person sent.
 */
export const DIAL_KINDS = [
  'spam',
  'notification',
  'sales-lead',
  'support',
  'candidate',
  'personal',
  'billing',
  'angry',
  'press',
  'legal',
  'minor',
  'remember',
] as const;
export type DialKind = (typeof DIAL_KINDS)[number];

/** Off (people handle it), Suggest (it drafts, a person sends), Ask first (it acts once a person taps OK), Alone. */
export const DIAL_SETTINGS = ['off', 'suggest', 'ask', 'alone'] as const;
export type DialSetting = (typeof DIAL_SETTINGS)[number];

/** How the screen groups the kinds: filing mail, replies, the locked ones, remembering answers. */
export type DialGroup = 'sort' | 'reply' | 'locked' | 'memory';

/** Money, angry mail, the press, the law and anything about a child: a draft at most, whatever the dial. */
export const LOCKED_KINDS: readonly DialKind[] = ['billing', 'angry', 'press', 'legal', 'minor'];

export const groupOf = (kind: DialKind): DialGroup =>
  kind === 'spam' || kind === 'notification'
    ? 'sort'
    : kind === 'remember'
      ? 'memory'
      : LOCKED_KINDS.includes(kind)
        ? 'locked'
        : 'reply';

/**
 * What a kind may be set to in the first release (a rule, not a column). Filing sends nothing, so it
 * may go Alone; a reply or an answer to keep stops at Ask first, because Alone on a reply comes with
 * C-076; a locked kind stops at Suggest, so a person writes the last word.
 */
export const choosable = (kind: DialKind): readonly DialSetting[] => {
  const group = groupOf(kind);
  if (group === 'sort') return DIAL_SETTINGS;
  return group === 'locked' ? ['off', 'suggest'] : ['off', 'suggest', 'ask'];
};

/** How sure the AI must be before Alone acts (percent); below it, Alone suggests (C-076 reads it). */
export const DIAL_THRESHOLD = 90;

/** The cautious start: spam and automated notifications are filed alone, everything else is Suggest. */
export const startOf = (kind: DialKind): DialSetting =>
  groupOf(kind) === 'sort' ? 'alone' : 'suggest';

/** Why a memory was not kept: what it held that no memory may hold. */
export const SENSITIVE_REASONS = ['card', 'id_number', 'secret', 'health'] as const;
export type SensitiveReason = (typeof SENSITIVE_REASONS)[number];

/** Whether a remembered thing was kept, or refused for a reason. */
export const REMEMBER_STATUSES = ['kept', 'refused'] as const;
