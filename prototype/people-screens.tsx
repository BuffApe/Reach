/** The people list, one person and who agreed: the store's page mapped onto the views. */
import { ConsentView } from '../apps/app/src/screens/ConsentView.tsx';
import { listOf } from '../apps/app/src/screens/formats.ts';
import { PeopleView } from '../apps/app/src/screens/PeopleView.tsx';
import { PersonView } from '../apps/app/src/screens/PersonView.tsx';
import { useSize } from '../apps/app/src/screens/size.tsx';
import type { Consent } from '../design/components/ConsentChip.tsx';
import { costRow } from './cost-words.ts';
import type { Kind } from './data/kinds.ts';
import { maya, workspace } from './data/maya.ts';
import { type Channel, type ConsentState, type Counts, hueFor } from './data/people.ts';
import { askable } from './data/roster.ts';
import { dayAt } from './day-words.ts';
import { askAudience } from './flow-audience.ts';
import { fromProduct } from './inbox-model.ts';
import { inChip, kindWord, peopleChips, personKindOf } from './kind-props.ts';
import { kindNow } from './kinds-store.ts';
import { peopleNow, personNow } from './people-now.ts';
import { personGrid } from './person-grid.ts';
import { recentFor } from './person-recent.ts';
import { readsOnly } from './reads.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { productRowsFor } from './send-one-now.ts';
import type { Page } from './store.ts';

const LOOK: Record<ConsentState, Consent> = {
  agreed: 'agreed',
  unknown: 'waiting',
  'not-agreed': 'stopped',
  stopped: 'stopped',
};
const KEY: Record<ConsentState, string> = {
  agreed: 'agreed',
  unknown: 'unknown',
  'not-agreed': 'notAgreed',
  stopped: 'stopped',
};
/** Push is not on yet, so no row says anything about it (plan/competition.md, rule 5). */
const CHANNELS: readonly Channel[] = ['email', 'text'];

/** A time zone in words ("Eastern Time", "hora del este"), through `Intl`, never `America/New_York`. */
function zoneInWords(locale: string, zone: string): string {
  const part = new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: 'longGeneric' })
    .formatToParts(new Date())
    .find((x) => x.type === 'timeZoneName');
  return part?.value ?? zone;
}

export function PeopleScreen({ page, dispatch, c }: { page: Page; dispatch: Dispatch; c: Common }) {
  const { t, fmt } = c;
  const p = page.people;
  const q = p.search.trim().toLowerCase();
  // Everyone in her list now (with any stop), the named people first: as many rows as the count.
  const list = peopleNow(p);
  const shown = list
    .filter((x) => inChip(x, p.tag, page.kinds))
    .filter((x) => !q || `${x.name} ${x.email}`.toLowerCase().includes(q));
  // Narrowed by a chip or a search, the count says how many are shown, not everyone.
  const narrowed = Boolean(p.tag) || Boolean(q);
  const rows = shown.map((x) => ({
    id: x.id,
    name: x.name,
    hue: hueFor(x.name),
    kind: kindWord(c, kindNow(page.kinds, x.id)),
    tags: listOf(x.tags, c.locale),
    consent: LOOK[x.consent.email.state],
    consentLabel: t(`app.consent.${KEY[x.consent.email.state]}`),
  }));
  return (
    <PeopleView
      {...readsOnly(page)}
      total={fmt(narrowed ? shown.length : p.total)}
      agreed={fmt(
        narrowed
          ? shown.filter((x) => x.consent.email.state === 'agreed').length
          : p.consent.email.agreed,
      )}
      rows={rows}
      // Beside the list (a tablet or computer), the person open is the chosen row.
      chosen={page.screen === 'person' ? (p.personId ?? undefined) : undefined}
      search={p.search}
      tag={p.tag ?? 'all'}
      tags={peopleChips(list, page.kinds, c)}
      load={c.load}
      offline={c.offline}
      empty={p.total === 0}
      onRetry={c.onRetry}
      onSearch={(value) => dispatch({ type: 'people-search', value })}
      onTag={(id) => dispatch({ type: 'people-tag', tag: id === 'all' ? null : id })}
      onOpen={(id) => dispatch({ type: 'people-open', id })}
      onImport={c.go('import')}
      onConsent={c.go('consent')}
      onTopics={c.go('topics')}
    />
  );
}

