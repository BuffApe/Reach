import { useShell } from '@buffcore/app-shell';
import type { T } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { getConsent, getPerson, getSummary, merge, undoMerge } from 'contacts-extension/contract';
import { useEffect, useState } from 'react';
import { type ConsentFact, heardWords, LOOK, standingWords } from './consent-words.ts';
import { failedOf } from './failed.tsx';
import { listOf } from './formats.ts';
import { whenShort } from './inbox-words.ts';
import type { PeopleViewProps } from './PeopleView.tsx';
import type { PersonViewProps } from './PersonView.tsx';
import { useEveryone } from './people-pages.ts';
import { usePersonKind } from './person-kind.ts';
import { personGrid } from './person-topics.ts';

/** How long a search waits for the next key before it asks. */
const TYPING_MS = 250;

/** A value that follows another once it has stayed the same for a moment. */
function useSettled<V>(value: V, ms: number): V {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/**
 * Your people (C-006): everyone who matches the search and the tag (a hundred at a time, each page
 * asked for as the last arrives), how many are in, how many agreed to email, and the tags in use.
 * Each person reads as what they said about email (C-007): someone who hasn't answered says so, and
 * is never shown as agreed.
 */
export function usePeopleList(): Pick<
  PeopleViewProps,
  | 'total'
  | 'agreed'
  | 'rows'
  | 'search'
  | 'tag'
  | 'tags'
  | 'load'
  | 'empty'
  | 'onRetry'
  | 'onSearch'
  | 'onTag'
> {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const [search, onSearch] = useState('');
  const [tag, onTag] = useState('all');
  const q = useSettled(search.trim(), TYPING_MS);
  const summary = useRoute(api, getSummary, {});
  const consent = useRoute(api, getConsent, {});
  const found = useEveryone(q, tag, summary.data?.total);
  const count = (n: number) => new Intl.NumberFormat(locale).format(n);
  const email = consent.data?.channels.find((it) => it.channel === 'email');
  return {
    total: count(summary.data?.total ?? 0),
    agreed: count(email?.agreed ?? 0),
    // Each face's hue is drawn from the name, the same on every screen: contacts keeps no color.
    rows: found.items.map((person) => ({
      id: person.id,
      name: person.name || person.email || t('app.people.unnamed'),
      // What they are first, then their tags; someone nobody has sorted yet is New (C-115).
      kind: t(`app.kind.${person.kind ?? 'new'}`),
      tags: listOf(person.tags, locale),
      consent: LOOK[person.consent],
      consentLabel: standingWords(t, person.consent),
    })),
    search,
    tag,
    // Everyone, each kind somebody is (New last), then the tags: a kind chip says `kind:`, a tag `tag:`.
    tags: [
      { id: 'all', label: t('app.people.tagAll') },
      ...(summary.data?.kinds ?? []).map((id) => ({
        id: `kind:${id}`,
        label: t(`app.kinds.${id}`),
      })),
      ...(summary.data?.tags ?? []).map((name) => ({ id: `tag:${name}`, label: name })),
    ],
    load:
      summary.isError || found.load === 'error'
        ? 'error'
        : summary.isPending || (found.load === 'loading' && found.items.length === 0)
          ? 'loading'
          : 'ready',
    empty: summary.data?.total === 0,
    onRetry: () => {
      void summary.refetch();
      found.retry();
    },
    onSearch,
    onTag,
  };
}

/** A time zone in words ("Eastern Time", "hora del este"), through `Intl`, never `America/New_York`. */
export function zoneInWords(locale: string, zone: string): string {
  const part = new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: 'longGeneric' })
    .formatToParts(new Date())
    .find((it) => it.type === 'timeZoneName');
  return part?.value ?? zone;
}

