import type { RouteOutput } from '@buffcore/contracts';
import { formatDate, type T } from '@buffcore/i18n';
import type { getWaitlist } from 'flows-extension/waitlist-contract';
import type { RecipeStep } from '../../../../design/components/Recipe.tsx';

export type WorkspaceWaitlist = RouteOutput<typeof getWaitlist>;
export const inviteUntil = () => new Date(Date.now() + 7 * 86_400_000).toISOString();
export const waitlistDay = (locale: string, at: string) =>
  formatDate(locale, at, { month: 'short', day: 'numeric' });

export function waitlistMilestone(t: T, locale: string, milestone: WorkspaceWaitlist['milestone']) {
  if (!milestone) return undefined;
  const fmt = new Intl.NumberFormat(locale);
  const values = { n: fmt.format(milestone.passed), day: waitlistDay(locale, milestone.at) };
  return milestone.next
    ? t('app.waitlist.line.milestone', { ...values, next: fmt.format(milestone.next) })
    : t('app.waitlist.line.milestoneLast', values);
}

export function waitlistSteps(
  t: T,
  list: WorkspaceWaitlist,
  byFriends: boolean,
  capped: boolean,
): RecipeStep[] {
  return [
    { id: 'when', kind: 'when', title: t('app.waitlist.step.when'), detail: list.url },
    {
      id: 'confirm',
      kind: 'do',
      title: t('app.waitlist.step.confirm', { subject: list.confirmation.subject }),
      body: list.confirmation.body,
      detail: list.line ? t('app.waitlist.let.inviteFrom', { line: list.line }) : undefined,
    },
    {
      id: 'place',
      kind: 'do',
      title: t('app.waitlist.step.place'),
      detail: t('app.waitlist.step.counts'),
    },
    {
      id: 'moves',
      kind: 'decide',
      title: t('app.waitlist.step.moves'),
      chosen: byFriends ? 'friends' : 'order',
      options: [
        { id: 'friends', label: t('app.wlpage.moves.friends', { n: 5 }) },
        { id: 'order', label: t('app.wlpage.moves.order') },
      ],
    },
    {
      id: 'cap',
      kind: 'decide',
      title: t('app.waitlist.step.cap'),
      chosen: capped ? '250' : 'open',
      options: [
        { id: 'open', label: t('app.waitlist.step.noCap') },
        { id: '250', label: t('app.waitlist.step.limit', { n: 250 }) },
      ],
    },
    {
      id: 'tell',
      kind: 'do',
      title: t('app.waitlist.step.tell'),
      detail: t('app.waitlist.step.milestones', { a: 100, b: 250, c: 500, d: 1000 }),
    },
  ];
}