export function PersonScreen({ page, dispatch, c }: { page: Page; dispatch: Dispatch; c: Common }) {
  const { t, locale } = c;
  const size = useSize();
  // Whoever she opened, from her list as it is now; the first in it when nobody was.
  const person = personNow(page.people, page.people.personId) ?? peopleNow(page.people)[0];
  if (!person) return null;
  // Her product's emails to them sit among their conversations (C-137).
  const recent = recentFor(person.name, t, locale, productRowsFor(page, c, person.name));
  const source = (e: (typeof person.consent)[Channel]) =>
    e.from && e.at
      ? t('app.consent.source', {
          from: e.from,
          date: dayAt(locale, e.at),
        })
      : t('app.consent.noSource');
  return (
    <PersonView
      readOnly={readsOnly(page).readOnly}
      name={person.name}
      hue={hueFor(person.name)}
      email={person.email}
      phone={person.phone}
      tags={person.tags}
      origin={t(`app.origin.${person.origin.source}`, { detail: person.origin.detail })}
      zone={zoneInWords(locale, person.zone.name)}
      zoneFrom={t(`app.zone.${person.zone.from}`)}
      since={recent.since}
      recent={
        recent.recent
          ? { ...recent.recent, onOpen: openRecent(page, dispatch, c), onAddMoney: c.go('balance') }
          : undefined
      }
      consent={CHANNELS.map((ch) => ({
        channel: t(`app.channel.${ch}`),
        consent: LOOK[person.consent[ch].state],
        consentLabel: t(`app.consent.${KEY[person.consent[ch].state]}`),
        source: source(person.consent[ch]),
      }))}
      grid={personGrid(person, page, c)}
      mergeWith={
        person.mergeWith ? `${person.mergeWith.name}, ${person.mergeWith.email}` : undefined
      }
      mergeName={person.mergeWith?.name}
      mergeEmail={person.mergeWith?.email}
      merged={page.people.merged && Boolean(person.mergeWith)}
      load={c.load}
      offline={c.offline}
      onBack={size === 'phone' ? c.go('people') : undefined}
      // Writing to them and a note for the team live in their conversation, in the inbox.
      onEmail={c.go('inbox')}
      onNote={c.go('inbox')}
      onRetry={c.onRetry}
      onMerge={() => dispatch({ type: 'people-merge' })}
      onUndoMerge={() => dispatch({ type: 'people-unmerge' })}
      kind={personKindOf(page.kinds, person.id, c)}
      onKindPick={(open) => dispatch({ type: 'kinds-pick', open })}
      onKind={(kind) => dispatch({ type: 'kinds-set', id: person.id, kind: kind as Kind })}
      onKindDecline={(id) => dispatch({ type: 'kinds-decline', id })}
      onKindUndo={() => dispatch({ type: 'kinds-undo' })}
    />
  );
}

export function ConsentScreen({ page, c }: { page: Page; dispatch: Dispatch; c: Common }) {
  const { t, fmt } = c;
  const group = (ch: Channel, n: Counts) => ({
    channel: t(`app.channel.${ch}`),
    counts: [
      { label: t('app.consent.agreed'), count: fmt(n.agreed) },
      { label: t('app.consent.notAgreed'), count: fmt(n.notAgreed) },
      { label: t('app.consent.stopped'), count: fmt(n.stopped) },
      { label: t('app.consent.unknown'), count: fmt(n.unknown) },
    ],
  });
  const waiting = page.people.consent.email.unknown;
  const list = peopleNow(page.people);
  return (
    <ConsentView
      // Release 1 is email only: the counts show email's, as the app does (START-16).
      groups={[group('email', page.people.consent.email)]}
      waiting={waiting}
      ask={{
        draft: t('app.consent.ask.draft', { name: maya.firstName, business: workspace.name }),
        people: t('app.consent.ask.people', { n: fmt(waiting) }),
        time: t('app.consent.ask.time'),
        // The one price: the most its emails can take from the balance.
        cost: costRow(waiting, c),
        button: t('app.consent.ask.button', { n: fmt(waiting) }),
        // Never to anyone who asked us to stop: who that is, and when, a tap away.
        audience: askAudience(
          'consent',
          askable(list),
          list.filter((x) => x.consent.email.state === 'stopped'),
          c,
        ),
      }}
      asked={page.people.asked}
      domainReady={page.domain.status === 'ready'}
      load={c.load}
      offline={c.offline}
      onBack={c.go('people')}
      onRetry={c.onRetry}
      // No `onAsk`: an ask can't send yet, so the build draws none of it (PEOPLE-02).
      onDomain={c.go('domain')}
    />
  );
}

/**
 * A Recent row opens where it is read: a conversation in the inbox; an email her product sent
 * (C-137) in Sent, open.
 */
const openRecent = (page: Page, dispatch: Dispatch, c: Common) => (id: string) => {
  if (!page.inbox.convs.some((x) => x.id === id && fromProduct(x))) return c.go('inbox')();
  dispatch({ type: 'inbox-view', view: 'sent' });
  dispatch({ type: 'inbox-open', id });
};
