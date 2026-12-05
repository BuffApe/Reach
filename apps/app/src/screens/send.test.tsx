import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SEND_CENTS } from '../../../../prototype/data/facts.ts';
import { UPDATE_TAKEN } from '../../../../prototype/data/ledger.ts';
import { costCents, DRAFT_CENTS } from '../../../../prototype/data/update.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { gateNow, gateOf } from '../../../../prototype/send-gate.ts';
import { type Action, reduce } from '../../../../prototype/store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { HomeView } from './HomeView.tsx';
import { SendView, type SendViewProps } from './SendView.tsx';
import {
  ShellSendView,
  ShellUpdateCardView,
  ShellUpdatePeopleView,
  ShellUpdateResultsView,
  ShellUpdateView,
} from './shell-send-views.tsx';
import { SizeProvider } from './size.tsx';
import { type CardFacts, UpdateCardView, type UpdateCardViewProps } from './UpdateCardView.tsx';
import { UpdatePeopleView, type UpdatePeopleViewProps } from './UpdatePeopleView.tsx';
import { UpdateResultsView, type UpdateResultsViewProps } from './UpdateResultsView.tsx';
import { UpdateView, type UpdateViewProps } from './UpdateView.tsx';

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};
const tap = (words: string) => fireEvent.click(screen.getByText(words));
const shell = { balance: '$1.99', onSelect: noop };

const entry: SendViewProps = {
  intent: 'Tell my beta users the CSV export is live.',
  recent: [
    { id: 'current', subject: 'The CSV export is live', status: 'scheduled', help: 'Tomorrow' },
    { id: 'past', subject: 'Dark mode is here', status: 'sent', help: 'Sent to 212 people' },
  ],
  onIntent: noop,
  onDraft: noop,
  onOpen: noop,
};

describe('SendView (C-013)', () => {
  it('drafts what she typed, and opens an update from the list', () => {
    const onDraft = vi.fn();
    const onOpen = vi.fn();
    show(<SendView {...entry} onDraft={onDraft} onOpen={onOpen} />);
    tap('Draft it');
    expect(onDraft).toHaveBeenCalledOnce();
    tap('The CSV export is live');
    expect(onOpen).toHaveBeenCalledWith('current');
    // Where it stands is a word at the row's end, never a chip.
    expect(screen.getByText('Scheduled')).toBeTruthy();
    expect(screen.getByText('Sent')).toBeTruthy();
  });

  it('is one quiet field with no label, three lines from the start, and Return never drafts', () => {
    const onIntent = vi.fn();
    const onDraft = vi.fn();
    show(<SendView {...entry} intent="" onIntent={onIntent} onDraft={onDraft} />);
    const field = screen.getByPlaceholderText('What do you want to tell people?');
    expect(field.tagName).toBe('TEXTAREA');
    expect(field.getAttribute('rows')).toBe('3');
    fireEvent.change(field, { target: { value: 'Hello' } });
    expect(onIntent).toHaveBeenCalledWith('Hello');
    fireEvent.keyDown(field, { key: 'Enter', code: 'Enter', keyCode: 13 });
    expect(onDraft).not.toHaveBeenCalled();
    expect(screen.queryByText('What do you want to tell people?')).toBeNull();
    cleanup();
    show(<SendView {...entry} intent={'Tell my beta users the CSV export is live.\n'.repeat(5)} />);
    // Six lines (the last one empty after Return), and one empty line under them.
    expect(
      screen.getByPlaceholderText('What do you want to tell people?').getAttribute('rows'),
    ).toBe('7');
  });

  it('drafts with ⌘↵ or Ctrl+Enter on a computer, as Draft it says beside it', () => {
    const onDraft = vi.fn();
    const desk = render(
      <I18nProvider translator={createI18n({ catalogs: [{ en, es }], locale: 'en' })}>
        <SizeProvider size="desktop">
          <SendView {...entry} onDraft={onDraft} note="CSV export is live." onNote={noop} />
        </SizeProvider>
      </I18nProvider>,
    );
    expect(screen.getByText('⌘↵')).toBeTruthy();
    const field = screen.getByPlaceholderText('What do you want to tell people?');
    fireEvent.keyDown(field, { key: 'Enter', metaKey: true });
    expect(onDraft).toHaveBeenCalledOnce();
    // From the release note too.
    fireEvent.keyDown(screen.getByDisplayValue('CSV export is live.'), {
      key: 'Enter',
      ctrlKey: true,
    });
    expect(onDraft).toHaveBeenCalledTimes(2);
    desk.unmount();
    // Nothing to draft, or offline: the keys wait as Draft it does. A phone shows no key.
    show(<SendView {...entry} intent="" onDraft={onDraft} />);
    expect(screen.queryByText('⌘↵')).toBeNull();
    fireEvent.keyDown(screen.getByPlaceholderText('What do you want to tell people?'), {
      key: 'Enter',
      metaKey: true,
    });
    cleanup();
    show(<SendView {...entry} offline onDraft={onDraft} />);
    fireEvent.keyDown(screen.getByPlaceholderText('What do you want to tell people?'), {
      key: 'Enter',
      metaKey: true,
    });
    expect(onDraft).toHaveBeenCalledTimes(2);
  });

  it('shows what runs on its own as rows that open, under the box', () => {
    const playbooks = vi.fn();
    const flows = vi.fn();
    const templates = vi.fn();
    show(
      <SendView
        {...entry}
        playbooks={{ help: '2 on, and more ready to turn on', onOpen: playbooks }}
        flows={{ help: '3 running, 1 waiting', onOpen: flows }}
        templates={{ onOpen: templates }}
      />,
    );
    tap('Playbooks');
    tap('Flows');
    tap('Templates');
    expect([playbooks, flows, templates].map((f) => f.mock.calls.length)).toEqual([1, 1, 1]);
    expect(screen.getByText('3 running, 1 waiting')).toBeTruthy();
    expect(screen.getByText('Receipts, newsletters, replies and more, by purpose')).toBeTruthy();
  });

  it('does not draft an empty box, and still drafts while paused, saying why and where to resume', () => {
    const onDraft = vi.fn();
    const onPaused = vi.fn();
    show(<SendView {...entry} intent="" onDraft={onDraft} />);
    tap('Draft it');
    expect(onDraft).not.toHaveBeenCalled();
    cleanup();
    show(<SendView {...entry} paused onDraft={onDraft} onPaused={onPaused} />);
    expect(screen.getByText('Sending is paused')).toBeTruthy();
    // One sentence; the numbers and the rule are on Results.
    expect(screen.getByText(/too many emails bounced or were marked as spam/)).toBeTruthy();
    tap('See why');
    expect(onPaused).toHaveBeenCalledOnce();
    tap('Draft it');
    expect(onDraft).toHaveBeenCalledOnce();
  });

  it('says Reach’s team paused it, never the rule’s cause, with Write to us, and still drafts', () => {
    const onDraft = vi.fn();
    const onPaused = vi.fn();
    show(<SendView {...entry} paused pausedBy="reach" onDraft={onDraft} onPaused={onPaused} />);
    expect(screen.getByText('Reach’s team paused your sending')).toBeTruthy();
    // What still goes, in the console's one sentence (CONSOLE-04).
    expect(
      screen.getByText('Texts, replies to one person, receipts and sign-in codes still go.'),
    ).toBeTruthy();
    expect(screen.queryByText(/bounced or were marked as spam/)).toBeNull();
    expect(screen.queryByText('See why')).toBeNull();
    tap('Write to us');
    expect(onPaused).toHaveBeenCalledOnce();
    tap('Draft it');
    expect(onDraft).toHaveBeenCalledOnce();
  });

  it('says what drafting costs in one line, and opens the release note a tap away', () => {
    const onNote = vi.fn();
    show(<SendView {...entry} draftCost="$0.01" balance="$1.99" note="" onNote={onNote} />);
    expect(
      screen.getByText('About $0.01 to draft · sending is priced before it goes'),
    ).toBeTruthy();
    expect(screen.queryByPlaceholderText(/^Paste a release note/)).toBeNull();
    tap('Add a release note');
    expect(screen.queryByText('Add a release note')).toBeNull();
    fireEvent.change(screen.getByPlaceholderText(/^Paste a release note/), {
      target: { value: 'x' },
    });
    expect(onNote).toHaveBeenCalledWith('x');
    cleanup();
    // A note she already pasted stays open, named once its hint is gone (the field's own label
    // is read aloud only).
    const drawn = (name: string) =>
      screen.queryAllByText(name).filter((n) => n.tagName !== 'LABEL').length;
    show(<SendView {...entry} note="CSV export is live." onNote={onNote} />);
    expect(screen.getByDisplayValue('CSV export is live.')).toBeTruthy();
    expect(screen.getByLabelText('Release note')).toBeTruthy();
    expect(drawn('Release note')).toBe(1);
    cleanup();
    show(<SendView {...entry} note="CSV export is live." onNote={onNote} />, 'es');
    expect(drawn('Nota de versión')).toBe(1);
    cleanup();
    // Open and empty, its hint says what it is.
    show(<SendView {...entry} note="" onNote={onNote} />);
    tap('Add a release note');
    expect(drawn('Release note')).toBe(0);
  });

  it('says there is nothing yet, in Spanish too, and shows in the shell', () => {
    show(<SendView {...entry} recent={[]} />);
    expect(screen.getByText('Nothing yet. What you tell people will be listed here.')).toBeTruthy();
    cleanup();
    show(<SendView {...entry} recent={[]} />, 'es');
    expect(screen.getByText('Escribir el borrador')).toBeTruthy();
    show(<ShellSendView {...entry} {...shell} />);
  });
});

