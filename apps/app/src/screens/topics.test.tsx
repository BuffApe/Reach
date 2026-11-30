import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { people } from '../../../../prototype/data/people.ts';
import {
  fatiguedAt,
  LIMITS,
  spamSignals,
  topicById,
  topicState,
  topicsOf,
} from '../../../../prototype/data/topics.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { gateNow, updatesAgreed } from '../../../../prototype/send-gate.ts';
import { type Action, reduce } from '../../../../prototype/store.ts';
import { canAdd, inputs } from '../../../../prototype/topics-store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { ConfirmedView } from './ConfirmedView.tsx';
import { LimitsView } from './LimitsView.tsx';
import { MoreView } from './MoreView.tsx';
import { PeopleView } from './PeopleView.tsx';
import { PersonView, type PersonViewProps } from './PersonView.tsx';
import { PostalView, type PostalViewProps } from './PostalView.tsx';
import { PreferencesView, type PreferencesViewProps } from './PreferencesView.tsx';
import {
  ShellLimitsView,
  ShellPostalView,
  ShellTopicAddView,
  ShellTopicsView,
  ShellTopicView,
} from './shell-topics-views.tsx';
import { SizeProvider } from './size.tsx';
import { TopicAddView, type TopicAddViewProps } from './TopicAddView.tsx';
import { TopicsView, type TopicsViewProps } from './TopicsView.tsx';
import { TopicView, type TopicViewProps } from './TopicView.tsx';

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

const topics: TopicsViewProps = {
  rows: [
    { id: 'newsletter', label: 'Newsletter', agreed: '287' },
    { id: 'topic-1', label: 'Beta invites', agreed: '0', none: true },
  ],
  onBack: noop,
  onAdd: noop,
  onOpen: noop,
};

describe('TopicsView (C-059)', () => {
  it('lists the topics in one card, each with how many agreed, says where once, and opens one', () => {
    const onAdd = vi.fn();
    const onOpen = vi.fn();
    show(<TopicsView {...topics} onAdd={onAdd} onOpen={onOpen} />);
    // PEOPLE-17: "287 agreed" under the name, no count at the end, and where counts come from once.
    expect(screen.getByText('287 agreed')).toBeTruthy();
    expect(screen.queryByText('287')).toBeNull();
    expect(screen.getByText('Nobody has answered yet')).toBeTruthy();
    expect(screen.getAllByText(/counts for Newsletter and Product updates/).length).toBe(1);
    tap('Beta invites');
    expect(onOpen).toHaveBeenCalledWith('topic-1');
    tap('Add a topic');
    expect(onAdd).toHaveBeenCalledOnce();
  });

  it('opens what her people see, the limit, and brings back a removed topic', () => {
    const onPublic = vi.fn();
    const onLimits = vi.fn();
    const onRestore = vi.fn();
    show(
      <TopicsView
        {...topics}
        removed="Beta invites"
        limit="No one gets more than 5 a week"
        onPublic={onPublic}
        onLimits={onLimits}
        onRestore={onRestore}
      />,
    );
    expect(screen.getByText('"Beta invites" was removed')).toBeTruthy();
    tap('Undo');
    tap('See what your people see');
    tap('Emails per person');
    expect(onRestore).toHaveBeenCalledOnce();
    expect(onPublic).toHaveBeenCalledOnce();
    expect(onLimits).toHaveBeenCalledOnce();
  });

  it('says it in Spanish', () => {
    show(<TopicsView {...topics} />, 'es');
    expect(screen.getByText('Agregar un tema')).toBeTruthy();
  });

  const adding: TopicAddViewProps = {
    name: '',
    about: '',
    onBack: noop,
    onName: noop,
    onAbout: noop,
    onSave: noop,
  };

  it('adds a topic only with a name that is not taken', () => {
    const onSave = vi.fn();
    const first = show(<TopicAddView {...adding} onSave={onSave} />);
    fireEvent.click(screen.getByText('Add topic'));
    first.unmount();
    show(<TopicAddView {...adding} name="Offers" taken onSave={onSave} />);
    expect(screen.getByText('You already have a topic with that name.')).toBeTruthy();
    fireEvent.click(screen.getByText('Add topic'));
    expect(onSave).not.toHaveBeenCalled();
  });

  it('asks for the line her people read, with an example so it is not mistaken for filled in', () => {
    show(<TopicAddView {...adding} />);
    expect(screen.getByPlaceholderText('For example: Beta invites')).toBeTruthy();
    expect(screen.getByText('What people get')).toBeTruthy();
  });

  it('shows each inside the shell, and opens Topics from People', () => {
    const shell = { balance: '$1.99', onSelect: noop };
    show(<ShellTopicsView {...topics} {...shell} />).unmount();
    show(<ShellTopicAddView {...adding} name="x" {...shell} />).unmount();
    show(<ShellTopicView {...topic} {...shell} />).unmount();
    show(
      <ShellLimitsView
        limit={5}
        options={[{ id: '5', label: '5 a week' }]}
        atLimit="x"
        onBack={noop}
        onLimit={noop}
        {...shell}
      />,
    ).unmount();
    const onTopics = vi.fn();
    show(
      <PeopleView
        total="300"
        agreed="287"
        rows={[]}
        search=""
        tag="all"
        tags={[]}
        onSearch={noop}
        onTag={noop}
        onOpen={noop}
        onImport={noop}
        onConsent={noop}
        onTopics={onTopics}
      />,
    );
    tap('Topics');
    expect(onTopics).toHaveBeenCalledOnce();
  });
});

