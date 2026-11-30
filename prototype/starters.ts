/** Starter playbooks from the prototype store, with the same presenter as the live app. */
import {
  checkStarter,
  homeStarter,
  starterRowSummary,
  triageStarter,
} from '../apps/app/src/screens/starter-words.ts';
import { actsOf, timeOf, weekCounts } from './ai-record-props.ts';
import { mates } from './data/inbox.ts';
import { maya } from './data/maya.ts';
import type { PlaybookRec } from './data/playbooks.ts';
import { dialsOf } from './dial-store.ts';
import { flowsNow } from './flow-now.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';

const owner = (page: Page) => page.sendAs.viewer === 'owner';
const week = (page: Page) => weekCounts(actsOf(page.inbox, page.ai));

/** Every email checked so far, who it skipped, and what waits for a word (the gate's record). */
export function checkedOf(page: Page) {
  const went = page.sent.filter((s) => s.went);
  return {
    checked: went.reduce((n, s) => n + s.to.length, 0),
    skipped: went.reduce((n, s) => n + s.skipped.length, 0),
    held: flowsNow(page).reduce((n, f) => n + f.holds, 0),
  };
}

export function starterRow(page: Page, p: PlaybookRec, c: Common) {
  return starterRowSummary(
    c.t,
    p.id,
    { sorted: week(page).sorted, off: Boolean(page.inbox.ai.off) },
    checkedOf(page),
  );
}

export function starterOf(page: Page, p: PlaybookRec, c: Common) {
  const w = week(page);
  const off = page.inbox.ai.off;
  const viewer = { owner: owner(page), ownerName: maya.firstName };
  if (p.id === 'triage') {
    return {
      starter: triageStarter(c.t, c.locale, {
        ...viewer,
        week: { ...w, costMicros: Math.round(w.cents * 10_000) },
        off: off ? { name: mates[off.by].first, time: timeOf(off.at, c) } : undefined,
        dials: dialsOf(page.inbox),
        onAi: c.go('ai'),
      }),
    };
  }
  if (p.id === 'check') {
    return {
      starter: checkStarter(c.t, c.locale, {
        ...viewer,
        ...checkedOf(page),
        limit: page.topics.limit,
        onLimits: c.go('limits'),
      }),
      noRecipe: true,
    };
  }
  return {};
}

export function homeStarters(
  page: Page,
  c: Common,
  dispatch: Dispatch,
  ready: boolean,
): Partial<ReturnType<typeof homeStarter>> {
  return ready
    ? homeStarter(c.t, Boolean(page.inbox.ai.off), week(page).sorted, owner(page), {
        ai: c.go('ai'),
        list: () => dispatch({ type: 'playbook-list' }),
      })
    : {};
}
