/**
 * Send one email from your product (C-137), as the app builds it from the routes: a template's call and
 * Last sent, her product's emails in Sent and opened read-only, and in a person's Recent beside their
 * conversations.
 */
import { createI18n } from '@buffcore/i18n';
import { describe, expect, it, vi } from 'vitest';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import type { Listed, Member } from './inbox-data.ts';
import { personOf } from './inbox-entries.ts';
import {
  type ProductSend,
  productAt,
  productPath,
  productRecent,
  productRow,
  productThread,
} from './inbox-product.ts';
import { dayOf, rowTime } from './inbox-words.ts';
import { newestFirst } from './inbox-written.ts';
import { recentOf } from './person-recent.ts';
import { lastSentOf, templateCallOf, templateSendOf } from './send-call.ts';

const t = createI18n({ catalogs: [{ en, es }], locale: 'en' }).forLocale('en');
const locale = 'en-US';
const now = Date.parse('2026-12-03T15:00:00Z');
const w = { t, locale, now };
const me = { id: 'm1', name: 'Maya Lin', first: 'Maya', role: 'owner' } as Member;

const send = (over: Partial<ProductSend> = {}): ProductSend => ({
  id: '0b6a1f0e-0000-4000-8000-000000000001',
  personId: '0b6a1f0e-0000-4000-8000-0000000000aa',
  template: { id: '0b6a1f0e-0000-4000-8000-0000000000bb', name: 'Password reset' },
  to: 'Tomas Rivera',
  from: 'hello@lumennotes.example',
  subject: 'Reset your password',
  body: 'Hi Tomas,\n\nHere is your link.',
  status: 'sent',
  why: '',
  balance: false,
  messageId: null,
  data: { reset_link: 'https://app.example.test/reset/1' },
  at: '2026-12-03T14:10:00Z',
  ...over,
});

const from = {
  name: 'Password reset',
  variables: [{ name: 'reset link', value: 'https://lumennotes.example/r/1' }],
  to: { email: 'tomas@example.com', name: 'Tomas Rivera' },
};

describe('a template’s call (C-137)', () => {
  it('has none on a template her product may not send', () => {
    const none = templateSendOf(w, { transactional: false, address: 'x', from, flows: [] });
    expect(none).toEqual({});
  });

  it('names the flows that already send it, and carries a new key whole', () => {
    const made = templateSendOf(w, {
      transactional: true,
      address: 'https://api.example/v1/ext/flows/send',
      from,
      flows: ['After payment'],
      newKey: 'rk_secret_1234',
    });
    expect(made.flows).toEqual({ names: 'After payment', count: 1 });
    expect(made.whole).toBe(true);
    expect(made.examples?.[0]?.copied).toContain('rk_secret_1234');
    expect(made.examples?.[0]?.copied).toContain('password-reset-1');
  });

  it('names stand-ins, not the order a flow receipted, until her product has sent it (C-144)', () => {
    const call = {
      address: 'https://api.example/v1/ext/flows/send',
      onCopy: vi.fn(),
      onNewKey: vi.fn(),
    };
    const known = new Map([
      ['email', { value: 'dana@example.com' }],
      ['full name', { value: 'Dana Kim' }],
    ]);
    const receipt = (over: { flows: string[]; called?: boolean }) =>
      templateCallOf(w, call, {
        name: 'Receipt',
        variables: [{ name: 'order total', value: '$24.00' }],
        known,
        transactional: true,
        sent: undefined,
        since: undefined,
        ...over,
      }).send.examples?.[0]?.copied ?? '';
    // The flow's own email: neither Dana nor her $24.00, which the flow already receipted.
    const flowsOwn = receipt({ flows: ['After payment'] });
    expect(flowsOwn).toContain('PERSON_EMAIL');
    expect(flowsOwn).toContain('ORDER_TOTAL');
    expect(flowsOwn).not.toContain('Dana');
    expect(flowsOwn).not.toContain('$24.00');
    // Her product's own send of it, or a template no flow sends: the preview's person and values.
    for (const over of [{ flows: ['After payment'], called: true }, { flows: [] }]) {
      const own = receipt(over);
      expect(own).toContain('dana@example.com');
      expect(own).toContain('$24.00');
    }
  });
});

describe('Last sent (C-137)', () => {
  const since = '2026-11-01T10:00:00Z';
  it('says nothing before the template is read', () => {
    expect(lastSentOf(w, { sent: undefined, since, transactional: true, now })).toBeUndefined();
  });

  it('counts her product’s sends and each flow’s, under one period', () => {
    const card = lastSentOf(w, {
      sent: {
        product: { at: '2026-12-03T14:10:00Z', count: 1200, to: 'Tomas Rivera' },
        flows: [{ id: 'f1', name: 'After payment', at: since, count: 3, to: null }],
      },
      since,
      transactional: true,
      now,
    });
    expect(card?.period).toBe('Since Nov 1');
    expect(card?.rows.map((r) => [r.label, r.count])).toEqual([
      ['From your product', '1,200'],
      ['From After payment', '3'],
    ]);
    expect(card?.rows[1]?.help).toContain(t('app.people.unnamed'));
  });

  it('says none yet on one her product may send, and nothing on one with no sends at all', () => {
    const empty = { product: null, flows: [] };
    const card = lastSentOf(w, { sent: empty, since, transactional: true, now });
    expect(card?.rows[0]).toMatchObject({ help: 'None yet', count: '0' });
    expect(lastSentOf(w, { sent: empty, since, transactional: false, now })).toBeUndefined();
  });
});

