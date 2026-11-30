import { router } from 'expo-router';
import { useWorkspaces } from '../../screens/use-workspaces.ts';
import { WorkspacesView } from '../../screens/WorkspacesView.tsx';

/**
 * The workspaces (C-126): each one he belongs to, his role in it, and the one open checked. Opening
 * one makes every call act for it and opens its Home; this device keeps it open. A workspace he has
 * left or been removed from is not here, because `GET /v1/me` no longer lists it.
 */
export default function Workspaces() {
  const workspaces = useWorkspaces();
  return (
    <WorkspacesView
      workspaces={workspaces.items}
      offline={!workspaces.online}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/more'))}
      onOpen={(id) => {
        workspaces.open(id);
        router.replace('/');
      }}
    />
  );
}
