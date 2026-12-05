import type { EntityManager } from '@buffcore/db';
import type { Actor, App } from '@buffcore/server';
import { moreNames } from '../../../../../prototype/data/more-people.ts';
import { type Person, people } from '../../../../../prototype/data/people.ts';
import { ask } from './call.ts';
import { afternoonZone, READER_EMAIL } from './reader.ts';

/** Where an answer came from, as `contacts` names the sources: a file she imported, or her product's events. */
const sourceOf = (person: Person) => (person.origin.source === 'events' ? 'event' : 'import');

const CHANNELS = ['email', 'text'] as const;

/** How many more beta users her file brought: the people behind "and more" that the named sample doesn't show. */
const REST = 12;

/**
 * The rest of her beta file: invented names (the prototype's own list of them), each a beta user who
 * said yes to email in the file's Newsletter column, as the named ones did. Without them the people who
 * never answered would be more than a quarter of the beta list, and Reach would not send her update.
 */
const rest: readonly Person[] = moreNames(
  REST,
  people.map((one) => one.name),
).map((name, i) => ({
  id: `01928c6e-7000-7000-8000-0000000004${String(i).padStart(2, '0')}`,
  name,
  email: `${name.toLowerCase().replace(' ', '.')}@example.com`,
  tags: ['beta user'],
  origin: { source: 'spreadsheet', detail: 'beta-users.csv', at: '2026-11-15T15:10:00Z' },
  zone: { name: 'America/New_York', from: 'business' },
  consent: {
    email: {
      state: 'agreed',
      from: 'Yes in your import file',
      at: '2026-11-15T15:10:00Z',
    },
    text: { state: 'unknown' },
    push: { state: 'unknown' },
  },
}));

/** Everyone the desk makes: the named people, then the rest of her beta file. */
export const everyone: readonly Person[] = [...people, ...rest];

/**
 * Everyone, with the journey's reader (`READER_EMAIL`) where it is early afternoon `at`, so the update
 * reaches them now whatever the hour; everyone else keeps their own zone, and the gate its quiet hours.
 */
export const everyoneAt = (at: Date): readonly Person[] =>
  everyone.map((one) =>
    one.email === READER_EMAIL ? { ...one, zone: { name: afternoonZone(at), from: 'file' } } : one,
  );

/**
 * Maya's people, with their kinds, tags, time zones and what each said about email and texts: each is
 * made by `contacts.upsert` (found by address, so a second run finds the same person) and, only when it
 * made them, the consent they gave (`contacts.record_consent`; nothing said is no row at all). A person
 * who is already there is left exactly as they are. Email and texts are the channels recorded; push is
 * never recorded by an import.
 */
export async function makePeople(app: App, em: EntityManager, maya: Actor) {
  for (const person of everyoneAt(new Date())) {
    const made = (await ask(app, em, maya, 'contacts.upsert', {
      body: {
        name: person.name,
        email: person.email,
        ...(person.phone ? { phone: person.phone } : {}),
        tags: [...person.tags],
        ...(person.kind ? { kind: person.kind } : {}),
        origin: {
          source: person.origin.source,
          detail: person.origin.detail,
          at: person.origin.at,
        },
        zone: person.zone.name,
      },
    })) as { person: { id: string }; created: boolean };
    if (made.created) await recordConsent(app, em, maya, made.person.id, person);
  }
}

/** The topics a yes to email in a file or an event counts for (`contacts`' own list: Offers always asks first). */
const TOPICS_A_YES_COUNTS_FOR = ['newsletter', 'updates'];

/**
 * What a person said, as the import writes it. A stop is from every channel at once and nothing is written
 * after it (`contacts` refuses it), so a person who stopped has that one answer. A yes to email also says yes
 * to the topics a file's question stands for, each a row of its own: without them nobody has agreed to
 * Product updates and no update can go.
 */
async function recordConsent(app: App, em: EntityManager, maya: Actor, id: string, person: Person) {
  const stopped = CHANNELS.filter((channel) => person.consent[channel].state === 'stopped');
  for (const channel of stopped.length > 0 ? stopped : CHANNELS) {
    const entry = person.consent[channel];
    if (entry.state === 'unknown') continue;
    const said = {
      channel,
      state: entry.state,
      source: sourceOf(person),
      // Where they said it (a file, the app); `contacts` keeps none when there is none to say.
      evidence: entry.from,
    };
    await ask(app, em, maya, 'contacts.record_consent', { params: { id }, body: said });
    if (channel !== 'email' || entry.state !== 'agreed') continue;
    for (const topic of TOPICS_A_YES_COUNTS_FOR) {
      await ask(app, em, maya, 'contacts.record_consent', {
        params: { id },
        body: { ...said, topic },
      });
    }
  }
}
