import type { Section } from './AppShell.tsx';

/** Where each section's top screen lives (plan/structure.md). */
export const SECTION_PATH: Record<Section, string> = {
  home: '/',
  people: '/people',
  inbox: '/inbox',
  reaches: '/reaches',
  more: '/more',
};

/** Screens pushed over a section's top screen, by their first path part. */
const PUSHED: Record<string, Section> = {
  balance: 'more',
  settings: 'more',
  // Flows (C-068) are Reaches' own: what runs on its own.
  flows: 'reaches',
};

/**
 * A new update's task (DESIGN.md, Navigation): its draft, its card and the people it goes to. On a
 * phone it fills the screen with no tab bar; its results are a pushed screen and keep the tabs.
 */
export const isUpdateTask = (pathname: string): boolean =>
  /^\/flows\/send\/[^/]+(\/(card|people))?\/?$/.test(pathname);

/** The section a path belongs to, so the tab bar or rail marks it; an unknown path is Home. */
export function sectionOf(pathname: string): Section {
  const first = pathname.split('/')[1] ?? '';
  const pushed = PUSHED[first];
  if (pushed) return pushed;
  const top = (Object.keys(SECTION_PATH) as Section[]).find(
    (section) => SECTION_PATH[section] === `/${first}`,
  );
  return top ?? 'home';
}
