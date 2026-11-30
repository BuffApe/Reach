/**
 * A new sign-up's first week (PLAY-06): the playbooks that start when someone signs up or joins,
 * and at most how many emails one person gets from all of them in their first week, against her
 * weekly limit (C-063). Each of them names the others in its takeover line, with that count, so
 * she sees the overlap before she turns one on. Plain module: the scenes read it in Node.
 */
import { formatList } from '@buffcore/i18n';
import { type PlaybookRec, playbooks } from './data/playbooks.ts';
import type { Common } from './screen-common.ts';
import type { Page } from './store.ts';

/** The first week as the limit counts it: the day they sign up, and the seven days after. */
export const FIRST_WEEK_DAYS = 7;

/** The ready-made playbooks that start when someone signs up or joins. */
export const signUpPlaybooks: readonly PlaybookRec[] = playbooks.filter((p) => p.signUpDays);

/** At most how many emails one sign-up gets in their first week, with every one of them on. */
export const firstWeekEmails = (): number =>
  signUpPlaybooks.reduce(
    (n, p) => n + (p.signUpDays ?? []).filter((day) => day <= FIRST_WEEK_DAYS).length,
    0,
  );

/** The takeover line's words: the others it overlaps, by name, and the first week's count. */
export function overlapOf(page: Page, p: PlaybookRec, c: Common): string | undefined {
  if (!p.signUpDays) return undefined;
  const others = signUpPlaybooks.filter((x) => x.id !== p.id).map((x) => `“${x.name}”`);
  const n = firstWeekEmails();
  const limit = page.topics.limit;
  return c.t(n > limit ? 'app.playbook.overlap.over' : 'app.playbook.overlap', {
    names: formatList(c.locale, others),
    count: others.length,
    n,
    limit,
  });
}
