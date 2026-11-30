import { useMe, useShell } from '@buffcore/app-shell';
import { listRights } from '@buffcore/contracts/identity';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { addAddress, listDomains, listLines } from 'channels-extension/contract';
import { landsInReach } from 'channels-extension/domain-view';
import { listSendAs } from 'channels-extension/send-as-contract';
import { router } from 'expo-router';
import { getSite } from 'reach-extension/contract';
import { linesFor, nextAddress, purposeOf } from 'reach-extension/lines-page';
import { useState } from 'react';
import { forwardedLineOf, forwardedRow } from '../../../screens/forward-data.ts';
import { type LineRow, LinesView } from '../../../screens/LinesView.tsx';
import { openDomain } from '../../../screens/open-domain.ts';
import { ownerOf, standingOf } from '../../../screens/send-as-data.ts';
import { membersOf, viewerRole } from '../../../screens/team-data.ts';
import { useWorkspace } from '../../../screens/use-workspace.ts';
import { useOnline } from '../../../screens/use-workspaces.ts';

/**
 * More › Lines (C-060, C-113): every email address the business talks through, each with whose it is
 * (the team's, hers, a teammate's own) and what it is for, and whether it works yet or waits for
 * her domain. On her own address, who may send as her now. "Add an address" adds the next one on
 * her ready domain, or goes to connect a domain when none is ready. With Gmail or Outlook to keep
 * (C-099) it first asks which: an address on her domain, or her mailbox forwarded into Reach. The
 * line her mailbox is forwarded into is shown as its mailbox, "Forwarded from Gmail", and opens its
 * steps again.
 */
export default function Lines() {
  const { api } = useShell();
  const t = useT();
  const { locale } = useLocale();
  const me = useMe();
  const first = (me.user.name.split(' ')[0] ?? '').toLowerCase() || 'hello';
  const lines = useRoute(api, listLines, { query: { limit: 100 } });
  const domains = useRoute(api, listDomains, { query: { limit: 100 } });
  const { accountId, role } = useWorkspace();
  const rights = useRoute(api, listRights, { params: { accountId } });
  const reads = viewerRole(rights.data, me.user.id, role) === 'watcher';
  const offline = !useOnline();
  const add = useAction(api, addAddress, [listLines.path]);
  // The team's addresses wear the workspace's mark: its first letter (PEOPLE-11).
  const workspace = useRoute(api, getSite, {}).data?.profile?.businessName || undefined;
  const [choosing, setChoosing] = useState(false);

  const all = lines.data?.items ?? [];
  const here = domains.data?.items ?? [];
  const forwarded = forwardedLineOf(all);
  const { note, rows: listed, held } = linesFor(all, here);
  // The line her mailbox is forwarded into is shown as the mailbox, after the others.
  const rows = listed.filter(({ line }) => line.id !== forwarded?.id);
  const people = membersOf(rights.data, me.user, t('app.team.someone'));
  // Who may send as her is asked of her own address, the one that has it.
  const mine = all.find((line) => line.personal && line.ownerId === me.user.id);
  const next = nextAddress(all, here, first, mine);
  const sendAs = useRoute(
    api,
    listSendAs,
    { params: { id: mine?.id ?? '' } },
    { enabled: !reads && Boolean(mine) },
  );

  const standing = standingOf(locale, sendAs.data?.grants ?? [], people);

  const failed = lines.isError || domains.isError || add.isError;
  const onRetry = () => {
    if (add.isError) add.reset();
    else {
      void lines.refetch();
      void domains.refetch();
    }
  };
  const onAdd = () => {
    setChoosing(false);
    // With her domain ready and every address added, there is no other address to add here.
    if (!next) return note === 'ready' ? undefined : router.push('/setup/domain');
    if (add.isPending) return;
    add.mutate({
      params: { id: next.domainId },
      // Her own address (what she calls "my own line") is hers; the others are the team's.
      body: {
        name: next.name,
        purpose: next.purpose,
        ...(next.purpose === 'founder' ? { own: true } : {}),
      },
    });
  };

  const shown: LineRow[] = rows.map(({ line, status }) => ({
    id: line.id,
    address: line.address,
    // Someone's own address says "Own", and whose it is after it ("Own · Sam’s", PEOPLE-12).
    purpose: t(line.personal ? 'app.lines.row.own' : `app.line.purpose.${purposeOf(line.purpose)}`),
    status,
    owner: ownerOf(line, people, me.user.id, workspace),
    ...(!reads && status === 'ready' && line.id === mine?.id && standing
      ? { sendAs: standing }
      : {}),
  }));
  // Hers once forwarded: her mailbox is the address, whoever sent the first email from it.
  if (forwarded) {
    const owner = ownerOf({ personal: true, ownerId: forwarded.ownerId }, people, me.user.id);
    shown.push(forwardedRow(forwarded, t, owner));
  }

  return (
    <LinesView
      rows={shown}
      note={note}
      // Without a ready domain it is how she gets one; with one, while an address is left to add; and
      // her Gmail or Outlook can always be forwarded in, until it is.
      canAdd={!reads && (note !== 'ready' || next !== null || !forwarded)}
      held={held?.name}
      mailStillArrives={held ? landsInReach(held) : undefined}
      onFix={held && !reads ? () => openDomain(held.id) : undefined}
      offline={offline}
      load={lines.isPending || domains.isPending ? 'loading' : failed ? 'error' : 'ready'}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/more'))}
      onRetry={onRetry}
      onOpen={(id) =>
        router.push(id === forwarded?.id ? '/more/lines/forward' : `/more/lines/${id}`)
      }
      onAdd={onAdd}
      onForward={
        forwarded || reads
          ? undefined
          : () => {
              setChoosing(false);
              router.push('/more/lines/forward');
            }
      }
      choosing={choosing}
      onChoose={setChoosing}
    />
  );
}
