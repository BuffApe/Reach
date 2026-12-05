import { useMe, useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import { listRights } from '@buffcore/contracts/identity';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import {
  listDomains,
  listLines,
  mailAt,
  receiveHere,
  setCatchAll,
} from 'channels-extension/contract';
import { getSite } from 'reach-extension/contract';
import { useState } from 'react';
import type { ReceiveProps, ReceiveWayId } from './DomainReceive.tsx';
import { routesOf, rowOf, SUBDOMAIN, stateOf, UNKNOWN_LOCAL, undoOf } from './receive-data.ts';
import { membersOf } from './team-data.ts';
import { useSplit } from './use-split.ts';
import { useWorkspace } from './use-workspace.ts';

type Domain = RouteOutput<typeof listDomains>['items'][number];

/** Nothing to show: no domain yet, or a mail server that keeps its own mail. */
const NONE = { receive: undefined, failed: false, retry: () => {} };

/**
 * "Receive mail here" (C-101), fed from the API: where receiving stands (the record, the provider's
 * kept as the undo), the way she picks and the subdomain she types, the warning before mail leaves a
 * provider, and where each address lands. Only an email service that receives (SES) offers it.
 */
export function useReceive(current: Domain | undefined): {
  receive: ReceiveProps | undefined;
  failed: boolean;
  retry: () => void;
} {
  const { api } = useShell();
  const t = useT();
  const { locale } = useLocale();
  const me = useMe();
  const { accountId } = useWorkspace();
  const offered = current?.service === 'ses';
  const receive = current?.receive ?? null;
  const lines = useRoute(api, listLines, { query: { limit: 100 } }, { enabled: offered });
  const rights = useRoute(
    api,
    listRights,
    { params: { accountId } },
    { enabled: offered && accountId !== '' },
  );
  // Where her mail goes today, asked before anything changes; once she has replaced it, the kept undo.
  const today = useRoute(
    api,
    mailAt,
    { params: { id: current?.id ?? '' } },
    { enabled: offered && Boolean(current) && !receive },
  );
  // The business's name, drawn as its mark beside Shared (C-144).
  const site = useRoute(api, getSite, {}, { enabled: offered });
  const start = useAction(api, receiveHere, [listDomains.path]);
  const catchAll = useAction(api, setCatchAll, [listDomains.path]);
  const [way, setWay] = useState<ReceiveWayId | null>(null);
  const [sub, setSub] = useState(SUBDOMAIN);
  const [warned, setWarned] = useState(false);
  const [changing, setChanging] = useState(false);
  const theirs = today.data?.mail ?? null;
  const people = membersOf(rights.data, me.user, t('app.team.someone'));
  // Keeping her provider for some inboxes (C-117): offered for a domain whose mail is at one.
  const keeping = useSplit(
    offered ? current : undefined,
    theirs?.provider,
    lines.data?.items ?? [],
    people,
  );
  if (!current || !offered) return NONE;

  const kept = receive?.undo.flatMap((r) => r.value ?? []) ?? [];
  const { first, more } = undoOf(kept.length > 0 ? kept : (theirs?.records ?? []));
  const provider =
    (kept.length > 0 ? receive?.provider : theirs?.provider) ?? t('app.domain.providerName');
  const editing = !receive || changing;
  // A domain that gets mail elsewhere is offered its safe way first: a subdomain.
  const picked: ReceiveWayId = editing ? (way ?? (first ? 'subdomain' : 'domain')) : receive.way;
  const label = sub.trim().toLowerCase() || SUBDOMAIN;
  const host = !editing
    ? receive.host
    : picked === 'subdomain'
      ? `${label}.${current.name}`
      : current.name;
  const mine = (me.user.name.split(' ')[0] ?? '').toLowerCase() || 'hello';
  const reason = start.error instanceof Error ? start.error.message : '';

  const go = (body: { way: ReceiveWayId; name?: string; replace: boolean }) =>
    start.mutate(
      { params: { id: current.id }, body },
      {
        onSuccess: () => {
          setChanging(false);
          setWarned(false);
        },
      },
    );
  const onStart = () => {
    if (start.isPending) return;
    // Mail to the whole domain leaves its provider: say so first, unless she already has.
    if (picked === 'domain' && first && kept.length === 0) return setWarned(true);
    go({ way: picked, ...(picked === 'subdomain' ? { name: label } : {}), replace: false });
  };
  const onChange = () => {
    if (receive) {
      setWay(receive.way);
      if (receive.way === 'subdomain') setSub(receive.host.slice(0, -(current.name.length + 1)));
    }
    setChanging(true);
    setWarned(false);
  };

  const props: ReceiveProps = {
    state: stateOf(receive, warned, changing),
    way: picked,
    domain: current.name,
    host,
    example: `${mine}@${label}.${current.name}`,
    sub: editing ? sub : receive.host.slice(0, -(current.name.length + 1)),
    ...(start.isError && picked === 'subdomain'
      ? { subError: reason || t('app.domain.receive.subError') }
      : {}),
    record: receive
      ? rowOf(receive.record, t('app.domain.purpose.receive'))
      : {
          id: 'receive',
          purpose: t('app.domain.purpose.receive'),
          type: 'MX',
          name: host,
          value: '',
        },
    n: current.records.length + 1,
    ...(receive?.found ? { found: receive.found } : {}),
    ...(first ? { today: { provider, ...first }, ...(more.length > 0 ? { more } : {}) } : {}),
    routes: routesOf(
      lines.data?.items ?? [],
      current.name,
      people,
      t('app.domain.receive.to.shared'),
      locale,
      site.data?.profile?.businessName,
    ),
    catchAll: current.catchAll,
    unknown: `${UNKNOWN_LOCAL}@${host}`,
    onWay: (next) => {
      setWay(next);
      setWarned(false);
      start.reset();
      keeping.leave();
    },
    onSub: (value) => {
      setSub(value);
      start.reset();
    },
    onStart,
    onConfirm: () => go({ way: 'domain', replace: true }),
    onChange,
    onCatchAll: (on) => catchAll.mutate({ params: { id: current.id }, body: { on } }),
    ...(keeping.split && !receive ? { split: keeping.split } : {}),
  };
  const failed = catchAll.isError || (start.isError && picked === 'domain') || keeping.failed;
  return {
    receive: props,
    failed,
    retry: () => {
      catchAll.reset();
      start.reset();
      keeping.retry();
    },
  };
}
