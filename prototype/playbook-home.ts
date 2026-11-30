/**
 * A turned-on playbook's numbers (C-033): on its own page and on Home's card, the same line, so the
 * two never disagree. The welcome series and the nudges say theirs a week on (C-034, C-037); the
 * rest say what their flow sent. Plain module: the scenes read it in Node.
 */
import type { PlaybookNumbers } from '../apps/app/src/screens/PlaybookView.tsx';
import { spentText } from './cost-words.ts';
import { allPlaybooks as all } from './data/playbooks-own.ts';
import { WELCOME_WEEK } from './data/welcome.ts';
import { nudgeOf } from './nudges-props.ts';
import { flowIdOf } from './playbooks-flow.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';
import { welcomeOf } from './welcome-props.ts';

/** The flow a playbook runs as, once it has been turned on. */
export const flowOf = (page: Page, id: string) =>
  page.reaches.flows.list.find((f) => f.id === flowIdOf(id));

/** "4 sent · 1 replied · 0 skipped", or that nothing has gone yet, from the flow it runs as. */
export function numbersOf(page: Page, id: string, c: Common): PlaybookNumbers | undefined {
  const f = flowOf(page, id);
  if (!f) return undefined;
  return {
    line:
      f.sent === 0
        ? c.t('app.playbook.numbers.none')
        : c.t('app.playbook.numbers.line', {
            sent: c.fmt(f.sent),
            replied: c.fmt(f.replied),
            skipped: c.fmt(0),
          }),
    spent:
      f.sent === 0
        ? c.t('app.playbook.numbers.free')
        : c.t('app.playbook.numbers.spent', { spent: spentText(f.sent, c) }),
    // Up to three of the people in it, as faces before "See who".
    faces: f.people.slice(0, 3).map((x) => x.name),
  };
}

/** Home's card for a playbook she turned on (not a starter): its page's numbers, and who replied. */
export function homePlaybook(page: Page, c: Common, dispatch: Dispatch) {
  const s = page.reaches.playbooks;
  const p = all.find((x) => !x.starter && s.on[x.id] === 'on');
  if (!p) return {};
  const own = { ...welcomeOf(page, p, c, dispatch), ...nudgeOf(page, p, c, dispatch) }.numbers;
  const n = own ?? numbersOf(page, p.id, c);
  if (!n) return {};
  const sent = flowOf(page, p.id)?.sent ?? 0;
  return {
    playbook: {
      icon: p.icon,
      name: p.name,
      numbers: n.line,
      // Its third email asks how the first week went, and she is told who replied (PLAY-06).
      replied: p.id === 'welcome' && page.reaches.welcome.week ? WELCOME_WEEK.replier : undefined,
      note:
        sent === 0
          ? c.t('app.home.playbook.fresh')
          : c.t('app.home.playbook.spent', { spent: spentText(sent, c) }),
    },
    onPlaybook: () => dispatch({ type: 'playbook-open', id: p.id }),
  };
}
