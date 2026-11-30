import { describe, expect, it } from 'vitest';
import { listOf } from '../../../../prototype/inbox-model.ts';
import { signerFor } from '../../../../prototype/inbox-page.ts';
import { C } from '../../../../prototype/inbox-scripts.ts';
import {
  type Inbox,
  type InboxAction,
  morning,
  reduceInbox,
} from '../../../../prototype/inbox-store.ts';
import { noLook } from '../../../../prototype/look-store.ts';
import { addressOf, fileViewOf, mailOf, sizeOf } from '../../../../prototype/mail-props.ts';
import { commonFor } from '../../../../prototype/scenes-inbox-kit.ts';

const sign = signerFor(noLook);
const play = (b: Inbox, ...actions: InboxAction[]) =>
  actions.reduce((x, a) => reduceInbox(x, a, sign), b);
const c = commonFor();
const conv = (b: Inbox, id: string) => b.convs.find((x) => x.id === id);
const mail = (b: Inbox, id: string, net?: 'offline') => {
  const x = conv(b, id);
  const m = x?.messages.at(-1);
  return x && m ? mailOf(m, x, b, commonFor(net)) : undefined;
};

describe('how an email reads (C-112)', () => {
  it('a newsletter is clean blocks; its links say the address they really go to', () => {
    const m = mail(morning, C.letter);
    expect(m?.blocks.map((x) => x.kind)).toContain('heading');
    const link = m?.blocks.find((x) => x.kind === 'link');
    expect(link && 'address' in link ? link.address : '').toBe('smallteams.example/issues/48');
    expect(addressOf('https://smallteams.example/?ref=mail')).toBe('smallteams.example');
  });

  it('pictures wait for an unknown sender until she shows them, this once or always', () => {
    expect(mail(morning, C.letter)?.images).toBe('waiting');
    const once = play(morning, { type: 'inbox-images', message: 'n1' });
    expect(mail(once, C.letter)?.images).toBe('shown');
    const always = play(morning, { type: 'inbox-trust', address: 'letter@smallteams.example' });
    expect(mail(always, C.letter)?.images).toBe('shown');
    expect(always.toast).toEqual({ kind: 'trusted', name: 'The Small Teams Letter' });
    expect(mail(morning, C.letter, 'offline')?.images).toBe('offline');
  });

  it('pictures from someone the team has written to show', () => {
    expect(mail(morning, C.wen)?.images).toBe('shown');
  });

  it('a long email shows its start; the whole message is a tap away', () => {
    expect(mail(morning, C.letter)?.clipAt).toBe(4);
    const whole = play(morning, { type: 'inbox-whole', message: 'n1' });
    expect(mail(whole, C.letter)?.clipAt).toBeUndefined();
  });

  it('a reply folds the history it repeats, and a tap opens and folds it', () => {
    expect(mail(morning, C.jamal)?.quotedOpen).toBe(false);
    const open = play(morning, { type: 'inbox-quoted', message: 'j3' });
    expect(mail(open, C.jamal)?.quotedOpen).toBe(true);
    expect(mail(play(open, { type: 'inbox-quoted', message: 'j3' }), C.jamal)?.quotedOpen).toBe(
      false,
    );
  });

  it('a PDF or a picture opens in the viewer; any other file is saved', () => {
    const pdf = play(
      morning,
      { type: 'inbox-open', id: C.wen },
      {
        type: 'inbox-file',
        message: 'w2',
        file: 'wf1',
      },
    );
    const x = conv(pdf, C.wen);
    expect(x && fileViewOf(pdf, x, c)?.name).toBe('Contractor agreement, final.pdf');
    expect(mail(pdf, C.wen)?.files?.find((f) => f.id === 'wf1')?.open).toBe(true);
    expect(play(pdf, { type: 'inbox-file-close' }).read.file).toBeNull();
    const sheet = play(morning, { type: 'inbox-file', message: 'w2', file: 'wf3' });
    expect(sheet.read.file).toBeNull();
    expect(sheet.toast).toEqual({ kind: 'saved', name: 'Invoice schedule.xlsx' });
  });

  it('sizes are in her language', () => {
    expect(sizeOf(c, 18_432)).toBe('18 kB');
    expect(sizeOf(c, 1_468_006)).toBe('1.4 MB');
    expect(sizeOf(commonFor(undefined, 'es'), 1_468_006)).toBe('1,4 MB');
  });

  it('a sender the provider could not confirm is said, with the domain', () => {
    expect(mail(morning, C.paypal)?.unconfirmed).toBe('paypal.example');
  });
});

describe('Spam (C-112)', () => {
  it('waits in Spam, in no other view', () => {
    expect(listOf(morning.convs, 'spam', 'maya').map((x) => x.id)).toEqual(
      expect.arrayContaining([C.paypal, C.leo]),
    );
    expect(listOf(morning.convs, 'everything', 'maya').map((x) => x.id)).not.toContain(C.leo);
  });

  it('Not spam moves it back and lets that sender in from now on, with Undo', () => {
    const b = play(morning, { type: 'inbox-not-spam', ids: [C.leo] });
    expect(conv(b, C.leo)?.state).toBe('open');
    expect(b.read.notSpam).toEqual(['leo.marsh@example.com']);
    expect(listOf(b.convs, 'shared', 'maya').map((x) => x.id)).toContain(C.leo);
    expect(b.toast).toEqual({ kind: 'not-spam', name: 'Leo Marsh', count: 1 });
    const undone = play(b, { type: 'inbox-undo' });
    expect(conv(undone, C.leo)?.state).toBe('spam');
    expect(undone.read.notSpam).toEqual([]);
  });

  it('a bulk Not spam from the list moves every one chosen', () => {
    const b = play(morning, { type: 'inbox-not-spam', ids: [C.leo, C.paypal] });
    expect(listOf(b.convs, 'spam', 'maya')).toEqual([]);
    expect(b.toast).toMatchObject({ kind: 'not-spam', count: 2 });
  });
});
