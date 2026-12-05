// Send one email from your product (C-137): the call to copy on Sources and on a template, which key
// goes in it, what it costs and what Reach answers, Last sent over one period, and the email in the
// person's Recent (held until she adds money) and in Sent; drawn from the scenes' own props, and
// played on the store.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { events as c009 } from '../../../../prototype/data/people.ts';
import {
  productSends,
  productWeek,
  tomasHeld,
  tomasReset,
} from '../../../../prototype/data/product-sends.ts';
import { byName } from '../../../../prototype/data/roster.ts';
import { sendOf } from '../../../../prototype/data/sends.ts';
import { templateById } from '../../../../prototype/data/templates.ts';
import { sentRowsOf } from '../../../../prototype/folder-rows.ts';
import { inboxPropsOf } from '../../../../prototype/inbox-props.ts';
import { commonFor, sign } from '../../../../prototype/scenes-inbox-kit.ts';
import { seed } from '../../../../prototype/seeds.ts';
import {
  lastNow,
  previewNow,
  productRowsFor,
  sendNow,
} from '../../../../prototype/send-one-now.ts';
import {
  monthly,
  receipt,
  reset,
  resetApp,
  resetCounted,
  resetSent,
  sourcesSend,
  tomasHeldPage,
  tomasPage,
} from '../../../../prototype/send-one-scene-props.ts';
import { type Action, reduce } from '../../../../prototype/store.ts';
import { saveNote, variablesNow } from '../../../../prototype/templates-facts.ts';
import { entriesOf, personOf } from '../../../../prototype/thread-entries.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { EventsView } from './EventsView.tsx';
import { InboxListView } from './InboxListView.tsx';
import { PersonView, type PersonViewProps } from './PersonView.tsx';
import { dataOf, sendExamples, YOUR_KEY } from './send-example.ts';
import { SizeProvider } from './size.tsx';
import { TemplateView, type TemplateViewProps } from './TemplateView.tsx';

function show(ui: ReactNode) {
  const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}
const play = (page: ReturnType<typeof seed>, ...actions: Action[]) => actions.reduce(reduce, page);
const bodyOf = (curl: string) =>
  JSON.parse(curl.slice(curl.indexOf("'") + 1, curl.lastIndexOf("'")));
const common = () => commonFor();

const ADDRESS = 'https://api.reach.example/v1/ext/flows/send';
const DANA = { email: byName('Dana Kim')?.email, name: 'Dana Kim' };
const call = {
  template: 'Password reset',
  to: { email: 'dana.kim@example.com', name: 'Dana Kim' },
  data: { reset_link: 'https://lumennotes.example/reset/k7Qm' },
  idempotencyKey: 'reset-k7Qm',
};
const TOMAS = byName('Tomas Rivera')?.id ?? '';