const topic: TopicViewProps = {
  title: 'Product updates',
  count: '287 of 300 agreed to email',
  from: 'From your import.',
  people: [
    { id: 'p1', name: 'Priya Nair', source: 'Signup form, Oct 3, 2026' },
    { id: 'p2', name: 'Marcus Bell', source: 'You said so on import, Nov 15, 2026' },
  ],
  more: 'and 285 more, on People',
  editName: 'Product updates',
  editAbout: '',
  changed: false,
  canSave: true,
  removable: false,
  onBack: noop,
  onName: noop,
  onAbout: noop,
  onSave: noop,
  onPerson: noop,
  onAsk: noop,
  onAskUndo: noop,
  onRemove: noop,
};
const ask = { who: '287 people', when: 'Tomorrow at 10:00 AM', cost: '$0.03', asked: false };

describe('TopicView (C-059)', () => {
  it('names who agreed, where each said yes, and opens one', () => {
    const onPerson = vi.fn();
    show(<TopicView {...topic} onPerson={onPerson} />);
    expect(screen.getByText('287 of 300 agreed to email')).toBeTruthy();
    expect(screen.getByText('Signup form, Oct 3, 2026')).toBeTruthy();
    expect(screen.getByText('and 285 more, on People')).toBeTruthy();
    tap('Marcus Bell');
    expect(onPerson).toHaveBeenCalledWith('p2');
  });

  it('says nobody has said yes once, and asks the people who have not answered, with its cost', () => {
    const onAsk = vi.fn();
    show(
      <TopicView
        {...topic}
        count="Nobody has answered yet"
        people={[]}
        more={undefined}
        ask={ask}
        onAsk={onAsk}
      />,
    );
    // PEOPLE-17: the count says it; no second empty line, and no "Who agreed" over nobody.
    expect(screen.getByText('Nobody has answered yet')).toBeTruthy();
    expect(screen.queryByText('Who agreed')).toBeNull();
    expect(screen.getByText(/costs \$0\.03, from your balance/)).toBeTruthy();
    tap('Ask 287 people');
    expect(onAsk).toHaveBeenCalledOnce();
  });

  it('shows a scheduled ask with Undo, and removes only what she added', () => {
    const onAskUndo = vi.fn();
    const onRemove = vi.fn();
    show(
      <TopicView
        {...topic}
        ask={{ ...ask, asked: true }}
        removable
        onAskUndo={onAskUndo}
        onRemove={onRemove}
      />,
    );
    expect(screen.getByText('Ask scheduled: Tomorrow at 10:00 AM')).toBeTruthy();
    tap('Undo');
    tap('Remove this topic');
    expect(onAskUndo).toHaveBeenCalledOnce();
    expect(onRemove).toHaveBeenCalledOnce();
  });

  it('saves only a change, and never an empty name', () => {
    const onSave = vi.fn();
    // Nothing changed: no Save at all, rather than a disabled one leading the screen.
    const first = show(<TopicView {...topic} onSave={onSave} />);
    expect(screen.queryByText('Save changes')).toBeNull();
    first.unmount();
    const blank = show(<TopicView {...topic} changed canSave={false} onSave={onSave} />);
    fireEvent.click(screen.getByText('Save changes'));
    expect(onSave).not.toHaveBeenCalled();
    blank.unmount();
    show(<TopicView {...topic} changed onSave={onSave} />);
    tap('Save changes');
    expect(onSave).toHaveBeenCalledOnce();
  });

  it('leads with the ask where nobody has been asked, and shows the email it sends', () => {
    const onAsk = vi.fn();
    const email = {
      name: 'Lumen Notes',
      style: 'bold' as const,
      logo: true,
      from: 'hello@lumennotes.example',
      subject: 'Would you like to hear about Offers?',
      body: 'Hi Dana, we sometimes send Offers.',
      signature: 'Maya',
      address: '12 Main Street',
      unsubscribe: 'Unsubscribe',
      host: 'Sent with BuffApe Reach',
    };
    show(
      <TopicView
        {...topic}
        ask={{ who: '287 people', when: 'Tomorrow', cost: '$0.03', asked: false, email }}
        changed
        onAsk={onAsk}
      />,
    );
    expect(screen.getByText('The email they get')).toBeTruthy();
    expect(screen.getByText('Would you like to hear about Offers?')).toBeTruthy();
    tap('Ask 287 people');
    expect(onAsk).toHaveBeenCalledOnce();
    // Her changed words can still be saved, under the fields.
    expect(screen.getByText('Save changes')).toBeTruthy();
  });

  it('edits the name and the line', () => {
    const onName = vi.fn();
    const onAbout = vi.fn();
    show(<TopicView {...topic} onName={onName} onAbout={onAbout} />);
    fireEvent.change(screen.getByDisplayValue('Product updates'), { target: { value: 'News' } });
    expect(onName).toHaveBeenCalledWith('News');
    fireEvent.change(screen.getByPlaceholderText('e.g. First look at new features'), {
      target: { value: 'x' },
    });
    expect(onAbout).toHaveBeenCalledWith('x');
  });
});

