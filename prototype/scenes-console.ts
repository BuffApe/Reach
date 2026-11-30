// The console for Reach's staff (C-128): every workspace on Reach, searched, newest activity first;
// a few, many, a search, none found, none yet, loading and an error; then one workspace's Lines
// and Balance tabs on its account page. Sample text, in English; made-up businesses.
import { firstEmailEntry, siteEntry, starterEntry } from './data/balance.ts';
import {
  HARBOR_TOPUP,
  harborEntries,
  kettleEntries,
  quillEntries,
} from './data/console-ledgers.ts';
import {
  harborLines,
  LUMEN_DOMAIN,
  LUMEN_DOMAIN_SINCE,
  lumenLines,
  sharedOf,
} from './data/console-lines.ts';
import { few, lumen, many, READ_AT, search, TOTAL } from './data/console-workspaces.ts';
import { sendEntries, usd } from './data/facts.ts';
import { workspace } from './data/maya.ts';
import { type Scene, tap } from './scene-kit.ts';
import { frameFlows, frameScenes } from './scenes-console-frame.ts';
import { moneyScenes } from './scenes-console-money.ts';
import { moneyFlows } from './scenes-console-money-flows.ts';
import { providerFlows, providerScenes } from './scenes-console-providers.ts';
import { sendingFlows, sendingScenes } from './scenes-console-sending.ts';

const staff = (key: string, title: string, view: string, props: Record<string, unknown>) =>
  ({ key, title: `Console · ${title}`, surface: 'admin', view, props }) as Scene;

const list = { query: '', onSearch: tap, onOpen: tap, onRetry: tap, onMore: tap, now: READ_AT };

const workspaces = [
  staff('console-workspaces', 'Workspaces, a few', 'WorkspacesView', {
    ...list,
    rows: few,
    total: few.length,
  }),
  staff('console-workspaces-empty', 'Workspaces, none yet', 'WorkspacesView', {
    ...list,
    rows: [],
    total: 0,
  }),
  staff('console-workspaces-many', 'Workspaces, many', 'WorkspacesView', {
    ...list,
    rows: many,
    total: TOTAL,
    hasMore: true,
  }),
  staff('console-workspaces-search', 'Workspaces, a search', 'WorkspacesView', {
    ...list,
    query: 'studio',
    rows: search(many, 'studio'),
    total: TOTAL,
  }),
  staff('console-workspaces-search-harbor', 'Workspaces, Harbor Bikes found', 'WorkspacesView', {
    ...list,
    query: 'harbor',
    rows: search(many, 'harbor'),
    total: TOTAL,
  }),
  staff('console-workspaces-none-found', 'Workspaces, a search that finds none', 'WorkspacesView', {
    ...list,
    query: 'zephyr',
    rows: [],
    total: TOTAL,
  }),
  staff('console-workspaces-loading', 'Workspaces, loading', 'WorkspacesView', {
    ...list,
    rows: [],
    total: 0,
    load: 'loading',
  }),
  staff('console-workspaces-error', 'Workspaces, didn’t load', 'WorkspacesView', {
    ...list,
    rows: [],
    total: 0,
    load: 'error',
    // What a browser throws when the network is gone: the console says the connection was lost.
    error: new TypeError('Failed to fetch'),
  }),
];

/** A workspace's page, on its Lines or Balance tab: the page names whose they are. */
const page = (key: string, title: string, props: Record<string, unknown>) =>
  staff(key, title, 'WorkspacePage', props);
const zone = workspace.timeZone;
const shared = sharedOf('lumen-notes');
/** A Balance tab, read now, in the page's zone. */
const ledger = (entries: readonly unknown[]) => ({ entries, timeZone: zone, now: READ_AT });

const tabs = [
  page('console-workspace', 'Harbor Bikes · Lines', {
    name: 'Harbor Bikes',
    tab: 'lines',
    lines: { lines: harborLines, shared: sharedOf('harbor-bikes') },
  }),
  page('console-workspace-lines-empty', 'Quill Studio · Lines, none yet', {
    name: 'Quill Studio',
    tab: 'lines',
    lines: { lines: [], shared: sharedOf('quill-studio') },
  }),
  page('console-workspace-lines-waiting', `${lumen.name} · Lines, domain waiting`, {
    name: lumen.name,
    tab: 'lines',
    lines: {
      lines: lumenLines('waiting'),
      waitingDomain: LUMEN_DOMAIN,
      waitingSince: LUMEN_DOMAIN_SINCE,
      timeZone: zone,
      shared,
    },
  }),
  page('console-workspace-balance', `${lumen.name} · Balance`, {
    name: lumen.name,
    tab: 'balance',
    // Her ledger, newest first: the same entries her own Balance shows.
    balance: ledger([starterEntry, siteEntry, firstEmailEntry, ...sendEntries].reverse()),
  }),
  page('console-workspace-balance-starter', 'Quill Studio · Balance, the starter credit only', {
    name: 'Quill Studio',
    tab: 'balance',
    // Its own sign-up, two days ago: its ledger is only the starter credit.
    balance: ledger(quillEntries),
  }),
  page('console-workspace-balance-topped-up', 'Kettle & Crumb · Balance, money added', {
    name: 'Kettle & Crumb',
    tab: 'balance',
    balance: ledger(kettleEntries),
  }),
  page('console-workspace-balance-spent', 'Harbor Bikes · Balance, spent to nothing', {
    name: 'Harbor Bikes',
    tab: 'balance',
    balance: ledger(harborEntries),
  }),
  // Support opens a workspace from /sending: its Owner-only tabs say so, never a red error (C-125).
  page('console-workspace-lines-not-owner', 'Harbor Bikes · Lines, for staff who aren’t Owners', {
    name: 'Harbor Bikes',
    tab: 'lines',
    ownersOnly: 'lines',
  }),
  page('console-workspace-money-not-owner', `${lumen.name} · Money, for staff who aren’t Owners`, {
    name: lumen.name,
    tab: 'money',
    ownersOnly: 'money',
  }),
];

export const consoleScenes: Scene[] = [
  ...frameScenes,
  ...workspaces,
  ...tabs,
  ...providerScenes,
  ...moneyScenes,
  ...sendingScenes,
];

export const consoleFlows = [
  ...frameFlows,
  ...providerFlows,
  ...moneyFlows,
  ...sendingFlows,
  {
    key: 'help-a-workspace',
    title: 'Help a workspace',
    steps: [
      {
        scene: 'console-workspaces-many',
        caption: 'Harbor Bikes wrote in: its balance says Empty.',
      },
      {
        scene: 'console-workspaces-search-harbor',
        caption: 'Or search by a name or an owner’s email: “harbor” finds it.',
      },
      {
        scene: 'console-workspace',
        caption: 'Its page: four lines, all ready, so its domain isn’t why.',
      },
      {
        scene: 'console-workspace-balance-spent',
        caption: `Its ledger: ${usd(HARBOR_TOPUP)} added, four whole newsletters, then receipts and login codes took the last cents, so sending stopped.`,
      },
    ],
  },
];
