/** The five sections' own screens, and the tasks that open over People and More. */
import type { PrototypeControls } from '@buffcore/app-shell/prototype';
import { HomeView, type NextStep } from '../apps/app/src/screens/HomeView.tsx';
import { PeopleSection } from '../apps/app/src/screens/PeopleSection.tsx';
import { AiDialScreen, AiRecordScreen } from './ai-screens.tsx';
import { AlertsScreen } from './alerts-screen.tsx';
import { AddMoneyScreen, BalanceScreen, homeMoney } from './balance-screens.tsx';
import { homeBrief } from './brief-props.ts';
import { BuffApeLineScreen, BuffApeLinesScreen, buffapeHome } from './buffape-screens.tsx';
import { isBuffApe } from './buffape-store.ts';
import { DomainScreen } from './domain-screen.tsx';
import { addressDone, fromServer } from './domain-store.ts';
import { FlowPeopleScreen } from './flow-people-screen.tsx';
import { FlowNewScreen, FlowScreen, FlowsScreen } from './flows-screens.tsx';
import { ForwardScreen } from './forward-screen.tsx';
import { homeDayOf } from './home-day.ts';
import {
  EventsScreen,
  ImportFileScreen,
  ImportReviewScreen,
  ImportSourceScreen,
  StripeScreen,
} from './import-screens.tsx';
import { InboxScreen } from './inbox-screens.tsx';
import { KnowsFactScreen, KnowsItemScreen, KnowsScreen } from './knows-screens.tsx';
import { LineScreen, LinesScreen } from './lines-screens.tsx';
import { LookItemScreen, LookScreen } from './look-screens.tsx';
import {
  BusinessScreen,
  homeDomain,
  MoreScreen,
  SettingsScreen,
  WorkspacesScreen,
} from './more-screens.tsx';
import { OnceScreen, onceNow } from './once-screen.tsx';
import { ConsentScreen, PeopleScreen, PersonScreen } from './people-screens.tsx';
import { homePlaybook } from './playbook-home.ts';
import { PlaybookScreen, PlaybooksScreen } from './playbooks-screens.tsx';
import { PrivacyFindScreen, PrivacyPersonScreen, PrivacyScreen } from './privacy-screen.tsx';
import type { Common, Dispatch } from './screen-common.ts';
import { ResultsScreen, UpdatePeopleScreen } from './send-results-screens.tsx';
import { SendScreen, UpdateCardScreen, UpdateScreen } from './send-screens.tsx';
import { homeWho } from './sendas-owner.ts';
import { homeStarters } from './starters.ts';
import { emailOut, type Page } from './store.ts';
import { TeamInviteScreen, TeamPersonScreen, TeamScreen, TeamSentScreen } from './team-screens.tsx';
import { TemplateScreen, TemplatesScreen } from './templates-screens.tsx';
import {
  LimitsScreen,
  PostalScreen,
  TopicAddScreen,
  TopicScreen,
  TopicsScreen,
} from './topics-screens.tsx';
import { homeWaitlist } from './waitlist-props.ts';
import { addMoney, droppedNotice, moreWorkspace } from './workspaces-props.ts';
import { writeToUs } from './write-to-us.ts';

/** What home offers next, from what exists: the site read, the first email sent. */
function nextStep(page: Page): NextStep {
  if (!page.profile) return 'website';
  if (!emailOut(page.firstEmail)) return 'first-email';
  if (page.people.total === 0) return 'people';
  if (addressDone(page.domain)) return 'update';
  // On a server that sends from its own address, seeing where her mail goes from is the step
  // (C-144); skipped, it still sends only to her, so her own address stays next (START-19).
  return fromServer(page.domain) ? 'domain-server' : 'domain';
}

interface Props {
  page: Page;
  dispatch: Dispatch;
  c: Common;
}

