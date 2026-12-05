/**
 * What a template says about an email that waits now (C-135): the newest run held because one of its
 * variables had no value and no fallback, whose event it was and when, and what saving does for it.
 */
import type { T } from '@buffcore/i18n';
import type { ProductEvent, Waiting } from './product-data.ts';
import { words } from './product-data.ts';

/** A time of day in her language ("4:18 AM"). */
const clock = (locale: string, at: string) =>
  new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(Date.parse(at));

/** The newest email of this template that waits, with the event that started it, when there is one. */
export function waitingFor(
  id: string | undefined,
  waiting: readonly Waiting[],
  events: readonly ProductEvent[],
) {
  const held = id ? waiting.find((x) => x.template?.id === id) : undefined;
  if (!held) return undefined;
  return { held, event: events.find((e) => e.id === held.event) };
}

/** Its title, its line, and the caption by Save, as the held scene says them. */
export function heldWords(
  t: T,
  locale: string,
  found: NonNullable<ReturnType<typeof waitingFor>>,
  flows: string,
) {
  const { held, event } = found;
  const who = event?.who ?? '';
  return {
    heldTitle: t('app.tpl.held.waits'),
    heldText: t('app.tpl.held.event', {
      name: held.name,
      who,
      event: words(event?.name ?? ''),
      time: clock(locale, event?.at ?? held.at),
    }),
    saveNote: t('app.tpl.saveNote.waitingFor', { flows, who, name: held.name }),
  };
}
