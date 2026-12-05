import { useMe, useShell } from '@buffcore/app-shell';
import { listRights } from '@buffcore/contracts/identity';
import { formatDate } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useRoute } from '@buffcore/sdk/react';
import { listDomains } from 'channels-extension/contract';
import { router } from 'expo-router';
import { getSite, setupNext } from 'reach-extension/contract';
import { isHeldDomain } from 'reach-extension/lines-page';
import { useBalance } from '../screens/balance.ts';
import { dayPartAt } from '../screens/day-part.ts';
import { HomeView } from '../screens/HomeView.tsx';
import { openDomain } from '../screens/open-domain.ts';
import { usePlaybookSummary } from '../screens/playbooks-list-data.ts';
import { emailCost } from '../screens/rate.ts';
import { firstOf } from '../screens/send-as-data.ts';
import { homeStarter } from '../screens/starter-words.ts';
import { viewerRole } from '../screens/team-data.ts';
import { useHomeBrief } from '../screens/use-home-brief.ts';
import { useDroppedNotice } from '../screens/use-open-workspace.ts';
import { useStarterWeek } from '../screens/use-starters.ts';
import { useWorkspace } from '../screens/use-workspace.ts';
import { useWorkspaces } from '../screens/use-workspaces.ts';
import { waitlistMilestone } from '../screens/waitlist-words.ts';
import { welcomeNumbers } from '../screens/welcome-series-data.ts';
import { writeToUs } from '../screens/write-to-us.ts';

/** Where each next step opens. */
const OPENS = {
  website: '/setup/website',
  'first-email': '/setup/first-email',
  people: '/people',
  domain: '/setup/domain',
  // The email service changed, so her domain's records are asked for again (C-139).
  'domain-again': '/setup/domain',
  // On a server that sends from its own address, the page that says so (C-144).
  'domain-server': '/setup/domain',
  update: '/flows/send',
} as const;

/** The line over the greeting: the weekday, the month and the day, in her language. */
const TODAY: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' };

/**
 * Home: its view, with the signed-in member's name and today's date. What is done and the one
 * next step are the `reach` extension's to work out (`GET /v1/ext/reach/setup/next`, from what
 * exists); this only places them. Until they arrive there is no next step to show, so a member who has already begun
 * never sees the first step flash by. The balance line says so when the balance is low or zero (C-012).
 */
