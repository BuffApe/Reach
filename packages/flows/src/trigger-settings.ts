import { z } from 'zod';
import { EVENT_NAME, WEEKDAYS } from './flow-vocabulary.ts';

const date = z.iso.date();
/** A time of day on the clock of the person it is about, such as `09:00`. */
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

/** When a flow that starts at a time does, in the wall clock of the person it is about. */
export const timeSettings = z.object({
  at: clock,
  when: z.discriminatedUnion('kind', [
    /** Once, on a day. */
    z.object({ kind: z.literal('once'), on: date }),
    /** Every week, on a day of the week. */
    z.object({ kind: z.literal('weekly'), day: z.enum(WEEKDAYS) }),
    /**
     * A day counted from another date: days after it, or before it when negative. The date is one day the
     * business names, or one the caller gives for each person (`data`), such as the day a trial ends.
     */
    z.object({
      kind: z.literal('relative'),
      days: z.number().int().min(-366).max(366),
      from: z.union([date, z.object({ data: z.string().trim().min(1).max(100) })]),
    }),
  ]),
});
export type TimeSettings = z.infer<typeof timeSettings>;

/** What starts a flow, as a person or a package says it. Message arrives and stage changes come later. */
export const triggerInput = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('manual') }),
  z.object({ kind: z.literal('event'), event: z.string().regex(EVENT_NAME) }),
  z.object({ kind: z.literal('time'), ...timeSettings.shape }),
]);
export type TriggerInput = z.infer<typeof triggerInput>;

/** A trigger as the flow keeps it: its kind in `trigger`, the rest beside it. */
export function partsOf(input: TriggerInput) {
  const { kind, ...settings } = input;
  return { trigger: kind, triggerSettings: settings as Record<string, unknown> };
}

/** A flow's trigger as the contract says it: the kind, and the rest beside it. */
export function triggerOf(flow: {
  trigger: string;
  triggerSettings: Record<string, unknown>;
}): TriggerInput {
  if (flow.trigger === 'event') return { kind: 'event', event: String(flow.triggerSettings.event) };
  return { kind: flow.trigger, ...flow.triggerSettings } as TriggerInput;
}
