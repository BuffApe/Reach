// Sam works in Maya's workspace (C-126): More's head with the workspace open and the way to switch,
// the workspaces with his role in each, his own workspace's Home, Maya's team dropping off, and a
// Teammate's Balance with no Add money. On a phone, then a tablet and a computer, where the rail's
// head names the workspace with its chevron. Sample text, in English.
import { BALANCE, usd } from './data/facts.ts';
import { siteReadCostCents, starterBalanceCents } from './data/maya.ts';
import { samHue } from './data/send-as.ts';
import { one, type Scene, shell, tap } from './scene-kit.ts';
import { balance, homeDay } from './scenes-balance.ts';

type Frame = 'tablet' | 'desktop';

/** Sam's phone on Maya's team: her workspace heads the rail, with his own to switch to. */
const team = { ...shell, workspace: { name: 'Lumen Notes', onSwitch: tap } };
const own = { ...shell, balance: usd(starterBalanceCents - siteReadCostCents) };
const ownShell = { ...own, workspace: { name: 'Okafor Studio', onSwitch: tap } };

const more = {
  ...team,
  switcher: { name: 'Lumen Notes', line: 'Teammate · Maya’s team', onSwitch: tap },
  // Sam reads the address and the business as the workspace's (PEOPLE-09).
  workspaceName: 'Lumen Notes',
  address: 'ready',
  business: 'Lumen Notes',
  onBalance: tap,
  onLines: tap,
  onKnows: tap,
  onTeam: tap,
  onLook: tap,
  onPostal: tap,
  onAddress: tap,
  onBusiness: tap,
  onAlerts: tap,
  onSettings: tap,
};

const lumen = { id: 'team', name: 'Lumen Notes', line: 'Teammate · Maya’s team' };
const okafor = { id: 'own', name: 'Okafor Studio', line: 'Owner · Your own' };

const switcher = {
  ...team,
  workspaces: [
    { ...lumen, open: true },
    { ...okafor, open: false },
  ],
  onOpen: tap,
};

/** Okafor Studio's Home: his own, with his site read and his first email sent, nobody in yet. */
const ownHome = {
  ...ownShell,
  name: 'Sam',
  today: homeDay(),
  me: { name: 'Sam Okafor', hue: samHue },
  siteRead: true,
  emailSent: true,
  peopleCount: 0,
  domain: 'none',
  next: 'people',
  workspaceName: 'Okafor Studio',
  onBalance: tap,
  onNext: tap,
  onPeople: tap,
};

/** Maya, the Owner, as Sam's screens draw her: her face where his role has no button. */
const owner = { name: 'Maya Torres', first: 'Maya', hue: 32 };
/** The setup's entries are Maya's own: Sam reads them named for the workspace (PEOPLE-09). */
const TEAM_WORDS: Record<string, string> = {
  e1: 'Starter credit',
  e2: 'Reading the website',
  e3: 'First email, to Maya',
};
const teamDraws = balance.draws.map((d) =>
  TEAM_WORDS[d.id] ? { ...d, what: TEAM_WORDS[d.id] } : d,
);

const framed = (scene: Scene, frame: Frame): Scene =>
  ({ ...scene, key: `${scene.key}-${frame}`, title: `${scene.title} · ${frame}`, frame }) as Scene;

const phone: Scene[] = [
  one('workspace-more', 'Workspaces · More, Sam on Maya’s team', 'ShellMoreView', more),
  one('workspace-switch', 'Workspaces · his two, Maya’s open', 'ShellWorkspacesView', switcher),
  one('workspace-switch-offline', 'Workspaces · offline', 'ShellWorkspacesView', {
    ...switcher,
    offline: true,
  }),
  one('workspace-own-home', 'Workspaces · his own Home, Okafor Studio', 'ShellHomeView', ownHome),
  one('workspace-switch-own', 'Workspaces · his own open', 'ShellWorkspacesView', {
    ...switcher,
    ...ownShell,
    workspaces: [
      { ...lumen, open: false },
      { ...okafor, open: true },
    ],
  }),
  one('workspace-dropped', 'Workspaces · no longer on Maya’s team', 'ShellHomeView', {
    ...ownHome,
    // His own is all that is left: the rail names it, with nothing to switch to.
    workspace: { name: 'Okafor Studio' },
    workspaceName: undefined,
    notice: {
      title: 'No longer on Lumen Notes',
      body: 'You’re no longer on its team, so Reach opened Okafor Studio, your own workspace.',
      mark: 'Okafor Studio',
    },
    onNotice: tap,
  }),
  one('workspace-teammate-balance', 'Workspaces · Balance as a Teammate', 'ShellBalanceView', {
    ...balance,
    ...team,
    balance: usd(BALANCE),
    onAdd: undefined,
    freeLeft: undefined,
    owner,
    workspaceName: 'Lumen Notes',
    draws: teamDraws,
  }),
  // C-125 on his phone: he sees who is on it, himself as "(you)"; only Maya invites or changes a role.
  one('workspace-teammate-team', 'Workspaces · Team as a Teammate', 'ShellTeamView', {
    ...team,
    members: [
      { id: 'maya', name: 'Maya Torres', email: 'maya@example.com', role: 'owner' },
      {
        id: 'member-2',
        name: 'Sam Okafor',
        email: 'sam.okafor@example.com',
        role: 'teammate',
        you: true,
      },
    ],
    invites: [],
    owner,
  }),
];

const wide: Scene[] = (['tablet', 'desktop'] as const).flatMap((f) => [
  framed(phone[1] as Scene, f),
  framed(phone[3] as Scene, f),
]);

export const workspacesScenes: Scene[] = [...phone, ...wide];

export const workspacesFlows = [
  {
    key: 'workspaces',
    title: 'Sam works in Maya’s workspace, and in his own',
    steps: [
      { scene: 'team-join-own', caption: 'He joins Maya’s team; his own workspace is kept.' },
      { scene: 'workspace-more', caption: 'More names the workspace open, and his role in it.' },
      { scene: 'workspace-switch', caption: 'His two workspaces, Maya’s checked.' },
      { scene: 'workspace-own-home', caption: 'He opens his own: Okafor Studio’s Home.' },
      { scene: 'workspace-switch-own', caption: 'Back to the list: his own is the one open now.' },
      {
        scene: 'workspace-teammate-balance',
        caption: 'In Maya’s, a Teammate sees the balance; only Maya adds money.',
      },
      {
        scene: 'workspace-teammate-team',
        caption: 'And the team, himself as “you”; only Maya invites or changes a role.',
      },
      {
        scene: 'update-card-short-teammate',
        caption: 'An update he writes waits on Maya’s money; he isn’t offered Add money.',
      },
      { scene: 'inbox-watcher', caption: 'A Watcher reads and adds notes; no reply is offered.' },
      {
        scene: 'workspace-dropped',
        caption: 'Maya removes him: hers drops off, and his own opens, saying so once.',
      },
      { scene: 'workspace-switch-desktop', caption: 'On a computer, the rail’s head switches.' },
    ],
  },
];