export default function Home() {
  const me = useMe();
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const balance = useBalance();
  const setup = useRoute(api, setupNext, {}).data;
  const { domainSkipped, ...brief } = useHomeBrief(setup?.next);
  // What `flows` offers Home through `reach` (C-016): sending is paused, or an update could not go out.
  const tile = setup?.tile ?? null;
  // Reach's team can pause it too (C-130): Home says who and where to write, never why, and Resume isn't offered.
  const said =
    tile?.kind === 'gaveUp'
      ? 'gaveUp'
      : tile?.kind === 'paused-by-reach'
        ? 'pausedByReach'
        : 'paused';
  // Someone in two workspaces sees which one this is (C-126), and, once, that a team dropped him.
  const workspaces = useWorkspaces();
  const dropped = useDroppedNotice();
  const site = useRoute(api, getSite, {}).data;
  // A playbook she turned on has its own card with its numbers (C-033); the starters have none.
  const { running: card, starters, waitlist } = usePlaybookSummary();
  const readyForStarters = Boolean(setup?.emailSent && starters);
  const starterWeek = useStarterWeek(readyForStarters).data;
  // The setup is the Owner's: anyone else reads no "Done" line of hers (PEOPLE-13).
  const { accountId, role } = useWorkspace();
  const rights = useRoute(
    api,
    listRights,
    { params: { accountId } },
    { enabled: Boolean(accountId) },
  );
  const viewer = viewerRole(rights.data, me.user.id, role);
  const reads = viewer === 'watcher';
  const isOwner = viewer === 'owner';
  const domains = useRoute(api, listDomains, { query: { limit: 100 } }).data?.items ?? [];
  const readyDomains = domains.filter((d) => d.status === 'ready').length;
  const held = domains.find(isHeldDomain);
  // Her domain's records are asked again after a change of service (C-139): it holds until they are found.
  const again = setup?.domain === 'again';
  // On a server that sends from its own address, mail goes from it with her name (C-144): once she
  // has seen that page, Home moves on to the update, as it does once her own domain is ready.
  const server = setup?.domain === 'server';
  const done = setup?.domain === 'ready' || server;
  const next = reads ? null : (setup?.next ?? (done ? 'update' : null));
  const ownerName = rights.data?.people.find((p) => p.role === 'owner')?.name;
  const workspace = site?.profile?.businessName;
  return (
    <HomeView
      {...brief}
      {...(readyForStarters && starterWeek
        ? homeStarter(t, Boolean(starterWeek.off), starterWeek.week.sorted, isOwner, {
            ai: () => router.push('/more/ai'),
            list: () => router.push('/flows/playbooks'),
          })
        : {})}
      owner={isOwner}
      ownerLine={
        reads && ownerName && workspace
          ? {
              owner: { name: ownerName, hue: 32 },
              words: t('app.home.watcher', { first: firstOf(ownerName), workspace }),
            }
          : undefined
      }
      offline={workspaces.online === false}
      domainHeld={Boolean(held) || again}
      domains={readyDomains || undefined}
      {...(waitlist
        ? {
            waitlist: {
              icon: 'list-ordered' as const,
              name: t('app.waitlist.home.name'),
              numbers: t('app.waitlist.row', {
                n: new Intl.NumberFormat(locale).format(waitlist.confirmed),
              }),
              note:
                waitlistMilestone(t, locale, waitlist.milestone) ?? t('app.waitlist.home.fresh'),
            },
            onWaitlist: () => router.push('/flows/playbooks/waitlist'),
          }
        : {})}
      {...(card
        ? {
            playbook: {
              name: card.name,
              ...(card.key === 'welcome' ? { icon: 'mail' as const } : {}),
              ...(card.key === 'trial-ending' ? { icon: 'clock' as const } : {}),
              ...(card.key === 'onboarding' ? { icon: 'footprints' as const } : {}),
              ...(card.welcomeSummary?.latest ? { replied: card.welcomeSummary.latest.name } : {}),
              numbers: card.welcomeSummary
                ? welcomeNumbers(t, locale, card.sent, card.welcomeSummary)
                : card.sent === 0
                  ? t('app.playbook.numbers.none')
                  : t('app.playbook.numbers.sent', { sent: card.sent, skipped: 0 }),
              note: card.nudgeSummary
                ? t(`app.nudge.told.${card.key}`, { n: card.nudgeSummary.told })
                : card.sent === 0
                  ? t('app.home.playbook.fresh')
                  : t('app.home.playbook.spent', { spent: emailCost(locale, card.sent) }),
            },
            onPlaybook: () => router.push(`/flows/playbooks/${card.key}`),
          }
        : {})}
      {...(workspaces.many && workspaces.current ? { workspaceName: workspaces.current.name } : {})}
      {...(dropped
        ? {
            notice: {
              title: t('app.workspaces.dropped.title', {
                workspace: dropped.name || t('app.workspaces.unnamed.other'),
              }),
              body: t('app.workspaces.dropped.body', {
                own: site?.profile?.businessName || t('app.workspaces.unnamed.own'),
              }),
              mark: site?.profile?.businessName || t('app.workspaces.unnamed.own'),
            },
            onNotice: dropped.dismiss,
          }
        : {})}
      {...(held && tile?.kind !== 'paused-by-reach'
        ? {
            paused: {
              title: t('app.home.domainHeld.title', { domain: held.name }),
              action: t(reads ? 'app.home.domainHeld.see' : 'app.home.domainHeld.fix'),
            },
            onPaused: () => (reads ? router.push('/more/lines') : openDomain(held.id)),
          }
        : tile
          ? {
              paused: {
                title: t(`app.home.${said}.title`),
                action: t(`app.home.${said}.action`),
              },
              onPaused: () => {
                if (tile.kind === 'paused-by-reach') return writeToUs(tile.support);
                router.push(
                  tile.kind === 'gaveUp'
                    ? `/flows/send/${tile.updateId}/card`
                    : `/flows/send/${tile.updateId}/results`,
                );
              },
            }
          : {})}
      name={me.user.name.split(' ')[0] ?? me.user.name}
      me={{ name: me.user.name }}
      today={formatDate(locale, new Date(), TODAY)}
      // The greeting by the part of her day, on her phone's clock (HOME-05).
      part={dayPartAt(new Date())}
      balance={balance.text}
      balanceLevel={balance.level}
      siteRead={setup?.siteRead ?? false}
      emailSent={setup?.emailSent ?? false}
      peopleCount={setup?.peopleCount ?? 0}
      domain={
        server
          ? 'server'
          : readyDomains || again
            ? 'ready'
            : domainSkipped
              ? 'skipped'
              : setup?.domain === 'ready'
                ? 'ready'
                : 'none'
      }
      next={next}
      onBalance={() => router.push('/balance')}
      // Only the Owner adds money (C-125): at zero it is Home's one action, when low a quiet one (HOME-04).
      {...(isOwner ? { onAddMoney: () => router.push('/balance/add') } : {})}
      onNext={() => next && router.push(OPENS[next])}
      onPeople={() => router.push('/people')}
    />
  );
}
