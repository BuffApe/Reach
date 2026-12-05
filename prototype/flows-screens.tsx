/** Flows and their recipes (C-068): the store's flows mapped onto the views. */
import { FlowNewView } from '../apps/app/src/screens/FlowNewView.tsx';
import { FlowsView } from '../apps/app/src/screens/FlowsView.tsx';
import { FlowView } from '../apps/app/src/screens/FlowView.tsx';
import { costText as atMost } from './cost-words.ts';
import { sampleFlows, starters, trialMatching, trialToday } from './data/flows.ts';
import { skippedLines, topicText } from './flow-audience.ts';
import { inItNow } from './flow-now.ts';
import { flowList, flowProps, type Props } from './flow-props.ts';
import { stepRows } from './flows-steps.ts';
import { duplicateOf, likeSource } from './flows-store.ts';
import { addProps, stopsProps } from './flows-timing-steps.ts';
import { stopsOf } from './flows-timing-store.ts';
import type { Common } from './screen-common.ts';
import type { Page } from './store.ts';

export function FlowsScreen(props: Props) {
  const { c } = props;
  return (
    <FlowsView
      {...flowList(props)}
      load={c.load}
      offline={c.offline}
      onBack={c.go('reaches')}
      onRetry={c.onRetry}
    />
  );
}

export function FlowScreen(props: Props) {
  const p = flowProps(props);
  return p ? <FlowView {...p} /> : null;
}

/** Who a new recipe would reach today, by name, what turning it on does for them, and the cost. */
function matchesOf(page: Page, c: Common) {
  const s = page.reaches.flows;
  const id = s.origin === 'sentence' ? 'trial' : s.template;
  const entry = sampleFlows().find((x) => x.id === id)?.entry;
  if (s.draft.length === 0 || !entry) return undefined;
  // Only those who agreed to its topic: the rest are skipped, and said so below.
  const all = id === 'trial' ? trialMatching.map((p) => p.name) : [];
  const shown = all.slice(0, s.matches).slice(0, 5);
  const more = s.matches - shown.length;
  return {
    text: c.t('app.flows.matches', { count: s.matches }),
    who: entry,
    body:
      s.matches > 0
        ? c.t('app.flows.matches.body', {
            count: s.matches,
            cost: atMost(s.matches, c),
            balance: c.money(page.balance),
          })
        : c.t('app.flows.matches.none'),
    names: shown,
    more: more > 0 ? c.t('app.flows.matches.more', { n: c.fmt(more) }) : undefined,
    rest: all.slice(shown.length, s.matches),
  };
}

/** A new trial flow checked against consent: who it may email today, and whom it skips and why. */
function newAudience(page: Page, c: Common) {
  const s = page.reaches.flows;
  const id = s.origin === 'sentence' ? 'trial' : s.template;
  if (s.draft.length === 0 || id !== 'trial') return undefined;
  const skipped = trialToday.filter((p) => !trialMatching.includes(p)).map((p) => p.name);
  return {
    rule: c.t('app.flows.audience.topic', { topic: topicText(page, 'updates', c) }),
    counts: c.t('app.flows.audience.today', { match: s.matches, skipped: skipped.length }),
    skipped: skippedLines(skipped, c),
  };
}

export function FlowNewScreen({ page, dispatch, c }: Props) {
  const s = page.reaches.flows;
  const dup = duplicateOf(s);
  return (
    <FlowNewView
      templates={starters}
      selected={s.template}
      sentence={s.sentence}
      origin={s.origin}
      steps={stepRows(s.draft, page, c, dispatch, likeSource(s), stopsOf(s, 'new').reply)}
      stops={stopsProps(page, 'new', dispatch)}
      onChoose={(step, option) => dispatch({ type: 'flows-choose', step, option })}
      editing={s.stepOpen || undefined}
      matches={matchesOf(page, c)}
      audience={newAudience(page, c)}
      duplicate={dup ? { name: dup.name, off: dup.status === 'off', now: inItNow(dup) } : undefined}
      onDuplicateOff={() => dispatch({ type: 'flows-duplicate-off' })}
      removed={s.removed?.step.text}
      load={c.load}
      offline={c.offline}
      onBack={c.go('flows')}
      onRetry={c.onRetry}
      onSelect={(id) => dispatch({ type: 'flows-pick', id })}
      onSentence={(text) => dispatch({ type: 'flows-sentence', text })}
      onMake={() => dispatch({ type: 'flows-make' })}
      onStep={(step) => dispatch({ type: 'flows-step', step })}
      onCloseStep={() => dispatch({ type: 'flows-step-close' })}
      onMove={(step, delta) => dispatch({ type: 'flows-move', step, delta })}
      onRemove={(step) => dispatch({ type: 'flows-remove', step })}
      onUndo={() => dispatch({ type: 'flows-undo-remove' })}
      onDismissRemoved={() => dispatch({ type: 'flows-removed-seen' })}
      {...addProps(page, dispatch)}
      onConfirm={() => dispatch({ type: 'flows-confirm' })}
    />
  );
}
