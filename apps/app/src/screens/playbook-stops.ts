import { useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import type { T } from '@buffcore/i18n';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { getEvents } from 'contacts-extension/contract';
import {
  getFlow,
  getPlaybook,
  listFlows,
  listPlaybooks,
  setFlowStops,
} from 'flows-extension/contract';
import { useState } from 'react';
import type { RecipeStep } from '../../../../design/components/Recipe.tsx';
import type { FlowStopsProps } from './FlowView.tsx';
import {
  EVENTS_READ,
  recentEvents,
  STARTING_STOPS,
  type StopRules,
  useStops,
} from './flow-stops.ts';

type Playbook = RouteOutput<typeof getPlaybook>['playbook'];

/**
 * "Tell me if they reply" in a playbook a reply stops (C-144): it says both happen, so it never reads
 * as if the run stops before it tells her. The welcome series tells her with a note on Home; the
 * others say how they tell her in their own words ("a push on your phone"). A nudge's step that
 * tells her is about who hasn't acted, not a reply, and keeps its words.
 */
export function withReplyTold(
  w: { t: T; locale: string },
  p: Pick<Playbook, 'key' | 'nudge'> | undefined,
  steps: readonly RecipeStep[],
  replyStops: boolean,
): RecipeStep[] {
  if (!replyStops || !p || p.nudge) return [...steps];
  const told = (how: string) =>
    p.key === 'welcome' || !how
      ? w.t('app.playbook.tell.reply')
      : w.t('app.flows.tell.you.reply', {
          how: how.charAt(0).toLocaleLowerCase(w.locale) + how.slice(1),
        });
  return steps.map((s) => (s.id === 'tell' ? { ...s, detail: told(s.detail ?? '') } : s));
}

const paths = [getPlaybook.path, listPlaybooks.path, listFlows.path, getFlow.path];

/**
 * A playbook's "Stop when…" (C-138), for the welcome series and the nudges: with a flow, each change
 * goes to it at once and reaches the people in it from their next step; before it has one, what she
 * sets waits here and goes with "Turn on" (`unsent`).
 */
export function usePlaybookStops(p: Playbook | undefined): {
  stops?: FlowStopsProps;
  unsent?: StopRules;
  /** A reply stops it for them, by her rules as she sets them (C-144). */
  replyStops: boolean;
  failed: boolean;
  retry: () => void;
} {
  const { api } = useShell();
  const events = useRoute(api, getEvents, { query: { limit: EVENTS_READ } });
  const save = useAction(api, setFlowStops, paths);
  const [wished, setWished] = useState<{ key: string; rules: StopRules } | null>(null);
  const mine = p && wished?.key === p.key ? wished.rules : undefined;
  const rules = mine ?? p?.stops ?? STARTING_STOPS;
  const stops = useStops(rules, recentEvents(events.data), (next) => {
    if (!p) return;
    setWished({ key: p.key, rules: next });
    if (p.flow) save.mutate({ params: { id: p.flow }, body: next });
  });
  return {
    ...(p?.stops ? { stops } : {}),
    replyStops: Boolean(p?.stops) && rules.reply,
    ...(p && !p.flow && mine ? { unsent: mine } : {}),
    failed: save.isError,
    retry: () => {
      save.reset();
      setWished(null);
    },
  };
}
