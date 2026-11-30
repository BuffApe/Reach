import { router, Stack, useGlobalSearchParams, usePathname } from 'expo-router';
import type { ReactNode } from 'react';
import { useThemeFonts } from '../fonts.ts';
import { AppShell as SignedIn } from '../screens/AppShell.tsx';
import { useBalance } from '../screens/balance.ts';
import { useInboxPlaces } from '../screens/inbox-data.ts';
import { inboxAt, inboxPath, isNew, isThread } from '../screens/inbox-paths.ts';
import { isUpdateTask, SECTION_PATH, sectionOf } from '../screens/sections.ts';
import { useSize } from '../screens/size.tsx';
import { useOpenWorkspace } from '../screens/use-open-workspace.ts';
import { AppShell, PrototypeFonts } from '../shell.ts';

/**
 * The five sections around the signed-in app: the tab bar on a phone, the side rail beside it. On a
 * computer the Inbox's views join the rail's one column (Q18), and an open conversation or a new
 * update's task fills a phone with no tab bar.
 */
function Sections({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { view } = useGlobalSearchParams<{ view?: string }>();
  const balance = useBalance();
  const size = useSize();
  // The workspace open (C-126): the rail's head names it, and opens the list when there is another.
  const workspace = useOpenWorkspace();
  const section = sectionOf(pathname);
  const inbox = useInboxPlaces(section === 'inbox');
  const views =
    section === 'inbox'
      ? {
          places: inbox.places,
          current: inboxAt(pathname, view),
          onPlace: (key: string) => router.navigate(inboxPath(key)),
          onSearch: () => router.push('/inbox/search'),
          onNew: () => router.push('/inbox/new'),
          team: inbox.team,
        }
      : undefined;
  return (
    <SignedIn
      current={section}
      balance={balance.text}
      balanceLevel={balance.level}
      views={views}
      workspace={
        workspace.name
          ? {
              name: workspace.name,
              ...(workspace.several ? { onSwitch: () => router.push('/more/workspaces') } : {}),
            }
          : undefined
      }
      bare={size === 'phone' && (isThread(pathname) || isNew(pathname) || isUpdateTask(pathname))}
      onSelect={(next) => router.navigate(SECTION_PATH[next])}
    >
      {children}
    </SignedIn>
  );
}

export default function Layout() {
  const pathname = usePathname();
  // The theme's fonts first, so no screen (or snapshot) shows the system font in their place.
  const fontsReady = useThemeFonts();
  if (!fontsReady) return null;
  const stack = <Stack screenOptions={{ headerShown: false }} />;
  // Development: a prototype scene shows one view alone, and /prototype the prototype's app; both
  // sit outside the shell (no sign-in, no API), so they load a phone's fonts themselves.
  if (__DEV__ && (pathname === '/_scene' || pathname === '/prototype'))
    return <PrototypeFonts>{stack}</PrototypeFonts>;
  // What a business's own people open from an email (C-064): no sign-in, no tabs, no rail. The
  // token in the address is the whole key, and the page names the business, not the app.
  if (
    pathname.startsWith('/u/') ||
    pathname.startsWith('/confirmed/') ||
    pathname.startsWith('/join/')
  ) {
    return <AppShell open>{stack}</AppShell>;
  }
  // Getting started (C-002) is full screen with no tabs: one thing to do, then back to Home. So is
  // joining from an invitation (C-124): BuffCore's sign-in, then the page, with no tabs and no rail.
  if (pathname.startsWith('/setup') || pathname === '/join') return <AppShell>{stack}</AppShell>;
  // Sign-in is BuffCore's (the shell shows it until someone is in); the sections come after it.
  return (
    <AppShell>
      <Sections>{stack}</Sections>
    </AppShell>
  );
}
