/**
 * Beta feedback's two ways to ask (C-036, PLAY-06): everyone in her beta now, as an update sent once
 * (its page is the update as it would go, `once-props.ts`), or "when someone joins", C-033's "Ask
 * beta users one question" folded in: its recipe, turned on as a flow, two weeks after each new
 * beta user joins. One row in the list, one choice at the top of its page. Plain module: the scenes
 * read it in Node.
 */
import type { PlaybookViewProps, PlaybookWhen } from '../apps/app/src/screens/PlaybookView.tsx';
import type { PlaybookRec } from './data/playbooks.ts';
import type { BetaWhen } from './onetime-store.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { overlapOf } from './sign-up-week.ts';
import type { Page } from './store.ts';

const BETA = 'beta-feedback';
const WAYS: readonly BetaWhen[] = ['now', 'joins'];

/** Beta feedback is open, asking each one who joins: its page is the playbook's, not the update's. */
export const betaJoins = (page: Page): boolean =>
  page.reaches.playbooks.open === BETA && page.reaches.once.beta === 'joins';

/** The choice at the top of Beta feedback, on both of its pages; nothing for any other. */
export function betaWhenOf(page: Page, c: Common, dispatch: Dispatch): PlaybookWhen | undefined {
  if (page.reaches.playbooks.open !== BETA) return undefined;
  return {
    label: c.t('app.once.when.label'),
    options: WAYS.map((id) => ({
      id,
      label: c.t(`app.once.when.${id}`),
      sub: c.t(`app.once.when.${id}.sub`),
    })),
    selected: page.reaches.once.beta,
    onSelect: (id) => dispatch({ type: 'once-when', when: id === 'joins' ? 'joins' : 'now' }),
  };
}

/** "When someone joins": the choice, the sign-up playbooks it overlaps, and the line at Turn on. */
export function betaOf(
  page: Page,
  p: PlaybookRec,
  c: Common,
  dispatch: Dispatch,
): Partial<PlaybookViewProps> {
  if (p.id !== BETA) return {};
  const on = page.reaches.playbooks.on[BETA];
  return {
    when: betaWhenOf(page, c, dispatch),
    // Before it is on, the others a new beta user gets too, and their first week (PLAY-06).
    ...(on ? {} : { series: { takeover: overlapOf(page, p, c) } }),
    turnOnHint: c.t('app.once.joins.hint'),
  };
}