const draft: UpdateViewProps = {
  who: '287 beta users · product updates',
  how: 'hello@lumennotes.example',
  when: 'Tomorrow, 10:00 AM their time',
  subject: 'The CSV export is live',
  body: 'Hi there,\n\nSome of you asked for a way to take your notes with you, so here it is.',
  signature: 'Maya · Lumen Notes',
  whenValue: 'later',
  onBack: noop,
  onSubject: noop,
  onBody: noop,
  onWhen: noop,
  onReview: noop,
};

const lines = [
  { id: 'hello@lumennotes.example', label: 'hello@lumennotes.example' },
  { id: 'billing@lumennotes.example', label: 'billing@lumennotes.example' },
];
const whenOptions = [
  { id: 'later', label: "Tomorrow at 10:00 AM, in each person's time zone" },
  { id: 'now', label: 'Right now' },
];

describe('UpdateView (C-013)', () => {
  it('is a task: the email whole, who, when and from where on its head, and Review at the bottom', () => {
    const onReview = vi.fn();
    const onBack = vi.fn();
    show(<UpdateView {...draft} onReview={onReview} onBack={onBack} />);
    expect(screen.getByText('287 beta users · product updates')).toBeTruthy();
    expect(screen.getByText('Tomorrow, 10:00 AM their time')).toBeTruthy();
    expect(screen.getByText('hello@lumennotes.example')).toBeTruthy();
    expect(screen.getByDisplayValue('The CSV export is live')).toBeTruthy();
    expect(screen.getByText('Maya · Lumen Notes')).toBeTruthy();
    expect(screen.getByText(/^Written from what you typed/)).toBeTruthy();
    // Who and when come before the words, so "now" and "tomorrow" differ on the first screen.
    const order = document.body.textContent ?? '';
    expect(order.indexOf('Tomorrow, 10:00 AM')).toBeLessThan(order.indexOf('Maya · Lumen Notes'));
    tap('Review before sending');
    expect(onReview).toHaveBeenCalledOnce();
    // Close, not back: the draft is kept.
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it('waits to review with no words, or offline', () => {
    const onReview = vi.fn();
    const review = () => screen.getByText('Review before sending').closest('button');
    show(<UpdateView {...draft} body=" " onReview={onReview} />);
    expect(review()?.disabled).toBe(true);
    cleanup();
    show(<UpdateView {...draft} offline onReview={onReview} />);
    expect(review()?.disabled).toBe(true);
  });

  it('opens who gets it, and the time and the line as choices under their lines', () => {
    const onWho = vi.fn();
    const onLine = vi.fn();
    const onWhen = vi.fn();
    show(
      <UpdateView
        {...draft}
        onWho={onWho}
        onLine={onLine}
        onWhen={onWhen}
        lines={lines}
        line="hello@lumennotes.example"
        whenOptions={whenOptions}
        zones="212 from your file, 60 from phone area codes, 15 use your time zone."
        span="It goes out person by person at 10 AM their time."
        fromNote
      />,
    );
    expect(screen.getByText(/Written from the release note you pasted/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Who gets it: / }));
    expect(onWho).toHaveBeenCalledOnce();
    // The time: its two choices, when it starts and ends, and where the time zones came from.
    expect(screen.queryByText(/212 from your file/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^When: / }));
    expect(screen.getByText(/212 from your file/)).toBeTruthy();
    expect(screen.getByText(/person by person/)).toBeTruthy();
    tap('Right now');
    expect(onWhen).toHaveBeenLastCalledWith('now');
    tap("Tomorrow at 10:00 AM, in each person's time zone");
    expect(onWhen).toHaveBeenLastCalledWith('later');
    fireEvent.click(screen.getByRole('button', { name: /^When: / }));
    expect(screen.queryByText(/212 from your file/)).toBeNull();
    // The line: a tap picks one, and the choices close.
    fireEvent.click(screen.getByRole('button', { name: /^Send it from: / }));
    tap('billing@lumennotes.example');
    expect(onLine).toHaveBeenCalledWith('billing@lumennotes.example');
    expect(screen.queryByText('billing@lumennotes.example')).toBeNull();
  });

  it('says so when there are no choices, and shows in Spanish and in the shell', () => {
    show(<UpdateView {...draft} />, 'es');
    expect(screen.getByText(/^Escrito a partir de lo que escribiste/)).toBeTruthy();
    expect(screen.getByText('Para')).toBeTruthy();
    // With nothing to choose, the lines only read.
    expect(screen.getByRole('button', { name: /^Cuándo: / })).toHaveProperty('disabled', true);
    cleanup();
    show(<ShellUpdateView {...draft} {...shell} />);
    // A task on a phone: no tab bar.
    expect(screen.queryByText('Reaches')).toBeNull();
    cleanup();
    // On a computer, a sheet over the section, with the rail beside it.
    const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
    render(
      <I18nProvider translator={translator}>
        <SizeProvider size="desktop">
          <ShellUpdateView {...draft} {...shell} />
        </SizeProvider>
      </I18nProvider>,
    );
    expect(screen.getByText('Reaches')).toBeTruthy();
    expect(screen.getByText('287 beta users · product updates')).toBeTruthy();
  });
});