describe('LimitsView (C-063)', () => {
  it('shows the limit, who is at it, and changes it', () => {
    const onLimit = vi.fn();
    show(
      <LimitsView
        limit={4}
        options={[
          { id: '4', label: '4 a week' },
          { id: '5', label: '5 a week' },
        ]}
        atLimit="6 people have already got 4 or more this week"
        onBack={noop}
        onLimit={onLimit}
      />,
    );
    expect(screen.getByText('6 people have already got 4 or more this week')).toBeTruthy();
    tap('5 a week');
    expect(onLimit).toHaveBeenCalledWith(5);
  });
});

const person: PersonViewProps = {
  name: 'Priya Nair',
  email: 'priya@example.com',
  tags: [],
  origin: 'Beta list',
  zone: 'Pacific Time',
  zoneFrom: 'From your file',
  consent: [],
  grid: {
    channels: [{ id: 'email', label: 'Email' }],
    rows: [
      {
        topic: 'newsletter',
        label: 'Newsletter',
        cells: [{ channel: 'Email', state: 'agreed', label: 'Agreed' }],
      },
      {
        topic: 'offers',
        label: 'Offers',
        cells: [{ channel: 'Email', state: 'unknown', label: "Hasn't answered" }],
      },
    ],
    askLabel: 'Ask',
    onAsk: noop,
  },
  onMerge: noop,
  onUndoMerge: noop,
};

