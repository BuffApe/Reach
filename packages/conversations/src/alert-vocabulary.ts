/**
 * What can buzz a teammate's phone (C-024), in the order the Alerts screen lists them: mail to their
 * own address, a mention in a note (C-114), a reminder that came due (C-116), a conversation handed
 * to them, a sending pause, and a milestone ("100 confirmed").
 */
export const ALERT_KINDS = [
  'mine',
  'mention',
  'reminder',
  'handed',
  'paused',
  'milestone',
] as const;
export type AlertKind = (typeof ALERT_KINDS)[number];

/** The row that turns every alert off at once, whatever each kind says; the kinds keep their own. */
export const ALL_ALERTS = 'all';

/** What a preference row is about: one kind, or all of them. */
export const PREFERENCE_KINDS = [...ALERT_KINDS, ALL_ALERTS] as const;
export type PreferenceKind = (typeof PREFERENCE_KINDS)[number];

/** BuffCore's notification kind for each alert: `conversations.alert.mine`. */
export const kindKey = (kind: AlertKind) => `conversations.alert.${kind}`;