/** What a section shows when its top screen is the one open (or a screen pushed over it). */
export function SectionScreen({
  page,
  dispatch,
  c,
  controls,
}: Props & { controls: PrototypeControls }) {
  const { t } = c;
  const props = { page, dispatch, c };
  switch (page.screen) {
    case 'home':
      return (
        <HomeView
          // Hers, or Sam's once he joined from the invitation, on his phone (C-124).
          {...homeWho(page)}
          // The prototype's now, never the clock, in her time zone: the date and her part of the day.
          {...homeDayOf(page.now, c.locale)}
          // The balance, how it stands, and Add money for the Owner (HOME-04).
          {...homeMoney(page, c, dispatch)}
          peopleCount={page.people.total}
          domain={homeDomain(page)}
          onPeople={c.go('people')}
          siteRead={page.profile !== null}
          emailSent={emailOut(page.firstEmail)}
          next={nextStep(page)}
          offline={c.offline}
          onNext={() => dispatch({ type: 'next' })}
          paused={
            page.send.paused
              ? page.send.pausedBy === 'reach'
                ? // Reach's team paused it: who, and Write to us; never why.
                  {
                    title: t('app.home.pausedByReach.title'),
                    action: t('app.home.pausedByReach.action'),
                  }
                : {
                    // One line; why, the numbers and the rule are on Results.
                    title: t('app.home.paused.title'),
                    action: t('app.home.paused.action'),
                  }
              : undefined
          }
          onPaused={
            page.send.pausedBy === 'reach' ? writeToUs : () => dispatch({ type: 'send-results' })
          }
          // In two workspaces, the open one leads the date; when Maya's dropped off, Home says so once (C-126).
          workspaceName={moreWorkspace(page, c)?.name}
          {...droppedNotice(page, c, dispatch)}
          // A playbook she turned on shows its numbers here (C-033).
          {...homePlaybook(page, c, dispatch)}
          // The morning brief, read live from the inbox and the AI's record (C-031).
          {...homeBrief(page, c, dispatch)}
          // The waitlist's card while it is on, with its milestone (C-035).
          {...homeWaitlist(page, c, dispatch)}
          // The two starter playbooks, on from the setup: her inbox is being sorted (C-082).
          {...homeStarters(page, c, dispatch, emailOut(page.firstEmail))}
          // BuffApe's own (C-087): a broken record on one domain, and a watcher's Home.
          {...buffapeHome(page, c)}
        />
      );
    case 'people':
      return <PeopleSection list={<PeopleScreen {...props} />} />;
    case 'person':
      return (
        <PeopleSection list={<PeopleScreen {...props} />} detail={<PersonScreen {...props} />} />
      );
    case 'consent':
      return (
        <PeopleSection list={<PeopleScreen {...props} />} detail={<ConsentScreen {...props} />} />
      );
    case 'topics':
      return (
        <PeopleSection list={<PeopleScreen {...props} />} detail={<TopicsScreen {...props} />} />
      );
    case 'topic':
      return (
        <PeopleSection list={<PeopleScreen {...props} />} detail={<TopicScreen {...props} />} />
      );
    case 'topic-add':
      return (
        <PeopleSection list={<PeopleScreen {...props} />} detail={<TopicAddScreen {...props} />} />
      );
    case 'limits':
      return (
        <PeopleSection list={<PeopleScreen {...props} />} detail={<LimitsScreen {...props} />} />
      );
    case 'postal':
      return <PostalScreen {...props} />;
    case 'reaches':
      return <SendScreen {...props} />;
    case 'update-card':
      return <UpdateCardScreen {...props} />;
    case 'update-people':
      return <UpdatePeopleScreen {...props} />;
    case 'results':
      return <ResultsScreen {...props} />;
    case 'flows':
      return <FlowsScreen {...props} />;
    case 'flow':
      return <FlowScreen {...props} />;
    case 'flow-new':
      return <FlowNewScreen {...props} />;
    case 'flow-people':
      return <FlowPeopleScreen {...props} />;
    case 'templates':
      return <TemplatesScreen {...props} />;
    case 'template':
      return <TemplateScreen {...props} />;
    case 'playbooks':
      return <PlaybooksScreen {...props} />;
    case 'playbook':
      // An update sent once has its own page (C-036); the rest, Beta feedback's "when someone
      // joins" among them (PLAY-06), are the frame's.
      return onceNow(page) ? <OnceScreen {...props} /> : <PlaybookScreen {...props} />;
    case 'look':
      return <LookScreen {...props} />;
    case 'look-item':
      return <LookItemScreen {...props} />;
    case 'inbox':
    case 'inbox-view':
    case 'inbox-thread':
    case 'inbox-search':
    case 'inbox-new':
      return <InboxScreen {...props} />;
    case 'more':
      return <MoreScreen {...props} />;
    case 'lines':
      // BuffApe's own lines on its two domains (C-087), or Maya's.
      return isBuffApe(page) ? <BuffApeLinesScreen {...props} /> : <LinesScreen {...props} />;
    case 'line':
      return isBuffApe(page) ? <BuffApeLineScreen {...props} /> : <LineScreen {...props} />;
    case 'knows':
      return <KnowsScreen {...props} />;
    case 'knows-item':
      return <KnowsItemScreen {...props} />;
    case 'knows-fact':
      return <KnowsFactScreen {...props} />;
    case 'ai':
      return <AiDialScreen {...props} />;
    case 'ai-record':
      return <AiRecordScreen {...props} />;
    case 'team':
      return <TeamScreen {...props} />;
    case 'team-invite':
      // Only the Owner invites (C-125): anyone else who lands here sees the team.
      return page.sendAs.viewer === 'owner' ? (
        <TeamInviteScreen {...props} />
      ) : (
        <TeamScreen {...props} />
      );
    case 'team-sent':
      return <TeamSentScreen {...props} />;
    case 'team-person':
      return <TeamPersonScreen {...props} />;
    case 'balance':
      return <BalanceScreen {...props} />;
    case 'balance-add':
      // Only the Owner adds money (C-125): a Teammate who lands here sees the balance instead.
      return addMoney(page, dispatch).owner ? (
        <BalanceScreen {...props} />
      ) : (
        <AddMoneyScreen {...props} />
      );
    case 'business':
      return <BusinessScreen {...props} />;
    case 'settings':
      return <SettingsScreen {...props} controls={controls} />;
    case 'workspaces':
      return <WorkspacesScreen {...props} />;
    case 'privacy':
      return <PrivacyScreen {...props} />;
    case 'privacy-find':
      return <PrivacyFindScreen {...props} />;
    case 'privacy-person':
      return <PrivacyPersonScreen {...props} />;
    default:
      return page.screen === 'alerts' ? <AlertsScreen {...props} /> : null;
  }
}

/** The screen a task shows behind it: its section's top screen. */
export function BehindScreen({ page, dispatch, c }: Props) {
  const props = { page, dispatch, c };
  if (page.screen === 'domain') return <MoreScreen {...props} />;
  if (page.screen === 'lines-forward') return <LinesScreen {...props} />;
  if (page.screen === 'update') return <SendScreen {...props} />;
  return <PeopleSection list={<PeopleScreen {...props} />} />;
}

/**
 * A task with steps: bringing people in, Stripe, events, the review, your address, and keeping
 * Gmail or Outlook, and a new update's draft.
 */
export function TaskScreen({ page, dispatch, c }: Props) {
  const props = { page, dispatch, c };
  switch (page.screen) {
    case 'import':
      return <ImportSourceScreen {...props} />;
    case 'import-file':
      return <ImportFileScreen {...props} />;
    case 'import-review':
      return <ImportReviewScreen {...props} />;
    case 'stripe':
      return <StripeScreen {...props} />;
    case 'events':
      return <EventsScreen {...props} />;
    case 'domain':
      return <DomainScreen {...props} />;
    case 'lines-forward':
      return <ForwardScreen {...props} />;
    case 'update':
      return <UpdateScreen {...props} />;
    default:
      return null;
  }
}