describe('PersonView with the consent grid (C-059)', () => {
  it('shows consent by topic, with Ask on an unknown one', () => {
    const onAsk = vi.fn();
    show(
      <PersonView
        {...person}
        grid={{ ...(person.grid as NonNullable<typeof person.grid>), onAsk }}
      />,
    );
    expect(screen.getByText('Agreed to')).toBeTruthy();
    expect(screen.getByText('Newsletter')).toBeTruthy();
    tap('Ask');
    expect(onAsk).toHaveBeenCalledWith('offers', 'Email');
  });
});

const postal: PostalViewProps = {
  address: '',
  business: 'Lumen Notes',
  signature: 'Maya · Lumen Notes',
  waits: 'your flows "Welcome", "Thank someone who pays" and "Trial ending"',
  onBack: noop,
  onAddress: noop,
  onSave: noop,
};

describe('PostalView (C-063)', () => {
  it('asks once, with the reason, who sees it, and what waits without it', () => {
    const onSave = vi.fn();
    const first = show(<PostalView {...postal} onSave={onSave} />);
    // Why, in one line (SEND-16).
    expect(
      screen.getByText('The law asks for it in marketing email. A PO box works.'),
    ).toBeTruthy();
    expect(screen.getByText('Updates and flows wait for this')).toBeTruthy();
    expect(screen.getByPlaceholderText(/^For example: 12 Main Street/)).toBeTruthy();
    fireEvent.click(screen.getByText('Save address'));
    expect(onSave).not.toHaveBeenCalled();
    first.unmount();
    const saved = show(<PostalView {...postal} address="12 Main St" saved onSave={onSave} />);
    expect(screen.getByText('Address saved')).toBeTruthy();
    // Saved, the button goes quiet: it says so and does nothing.
    expect(screen.queryByText('Save address')).toBeNull();
    fireEvent.click(screen.getByText('Saved'));
    expect(onSave).not.toHaveBeenCalled();
    saved.unmount();
    show(<PostalView {...postal} address="12 Main St" onSave={onSave} />);
    tap('Save address');
    expect(onSave).toHaveBeenCalledOnce();
  });

  it('shows the footer it makes, and opens the layouts', () => {
    const onLook = vi.fn();
    show(<PostalView {...postal} address="12 Main St" onLook={onLook} />);
    expect(screen.getByText('How it looks at the bottom of an email')).toBeTruthy();
    expect(screen.getAllByText('12 Main St').length).toBeGreaterThan(0);
    tap('See it in your layouts');
    expect(onLook).toHaveBeenCalledOnce();
  });

  it('shows in the shell, and in More with its state', () => {
    show(<ShellPostalView {...postal} balance="$1.99" onSelect={noop} />).unmount();
    const onPostal = vi.fn();
    show(
      <MoreView
        balance="$1.99"
        address="none"
        business="Lumen Notes"
        onBalance={noop}
        onPostal={onPostal}
        postalSaved
        onSettings={noop}
      />,
    );
    expect(screen.getByText('Saved')).toBeTruthy();
    tap('Postal address');
    expect(onPostal).toHaveBeenCalledOnce();
  });
});

const page: PreferencesViewProps = {
  business: 'Lumen Notes',
  email: 'priya@example.com',
  topics: [
    { id: 'newsletter', label: 'Newsletter', about: 'Once a month.', on: true },
    { id: 'offers', label: 'Offers', about: 'Deals, now and then.', on: false },
  ],
  status: 'choosing',
  days: '90',
  onToggle: noop,
  onSave: noop,
  onAll: noop,
  onUndo: noop,
};