const who: UpdatePeopleViewProps = {
  title: 'Who gets it',
  intro: 'Your beta users.',
  people: [{ id: 'p1', name: 'Priya Nair', note: 'Signup form, Oct 3, 2026' }],
  more: 'and 2 more',
  rest: [
    { id: 'more-0', name: 'Alex Abbott', note: 'Yes in your import file' },
    { id: 'more-1', name: 'Bea Hughes', note: 'Yes in your import file' },
  ],
  onBack: noop,
  onPerson: noop,
};

describe('UpdatePeopleView (C-013 to C-016)', () => {
  it('names the people, why, and opens one', () => {
    const onPerson = vi.fn();
    show(<UpdatePeopleView {...who} onPerson={onPerson} />);
    expect(screen.getByText('Signup form, Oct 3, 2026')).toBeTruthy();
    tap('Priya Nair');
    expect(onPerson).toHaveBeenCalledWith('p1');
  });

  it('opens the rest behind the count in place: those people, not all of People', () => {
    show(<UpdatePeopleView {...who} />);
    expect(screen.queryByText('Alex Abbott')).toBeNull();
    tap('and 2 more');
    expect(screen.getByText('Alex Abbott')).toBeTruthy();
    expect(screen.getByText('Bea Hughes')).toBeTruthy();
    expect(screen.queryByText('and 2 more')).toBeNull();
  });

  it('picks another topic, acts on the list, and says what Reach did about them', () => {
    const onSelect = vi.fn();
    const onPress = vi.fn();
    show(
      <UpdatePeopleView
        {...who}
        topics={{
          options: [
            { id: 'updates', label: 'Product updates' },
            { id: 'offers', label: 'Offers' },
          ],
          selected: 'updates',
          onSelect,
        }}
        cta={{ label: 'Ask them first', onPress }}
        action="Reach has stopped emailing these addresses."
      />,
    );
    tap('Offers');
    expect(onSelect).toHaveBeenCalledWith('offers');
    tap('Ask them first');
    expect(onPress).toHaveBeenCalledOnce();
    expect(screen.getByText('Reach has stopped emailing these addresses.')).toBeTruthy();
  });

  it('says nobody yet, and shows in the shell', () => {
    show(<UpdatePeopleView {...who} people={[]} more={undefined} />);
    expect(screen.getByText('Nobody yet.')).toBeTruthy();
    cleanup();
    show(<ShellUpdatePeopleView {...who} {...shell} />);
  });
});

const facts: CardFacts = {
  agreed: '287',
  total: '300',
  skipped: '13',
  balance: '$1.98',
  cost: '$0.03',
  left: '$1.95',
  shortBy: '$0.01',
  minimum: '$10.00',
  share: '25%',
  need: '3',
  per: '4',
  first: '5:00 AM',
  last: '1:00 PM',
  draftCost: '$0.01',
  sentAt: 'Sent Nov 19, 2026',
};

const card: UpdateCardViewProps = {
  subject: 'The CSV export is live',
  draft: 'Hi there',
  people: '287 of 300 people',
  skipped: "13 haven't agreed, so they are skipped.",
  time: 'Tomorrow at 10:00 AM',
  cost: '$0.03',
  checks: [{ id: 'quiet', label: 'Quiet hours', status: 'pass' }],
  delivery: 'draft',
  onBack: noop,
  onLater: noop,
  onNow: noop,
  onUndo: noop,
  onTopUp: noop,
  onRelease: noop,
  onResults: noop,
};

