/**
 * The inbox slice on the page (C-020): its actions go to `inbox-store.ts`, and the page takes the
 * slice back with the screen it moves to. A reply signs with the line's signature when the shared
 * address has one (support@), else with the person's own, as More › Layouts and signatures keeps
 * them (C-088). Every email a teammate sends as an owner, a reply or a new one, is a use in the
 * owner's record (C-113), and the yes is judged on the inbox's own clock.
 */
import { INBOX_DOMAIN, mates } from './data/inbox.ts';
import { signatures } from './data/look.ts';
import { SAM_ID } from './data/send-as.ts';
import { landInbox } from './inbox-lands.ts';
import { type Inbox, type InboxAction, reduceInbox, type Signer } from './inbox-store.ts';
import { type LookSlice, signatureNow } from './look-store.ts';
import { activeGrant, reduceSendAs, type SendAs } from './sendas-store.ts';
import type { Action, Page } from './store.ts';
import type { MayAs } from './write-model.ts';

export const isInbox = (a: Action): a is InboxAction => a.type.startsWith('inbox-');

/** The signature a reply from `address` ends with, by whoever sends it, with any edit she saved. */
export function signerFor(look: LookSlice): Signer {
  const byOwner = (name: string) => signatures.find((s) => s.owner.name === name);
  return (address, me) => {
    const line = byOwner(`${address}@${INBOX_DOMAIN}`);
    const own = byOwner(mates[me].name);
    const id = line?.id ?? own?.id;
    return id ? (signatureNow(look, id) ?? '') : '';
  };
}

export const signerOf = (page: Page): Signer => signerFor(page.reaches.look);

/**
 * The yes Maya gave on Lines for Sam to send as her (C-113), while it is in force at `now`: the
 * new email offers her address in From, and a reply on her own mail goes as her, only then.
 */
export function mayAsFor(sendAs: SendAs, now: string): MayAs {
  return (line, me) => {
    const g = me === 'sam' ? activeGrant(sendAs, line, now) : undefined;
    return g && g.member === SAM_ID ? { until: g.until } : undefined;
  };
}

/** The yes on the inbox's clock: the one the composer and sending read. */
export const mayAsOf = (page: Page): MayAs => mayAsFor(page.sendAs, page.inbox.now);

/** The team member's id on Lines, for someone on the inbox's team. */
const memberOf = { sam: SAM_ID } as const;

/** What went as an owner since `before`: each a use under the yes (or a try, if none held). */
export function usesIn(sendAs: SendAs, before: Inbox, after: Inbox): SendAs {
  const had = new Set(before.convs.flatMap((c) => c.messages.map((m) => m.id)));
  const was = new Set(before.convs.map((c) => c.id));
  let next = sendAs;
  for (const c of after.convs) {
    // A reply's subject is the conversation's, answered; a new email's is its own.
    const subject = was.has(c.id) ? `Re: ${c.subject.replace(/^Re:\s*/u, '')}` : c.subject;
    for (const m of c.messages) {
      if (had.has(m.id) || !m.as || m.from !== 'sam') continue;
      next = reduceSendAs(
        next,
        { type: 'sendas-send', line: c.to, member: memberOf[m.from], to: c.with, subject },
        after.now,
      );
    }
  }
  return next;
}

export function reduceInboxPage(page: Page, action: InboxAction): Page {
  const after = reduceInbox(page.inbox, action, signerOf(page), mayAsOf(page));
  const { inbox, screen } = landInbox(action, page.inbox, after, page.screen);
  const sendAs = usesIn(page.sendAs, page.inbox, inbox);
  return { ...page, inbox, screen, sendAs, fault: false };
}
