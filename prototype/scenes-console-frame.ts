// The console as Reach's staff meet it (C-127): it opens on BuffCore's Overview, and its rail has
// BuffCore's sections for Reach's features with no Home and no Lines. Sample numbers, made up.
import { rail } from './data/console-rail.ts';
import { usd } from './data/facts.ts';
import { type Scene, tap } from './scene-kit.ts';

const staff = (key: string, title: string, view: string, props: Record<string, unknown>) =>
  ({ key, title: `Console · ${title}`, surface: 'admin', view, props }) as Scene;

/** Last week's AI cost, in millionths of a US dollar: the numbers and the summary read it. */
const AI_WEEK = 2_380_000;

/** A quiet morning: two support questions, one alert, nothing flagged; AI spend well under its cap. */
export const overview = {
  pinned: [],
  needs: { safety: 0, high: 0, support: 2, drafts: null, alerts: 1, reviews: 0 },
  // AI is on (`features: ['ai', 'push']`); in millionths of a US dollar.
  spend: { todayMicro: 420_000, capMicro: 5_000_000, monthMicro: 9_160_000 },
  // As BuffCore builds the card (`servicesOf`): each process, the stores, the AI providers as one
  // line, each channel with a service on, and the backups. A product's own lines can't reach it.
  status: [
    { key: 'api', name: 'API', status: 'healthy' },
    { key: 'worker', name: 'Worker', status: 'healthy' },
    { key: 'database', name: 'Database', status: 'healthy' },
    { key: 'redis', name: 'Redis', status: 'healthy' },
    { key: 'ai', name: 'AI', status: 'healthy' },
    { key: 'email', name: 'Email', status: 'healthy' },
    { key: 'push', name: 'Push', status: 'unknown' },
    { key: 'backups', name: 'Backups', status: 'healthy' },
  ],
  week: {
    from: '2026-11-09',
    to: '2026-11-15',
    // No analytics or realtime in Reach yet.
    activeUsers: null,
    sessions: null,
    reports: 0,
    flags: 0,
    aiCostMicro: AI_WEEK,
    newErrors: 1,
    summary: {
      writtenAt: '2026-11-16T07:00:00Z',
      paragraphs: [
        'A quiet week: no reports and no flags.',
        `AI cost ${usd(AI_WEEK / 10_000)}, most of it reading websites and drafting updates. One new error: a website that timed out while it was read.`,
      ],
    },
  },
  onOpen: tap,
  onOpenFlag: tap,
};

// The product's key, as the console's bar says it today (`buffcore.config.ts`'s `name`).
const onRail = { product: 'reach', sections: rail, current: 'overview' };

export const frameScenes: Scene[] = [
  staff('console-overview', 'Overview, where it opens', 'OverviewView', overview),
  staff('console-rail', 'The rail, with no Home and no Lines', 'RailScene', onRail),
  staff('console-rail-collapsed', 'The rail, folded', 'RailScene', { ...onRail, collapsed: true }),
];

export const frameFlows = [
  {
    key: 'staff-open-the-console',
    title: 'Reach’s staff open the console',
    steps: [
      {
        scene: 'console-rail',
        caption: 'Overview, then Workspaces, then BuffCore’s sections: no Home, no Lines.',
      },
      { scene: 'console-overview', caption: 'It opens on Overview: what waits, AI spend, status.' },
      { scene: 'console-rail-collapsed', caption: 'Folded, the rail keeps its glyphs.' },
    ],
  },
];