describe('UpdateCardView (C-014, C-015)', () => {
  it('shows who, when and the cost, and sends once, at the time chosen on the draft', () => {
    const onLater = vi.fn();
    const onNow = vi.fn();
    show(<UpdateCardView {...card} onLater={onLater} onNow={onNow} />);
    expect(screen.getAllByText('287 of 300 people').length).toBeGreaterThan(0);
    expect(screen.getAllByText('$0.03').length).toBeGreaterThan(0);
    expect(screen.queryByText('Send now')).toBeNull();
    tap('Send tomorrow');
    expect(onLater).toHaveBeenCalledOnce();
    cleanup();
    show(<UpdateCardView {...card} now onLater={onLater} onNow={onNow} />);
    tap('Send now');
    expect(onNow).toHaveBeenCalledOnce();
  });

  it('shows the email as it will arrive before any check, with from, footer and unsubscribe', () => {
    show(
      <UpdateCardView
        {...card}
        facts={facts}
        email={{
          from: 'Maya · Lumen Notes <hello@lumennotes.example>',
          layout: 'Lumen Notes',
          style: 'bold',
          logo: true,
          signature: 'Maya',
          address: '12 Main Street',
        }}
      />,
    );
    // Who it is from, the name over its address (SEND-19).
    expect(screen.getByText('Maya · Lumen Notes')).toBeTruthy();
    expect(screen.getByText('hello@lumennotes.example')).toBeTruthy();
    expect(screen.getByText('12 Main Street')).toBeTruthy();
    expect(screen.getByText(/Sent with BuffApe Reach/)).toBeTruthy();
    // The signature is with the rest of the email, a tap away.
    expect(screen.queryByText('Maya')).toBeNull();
    tap('Read the whole email');
    expect(screen.getByText('Maya')).toBeTruthy();
    // The cost is one line; the whole of it is a tap away.
    expect(screen.getByText('From your balance of $1.98.')).toBeTruthy();
    tap('$0.03');
    // The whole of it in two short sentences (SEND-11).
    expect(
      screen.getByText('At most $0.03 from your $1.98. Nothing is taken until it goes.'),
    ).toBeTruthy();
  });

  it('keeps each line of the To row to one line: the count, the topic, who is held back', () => {
    const onFatigued = vi.fn();
    const fatigue = {
      id: 'fatigue',
      label: 'Not too many emails',
      status: 'warning' as const,
      detail: '6 people already got 4 emails this week.',
    };
    const fatigued = '6 held back: at your limit of 4 a week';
    show(
      <UpdateCardView
        {...card}
        people="287 people"
        topic="Product updates"
        fatigued={fatigued}
        checks={[fatigue]}
        onFatigued={onFatigued}
      />,
    );
    expect(screen.getByText('287 people')).toBeTruthy();
    expect(screen.getByText('Product updates')).toBeTruthy();
    // Said once: in its open check, not again under the count (SEND-10).
    expect(screen.queryByText(fatigued)).toBeNull();
    cleanup();
    show(
      <UpdateCardView
        {...card}
        fatigued={fatigued}
        checks={[{ ...fatigue, status: 'pass' }]}
        onFatigued={onFatigued}
      />,
    );
    tap(fatigued);
    expect(onFatigued).toHaveBeenCalledOnce();
  });

  it('opens each count into people: who gets it, who is skipped, who got too many', () => {
    const onRecipients = vi.fn();
    const onUnagreed = vi.fn();
    const onFatigued = vi.fn();
    show(
      <UpdateCardView
        {...card}
        fatigued="6 already got 4 emails this week, so they are skipped."
        onRecipients={onRecipients}
        onUnagreed={onUnagreed}
        onFatigued={onFatigued}
      />,
    );
    fireEvent.click(screen.getAllByText('287 of 300 people')[0] as HTMLElement);
    tap("13 haven't agreed, so they are skipped.");
    tap('6 already got 4 emails this week, so they are skipped.');
    expect(onRecipients).toHaveBeenCalledOnce();
    expect(onUnagreed).toHaveBeenCalledOnce();
    expect(onFatigued).toHaveBeenCalledOnce();
  });

  it('sends nothing while a check blocks it, with a way to fix it', () => {
    const onLater = vi.fn();
    const onFix = vi.fn();
    show(
      <UpdateCardView
        {...card}
        onLater={onLater}
        checks={[
          {
            id: 'postal',
            label: 'Postal address',
            status: 'blocked',
            detail: 'Yours is missing.',
            fixLabel: 'Add your address',
            onFix,
          },
        ]}
      />,
    );
    tap('Send tomorrow');
    expect(onLater).not.toHaveBeenCalled();
    tap('Add your address');
    expect(onFix).toHaveBeenCalledOnce();
  });

  it('says the rule when too many have not agreed, with a button that asks them', () => {
    const onAsk = vi.fn();
    show(<UpdateCardView {...card} facts={facts} tooMany onAsk={onAsk} />);
    expect(screen.getByText('Too many haven’t agreed yet')).toBeTruthy();
    expect(screen.getByText('Reach sends only when 3 in 4 have agreed.')).toBeTruthy();
    tap('Ask them first');
    expect(onAsk).toHaveBeenCalledOnce();
  });

  it('never says All clear while sending is paused, and points to the one place that says why', () => {
    const onPaused = vi.fn();
    show(<UpdateCardView {...card} paused onPaused={onPaused} />);
    expect(screen.queryByText('All clear')).toBeNull();
    // She can't fix a pause from here: it waits on her resume (SEND-12).
    expect(screen.getByText('Waits until you resume')).toBeTruthy();
    expect(screen.queryByText('Fix this to send')).toBeNull();
    expect(screen.getByText(/receipts and sign-in codes still go/)).toBeTruthy();
    fireEvent.click(screen.getAllByText('See why')[0] as HTMLElement);
    expect(onPaused).toHaveBeenCalled();
  });

  it('says Reach’s team paused it on the card, and Write to us, not See why', () => {
    const onPaused = vi.fn();
    show(<UpdateCardView {...card} paused pausedBy="reach" onPaused={onPaused} />);
    expect(screen.queryByText('All clear')).toBeNull();
    expect(screen.getByText('Waits for Reach’s team')).toBeTruthy();
    expect(screen.getAllByText('Reach’s team paused your sending').length).toBeGreaterThan(0);
    expect(
      screen.getByText('Texts, replies to one person, receipts and sign-in codes still go.'),
    ).toBeTruthy();
    expect(screen.queryByText('See why')).toBeNull();
    fireEvent.click(screen.getAllByText('Write to us')[0] as HTMLElement);
    expect(onPaused).toHaveBeenCalled();
  });

  it('asks for balance when it is short, with the balance, the shortfall and the minimum', () => {
    const onTopUp = vi.fn();
    show(<UpdateCardView {...card} facts={facts} notEnough onTopUp={onTopUp} />);
    expect(screen.queryByText('All clear')).toBeNull();
    expect(
      screen.getAllByText(/Your balance is \$1\.98 and this costs \$0\.03/).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(/you need \$0\.01 more/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/smallest top-up is \$10\.00/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByText('Add money')[0] as HTMLElement);
    expect(onTopUp).toHaveBeenCalled();
  });

  it('tells a Teammate who adds money, short or held, and offers no Add money (C-125)', () => {
    const owner = 'Maya, the Owner, adds money to this workspace.';
    const { unmount } = show(
      <UpdateCardView {...card} facts={facts} notEnough onTopUp={undefined} topUpBy="Maya" />,
    );
    expect(screen.queryByText('Add money')).toBeNull();
    expect(screen.getAllByText(new RegExp(owner)).length).toBeGreaterThan(0);
    unmount();
    show(
      <UpdateCardView
        {...card}
        facts={facts}
        delivery="held"
        notEnough
        onTopUp={undefined}
        topUpBy="Maya"
      />,
    );
    expect(screen.queryByText('Add money')).toBeNull();
    expect(screen.getAllByText(owner).length).toBeGreaterThan(0);
  });

  it('schedules with Undo, undoes with a way back, and says when it goes now', () => {
    const onUndo = vi.fn();
    const onEdit = vi.fn();
    show(
      <UpdateCardView
        {...card}
        facts={facts}
        delivery="scheduled"
        onUndo={onUndo}
        onEdit={onEdit}
      />,
    );
    expect(screen.getByText('Goes out tomorrow, 5:00 AM to 1:00 PM your time.')).toBeTruthy();
    tap('Undo');
    expect(onUndo).toHaveBeenCalledOnce();
    tap('Edit');
    expect(onEdit).toHaveBeenCalledOnce();
    cleanup();
    show(<UpdateCardView {...card} delivery="scheduled" now />);
    expect(screen.getByText('Going out now')).toBeTruthy();
    expect(screen.getByText('Undo stops it for anyone it hasn’t reached.')).toBeTruthy();
    cleanup();
    // Without its times, it still says it is scheduled.
    show(<UpdateCardView {...card} delivery="scheduled" />);
    expect(screen.getByText('Scheduled for tomorrow')).toBeTruthy();
    cleanup();
    // Undone: one button for one action, the bar's Send.
    const onLater = vi.fn();
    show(<UpdateCardView {...card} delivery="undone" onLater={onLater} />);
    expect(screen.queryByText('Schedule it again')).toBeNull();
    tap('Send tomorrow');
    expect(onLater).toHaveBeenCalledOnce();
  });

  it('says it is sending, and retries while the provider is down, with Undo', () => {
    const onUndo = vi.fn();
    // How far it has got, and Undo kept for anyone it hasn't reached (SEND-11).
    show(
      <UpdateCardView
        {...card}
        facts={{ ...facts, reached: '142' }}
        delivery="sending"
        onUndo={onUndo}
      />,
    );
    expect(screen.getByText('Sending · 142 of 287')).toBeTruthy();
    expect(screen.getByText('Undo stops it for anyone it hasn’t reached.')).toBeTruthy();
    tap('Undo');
    expect(onUndo).toHaveBeenCalledOnce();
    cleanup();
    show(<UpdateCardView {...card} delivery="sending" />);
    expect(screen.getByText('Sending')).toBeTruthy();
    cleanup();
    show(<UpdateCardView {...card} delivery="retrying" onUndo={onUndo} />);
    expect(screen.getByText('Our email provider is down')).toBeTruthy();
    tap('Undo');
    expect(onUndo).toHaveBeenCalledTimes(2);
  });

  it('holds the whole update for balance, then waits for her Send after a top-up', () => {
    const onTopUp = vi.fn();
    const onRelease = vi.fn();
    show(<UpdateCardView {...card} facts={facts} delivery="held" notEnough onTopUp={onTopUp} />);
    expect(screen.getByText('Held: add $0.01 to send it.')).toBeTruthy();
    tap('Add money');
    expect(onTopUp).toHaveBeenCalledOnce();
    cleanup();
    // One behavior: after money is added it says it is ready and waits for her tap.
    show(<UpdateCardView {...card} facts={facts} delivery="held" onRelease={onRelease} />);
    expect(screen.getByText('Your balance covers it now.')).toBeTruthy();
    expect(screen.getByText('You can undo until it goes.')).toBeTruthy();
    tap('Send to 287 people');
    expect(onRelease).toHaveBeenCalledOnce();
  });

  it('says it was sent, what was charged and what is left, and opens the results', () => {
    const onResults = vi.fn();
    show(<UpdateCardView {...card} facts={facts} delivery="sent" onResults={onResults} />);
    expect(screen.getByText('Charged $0.03 when it went out. $1.98 left.')).toBeTruthy();
    tap('See results');
    expect(onResults).toHaveBeenCalledOnce();
  });

  it('says how long it keeps trying, and that it never sends twice', () => {
    show(<UpdateCardView {...card} delivery="retrying" />);
    expect(screen.getByText('We’ll keep trying for a day and never send twice.')).toBeTruthy();
  });

  it('shows in Spanish and in the shell', () => {
    show(<UpdateCardView {...card} />, 'es');
    expect(screen.getByText('Enviar mañana')).toBeTruthy();
    cleanup();
    show(<ShellUpdateCardView {...card} {...shell} />);
  });

  it('names itself as its bar does while it loads or failed (SEND-22)', () => {
    show(<UpdateCardView {...card} load="loading" />);
    expect(screen.getByText('Your update')).toBeTruthy();
    expect(screen.queryByText('Review before sending')).toBeNull();
    cleanup();
    show(<UpdateView {...draft} load="error" />);
    expect(screen.getByText('Your update')).toBeTruthy();
  });
});

const results: UpdateResultsViewProps = {
  subject: 'The CSV export is live',
  sent: 'Sent Nov 19, 2026 · 287 people',
  repliesNote: 'Replies to hello@lumennotes.example arrive in maya@example.com.',
  figures: [
    { id: 'delivered', label: 'Delivered', value: '281' },
    { id: 'bounced', label: 'Bounced', value: '6' },
  ],
  onBack: noop,
  onResume: noop,
};

describe('UpdateResultsView (C-016)', () => {
  it('shows delivered and bounced, with no Resume when nothing is paused', () => {
    show(<UpdateResultsView {...results} />);
    expect(screen.getAllByText('281').length).toBeGreaterThan(0);
    expect(screen.queryByText('Resume sending')).toBeNull();
  });

  it('says why sending is paused, and asks before Resume sends anything (SEND-02)', () => {
    const onResume = vi.fn();
    const resume = {
      goes: '“Search finds words” goes to 239 people, at most $0.03. Then 3 flows carry on.',
      skips: 'Reach still skips the 48 addresses that bounced or marked an email as spam.',
      confirm: 'Resume and send to 239 people',
    };
    show(
      <UpdateResultsView
        {...results}
        paused={{ title: 'Sending is paused', body: 'Too many bounced.' }}
        resume={resume}
        onResume={onResume}
      />,
    );
    expect(screen.queryByText('Resume sending?')).toBeNull();
    // One tap only asks: nothing goes until she says what happens.
    tap('Resume sending');
    expect(onResume).not.toHaveBeenCalled();
    expect(screen.getByText('Resume sending?')).toBeTruthy();
    expect(screen.getByText(resume.goes)).toBeTruthy();
    expect(screen.getByText(resume.skips)).toBeTruthy();
    tap('Keep it paused');
    expect(onResume).not.toHaveBeenCalled();
    tap('Resume sending');
    tap('Resume and send to 239 people');
    expect(onResume).toHaveBeenCalledOnce();
  });

  it('opens asking when told to, and asks with only Resume before the words are read', () => {
    const onResume = vi.fn();
    const paused = { title: 'Sending is paused', body: 'Too many bounced.' };
    const { unmount } = show(
      <UpdateResultsView
        {...results}
        paused={paused}
        resume={{ goes: 'Nothing is waiting to go.', confirm: 'Resume sending', open: true }}
        onResume={onResume}
      />,
    );
    expect(screen.getByText('Resume sending?')).toBeTruthy();
    expect(screen.getByText('Nothing is waiting to go.')).toBeTruthy();
    unmount();
    show(<UpdateResultsView {...results} paused={paused} onResume={onResume} />);
    tap('Resume sending');
    expect(screen.getByText('Resume sending?')).toBeTruthy();
    fireEvent.click(screen.getAllByText('Resume sending').at(-1) as HTMLElement);
    expect(onResume).toHaveBeenCalledOnce();
  });

  it('offers no Resume while Reach’s team holds the pause: Write to us takes its place', () => {
    const onResume = vi.fn();
    const onWrite = vi.fn();
    show(
      <UpdateResultsView
        {...results}
        paused={{ title: 'Reach’s team paused your sending', body: 'Only they can.', by: 'reach' }}
        onResume={onResume}
        onWrite={onWrite}
      />,
    );
    expect(screen.queryByText('Resume sending')).toBeNull();
    tap('Write to us');
    expect(onWrite).toHaveBeenCalledOnce();
    expect(onResume).not.toHaveBeenCalled();
    cleanup();
    show(<UpdateResultsView {...results} paused={{ title: 'x', body: 'y', by: 'reach' }} />, 'es');
    expect(screen.getByText('Escríbenos')).toBeTruthy();
  });

  it('opens each number into people, says when it was updated, and draws the funnel and the days', () => {
    const onList = vi.fn();
    show(
      <UpdateResultsView
        {...results}
        updated="Updated Nov 20, 2026, 2:00 PM."
        lists={[
          { id: 'bounced', label: 'Bounced', count: '43', help: 'Reach has stopped emailing them' },
        ]}
        funnel={[
          { id: 'sent', label: 'Sent', value: 287, display: '287' },
          { id: 'delivered', label: 'Delivered', value: 281, display: '281' },
        ]}
        days={[
          { id: 'd0', label: 'Nov 19, 2026', value: 88, display: '88' },
          { id: 'd1', label: 'Nov 20, 2026', value: 36, display: '36' },
        ]}
        onList={onList}
      />,
    );
    expect(screen.getByText('Updated Nov 20, 2026, 2:00 PM.')).toBeTruthy();
    expect(screen.getByText('From sent to clicked')).toBeTruthy();
    expect(screen.getByText('Opens by day')).toBeTruthy();
    expect(screen.getByText(/arrive in maya@example\.com/)).toBeTruthy();
    fireEvent.click(screen.getAllByText('Bounced')[1] as HTMLElement);
    expect(onList).toHaveBeenCalledWith('bounced');
    tap('Table');
    expect(screen.getAllByText('88').length).toBeGreaterThan(0);
  });

  it('shows in Spanish and in the shell', () => {
    show(<UpdateResultsView {...results} paused={{ title: 'x', body: 'y' }} />, 'es');
    expect(screen.getByText('Reanudar los envíos')).toBeTruthy();
    cleanup();
    show(<ShellUpdateResultsView {...results} {...shell} />);
  });
});

describe('Home when sending is paused (C-016)', () => {
  it('says so in one line, with a way to see why on the results', () => {
    const onPaused = vi.fn();
    show(
      <HomeView
        name="Maya"
        today="Wednesday, November 18"
        balance="$1.99"
        balanceLevel="ok"
        peopleCount={300}
        domain="ready"
        onPeople={noop}
        siteRead
        emailSent
        next="update"
        onBalance={noop}
        onNext={noop}
        paused={{ title: 'Sending is paused', action: 'See why' }}
        onPaused={onPaused}
      />,
    );
    expect(screen.getByText('Sending is paused')).toBeTruthy();
    // No next step while sending is paused.
    expect(screen.queryByText('Write the update')).toBeNull();
    tap('See why');
    expect(onPaused).toHaveBeenCalledOnce();
  });
});

describe('the gate', () => {
  const ok = { total: 300, agreed: 287, addressSaved: true, balance: 190, paused: false };

  it('shows the most it can take: a little over a hundredth of a cent an email, added up', () => {
    // 287 emails come to 3.157 cents: the card says at most $0.04, never less than is taken.
    expect(costCents(287)).toBe(4);
    expect(costCents(1)).toBe(1);
    expect(costCents(0)).toBe(0);
  });

  it('blocks on the address, on too many who never agreed, on the balance and on a pause', () => {
    expect(gateOf(ok).ok).toBe(true);
    expect(gateOf({ ...ok, addressSaved: false }).postal).toBe(true);
    expect(gateOf({ ...ok, agreed: 150 }).tooMany).toBe(true);
    expect(gateOf({ ...ok, balance: 2 }).short).toBe(true);
    expect(gateOf({ ...ok, paused: true }).ok).toBe(false);
    expect(gateOf({ ...ok, total: 0, agreed: 0 }).ok).toBe(false);
  });

  it('reads the prototype page', () => {
    expect(gateNow(seed('update-card')).ok).toBe(true);
    expect(gateNow(seed('update-blocked')).postal).toBe(true);
    expect(gateNow(seed('update-toomany')).tooMany).toBe(true);
    expect(gateNow(seed('update-short')).short).toBe(true);
  });
});

describe('telling her beta users, in the prototype', () => {
  const play = (page: ReturnType<typeof seed>, ...actions: Action[]) =>
    actions.reduce(reduce, page);

  it('drafts from what she typed, only when she typed something', () => {
    const entryPage = seed('update-entry');
    expect(entryPage.screen).toBe('reaches');
    expect(play(entryPage, { type: 'send-start' }).screen).toBe('reaches');
    const draftPage = seed('update-draft');
    expect(draftPage.screen).toBe('update');
    expect(draftPage.send.subject).toBe('The CSV export is live');
    const edited = play(
      draftPage,
      { type: 'send-subject', text: 'Hello' },
      { type: 'send-body', text: 'Hi' },
    );
    expect(edited.send.subject).toBe('Hello');
    expect(play(edited, { type: 'send-review' }).screen).toBe('update-card');
  });

  it('schedules, undoes, schedules again, and sends with one tap on Send now', () => {
    const card = seed('update-card');
    const scheduled = play(card, { type: 'send-approve' });
    expect(scheduled.send.delivery).toBe('scheduled');
    const undone = play(scheduled, { type: 'send-undo' });
    expect(undone.send.delivery).toBe('undone');
    // After Undo, the one Send button schedules it again.
    expect(play(undone, { type: 'send-approve' }).send.delivery).toBe('scheduled');
    expect(play(undone, { type: 'send-undo' }).send.delivery).toBe('undone');
    const now = play(card, { type: 'send-when', when: 'now' }, { type: 'send-approve' });
    expect(now.send.delivery).toBe('sending');
    expect(seed('update-sending').send.delivery).toBe('sending');
    expect(seed('update-undone').send.delivery).toBe('undone');
  });

  it('sends nothing that is blocked, and draws the cost once it goes', () => {
    for (const state of ['update-blocked', 'update-toomany', 'update-short'] as const) {
      expect(play(seed(state), { type: 'send-approve' }).send.delivery).toBe('draft');
    }
    const before = seed('update-scheduled');
    const sent = play(before, { type: 'send-done' });
    expect(sent.send.delivery).toBe('sent');
    // Its emails join the running total; the cents it reaches leave, never more than the card said.
    expect(sent.balance).toBe(before.balance - UPDATE_TAKEN);
    expect(UPDATE_TAKEN).toBeLessThanOrEqual(gateNow(before).cost);
    expect(play(sent, { type: 'send-done' }).balance).toBe(sent.balance);
    expect(seed('update-sent').send.delivery).toBe('sent');
  });

  it('retries while the provider is down and never sends twice', () => {
    const down = seed('update-down');
    expect(down.send.delivery).toBe('retrying');
    const back = play(down, { type: 'send-recover' });
    expect(back.send.delivery).toBe('sent');
    expect(back.balance).toBe(down.balance - UPDATE_TAKEN);
    expect(play(back, { type: 'send-recover' }).balance).toBe(back.balance);
    expect(play(down, { type: 'send-undo' }).send.delivery).toBe('undone');
  });

  it('holds the whole update for balance, and sends it when she taps after a top-up', () => {
    const held = seed('update-held');
    expect(held.send.delivery).toBe('held');
    expect(play(held, { type: 'send-release' }).send.delivery).toBe('held');
    // Adding money alone sends nothing: it waits for her "Send it now".
    const topped = play(
      held,
      { type: 'funds-add' },
      { type: 'funds-amount', cents: 1000 },
      { type: 'funds-pay' },
    );
    expect(topped.send.delivery).toBe('held');
    const released = play(topped, { type: 'send-release' });
    expect(released.send.delivery).toBe('sent');
    // What it took is its own line in the history, at the cents her running total reached.
    const line = released.funds.extra.at(-1);
    expect(line?.id).toBe('e-sends-update');
    expect(released.balance).toBe(topped.balance - (line?.cents ?? 0));
    expect(play(seed('update-card'), { type: 'send-hold' }).send.delivery).toBe('draft');
  });

  it('opens the postal question from the card and comes back to it', () => {
    const blocked = seed('update-blocked');
    const fixing = play(blocked, { type: 'send-fix-postal' });
    expect(fixing.screen).toBe('postal');
    expect(fixing.send.fixing).toBe(true);
    expect(play(fixing, { type: 'send-review' }).send.fixing).toBe(false);
    const saved = play(
      fixing,
      { type: 'topics-address', address: '12 Main Street' },
      { type: 'topics-address-save' },
    );
    expect(gateNow(saved).postal).toBe(false);
  });

  it('opens the right screen for an update and its results', () => {
    expect(play(seed('update-scheduled'), { type: 'send-open' }).screen).toBe('update-card');
    expect(play(seed('update-sent'), { type: 'send-open' }).screen).toBe('results');
    expect(seed('update-results').screen).toBe('results');
    expect(play(seed('update-results'), { type: 'send-new' }).screen).toBe('reaches');
  });

  it('pauses sending on bounces and resumes it', () => {
    const paused = seed('update-paused');
    expect(paused.screen).toBe('home');
    expect(paused.send.paused).toBe(true);
    expect(paused.send.risky).toBe(true);
    expect(gateNow(paused).ok).toBe(false);
    // A pause stops sending, not drafting: she can still draft, and it still cannot go.
    const drafting = play(paused, { type: 'send-start' });
    expect(drafting.screen).toBe('update');
    expect(play(drafting, { type: 'send-review' }).send.paused).toBe(true);
    const resumed = play(paused, { type: 'send-resume' });
    expect(resumed.send.paused).toBe(false);
    expect(gateNow(resumed).ok).toBe(true);
  });

  it('holds Reach’s pause: her Resume never lifts it, and the rule’s bounces keep it Reach’s', () => {
    const held = seed('update-paused-by-reach');
    expect(held.screen).toBe('home');
    expect(held.send).toMatchObject({ paused: true, pausedBy: 'reach' });
    expect(gateNow(held).ok).toBe(false);
    expect(play(held, { type: 'send-resume' }).send).toMatchObject({
      paused: true,
      pausedBy: 'reach',
    });
    expect(play(held, { type: 'send-bounces' }).send.pausedBy).toBe('reach');
    // The rule's own pause stays the rule's, and her Resume lifts it.
    const rule = seed('update-paused');
    expect(rule.send.pausedBy).toBe('rule');
    expect(play(rule, { type: 'send-bounces' }).send.pausedBy).toBe('rule');
    expect(play(rule, { type: 'send-resume' }).send.paused).toBe(false);
  });

  it('charges the draft once, from the balance, before anything is sent', () => {
    const entryPage = seed('update-entry');
    const drafted = play(
      entryPage,
      { type: 'send-intent', text: 'Tell my beta users the CSV export is live.' },
      { type: 'send-start' },
    );
    expect(drafted.balance).toBe(entryPage.balance - DRAFT_CENTS);
    expect(play(drafted, { type: 'send-start' }).balance).toBe(drafted.balance);
    expect(play(drafted, { type: 'send-new' }, { type: 'send-intent', text: 'x' }).send.note).toBe(
      '',
    );
    const noted = play(entryPage, { type: 'send-note', text: 'CSV export is live.' });
    expect(noted.send.note).toBe('CSV export is live.');
    expect(play(entryPage, { type: 'send-intent', text: '' }, { type: 'send-start' }).balance).toBe(
      entryPage.balance,
    );
  });

  it('opens a count into its people and goes back to where it came from', () => {
    const card = seed('update-card');
    const who = seed('update-who');
    expect(who.screen).toBe('update-people');
    expect(who.send.list).toBe('recipients');
    expect(who.send.listFrom).toBe('update-card');
    const skipped = seed('update-skipped');
    expect(skipped.send.list).toBe('unagreed');
    const bounced = seed('results-bounced');
    expect(bounced.send.list).toBe('bounced');
    expect(bounced.send.listFrom).toBe('results');
    expect(play(card, { type: 'send-list', kind: 'opened' }).screen).toBe('update-people');
    expect(seed('results-paused').screen).toBe('results');
  });

  it('changes who gets it by topic: the count follows the topic, and offers has nobody yet', () => {
    const card = seed('update-card');
    expect(gateNow(card).agreed).toBe(287);
    const offers = play(card, { type: 'send-topic', topic: 'offers' });
    expect(gateNow(offers).agreed).toBe(0);
    expect(gateNow(offers).ok).toBe(false);
    expect(gateNow(offers).tooMany).toBe(true);
    expect(play(offers, { type: 'send-topic', topic: 'newsletter' }).send.topic).toBe('newsletter');
    expect(play(card, { type: 'send-line', line: 'billing@lumennotes.example' }).send.line).toBe(
      'billing@lumennotes.example',
    );
  });

  it('names the balance, the cost and the shortfall, in every money state', () => {
    const short = gateNow(seed('update-short'));
    expect(short.balance).toBe(2);
    expect(short.shortBy).toBe(SEND_CENTS - 2);
    expect(short.left).toBe(0);
    const ok = gateNow(seed('update-card'));
    expect(ok.shortBy).toBe(0);
    expect(ok.left).toBe(ok.balance - ok.cost);
  });

  it('edits a scheduled update without undoing, and it waits for her yes again', () => {
    const scheduled = seed('update-scheduled');
    const editing = play(scheduled, { type: 'send-edit' });
    expect(editing.send.delivery).toBe('draft');
    expect(editing.screen).toBe('update');
    expect(play(seed('update-card'), { type: 'send-edit' }).screen).toBe('update-card');
    expect(play(seed('update-down'), { type: 'send-edit' }).send.delivery).toBe('draft');
  });

  it("makes Home's next step open Reaches once her own address is connected", () => {
    const base = seed('update-entry');
    const home = {
      ...base,
      screen: 'home' as const,
      domain: { ...base.domain, status: 'ready' as const },
    };
    expect(play(home, { type: 'next' }).screen).toBe('reaches');
    // Skipped, it still sends only to her: her own address stays next (START-19).
    const skipped = { ...home, domain: { ...base.domain, status: 'skipped' as const } };
    expect(play(skipped, { type: 'next' }).screen).toBe('domain');
  });

  it('on a server that sends from its own address, says where mail goes from, never "only to you" (C-144)', () => {
    const home = (next: 'domain-server' | 'update') => (
      <HomeView
        name="Maya"
        today="Wednesday, November 18"
        balance="$1.99"
        peopleCount={300}
        domain="server"
        onPeople={noop}
        siteRead
        emailSent
        next={next}
        onBalance={noop}
        onNext={noop}
      />
    );
    show(home('domain-server'));
    expect(screen.getByText('Next: see where your mail goes from')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'See where it goes from' })).toBeTruthy();
    expect(screen.queryByText(/sends only to you/)).toBeNull();
    expect(screen.queryByText(/your own address connected/)).toBeNull();
    cleanup();
    show(home('update'));
    expect(screen.getByText('Next: tell your beta users something')).toBeTruthy();
    expect(screen.queryByText(/sends only to you/)).toBeNull();
  });
});
