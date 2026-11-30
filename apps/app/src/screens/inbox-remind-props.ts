/**
 * What the new email shows of "Remind me if no reply" (C-116): its choices, the day it would come
 * back once picked, and what picking does. The thread's own is `inbox-thread-remind.ts`.
 */
import type { T } from '@buffcore/i18n';
import { remindChoices, remindDates } from './inbox-remind.ts';
import { backAt } from './inbox-words.ts';
import type { WriteViewProps } from './write-types.ts';
import type { Work } from './write-work.ts';

export function reminderOf(
  t: T,
  locale: string,
  work: Pick<Work, 'remindAt'>,
  pick: (at: string | null) => void,
): Pick<WriteViewProps, 'remindChoices' | 'remindDates' | 'remindOn' | 'onRemind'> {
  const now = Date.now();
  return {
    remindChoices: remindChoices(t, locale, now),
    remindDates: remindDates(locale, now),
    remindOn: work.remindAt ? backAt(t, locale, work.remindAt, now) : undefined,
    onRemind: pick,
  };
}
