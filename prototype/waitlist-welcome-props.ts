/**
 * Welcome them when they join (C-136), on the waitlist's playbook page: what her welcome does in
 * one line (not made yet, off, on and how many it welcomed, by name when it is one) and its one
 * button. Before it is made, the button opens its sheet: the welcome as it arrives, who gets it
 * and what it costs, and Turn it on, which makes it on in one step. Once made, it opens the flow.
 */
import type { WaitlistPartsProps } from '../apps/app/src/screens/WaitlistParts.tsx';
import { perEmail } from './data/facts.ts';
import { WAITLIST_WELCOME, welcomeTemplate } from './data/start-flows.ts';
import { emailParts } from './email-parts.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';
import { confirmedOf } from './waitlist-store.ts';

type Welcome = NonNullable<WaitlistPartsProps['welcome']>;

/** On: "Priya welcomed at #249" when the one it welcomed gave a name, else how many it welcomed. */
function onLine(page: Page, c: Common, sent: number): string {
  const w = page.reaches.waitlist;
  const name = w.visit === 'confirmed' ? w.first.trim() : '';
  if (sent === 1 && name) {
    return c.t('app.waitlist.welcome.onNamed', { name, place: c.fmt(confirmedOf(w)) });
  }
  return c.t('app.waitlist.welcome.on', { n: sent });
}

/** The welcome's sheet, while it is open: its email with each variable a chip, and who gets it. */
function sheetOf(page: Page, c: Common, dispatch: Dispatch): Welcome['sheet'] {
  if (!page.reaches.waitlist.welcoming) return undefined;
  const v = welcomeTemplate.versions[0];
  return {
    email: {
      ...emailParts(page, c, welcomeTemplate.line, true),
      from: welcomeTemplate.line,
      subject: v?.subject ?? '',
      body: v?.body ?? '',
    },
    who: c.t('app.waitlist.welcome.who'),
    detail: c.t('app.waitlist.welcome.detail', { rate: perEmail(c.locale) }),
    disabled: page.net === 'offline',
    onTurnOn: () => dispatch({ type: 'flows-welcome-on' }),
    onClose: () => dispatch({ type: 'flows-welcome-close' }),
  };
}

export function welcomeOf(page: Page, c: Common, dispatch: Dispatch): Welcome {
  const f = page.reaches.flows.list.find((x) => x.id === WAITLIST_WELCOME);
  if (!f) {
    return {
      line: c.t('app.waitlist.welcome.none'),
      action: c.t('app.waitlist.welcome.action'),
      onOpen: () => dispatch({ type: 'flows-welcome-sheet' }),
      sheet: sheetOf(page, c, dispatch),
    };
  }
  return {
    line: f.status === 'off' ? c.t('app.waitlist.welcome.off') : onLine(page, c, f.sent),
    action: c.t('app.waitlist.welcome.open'),
    onOpen: () => dispatch({ type: 'flows-waitlist-welcome' }),
  };
}
