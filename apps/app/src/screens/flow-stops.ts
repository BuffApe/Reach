/**
 * "Stop when…" (C-138), the same on a flow, a new flow and a playbook: her rules (they reply, her
 * product's events), the events she can add (her product's last ones not in the list yet), and each
 * change handed to `set` as the whole rules, which a screen keeps where it belongs.
 */
import type { RouteOutput } from '@buffcore/contracts';
import type { T } from '@buffcore/i18n';
import type { getEvents } from 'contacts-extension/contract';
import { useState } from 'react';
import type { FlowStopsProps } from './FlowView.tsx';
import { zoneWords } from './flow-timing.ts';

export interface StopRules {
  reply: boolean;
  events: string[];
}

/** What a flow stops on before she changes it: a reply. */
export const STARTING_STOPS: StopRules = { reply: true, events: [] };

/** How many of her product's last events are read for what a wait or a stop rule can name. */
export const EVENTS_READ = 50;

type Events = RouteOutput<typeof getEvents> | undefined;

/** Her product's last events by name, newest first, each once; a test is none of them. */
export const recentEvents = (read: Events): string[] => [
  ...new Set(
    (read?.events ?? [])
      // Her product's own: Stripe's and her waitlist's are starts of their own (C-136).
      .filter((e) => !e.test && e.origin === 'product')
      .map((e) => e.name),
  ),
];

/** The business's own zone by name ("Eastern Time"): their time falls back to it last. */
export const businessZone = (read: Events, locale: string): string =>
  read?.zone ? zoneWords(locale, read.zone) : '';

/** "In it now 1 · Finished 6 · Replied 1 · Stopped 2": Stopped only once someone has (C-138). */
export function countsWords(
  t: T,
  c: { inIt: number; finished: number; replied: number; stopped: number },
): string {
  const values = { now: c.inIt, done: c.finished, replied: c.replied, stopped: c.stopped };
  return t(c.stopped > 0 ? 'app.flows.counts.stopped' : 'app.flows.counts', values);
}

/** The rules as the card shows them, with whether the events to add are showing. */
export function useStops(
  rules: StopRules,
  recent: readonly string[],
  set: (next: StopRules) => void,
): FlowStopsProps {
  const [adding, setAdding] = useState(false);
  return {
    reply: rules.reply,
    events: rules.events,
    recent: recent.filter((e) => !rules.events.includes(e)),
    adding,
    onReply: (on) => set({ ...rules, reply: on }),
    onAdding: () => setAdding(!adding),
    onAdd: (event) => {
      if (!rules.events.includes(event)) set({ ...rules, events: [...rules.events, event] });
    },
    onRemove: (event) => set({ ...rules, events: rules.events.filter((e) => e !== event) }),
  };
}