describe('her product’s emails in Sent (C-137)', () => {
  it('is a row with the template’s name, at the hour it went', () => {
    const row = productRow(send(), w);
    expect(row).toMatchObject({
      id: productPath(send().id),
      name: 'Tomas Rivera',
      subject: 'Reset your password',
      snippet: 'Hi Tomas,',
      product: 'Password reset',
    });
    expect(productAt(row.id)).toBe(send().id);
    expect(productAt(send().id)).toBeUndefined();
  });

  it('says someone, and no subject, for a forgotten person and an empty subject', () => {
    const row = productRow(send({ to: null, subject: '' }), w);
    expect(row.name).toBe(t('app.people.unnamed'));
    expect(row.subject).toBe(t('app.inbox.noSubject'));
  });

  it('opens read-only: one email from her product, from its address, that nobody holds', () => {
    const onBack = vi.fn();
    const view = productThread(send(), { ...w, me, business: 'Lumen Notes', onBack });
    expect(view.fromProduct).toBe(true);
    expect(view.holding).toEqual({ kind: 'nobody' });
    expect(view.composer.canReply).toBe(false);
    expect(view.person).toMatchObject({ name: 'Tomas Rivera', first: 'Tomas' });
    // Her business sent it, drawn as the workspace's mark, never her own face (C-144).
    const business = { name: 'Lumen Notes', mark: true };
    expect(view.entries[0]).toMatchObject({
      kind: 'message',
      from: 'team',
      who: business,
      product: 'Password reset',
      address: 'hello@',
    });
    expect(view.composer.fromWho).toEqual(business);
    view.onBack();
    expect(onBack).toHaveBeenCalledOnce();
  });

  it('puts the newest first, whichever sent it', () => {
    const rows = newestFirst([
      { at: '2026-12-01T10:00:00Z', row: 'older' },
      { at: '2026-12-03T10:00:00Z', row: 'newer' },
    ]);
    expect(rows).toEqual(['newer', 'older']);
  });
});

describe('her product’s emails in a person’s Recent (C-137)', () => {
  it('says why one waits, with the way to Balance only when money is why', () => {
    const money = productRecent(send({ status: 'held', balance: true }), w);
    expect(money.product).toEqual({
      template: 'Password reset',
      held: 'Held until you add money',
      addMoney: true,
    });
    const spam = productRecent(send({ status: 'held', why: 'It looks like spam' }), w);
    expect(spam.product).toEqual({ template: 'Password reset', held: 'It looks like spam' });
    const bare = productRecent(send({ status: 'held', subject: '' }), w);
    expect(bare.product?.held).toBe('Held: our checks found it looks like spam');
    expect(bare.words).toBe('Hi Tomas,');
    expect(productRecent(send(), w).product).toEqual({ template: 'Password reset' });
  });

  it('lists them beside conversations, newest first, counting only conversations', () => {
    const talk = {
      id: 'c1',
      personId: send().personId,
      holder: { memberId: 'm1' },
      last: { body: 'Thanks!\nMore', at: '2026-12-02T09:00:00Z' },
      createdAt: '2026-10-02T09:00:00Z',
    } as unknown as Listed;
    const got = recentOf(t, locale, [talk], [me], now, [send()]);
    expect(got.recent?.rows.map((r) => r.id)).toEqual([productPath(send().id), 'c1']);
    expect(got.recent?.count).toBe('1 conversation');
    expect(got.since).toBe('Talking since October');
  });

  it('says a conversation’s time as the Inbox’s row does, so one email has one time (C-144)', () => {
    const today = {
      id: 'c2',
      personId: send().personId,
      holder: null,
      last: { body: 'Thanks!', at: '2026-12-03T14:10:00Z' },
      createdAt: '2026-12-03T14:10:00Z',
    } as unknown as Listed;
    const [talked, sent] = recentOf(t, locale, [today], [me], now, [send()]).recent?.rows ?? [];
    expect(talked?.when).toBe(rowTime(locale, today.createdAt, now));
    expect(talked?.when).toBe(sent?.when);
  });

  it('lists only her product’s when they have never written, with no count', () => {
    const got = recentOf(t, locale, [], [me], now, [send()]);
    expect(got.recent?.rows).toHaveLength(1);
    expect(got.recent?.count).toBeUndefined();
    expect(got.since).toBeUndefined();
    expect(recentOf(t, locale, [], [me], now)).toEqual({});
  });
});

describe('Talking since, beside a thread (C-144)', () => {
  const read = {
    thread: { name: 'Tomas Rivera', peer: 'tomas@example.com' },
    items: [{ direction: 'in', at: '2026-11-20T10:00:00Z' }],
  } as unknown as Parameters<typeof personOf>[0];
  const words = { ...w, members: [me] };

  it('counts from their first conversation, whichever it is', () => {
    const got = personOf(read, { firstAt: '2026-10-02T09:00:00Z' }, words);
    expect(got.since).toBe(dayOf(locale, '2026-10-02T09:00:00Z'));
    expect(got).not.toHaveProperty('firstAt');
  });

  it('counts from this one when it is their first, or when their others are not read', () => {
    expect(personOf(read, { firstAt: '2026-11-25T09:00:00Z' }, words).since).toBe(
      dayOf(locale, '2026-11-20T10:00:00Z'),
    );
    expect(personOf(read, {}, words).since).toBe(dayOf(locale, '2026-11-20T10:00:00Z'));
  });
});
