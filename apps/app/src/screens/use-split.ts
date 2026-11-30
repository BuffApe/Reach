import { useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import { useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import {
  freeSplit,
  keepProvider,
  listDomains,
  type listLines,
  testSplit,
  undoSplit,
} from 'channels-extension/contract';
import { familyOf } from 'channels-extension/mail-provider';
import { useState } from 'react';
import type { SplitAddress, SplitProps } from './SplitDelivery.tsx';
import { faceOf, firstOf } from './send-as-data.ts';
import { fixStep, freeStepOf, testStepOf } from './split-steps.ts';
import { keptOf } from './split-words.ts';

type Domain = RouteOutput<typeof listDomains>['items'][number];
type Line = RouteOutput<typeof listLines>['items'][number];
type Split = NonNullable<Domain['split']>;

const nameOf = (line: Pick<Line, 'address'>) =>
  line.address.slice(0, line.address.lastIndexOf('@'));

/**
 * The team's addresses on the domain, oldest first (the order the route names them in): whose each
 * is (a member's own by first name and face; a shared one has neither), and whether it stays at the
 * provider. Before the steps are asked for, each member's own stays unless she ticks otherwise;
 * after, it is what the server kept.
 */
export function splitAddresses(
  lines: readonly Line[],
  domain: string,
  people: readonly { id: string; name: string }[],
  kept: readonly string[] | undefined,
): SplitAddress[] {
  return lines
    .filter((line) => line.kind === 'email' && line.address.endsWith(`@${domain}`))
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .map((line) => {
      const address = `${nameOf(line)}@`;
      const who = line.personal ? people.find((p) => p.id === line.ownerId) : undefined;
      return {
        address,
        ...(who ? { owner: firstOf(who.name), face: faceOf(who) } : {}),
        kept: kept ? kept.includes(address) : Boolean(who),
      };
    });
}

/** The step open when she has not picked one: where the page leads her, from where the test stands. */
export function openOf(s: Split): number | null {
  if (s.state === 'steps') return 0;
  if (s.state === 'failed') return fixStep(s.family, s.why ?? 'returned');
  if (s.state === 'free') return freeStepOf(s.family);
  return null;
}

/** What the screen needs of keeping her provider, or nothing when this domain's mail is not at one. */
export interface Keeping {
  split: SplitProps | undefined;
  /** She picked another way: keeping the provider is no longer the one picked. */
  leave: () => void;
  failed: boolean;
  retry: () => void;
}

/**
 * Keeping her provider for some inboxes (C-117), fed from the API: the way picked, which addresses
 * stay at the provider, the provider's steps one at a time, the test mail, and freeing up last. What
 * the server says of the route is the truth; the step open, the ticks before the steps are asked for,
 * "I looked and it isn't here yet" and the undo's words are this screen's own.
 */
export function useSplit(
  current: Domain | undefined,
  /** Where her mail is today (a provider's name), before anything changes. */
  provider: string | null | undefined,
  lines: readonly Line[],
  people: readonly { id: string; name: string }[],
): Keeping {
  const { api } = useShell();
  const t = useT();
  // The same query the page reads, so asking again is "Check again" for the test mail.
  const domains = useRoute(api, listDomains, {});
  const start = useAction(api, keepProvider, [listDomains.path]);
  const test = useAction(api, testSplit, [listDomains.path]);
  const free = useAction(api, freeSplit, [listDomains.path]);
  const undo = useAction(api, undoSplit, [listDomains.path]);
  const [picked, setPicked] = useState<boolean | null>(null);
  const [ticks, setTicks] = useState<readonly string[] | undefined>(undefined);
  const [step, setStep] = useState<{ key: string; n: number } | null>(null);
  const [looked, setLooked] = useState<string | null>(null);
  const [undoOpen, setUndoOpen] = useState(false);
  const mutations = [start, test, free, undo];
  const none = {
    leave: () => setPicked(false),
    failed: mutations.some((m) => m.isError),
    retry: () => {
      for (const m of mutations) m.reset();
    },
  };
  const s = current?.split ?? null;
  const family = s?.family ?? familyOf(provider);
  if (!current || !family) return { ...none, split: undefined };

  const params = { id: current.id };
  const addresses = splitAddresses(lines, current.name, people, s ? s.kept : ticks);
  const key = s ? `${s.state}:${s.sent ?? ''}` : '';
  const last = s?.state === 'free' ? freeStepOf(family) : testStepOf(family);
  const open = !s ? 0 : step?.key === key ? Math.max(0, Math.min(last, step.n)) : openOf(s);
  const split: SplitProps = {
    state: s?.state ?? 'off',
    chosen: picked ?? true,
    provider: provider ?? t('app.domain.providerName'),
    family,
    domain: current.name,
    host: s?.host ?? '',
    addresses,
    open,
    test: s?.test ?? '',
    ...(s?.why ? { why: s.why } : {}),
    looked: looked !== null && looked === s?.sent,
    undo: undoOpen,
    onPick: () => setPicked(true),
    onKept: (address, on) =>
      setTicks(
        addresses.filter((a) => (a.address === address ? on : a.kept)).map((a) => a.address),
      ),
    onStart: () => start.mutate({ params, body: { kept: keptOf(addresses) } }),
    onStep: (n) => setStep({ key, n }),
    onSend: () => test.mutate({ params, body: {} }),
    // Looked inside the hour and it isn't here yet: said so once, until another test mail goes.
    onLook: () =>
      void domains.refetch().then(({ data }) => {
        const now = data?.items.find((d) => d.id === current.id)?.split;
        if (now?.state === 'waiting') setLooked(now.sent);
      }),
    onFreed: () => free.mutate({ params, body: {} }),
    // Before the test came through no address has moved: back to the choices. After, the words.
    onChange: () => (s?.state === 'free' ? setUndoOpen(true) : undo.mutate({ params, body: {} })),
    onUndo: setUndoOpen,
    onRemoved: () => undo.mutate({ params, body: {} }, { onSuccess: () => setUndoOpen(false) }),
  };
  return { ...none, split };
}
