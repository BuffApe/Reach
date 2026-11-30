import { useMe, useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import type { T } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import {
  createEventSource,
  getEvents,
  receiveEvent,
  revokeEventSource,
  sendTestEvent,
} from 'contacts-extension/contract';
import { getSite } from 'reach-extension/contract';
import { useState } from 'react';
import { standingWords } from './consent-words.ts';
import type { EventRow, EventsViewProps } from './EventsView.tsx';
import { dayTime } from './formats.ts';
import { whenShort } from './inbox-words.ts';
import { copyText } from './share.ts';

type Row = RouteOutput<typeof getEvents>['events'][number];

/**
 * One event in a line: who it was about, and what it said about email ("Hana Okafor · asked us to
 * stop"). Release 1 is email only, so a text's answer isn't said. An event that said nothing about
 * email names only who.
 */
export function detailOf(t: T, locale: string, row: Row): string {
  const who = row.test ? t('app.events.testWho') : row.who || t('app.people.unnamed');
  const said = row.said?.email;
  if (!said) return who;
  return t('app.events.detail', { who, state: standingWords(t, said).toLocaleLowerCase(locale) });
}

/** The day a key was made: this year's without the year ("Nov 14"), an older one with it. */
export const madeOn = (locale: string, at: string, now: number): string => dayTime(locale, at, now);

/**
 * Your product's events (C-009, START-18): the key it sends with, where to send them, a test
 * event, and the last events we received. The key is shown whole once, right after she makes it;
 * after that only its end and the day it was made, because nothing keeps the key itself. A new
 * key stops the old one first. A new person from an event who said nothing about email is kept,
 * and not emailed.
 */
export function useEvents(): Omit<EventsViewProps, 'onBack' | 'onClose' | 'onPeople'> {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const me = useMe();
  const read = useRoute(api, getEvents, {});
  const site = useRoute(api, getSite, {});
  const create = useAction(api, createEventSource);
  const revoke = useAction(api, revokeEventSource);
  const test = useAction(api, sendTestEvent);
  const [secret, setSecret] = useState<string>();
  const source = read.data?.source ?? null;
  const now = Date.now();
  const events: EventRow[] = (read.data?.events ?? []).map((row) => ({
    id: row.id,
    name: row.name.replaceAll('_', ' '),
    detail: detailOf(t, locale, row),
    time: whenShort(locale, row.at, now),
    test: row.test,
  }));
  const failed = read.isError || create.isError || revoke.isError || test.isError;
  const make = () =>
    create.mutate(
      {
        body: {
          name: t('app.events.sourceName', {
            business: site.data?.profile?.businessName || me.user.name,
          }),
        },
      },
      { onSuccess: (made) => setSecret(made.key) },
    );
  return {
    hasSource: Boolean(source),
    source: source?.name ?? '',
    keyText: source
      ? t('app.events.keyLine', { hint: source.hint, date: madeOn(locale, source.createdAt, now) })
      : '',
    newKey: secret,
    ingest: `${api.baseUrl}${receiveEvent.path}`,
    events,
    load: read.isPending ? 'loading' : failed ? 'error' : 'ready',
    onRetry: () => {
      create.reset();
      revoke.reset();
      test.reset();
      void read.refetch();
    },
    onCreate: () => {
      if (create.isPending) return;
      make();
    },
    // The old key stops first: a product can't hold two, and the new one is shown once.
    onNewKey: () => {
      if (revoke.isPending || create.isPending) return;
      revoke.mutate({}, { onSuccess: make });
    },
    onCopy: (text) => void copyText(text),
    onTest: () => {
      if (test.isPending) return;
      test.mutate({ body: {} });
    },
  };
}
