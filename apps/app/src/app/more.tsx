import { useShell } from '@buffcore/app-shell';
import { useRoute } from '@buffcore/sdk/react';
import { router } from 'expo-router';
import { getPostalAddress } from 'flows-extension/contract';
import { setupNext } from 'reach-extension/contract';
import { useBalance } from '../screens/balance.ts';
import { MoreView } from '../screens/MoreView.tsx';
import { useWorkspace } from '../screens/use-workspace.ts';
import { useWorkspaces } from '../screens/use-workspaces.ts';

/**
 * More: the balance, your lines, what Reach knows (C-030), the AI (C-032), how your emails look (C-088), your team
 * (C-072), your address (C-011: ready once her own domain is; the server's, with her name, on a
 * server that sends from its own address, C-144), your postal address (C-063) and
 * settings. Your business (C-002) joins when its change lands.
 */
export default function More() {
  const { api } = useShell();
  const balance = useBalance();
  const setup = useRoute(api, setupNext, {}).data;
  const postal = useRoute(api, getPostalAddress, {}).data;
  // For someone in two, the workspace open and his place in it lead More, with the way to switch.
  const workspaces = useWorkspaces();
  const current = workspaces.many ? workspaces.current : undefined;
  // Someone who isn't the Owner reads the address as the workspace's (PEOPLE-09).
  const { isOwner } = useWorkspace();
  return (
    <MoreView
      switcher={
        current
          ? {
              name: current.name,
              line: current.line,
              onSwitch: () => router.push('/more/workspaces'),
            }
          : undefined
      }
      balance={balance.text}
      workspaceName={isOwner ? undefined : workspaces.current?.name}
      address={setup?.domain ?? 'none'}
      business=""
      postalSaved={Boolean(postal?.address)}
      onBalance={() => router.push('/balance')}
      onLines={() => router.push('/more/lines')}
      onKnows={() => router.push('/more/brain')}
      onAi={() => router.push('/more/ai')}
      onLook={() => router.push('/more/look')}
      onTeam={() => router.push('/more/team')}
      onPostal={() => router.push('/more/settings/postal-address')}
      onAlerts={() => router.push('/more/settings/alerts')}
      onPrivacy={() => router.push('/more/settings/privacy')}
      onAddress={() => router.push('/setup/domain')}
      onSettings={() => router.push('/settings')}
    />
  );
}