describe('the call to copy (C-137)', () => {
  it('posts the key, the template, the person, the data and its own key, in curl and from her server', () => {
    const [curl, fetch] = sendExamples(ADDRESS, call);
    expect(curl?.shown.split('\n')[0]).toBe(`curl -X POST ${ADDRESS} \\`);
    expect(bodyOf(curl?.copied ?? '')).toEqual({ key: YOUR_KEY, ...call });
    expect(fetch?.shown).toMatch(
      /^await fetch\("https:\/\/api\.reach\.example\/v1\/ext\/flows\/send"/,
    );
  });

  it('carries her whole key only when she just made it, shown as it is copied', () => {
    const [curl] = sendExamples(ADDRESS, call, 'rn_new');
    expect(bodyOf(curl?.copied ?? '').key).toBe('rn_new');
    expect(curl?.shown).toBe(curl?.copied);
  });

  it('sends as data only what Reach doesn’t fill itself, named as her product sends it', () => {
    expect(
      dataOf([
        { name: 'first name', value: 'Dana' },
        { name: 'order total', value: '$24.00' },
        { name: 'product', value: 'Lumen Notes' },
        { name: 'reset link', value: 'https://lumennotes.example/reset/k7Qm' },
      ]),
    ).toEqual({ order_total: '$24.00', reset_link: 'https://lumennotes.example/reset/k7Qm' });
  });
});

/** On a phone, Sources keeps its code behind "Show the code" (C-135): open every one. */
const unfold = () => {
  for (const button of screen.queryAllByText('Show the code')) fireEvent.click(button);
};

describe('Sources with the call (C-137)', () => {
  const view = (extra: Partial<Parameters<typeof EventsView>[0]> = {}) => {
    show(<EventsView {...sourcesSend()} onBack={vi.fn()} onClose={vi.fn()} {...extra} />);
    unfold();
  };

  it('says in one line what it sends, from where and what each costs, and labels the answer', () => {
    view();
    expect(screen.getByText('Your product')).toBeTruthy();
    expect(
      screen.getByText(
        /^Your server makes this call to send one receipt, code or reset to one person\. Each costs about \$0\.0001, the same as all your emails\.$/,
      ),
    ).toBeTruthy();
    expect(screen.getByText('We answer at once')).toBeTruthy();
    expect(screen.getByText('Then ask how it went: sent, or held and why')).toBeTruthy();
    expect(screen.getByText('{ id, status: "queued" }')).toBeTruthy();
    expect(screen.getByText('POST /v1/ext/flows/send/status { key, id }')).toBeTruthy();
    // Both wells name the way she sends from her server for what it is.
    expect(screen.getAllByText('Your server')).toHaveLength(2);
  });

  it('copies a reset with YOUR_KEY, says it is the key her product has, and has one new key', () => {
    const onCopy = vi.fn();
    view({ onCopy });
    fireEvent.click(screen.getByRole('button', { name: 'Copy the call' }));
    expect(bodyOf(onCopy.mock.calls[0]?.[0])).toEqual({ key: YOUR_KEY, ...call, to: DANA });
    expect(
      screen.getByText('YOUR_KEY is the key your product already sends events with.'),
    ).toBeTruthy();
    // The key card's is the page's one way to a new key.
    expect(screen.getAllByText('Make a new key')).toHaveLength(1);
  });

  it('right after a new key, both examples carry it whole and say it shows once', () => {
    const onCopy = vi.fn();
    show(
      <EventsView
        {...sourcesSend(c009.madeKey)}
        onBack={vi.fn()}
        onClose={vi.fn()}
        onCopy={onCopy}
      />,
    );
    unfold();
    fireEvent.click(screen.getByRole('button', { name: 'Copy the call' }));
    expect(bodyOf(onCopy.mock.calls[0]?.[0]).key).toBe(c009.madeKey);
    expect(screen.queryByText(/YOUR_KEY/)).toBeNull();
    expect(
      screen.getByText('Your new key is in it. Copy it now: we show it only once.'),
    ).toBeTruthy();
  });
});

const tpl = (p: object) => ({ ...p, onBack: vi.fn() }) as unknown as TemplateViewProps;

describe('a template’s own call and Last sent (C-137)', () => {
  it('gives her Password reset its own call: its name, a sample person, its link as data', () => {
    const onCopy = vi.fn();
    show(<TemplateView {...tpl(reset)} onCopy={onCopy} />);
    expect(screen.getByText('Send from your product')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Copy the call' }));
    expect(bodyOf(onCopy.mock.calls[0]?.[0])).toEqual({ key: YOUR_KEY, ...call, to: DANA });
    expect(screen.getByText('From your product')).toBeTruthy();
    expect(screen.getByText('None yet')).toBeTruthy();
    expect(
      screen.getByText('Live for your product’s sends as soon as you save. You can go back.'),
    ).toBeTruthy();
  });

  it('says a new key stops the old one, and asks first', () => {
    const onNewKey = vi.fn();
    show(<TemplateView {...tpl(reset)} onNewKey={onNewKey} />);
    expect(screen.getByText(/Lost it\? A new key stops the old one at once\.$/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Make a new key' }));
    expect(screen.getByText('Make a new key?')).toBeTruthy();
    expect(onNewKey).not.toHaveBeenCalled();
    const sure = screen.getAllByRole('button', { name: 'Make a new key' });
    fireEvent.click(sure[sure.length - 1] as HTMLElement);
    expect(onNewKey).toHaveBeenCalledOnce();
  });

  it('with a key just made, carries it whole for her server and offers no other', () => {
    show(<TemplateView {...tpl(resetApp)} />);
    expect(screen.getByText(/"key": "rn_test_sample_key_3f9a"/)).toBeTruthy();
    expect(
      screen.getByText('Your new key is in it. Copy it now: we show it only once.'),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Make a new key' })).toBeNull();
  });

  it('counts her product’s sends under one period, and the call names whom the preview shows', () => {
    const onCopy = vi.fn();
    show(<TemplateView {...tpl(resetSent)} onCopy={onCopy} />);
    expect(screen.getByText('Since Nov 14')).toBeTruthy();
    // Said from the inbox's now, as Sent and the thread say it: one email, one time (C-144).
    expect(screen.getByText(/^The last to Tomas Rivera, Nov 18,\s4:19\sAM$/)).toBeTruthy();
    expect(screen.getByText(String(productSends.length))).toBeTruthy();
    expect(screen.getByText(/^Filled in from your product’s send to Tomas Rivera/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Copy the call' }));
    expect(bodyOf(onCopy.mock.calls[0]?.[0])).toMatchObject({
      to: tomasReset.to,
      data: tomasReset.data,
      idempotencyKey: tomasReset.idempotencyKey,
    });
  });

  it('on her Receipt, names the flow that already sends it before the call, with no paid order', () => {
    const onCopy = vi.fn();
    show(<TemplateView {...tpl(receipt)} onCopy={onCopy} />);
    expect(
      screen.getByText(
        'Receipt for every paid order already sends this. Send it from your product only for what that flow doesn’t cover.',
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Copy the call' }));
    const call = bodyOf(onCopy.mock.calls[0]?.[0]);
    expect(call.idempotencyKey).toBe('invoice-1056');
    // An invoice for someone the flow never receipted, for an amount no paid order had (C-144).
    expect(call.to.name).toBe('Ravi Menon');
    expect(call.data).toEqual({ order_total: '$480.00' });
    const paid = sendOf('receipt')?.to ?? [];
    expect(paid).not.toContain(byName('Ravi Menon')?.id);
    expect(screen.getByText('The last to Dana Kim, 4:12 AM')).toBeTruthy();
  });

  it('has no call and no card on a newsletter, only why in one line', () => {
    show(<TemplateView {...tpl(monthly)} />);
    expect(screen.getByText(/^Your product can’t send this one itself:/)).toBeTruthy();
    expect(screen.queryByText('Send from your product')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Copy the call' })).toBeNull();
  });
});

describe('the email in the person’s Recent (C-137)', () => {
  const page = (p: object) =>
    ({ ...p, onMerge: vi.fn(), onUndoMerge: vi.fn() }) as unknown as PersonViewProps;

  it('says it came from her product, at Sent’s time for it, and isn’t counted as a conversation', () => {
    show(<PersonView {...page(tomasPage(tomasReset))} />);
    expect(screen.getByText('Reset your password')).toBeTruthy();
    expect(screen.getByText('From your product · Password reset')).toBeTruthy();
    // The inbox's now is Friday: Sent says Wednesday's reset "Wed", and so does his Recent (C-144).
    expect(screen.getByText('Wed')).toBeTruthy();
    expect(screen.getByText('1 conversation')).toBeTruthy();
  });

  it('says it waits until she adds money, with the way to Balance', () => {
    const onAddMoney = vi.fn();
    const p = tomasHeldPage(tomasHeld);
    show(<PersonView {...page({ ...p, recent: { ...p.recent, onAddMoney } })} />);
    expect(screen.getByText('Held until you add money')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add money' }));
    expect(onAddMoney).toHaveBeenCalledOnce();
  });
});

describe('one model for her product’s sends (C-137)', () => {
  it('counts the same sends on Last sent, the templates list and Tomas’s Recent', () => {
    expect(productWeek.to).toHaveLength(productSends.length);
    expect(new Set(productWeek.to).size).toBe(productSends.length);
    expect(productWeek.at).toBe(tomasReset.at);
    expect(productWeek.to.at(-1)).toBe(TOMAS);
    const both = lastWith(productSends.length);
    const rows = resetCounted.list.groups.flatMap((g) => g.rows);
    expect(rows.find((r) => r.id === 'reset')?.last).toContain(`${both} sent`);
    expect(resetSent.lastSent?.rows[0]?.count).toBe(String(productSends.length));
  });

  it('plays in the prototype’s app: the resets reach Sent, Tomas’s page and the list', () => {
    const before = play(seed('section-reaches'), { type: 'go', screen: 'events' });
    const rec = templateById('reset');
    expect(rec && lastNow(before, rec)).toBeUndefined();
    const after = play(before, { type: 'emails-went', send: productWeek });
    expect(rec && lastNow(after, rec)?.count).toBe(productSends.length);
    const c = common();
    // Tomas's Recent lists the conversation Sent holds, and opens it there.
    const [row] = productRowsFor(after, c, 'Tomas Rivera');
    expect(row?.row.product?.template).toBe('Password reset');
    const sent = sentRowsOf({ ...after.inbox, view: 'sent' }, c);
    const his = sent.find((r) => r.id === row?.row.id);
    expect(his?.product).toBe('Password reset');
    // One email, one time: his Recent says it as Sent's row does, from the inbox's clock (C-144).
    expect(row?.row.when).toBe(his?.time);
    const opened = play(
      after,
      { type: 'inbox-view', view: 'sent' },
      { type: 'inbox-open', id: row?.row.id ?? '' },
    );
    expect(opened.screen).toBe('inbox-thread');
    // Not one of his conversations: the thread's person panel counts the one he has.
    const conv = opened.inbox.convs.find((x) => x.id === row?.row.id);
    expect(conv && personOf(conv, opened.inbox, c).conversations).toBe(
      String(opened.inbox.convs.filter((x) => x.with === 'Tomas Rivera').length - 1),
    );
    // Her business sent it: the workspace's mark, never a face like a teammate's (C-144).
    const mail = conv
      ? entriesOf(conv, opened.inbox, c).find((e) => e.kind === 'message')
      : undefined;
    expect(mail?.who).toEqual({ name: 'Lumen Notes', mark: true });
  });

  it('fills a template’s preview and call from her product’s last send, in the app (C-144)', () => {
    const c = common();
    const open = (page: ReturnType<typeof seed>) => {
      const opened = play(page, { type: 'tpl-open', id: 'reset' });
      const rec = templateById('reset');
      const preview = previewNow(
        opened,
        c,
        'reset',
        variablesNow(opened.reaches.tpl, c, rec?.trigger),
      );
      return { preview, send: sendNow(opened, c, rec, preview.last) };
    };
    // Before her product sends one, the sample: Dana, and no line about a send.
    const before = open(seed('section-reaches'));
    expect(before.preview.previewFrom).toBeUndefined();
    expect(before.preview.variables.find((v) => v.name === 'first name')?.value).toBe('Dana');
    // Its link comes from her product's call, never "the event your product sends".
    expect(before.preview.variables.find((v) => v.name === 'reset link')?.source).toBe(
      'From your product’s call',
    );
    const after = open(play(seed('section-reaches'), { type: 'emails-went', send: productWeek }));
    expect(after.preview.previewFrom).toMatch(
      /^Filled in from your product’s send to Tomas Rivera, Nov 18,\s4:19\sAM\.$/,
    );
    const values = Object.fromEntries(after.preview.variables.map((v) => [v.name, v.value]));
    expect(values).toMatchObject({
      'first name': 'Tomas',
      'reset link': tomasReset.data.reset_link,
    });
    expect(bodyOf(after.send.examples?.[0]?.copied ?? '')).toMatchObject({
      to: tomasReset.to,
      idempotencyKey: tomasReset.idempotencyKey,
    });
  });

  it('opens each template with what her product may send, and says what Save changes', () => {
    const page = seed('section-reaches');
    const c = common();
    expect(sendNow(page, c, templateById('monthly'))).toEqual({});
    expect(sendNow(page, c, templateById('reset')).flows).toBeUndefined();
    expect(sendNow(page, c, templateById('receipt')).flows?.names).toBe(
      'Receipt for every paid order',
    );
    const receiptRec = templateById('receipt');
    expect(receiptRec && saveNote(page, c, receiptRec)).toBe(
      'Live for Receipt for every paid order and your product’s sends as soon as you save. You can go back.',
    );
  });

  it('keeps all of Sent, shows it by who sent it, and opens it that way each time (C-144)', () => {
    const c = common();
    // The morning after her update, her team's mail in Sent, then her product's resets.
    const after = play(
      seed('inbox-sent-view'),
      { type: 'emails-went', send: productWeek },
      { type: 'inbox-view', view: 'sent' },
    );
    const rows = (page: ReturnType<typeof seed>) => sentRowsOf(page.inbox, c);
    const all = rows(after);
    expect(all.some((r) => r.product) && all.some((r) => !r.product)).toBe(true);
    const mine = play(after, { type: 'inbox-sent-by', by: 'product' });
    expect(rows(mine).length).toBeGreaterThan(0);
    expect(rows(mine).every((r) => r.product)).toBe(true);
    const team = play(after, { type: 'inbox-sent-by', by: 'team' });
    expect(rows(team).some((r) => r.product)).toBe(false);
    // Opened again, Sent shows all of it, until she makes Your product how it opens.
    const again = (page: ReturnType<typeof seed>) =>
      play(page, { type: 'inbox-view', view: 'for-me' }, { type: 'inbox-view', view: 'sent' });
    expect(rows(again(mine))).toHaveLength(all.length);
    const made = play(mine, { type: 'inbox-sent-default' });
    expect(rows(again(made))).toHaveLength(rows(mine).length);
    // Unchecked again, Sent opens on all of it.
    expect(rows(again(play(made, { type: 'inbox-sent-default' })))).toHaveLength(all.length);
    // Drawn: the filter where Kind sits, nothing over the rows, and the menu's last row.
    const dispatch = vi.fn();
    const drawn = (page: ReturnType<typeof seed>) => {
      const open = play(page, { type: 'inbox-kind-menu', open: true });
      const pane = inboxPropsOf(open.inbox, 'inbox-view', 'phone', sign, c, dispatch).pane;
      if (pane.kind !== 'list') throw new Error('Sent’s list');
      return show(<InboxListView {...pane.props} />);
    };
    const { unmount } = drawn(mine);
    expect(screen.getByRole('button', { name: 'Sent by: Your product' })).toBeTruthy();
    const keep = screen.getByRole('checkbox', { name: 'Open Sent like this each time' });
    expect(keep.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(keep);
    expect(dispatch).toHaveBeenCalledWith({ type: 'inbox-sent-default' });
    expect(dispatch).not.toHaveBeenCalledWith({ type: 'inbox-kind-menu', open: false });
    unmount();
    drawn(made);
    expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('true');
  });

  it('says every new word in Spanish too', () => {
    const keys = Object.keys(en).filter(
      (k) =>
        k.startsWith('app.sendOne.') ||
        k.startsWith('app.tpl.send.') ||
        k.startsWith('app.tpl.lastSent') ||
        k.startsWith('app.tpl.saveNote.call') ||
        k.startsWith('app.person.recent.') ||
        k === 'app.thread.fromProduct' ||
        k.startsWith('app.inbox.sent.') ||
        k === 'app.events.example.key' ||
        k.startsWith('prototype.jSendOne'),
    );
    expect(keys.length).toBeGreaterThan(25);
    for (const k of keys) expect(es[k as keyof typeof es], k).toBeTruthy();
  });
});

/** Her reset's sends in all: none before her product's, so the list counts only those. */
const lastWith = (n: number) => (templateById('reset')?.last?.count ?? 0) + n;
