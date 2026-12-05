import { useMe, useShell } from '@buffcore/app-shell';
import { listRights } from '@buffcore/contracts/identity';
import { useT } from '@buffcore/i18n/react';
import { useRoute } from '@buffcore/sdk/react';
import { listLines } from 'channels-extension/contract';
import { getSite } from 'reach-extension/contract';
import type { SenderRow } from './SenderNames.tsx';
import { faceOf } from './send-as-data.ts';
import { membersOf } from './team-data.ts';
import { useWorkspace } from './use-workspace.ts';

interface LineLike {
  kind: string;
  address: string;
  personal: boolean;
  ownerId: string | null;
}

/**
 * Each address on her domain and the name its mail carries (C-139), oldest first as the lines were
 * made: someone's own address with their name and face, a shared one with the business's name and
 * its mark. A shared address whose business has no name yet is left out, rather than named wrong.
 */
export function sendersOf(
  lines: readonly LineLike[],
  domain: string,
  people: readonly { id: string; name: string }[],
  business: string | undefined,
): SenderRow[] {
  return [...lines].reverse().flatMap((line): SenderRow[] => {
    if (line.kind !== 'email' || !line.address.endsWith(`@${domain}`)) return [];
    const who = line.personal ? people.find((p) => p.id === line.ownerId) : undefined;
    if (who) return [{ address: line.address, name: who.name, hue: faceOf(who).hue }];
    return business ? [{ address: line.address, name: business, shared: true }] : [];
  });
}

/** The sender rows for a domain once it is ready, fed from the lines, the team and the business. */
export function useSenders(domain: { name: string } | undefined, ready: boolean): SenderRow[] {
  const { api } = useShell();
  const t = useT();
  const me = useMe();
  const { accountId } = useWorkspace();
  const on = ready && Boolean(domain);
  const lines = useRoute(api, listLines, { query: { limit: 100 } }, { enabled: on });
  const rights = useRoute(
    api,
    listRights,
    { params: { accountId } },
    { enabled: on && accountId !== '' },
  );
  const site = useRoute(api, getSite, {}, { enabled: on });
  if (!on || !domain) return [];
  return sendersOf(
    lines.data?.items ?? [],
    domain.name,
    membersOf(rights.data, me.user, t('app.team.someone')),
    site.data?.profile?.businessName,
  );
}