/** A person's consent for each channel, as they said it: where we heard it and when, or that we haven't asked. */
const consentRows = (
  t: T,
  locale: string,
  facts: readonly (ConsentFact & { channel: 'email' | 'text' })[],
): PersonViewProps['consent'] =>
  facts.map((fact) => ({
    channel: t(`app.channel.${fact.channel}`),
    consent: LOOK[fact.state],
    consentLabel: standingWords(t, fact.state),
    source: heardWords(t, locale, fact),
  }));

/**
 * Someone from her waitlist who hasn't answered about email otherwise (C-136): they agreed, on its page,
 * to its emails only (a confirmation, a welcome with their place, and their invite), never to marketing.
 */
function waitlistOnly(
  t: T,
  locale: string,
  person:
    | {
        origin: { source: string; at: string };
        consent: readonly { channel: string; state: string }[];
      }
    | undefined,
  rows: PersonViewProps['consent'],
): PersonViewProps['consent'] {
  if (person?.origin.source !== 'waitlist') return rows;
  const email = person.consent.find((fact) => fact.channel === 'email');
  if (email && email.state !== 'unknown') return rows;
  const said = {
    channel: t('app.channel.email'),
    consent: 'agreed' as const,
    consentLabel: t('app.starts.consent.label'),
    source: t('app.starts.consent.waitlist', {
      date: whenShort(locale, person.origin.at, Date.now()),
    }),
  };
  return email ? rows.map((row) => (row.channel === said.channel ? said : row)) : [said, ...rows];
}

/**
 * One person (C-006): their details, where they came from, their time zone and where we got it
 * (Q8), a record that may be the same person, and the merge with its undo while it can be undone.
 * Merging or undoing refreshes everything that read people. A change that didn't go through (a
 * refusal, or the network) is a toast over the page as it was, never "That didn't load".
 */
export function usePerson(id: string): PersonViewProps & { personId: string | null } {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const query = useRoute(api, getPerson, { params: { id } });
  const doMerge = useAction(api, merge);
  const doUndo = useAction(api, undoMerge);
  const data = query.data;
  const person = data?.person;
  const primary = (channel: 'email' | 'phone') =>
    person?.addresses.find((it) => it.channel === channel && it.primary)?.value;
  const email = primary('email') ?? '';
  const phone = primary('phone');
  const other = data?.mergeWith;
  const undo = data?.undo;
  const kind = usePersonKind(person);
  const { error: kindError, reset: resetKind, ...kinds } = kind;
  const reset = () => {
    doMerge.reset();
    doUndo.reset();
    resetKind();
  };
  return {
    ...kinds,
    personId: person?.id ?? null,
    name: person?.name || email || phone || t('app.people.unnamed'),
    email,
    phone,
    tags: person?.tags ?? [],
    origin: person ? t(`app.origin.${person.origin.source}`, { detail: person.origin.detail }) : '',
    zone: person ? zoneInWords(locale, person.zone.name) : '',
    zoneFrom: person ? t(`app.zone.${person.zone.from}`) : '',
    consent: waitlistOnly(t, locale, person, consentRows(t, locale, person?.consent ?? [])),
    grid: personGrid(t, locale, data?.topics),
    mergeWith: other
      ? [other.name, other.email ?? other.phone].filter(Boolean).join(', ')
      : undefined,
    mergeName: other?.name,
    // Its address under its name: the email, or the phone when it has only that.
    mergeEmail: undo
      ? (undo.other.email ?? undo.other.name)
      : (other?.email ?? other?.phone ?? undefined),
    merged: Boolean(undo),
    load: query.isPending ? 'loading' : query.isError ? 'error' : 'ready',
    failed: failedOf(t, doMerge.error, doUndo.error, kindError),
    onFailedDismiss: reset,
    onRetry: () => {
      reset();
      void query.refetch();
    },
    onMerge: () => {
      if (!person || !other || doMerge.isPending) return;
      doMerge.mutate({ params: { id: person.id }, body: { otherId: other.id } });
    },
    onUndoMerge: () => {
      if (!undo || doUndo.isPending) return;
      doUndo.mutate({ params: { id: undo.mergeId }, body: {} });
    },
  };
}