describe('the pages her own people see (C-064)', () => {
  it('carries her name and the Reach footer, and none of the app', () => {
    show(<PreferencesView {...page} />);
    expect(screen.getByText('Lumen Notes')).toBeTruthy();
    // Made, not sent: nobody was sent this page (START-25).
    expect(screen.getByText('Made with BuffApe Reach')).toBeTruthy();
    expect(screen.queryByText('People')).toBeNull();
  });

  it('says what each topic is, in one line', () => {
    show(<PreferencesView {...page} />);
    expect(screen.getByText('Once a month.')).toBeTruthy();
    expect(screen.getByText('Deals, now and then.')).toBeTruthy();
  });

  it('chooses topics, saves, or unsubscribes from everything, saying what that stops', () => {
    const onSave = vi.fn();
    const onAll = vi.fn();
    const onToggle = vi.fn();
    show(<PreferencesView {...page} onSave={onSave} onAll={onAll} onToggle={onToggle} />);
    // Ticks wait for Save, where a switch would mean it changed at once (START-25).
    expect(screen.queryByRole('switch')).toBeNull();
    const ticks = screen.getAllByRole('checkbox');
    expect(ticks[0]?.getAttribute('aria-checked')).toBe('true');
    expect(ticks[1]?.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(ticks[1] as HTMLElement);
    expect(onToggle).toHaveBeenCalledWith('offers');
    expect(
      screen.getByText(
        'This stops newsletters, updates and offers. Receipts for things you buy and sign-in codes still come.',
      ),
    ).toBeTruthy();
    tap('Save my choices');
    tap('Unsubscribe from everything');
    expect(onSave).toHaveBeenCalledOnce();
    expect(onAll).toHaveBeenCalledOnce();
  });

  it('says saved, and what stops and what still comes once unsubscribed, with an Undo', () => {
    const onUndo = vi.fn();
    // Saved is one line, and the button stays where it was, quiet.
    const saved = show(<PreferencesView {...page} status="saved" />);
    expect(screen.getByText('Saved.')).toBeTruthy();
    expect(screen.getByText('Save my choices')).toBeTruthy();
    saved.unmount();
    show(<PreferencesView {...page} status="unsubscribed" onUndo={onUndo} />);
    expect(screen.getByText("You're unsubscribed")).toBeTruthy();
    expect(screen.getByText("You won't get emails from Lumen Notes any more.")).toBeTruthy();
    expect(
      screen.getByText(/Receipts for things you buy and sign-in codes still come/),
    ).toBeTruthy();
    expect(screen.getByText(/Undo turns back on the topics you had before/)).toBeTruthy();
    tap('Undo');
    expect(onUndo).toHaveBeenCalledOnce();
  });

  it('lets someone with an old link still stop, and says how long links last', () => {
    const onAll = vi.fn();
    show(<PreferencesView {...page} status="expired" onAll={onAll} />);
    expect(screen.getByText('This link is out of date')).toBeTruthy();
    expect(screen.getByText(/work for 90 days/)).toBeTruthy();
    // It stops the same things as "Unsubscribe from everything".
    expect(
      screen.getByText(
        /updates and offers\. Receipts for things you buy and sign-in codes still come/,
      ),
    ).toBeTruthy();
    tap('Unsubscribe from everything');
    expect(onAll).toHaveBeenCalledOnce();
  });

  it("says You're confirmed with what they confirmed, in Spanish too", () => {
    const onChoose = vi.fn();
    const topics = ['Newsletter', 'Product updates'];
    show(<ConfirmedView business="Lumen Notes" topics={topics} onChoose={noop} />).unmount();
    expect(screen.queryByText("You're confirmed")).toBeNull();
    show(<ConfirmedView business="Lumen Notes" topics={topics} onChoose={onChoose} />);
    expect(screen.getByText("You're confirmed")).toBeTruthy();
    expect(screen.getByText(/about newsletter and product updates/)).toBeTruthy();
    tap('Choose what you hear about');
    expect(onChoose).toHaveBeenCalledOnce();
    show(<ConfirmedView business="Lumen Notes" topics={topics} onChoose={noop} />, 'es');
    expect(screen.getByText('Todo confirmado')).toBeTruthy();
  });
});

describe('topics in the prototype', () => {
  const play = (page: ReturnType<typeof seed>, ...actions: Action[]) =>
    actions.reduce(reduce, page);
  const start = seed('topics-start');
  const counts = (p: ReturnType<typeof seed>) =>
    topicsOf(inputs(p.topics, p.people.consent.email.agreed)).map((x) => x.agreed);

  it('starts with three topics: the import answers the newsletter and updates, offers is unasked', () => {
    const rows = topicsOf({ added: [], meta: {}, emailAgreed: 287 });
    expect(rows.map((r) => r.id)).toEqual(['newsletter', 'updates', 'offers']);
    expect(rows.map((r) => r.agreed)).toEqual([287, 287, 0]);
    expect(rows.map((r) => r.askable)).toEqual([0, 0, 287]);
    expect(start.screen).toBe('topics');
  });

  it('gives Topics and the update card one count, so they never disagree', () => {
    expect(counts(start)[1]).toBe(updatesAgreed(start));
    expect(gateNow(start).agreed).toBe(counts(start)[1]);
    expect(gateNow(start).agreed).toBe(start.people.consent.email.agreed);
  });

  it('adds a topic of her own with nobody agreed, opens it, and not twice and not empty', () => {
    const added = seed('topics-added');
    expect(added.screen).toBe('topic');
    expect(added.topics.added.map((x) => x.name)).toEqual(['Beta invites']);
    expect(added.topics.added[0]?.about).toBe('First look at new features, a few times a year.');
    expect(counts(added).at(-1)).toBe(0);
    const again = play(
      added,
      { type: 'topics-add' },
      { type: 'topics-name', name: 'beta invites' },
    );
    expect(canAdd(again.topics, 287)).toBe(false);
    expect(play(again, { type: 'topics-save' }).screen).toBe('topic-add');
    expect(play(start, { type: 'topics-add' }, { type: 'topics-save' }).topics.added).toEqual([]);
    expect(seed('topics-adding').screen).toBe('topic-add');
  });

  it('opens a topic, renames and describes it, and never leaves an added one without a name', () => {
    const open = seed('topic-open');
    expect(open.screen).toBe('topic');
    expect(open.topics.open).toBe('updates');
    const edited = play(
      open,
      { type: 'topics-edit-name', name: 'Product news' },
      { type: 'topics-edit-about', about: 'What shipped.' },
      { type: 'topics-edit-save' },
    );
    const updated = topicById(inputs(edited.topics, 287), 'updates');
    expect(updated?.name).toBe('Product news');
    expect(updated?.about).toBe('What shipped.');
    const added = seed('topics-added');
    const blank = play(
      added,
      { type: 'topics-edit-name', name: ' ' },
      { type: 'topics-edit-save' },
    );
    expect(blank.topics.meta).toEqual({});
    const noName = play(open, { type: 'topics-edit-name', name: '' }, { type: 'topics-edit-save' });
    expect(topicById(inputs(noName.topics, 287), 'updates')?.name).toBeUndefined();
  });

  it('removes only what she added, and can bring it back', () => {
    const removed = seed('topics-removed');
    expect(removed.screen).toBe('topics');
    expect(removed.topics.added).toEqual([]);
    expect(removed.topics.removed?.name).toBe('Beta invites');
    const back = play(removed, { type: 'topics-restore' });
    expect(back.topics.added.map((x) => x.name)).toEqual(['Beta invites']);
    expect(back.topics.removed).toBeNull();
    expect(play(back, { type: 'topics-restore' }).topics.added).toHaveLength(1);
    const starter = play(start, { type: 'topics-open', id: 'offers' }, { type: 'topics-remove' });
    expect(starter.screen).toBe('topic');
    expect(starter.topics.removed).toBeNull();
  });

  it('asks the people who have not answered, once, and can take it back until it goes', () => {
    const asked = seed('topic-asked');
    expect(asked.topics.asked).toEqual(['offers']);
    expect(play(asked, { type: 'topics-ask' }).topics.asked).toEqual(['offers']);
    expect(play(asked, { type: 'topics-ask-undo' }).topics.asked).toEqual([]);
    expect(seed('topic-none').topics.open).toBe('offers');
    expect(play(start, { type: 'topics-ask' }).topics.asked).toEqual([]);
  });

  it('has a person agree to some topics and not be asked about others', () => {
    const first = people[0];
    if (!first) throw new Error('no sample person');
    const [newsletter, , offers, mine] = topicsOf({
      added: [{ id: 'topic-1', name: 'Beta invites', about: '' }],
      meta: {},
      emailAgreed: 287,
    });
    if (!newsletter || !offers || !mine) throw new Error('missing topics');
    expect(topicState(first.consent.email, newsletter, 'email')).toBe('agreed');
    expect(topicState(first.consent.email, offers, 'email')).toBe('unknown');
    expect(topicState(first.consent.email, mine, 'email')).toBe('unknown');
    expect(topicState({ state: 'stopped' }, offers, 'email')).toBe('stopped');
    expect(seed('person-topics').screen).toBe('person');
  });

  it('saves the postal address once it has words', () => {
    const ask = seed('postal-ask');
    expect(ask.screen).toBe('postal');
    expect(play(ask, { type: 'topics-address-save' }).topics.addressSaved).toBe(false);
    const saved = seed('postal-saved');
    expect(saved.topics.addressSaved).toBe(true);
    expect(play(saved, { type: 'topics-address', address: 'Elsewhere' }).topics.addressSaved).toBe(
      false,
    );
  });

  it('lets a person choose topics, unsubscribe from everything and take it back, and expire', () => {
    const open = seed('public-choosing');
    expect(open.screen).toBe('public-preferences');
    expect(open.topics.off).toEqual(['offers']);
    const on = play(
      open,
      { type: 'topics-toggle', id: 'offers' },
      { type: 'topics-toggle', id: 'updates' },
    );
    expect(on.topics.off).toEqual(['updates']);
    expect(seed('public-saved').topics.status).toBe('saved');
    const gone = seed('public-gone');
    expect(gone.topics.status).toBe('unsubscribed');
    expect(play(gone, { type: 'topics-public-undo' }).topics.status).toBe('choosing');
    expect(seed('public-expired').topics.status).toBe('expired');
    expect(seed('public-confirmed').screen).toBe('public-confirmed');
  });

  it('moves the counts when someone unsubscribes, everywhere at once, and back on undo', () => {
    const before = seed('public-choosing');
    const gone = seed('public-gone');
    const email = before.people.consent.email;
    expect(gone.people.consent.email.agreed).toBe(email.agreed - 1);
    expect(gone.people.consent.email.stopped).toBe(email.stopped + 1);
    expect(counts(gone)[1]).toBe(email.agreed - 1);
    expect(gateNow(gone).agreed).toBe(email.agreed - 1);
    const back = play(gone, { type: 'topics-public-undo' });
    expect(back.people.consent.email).toEqual(email);
    // An old link lets them stop in one tap too, and only once.
    const old = play(seed('public-expired'), { type: 'topics-public-all' });
    expect(old.people.consent.email.agreed).toBe(email.agreed - 1);
    expect(play(old, { type: 'topics-public-all' }).people.consent.email.agreed).toBe(
      email.agreed - 1,
    );
    expect(seed('person-stopped').screen).toBe('person');
  });

  it('skips people who already got too many emails, and warns about spam, with the limit to change', () => {
    expect(fatiguedAt(5)).toBe(0);
    expect(fatiguedAt(4)).toBe(6);
    expect(fatiguedAt(2)).toBe(37);
    expect(gateNow(seed('update-card')).fatigued).toBe(0);
    const tired = seed('card-fatigue');
    expect(gateNow(tired).fatigued).toBe(6);
    expect(gateNow(tired).reach).toBe(gateNow(tired).agreed - 6);
    expect(gateNow(tired).ok).toBe(true);
    expect(play(tired, { type: 'topics-limits' }).screen).toBe('limits');
    expect(play(tired, { type: 'topics-limit', limit: 5 }).topics.limit).toBe(5);
    expect(gateNow(play(tired, { type: 'topics-limit', limit: 5 })).fatigued).toBe(0);
    expect(seed('limits').topics.limit).toBe(5);
    expect(seed('card-fatigue').topics.limit).toBe(3);
    expect(LIMITS).toContain(seed('card-fatigue').topics.limit);
    expect(spamSignals('Dark mode is here', 'It is live.')).toEqual([]);
    expect(spamSignals('FREE MONEY!! Dark mode', '')).toEqual(['subject', 'words']);
    expect(gateNow(seed('card-spam')).spam).toEqual(['subject', 'words']);
    expect(gateNow(seed('update-card')).spam).toEqual([]);
  });
});
