import { useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import {
  beginStripe,
  connectStripe,
  getStripe,
  returnStripe,
  stopStripe,
} from 'contacts-extension/contract';
import { useLocalSearchParams } from 'expo-router';
import { listFlows } from 'flows-extension/contract';
import { useEffect, useRef, useState } from 'react';
import { whenShort } from './inbox-words.ts';
import { openPage } from './open-page.ts';
import type { Load } from './PageFrame.tsx';
import type { StripeViewProps } from './StripeView.tsx';
import { paymentsOf } from './stripe-payments.ts';

/** Where the page stands beyond what the server says: on her way, back with an answer, or just disconnected. */
type Phase = 'idle' | 'opening' | 'declined' | 'failed' | 'found' | 'disconnected';

const loadOf = (pending: boolean, failed: boolean): Load =>
  pending ? 'loading' : failed ? 'error' : 'ready';

/**
 * Her Stripe account (C-110). She connects on Stripe's own page, which sends her back here with a code;
 * this hands it to Reach, which keeps her account and reads her customers, and she sees how many it
 * found before the review. Later she reads again or disconnects. Nobody is added by any of it: every
 * read goes to C-010's review first, and doing any step twice changes nothing.
 */
export function useStripeImport(
  openReview: (importId: string) => void,
): Omit<StripeViewProps, 'onBack' | 'onClose'> {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const back = useLocalSearchParams<{ code?: string; state?: string; error?: string }>();
  const stripe = useRoute(api, getStripe, {});
  const begin = useAction(api, beginStripe, [getStripe.path]);
  const finish = useAction(api, returnStripe, [getStripe.path]);
  const read = useAction(api, connectStripe, [getStripe.path]);
  const stop = useAction(api, stopStripe, [getStripe.path]);
  const [phase, setPhase] = useState<Phase>('idle');
  const [found, setFound] = useState<{ id: string; rows: number }>();
  const [off, setOff] = useState<{ account: string | null; kept: number }>();
  const [problem, setProblem] = useState(false);
  const asked = useRef(false);

  /** Read her customers with the connection Reach holds, and keep them for the review. */
  const readNow = (onRead: (id: string, rows: number) => void, onFail: () => void) =>
    read.mutate(
      { body: {} },
      {
        onSuccess: (answer) => onRead(answer.import.id, answer.import.review.rows),
        onError: onFail,
      },
    );

  // Back from Stripe's page: hand over what it sent, once, then read her customers.
  useEffect(() => {
    const returned = Boolean(back.error || (back.code && back.state));
    if (!returned || asked.current) return;
    asked.current = true;
    finish.mutate(
      { body: { code: back.code, state: back.state, error: back.error } },
      {
        onSuccess: (answer) => {
          if (answer.status !== 'connected') return setPhase(answer.status);
          readNow(
            (id, rows) => {
              setFound({ id, rows });
              setPhase('found');
            },
            () => setPhase('failed'),
          );
        },
        onError: () => setPhase('failed'),
      },
    );
  });

  const connection = stripe.data?.connection;
  const status: NonNullable<StripeViewProps['status']> =
    phase === 'idle' ? (connection ? 'connected' : 'connect') : phase;
  const payments = stripe.data?.payments;
  const flows = useRoute(api, listFlows, {}, { enabled: Boolean(payments) });

  /** Open Stripe's own page, to connect. */
  const connect = () => {
    if (begin.isPending || phase === 'opening') return;
    setPhase('opening');
    begin.mutate(
      { body: {} },
      {
        onSuccess: (answer) => {
          if (answer.status === 'started' && answer.url) return openPage(answer.url);
          // Already connected: nothing to open. Anything else, Stripe cannot be reached from here.
          setPhase(answer.status === 'connected' ? 'idle' : 'failed');
        },
        onError: () => setPhase('failed'),
      },
    );
  };
  /** A connection Stripe won't list payments for (C-136): let it go, then connect again; her people stay. */
  const reconnect = () => {
    if (stop.isPending) return;
    stop.mutate(
      {},
      {
        onSuccess: (answer) => (answer.status === 'failed' ? setProblem(true) : connect()),
        onError: () => setProblem(true),
      },
    );
  };
  // Short, as the inbox says a time (START-23): today's is the hour, never the year and "AM" alone.
  const when = connection?.readAt ? whenShort(locale, connection.readAt, Date.now()) : undefined;

  return {
    status,
    account: connection?.account ?? off?.account ?? undefined,
    customers: new Intl.NumberFormat(locale).format(found?.rows ?? 0),
    readAt: when,
    kept: off?.kept,
    load: loadOf(
      stripe.isPending || finish.isPending || read.isPending || stop.isPending,
      stripe.isError || problem,
    ),
    onRetry: () => {
      setProblem(false);
      read.reset();
      stop.reset();
      if (stripe.isError) void stripe.refetch();
    },
    onConnect: connect,
    // Payments start her flows (C-136), once she is connected.
    ...(payments && status === 'connected'
      ? {
          payments: paymentsOf(
            { t, locale, now: Date.now() },
            payments,
            flows.data?.items ?? [],
            reconnect,
          ),
        }
      : {}),
    onReview: () => found && openReview(found.id),
    onRead: () => {
      if (read.isPending) return;
      readNow(
        (id) => openReview(id),
        () => setProblem(true),
      );
    },
    onDisconnect: () => {
      if (stop.isPending) return;
      stop.mutate(
        {},
        {
          onSuccess: (answer) => {
            if (answer.status === 'failed') return setProblem(true);
            setOff({ account: answer.account, kept: answer.kept });
            setPhase('disconnected');
          },
          onError: () => setProblem(true),
        },
      );
    },
  };
}

/** Her Stripe account's name once it is connected: the chooser says so beside Stripe. */
export function useStripeAccount(): string | undefined {
  const { api } = useShell();
  return useRoute(api, getStripe, {}).data?.connection?.account;
}
