// A team inbox scene from one of the inbox's states (`inbox-scripts.ts`): the state is played
// through the slice's own reducer and its props are built as the prototype's app builds them
// (`inbox-props.ts`), in English and at the frame's width, so a scene and the app say the same.
import { createI18n, formatMoney } from '@buffcore/i18n';
import en from '../apps/app/src/i18n/en.ts';
import es from '../apps/app/src/i18n/es.json' with { type: 'json' };
import { signerFor } from './inbox-page.ts';
import { inboxPropsOf } from './inbox-props.ts';
import { railOf } from './inbox-rows.ts';
import { type InboxState, mayAsOfScript, playInbox, scripts } from './inbox-scripts.ts';
import type { InboxAction } from './inbox-store.ts';
import { kindByName, noKinds } from './kinds-store.ts';
import { noLook } from './look-store.ts';
import { type Scene, shell, tap } from './scene-kit.ts';
import type { Common } from './screen-common.ts';

type Frame = 'phone' | 'tablet' | 'desktop' | 'admin';

const i18n = createI18n({ catalogs: [{ en, es }], locale: 'en' });

/** How a reply signs, with every signature as More › Layouts and signatures starts. */
export const sign = signerFor(noLook);

/** What the screens read, in a language: the network as the state has it. */
export function commonFor(net?: 'offline' | 'slow', locale: 'en' | 'es' = 'en'): Common {
  return {
    t: i18n.forLocale(locale),
    locale,
    load: net === 'slow' ? 'loading' : 'ready',
    offline: net === 'offline',
    onRetry: tap,
    go: () => tap,
    fmt: (n: number) => new Intl.NumberFormat(locale).format(n),
    money: (cents: number) => formatMoney(locale, cents, 'USD'),
    kindOf: (name: string) => kindByName(noKinds, name),
  } as Common;
}

/**
 * One scene of the Inbox inside the shell, from a state and, when a scene needs one more step
 * than its state, the actions after it.
 */
export function inboxScene(
  key: string,
  title: string,
  state: InboxState,
  frame: Frame = 'phone',
  more: InboxAction[] = [],
): Scene {
  const script = scripts[state];
  const { inbox, screen } = playInbox({ ...script, actions: [...script.actions, ...more] }, sign);
  const c = commonFor(script.net);
  const size = frame === 'phone' ? 'phone' : frame === 'tablet' ? 'tablet' : 'desktop';
  const mayAs = mayAsOfScript(script);
  return {
    key,
    title,
    surface: 'app',
    frame,
    view: 'ShellInboxView',
    props: {
      ...shell,
      ...inboxPropsOf(inbox, screen, size, sign, c, tap, mayAs),
      rail: railOf(inbox, c, tap),
    },
  } as Scene;
}
