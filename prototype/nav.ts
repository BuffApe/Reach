/**
 * Where every screen lives (plan/structure.md): the getting-started flow with no tabs, a section's
 * own screens (the tab bar or side rail around them), and tasks that open over their section.
 */
import type { Section } from '../apps/app/src/screens/AppShell.tsx';
import type { Screen } from './store.ts';

/** The full-screen flow before the sections; it ends on Home. A re-read from More passes through it. */
const START: readonly Screen[] = [
  'get-started',
  'website',
  'understood',
  'questions',
  'first-email',
  // What a business's own people see: no tabs, no side rail (C-064).
  'public-preferences',
  'public-confirmed',
  // The page an invitation opens: no tabs, no side rail (C-124).
  'join',
  // A business's waitlist page: no tabs, no side rail (C-035).
  'waitlist-page',
];

/** A task with steps: the section it opens over, and that section's top screen shown behind it. */
const TASKS: Partial<Record<Screen, { section: Section; parent: Screen }>> = {
  import: { section: 'people', parent: 'people' },
  'import-file': { section: 'people', parent: 'people' },
  'import-review': { section: 'people', parent: 'people' },
  stripe: { section: 'people', parent: 'people' },
  events: { section: 'people', parent: 'people' },
  domain: { section: 'more', parent: 'more' },
  'lines-forward': { section: 'more', parent: 'lines' },
  // A new update's draft (SEND-01): Close, Review at the bottom, and no tab bar on a phone.
  update: { section: 'reaches', parent: 'reaches' },
};

/** A section's top screens, and the screens pushed over them (a person, the balance, settings). */
const SECTIONS: Partial<Record<Screen, Section>> = {
  home: 'home',
  people: 'people',
  person: 'people',
  consent: 'people',
  topics: 'people',
  topic: 'people',
  'topic-add': 'people',
  limits: 'people',
  postal: 'more',
  inbox: 'inbox',
  'inbox-view': 'inbox',
  'inbox-thread': 'inbox',
  'inbox-search': 'inbox',
  'inbox-new': 'inbox',
  reaches: 'reaches',
  'update-card': 'reaches',
  'update-people': 'reaches',
  results: 'reaches',
  flows: 'reaches',
  flow: 'reaches',
  'flow-new': 'reaches',
  'flow-people': 'reaches',
  templates: 'reaches',
  template: 'reaches',
  playbooks: 'reaches',
  playbook: 'reaches',
  look: 'more',
  'look-item': 'more',
  more: 'more',
  balance: 'more',
  'balance-add': 'more',
  business: 'more',
  lines: 'more',
  line: 'more',
  knows: 'more',
  'knows-item': 'more',
  'knows-fact': 'more',
  ai: 'more',
  'ai-record': 'more',
  team: 'more',
  'team-invite': 'more',
  'team-sent': 'more',
  'team-person': 'more',
  settings: 'more',
  alerts: 'more',
  privacy: 'more',
  'privacy-find': 'more',
  'privacy-person': 'more',
  workspaces: 'more',
};

/**
 * Pushed screens that fill a phone with no tab bar, as a thread does (DESIGN.md, Layout): the
 * update's card and the people it goes to, the last steps before it goes, and an inbox thread or
 * the new email with its composer at the bottom. Their scenes match.
 */
export const FULL_ON_PHONE: ReadonlySet<Screen> = new Set<Screen>([
  'update-card',
  'update-people',
  'inbox-thread',
  'inbox-new',
]);

/** Each section's top screen: what a tap on its tab opens. */
export const TOP: Record<Section, Screen> = {
  home: 'home',
  people: 'people',
  inbox: 'inbox',
  reaches: 'reaches',
  more: 'more',
};

export type Place =
  | { kind: 'start' }
  | { kind: 'section'; section: Section }
  | { kind: 'task'; section: Section; parent: Screen };

/** Where a screen lives. */
export function placeOf(screen: Screen): Place {
  const task = TASKS[screen];
  if (task) return { kind: 'task', ...task };
  const section = SECTIONS[screen];
  if (section) return { kind: 'section', section };
  return START.includes(screen) ? { kind: 'start' } : { kind: 'section', section: 'home' };
}
