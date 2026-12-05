// Send one email from your product (C-137) where sent mail is read: the inbox's Sent on the morning
// after the update, with her product's resets in it, and Tomas's open, "From your product ·
// Password reset"; or Sent's list on a phone, shown by who sent it (C-144). Played through the
// inbox's own reducer and built as the app builds it (`inbox-props.ts`), so the scene and the app
// say the same.
import type { SendRec } from './data/sends.ts';
import { landInbox } from './inbox-lands.ts';
import { inboxPropsOf } from './inbox-props.ts';
import { railOf } from './inbox-rows.ts';
import { type Inbox, type InboxAction, morning, reduceInbox } from './inbox-store.ts';
import { type Scene, shell, tap } from './scene-kit.ts';
import { commonFor, sign } from './scenes-inbox-kit.ts';
import { productConvs } from './send-one-inbox.ts';
import type { Screen } from './store.ts';
import { noTpl } from './templates-store.ts';

/**
 * Sent, on a computer, with the email her product sent `to` (a person's id) open beside it; or,
 * with no one to open, Sent's list on a phone after `more`.
 */
export function sentScene(
  key: string,
  title: string,
  send: SendRec,
  to?: string,
  more: readonly InboxAction[] = [],
): Scene {
  const start: Inbox = { ...morning, convs: [...morning.convs, ...productConvs(send, noTpl)] };
  const size = to ? 'desktop' : 'phone';
  const actions: InboxAction[] = [
    { type: 'inbox-view', view: 'sent' },
    ...(to ? [{ type: 'inbox-open', id: `${send.id}:${to}` } as const] : []),
    ...more,
  ];
  let inbox = start;
  let screen: Screen = 'inbox';
  for (const a of actions) {
    ({ inbox, screen } = landInbox(a, inbox, reduceInbox(inbox, a, sign), screen));
  }
  const c = commonFor();
  return {
    key,
    title,
    surface: 'app',
    frame: size,
    view: 'ShellInboxView',
    props: {
      ...shell,
      ...inboxPropsOf(inbox, screen, size, sign, c, tap),
      rail: railOf(inbox, c, tap),
    },
  } as Scene;
}
