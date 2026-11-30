import type { T } from '@buffcore/i18n';
import { type NotificationKindDef, notificationKinds } from '@buffcore/modules/notifications';
import { ALERT_KINDS, type AlertKind, kindKey } from './alert-vocabulary.ts';

/** What a push is given to render: where a tap goes, a path in the app. Never anyone's words. */
export type AlertData = { link?: string; by?: 'reach' };

/**
 * One alert's push, in the member's language. A push crosses Apple's and Google's servers and shows
 * on a lock screen, so it says only that something needs them: no name, no subject, no words.
 */
const push = (kind: AlertKind) => (data: AlertData, t: T) => {
  // A sending pause by Reach's team (C-130) has words of its own: who, and how to write to them; never why.
  const words = kind === 'paused' && data.by === 'reach' ? 'pausedByReach' : kind;
  return {
    title: t(`conversations.alerts.${words}.title`),
    body: t(`conversations.alerts.${words}.body`),
    ...(data.link ? { link: data.link } : {}),
  };
};

/**
 * Each alert is a kind of BuffCore notification, to a member, by push alone. Each member's own choice
 * is kept here (`conversations_alert_preference`), not in BuffCore's settings, so a kind is not
 * `optional` there; their quiet hours are BuffCore's and hold a push until they end.
 */
const defined = (kind: AlertKind): NotificationKindDef => ({
  description: `A push to a teammate's phone: ${kind}. It says only that something needs them.`,
  label: `conversations.alerts.${kind}.title`,
  to: ['member'],
  channels: ['push'],
  optional: false,
  text: { push: push(kind) },
});

export const alertKinds = notificationKinds.add(
  Object.fromEntries(ALERT_KINDS.map((kind) => [kindKey(kind), defined(kind)])),
);
