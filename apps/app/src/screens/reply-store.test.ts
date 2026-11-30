import { describe, expect, it } from 'vitest';
import { novemberDeck } from '../../../../prototype/data/inbox-mail.ts';
import { signerFor } from '../../../../prototype/inbox-page.ts';
import { C, playInbox, scripts } from '../../../../prototype/inbox-scripts.ts';
import {
  type Inbox,
  type InboxAction,
  morning,
  reduceInbox,
} from '../../../../prototype/inbox-store.ts';
import { journeys } from '../../../../prototype/journeys.ts';
import { noLook } from '../../../../prototype/look-store.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { reduce } from '../../../../prototype/store.ts';

const sign = signerFor(noLook);
const play = (b: Inbox, ...actions: InboxAction[]) =>
  actions.reduce((x, a) => reduceInbox(x, a, sign), b);
const SEND: InboxAction = { type: 'inbox-send' };
const priya = (b: Inbox) => b.convs.find((x) => x.id === C.priya);
const replyTo = (b: Inbox) => b.drafts.find((d) => d.conv === C.priya);
const toPriya: InboxAction[] = [
  { type: 'inbox-open', id: C.priya },
  { type: 'inbox-draft', text: 'Hi Priya, the deck is attached.' },
];

describe('a reply carries a cc, files and a time (C-111, J10 step 3)', () => {
  it('Sam in Cc and the November deck go with her reply, and its draft is gone', () => {
    const ready = playInbox(scripts['inbox-reply-files'], sign).inbox;
    expect(replyTo(ready)).toMatchObject({ cc: ['Sam Okafor'], files: [novemberDeck] });
    const sent = play(ready, SEND);
    expect(priya(sent)?.messages.at(-1)).toMatchObject({
      from: 'maya',
      cc: ['Sam Okafor'],
      files: [novemberDeck],
    });
    expect(replyTo(sent)).toBeUndefined();
  });

  it('Bcc is never kept on the mail the others see; a chip comes off with a tap', () => {
    const b = play(
      morning,
      ...toPriya,
      { type: 'inbox-cc-field', field: 'bcc' },
      { type: 'inbox-cc-add', who: 'Sam Okafor' },
      { type: 'inbox-cc-field', field: 'cc' },
      { type: 'inbox-cc-type', text: 'ravi@example.com' },
      { type: 'inbox-cc-add', who: 'ravi@example.com' },
    );
    const ravi = replyTo(b)?.cc[0] ?? '';
    expect(ravi).not.toBe('');
    const off = play(b, { type: 'inbox-cc-remove', field: 'cc', who: ravi });
    expect(replyTo(off)).toMatchObject({ bcc: ['Sam Okafor'], cc: [] });
    const m = priya(play(off, SEND))?.messages.at(-1);
    expect(m?.cc).toBeUndefined();
    expect(JSON.stringify(m)).not.toContain('Sam Okafor');
  });

  it('a file still going up holds Send, and taking it off lets it go', () => {
    const up = play(morning, ...toPriya, { type: 'inbox-reply-attach', file: novemberDeck.id });
    expect(replyTo(up)?.files[0]?.uploading).toBe(true);
    expect(play(up, SEND).convs).toEqual(up.convs);
    const off = play(up, { type: 'inbox-reply-unattach', file: novemberDeck.id }, SEND);
    expect(priya(off)?.messages.at(-1)?.files).toBeUndefined();
  });

  it('Send later keeps it in Drafts until its time, and says when', () => {
    const at = '2026-11-21T14:00:00.000Z';
    const b = play(morning, ...toPriya, { type: 'inbox-reply-later', at }, SEND);
    expect(b.toast).toEqual({ kind: 'scheduled', until: at });
    expect(priya(b)?.messages).toEqual(priya(morning)?.messages);
    expect(replyTo(b)?.sendAt).toBe(at);
  });

  it('journey 10 step 3 plays as written: Sam in Cc, the deck, sent', () => {
    const j = journeys.find((x) => x.key === 'j10-inbox');
    let page = seed(j?.base ?? 'inbox-views');
    for (const step of j?.steps.slice(0, 4) ?? []) page = step.actions.reduce(reduce, page);
    expect(priya(page.inbox)?.messages.at(-1)).toMatchObject({
      from: 'maya',
      cc: ['Sam Okafor'],
      files: [novemberDeck],
    });
  });
});
