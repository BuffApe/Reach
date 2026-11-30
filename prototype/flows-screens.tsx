/** Flows and their recipes (C-068): the store's flows mapped onto the views. */
import { formatDate } from '@buffcore/i18n';
import { FlowNewView } from '../apps/app/src/screens/FlowNewView.tsx';
import { FlowPeopleView } from '../apps/app/src/screens/FlowPeopleView.tsx';
import { FlowsView } from '../apps/app/src/screens/FlowsView.tsx';
import { FlowView } from '../apps/app/src/screens/FlowView.tsx';
import { costText as atMost, spentText } from './cost-words.ts';
import { namesOf, perEmail, sendOf } from './data/facts.ts';
import { type FlowRec, sampleFlows, starters, trialMatching, trialToday } from './data/flows.ts';
import { eventWords } from './data/flows-people.ts';
import { moreNames } from './data/more-people.ts';
import { audienceOf, skippedLines, topicText } from './flow-audience.ts';
import { inItNow, openFlowNow } from './flow-now.ts';
import { stepRows } from './flows-steps.ts';
import { duplicateOf, runningLike } from './flows-store.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';

type Props = { page: Page; dispatch: Dispatch; c: Common };

/** How long ago, in her language: minutes under an hour, otherwise hours. */
export function ago(minutes: number, c: Common): string {
  const f = new Intl.RelativeTimeFormat(c.locale, { numeric: 'auto' });
  return minutes < 60 ? f.format(-minutes, 'minute') : f.format(-Math.round(minutes / 60), 'hour');
}

/** Where the people come from, and when the last one came in, in her words, not the event's code name. */
function sourceText(f: FlowRec, c: Common): string {
  const s = f.source;
  const when = s.agoMinutes === undefined ? '' : ago(s.agoMinutes, c);
  const event = eventWords[s.event ?? ''] ?? s.event ?? '';
  if (s.kind === 'list') return c.t('app.flows.source.list');
  if (s.kind === 'stripe') {
    return when ? c.t('app.flows.source.stripeAgo', { when }) : c.t('app.flows.source.stripe');
  }
  if (!s.connected) return c.t('app.flows.source.notConnected', { event });
  return when
    ? c.t('app.flows.source.event', { event, when })
    : c.t('app.flows.source.eventNone', { event });
}

/** "In it now 4 · Finished 14 · Replied 2". */
const counts = (f: FlowRec, c: Common) =>
  c.t('app.flows.counts', {
    now: c.fmt(inItNow(f)),
    done: c.fmt(f.finished),
    replied: c.fmt(f.replied),
  });

/** The open flow, with its "stops for" rule applied to the people in it. */
const openFlow = openFlowNow;

/** What it costs per email, from her balance, and what it has spent so far. */
const costText = (f: FlowRec, page: Page, c: Common) =>
  c.t('app.flows.cost.body', {
    rate: perEmail(c.locale),
    balance: c.money(page.balance),
    sent: f.sent,
    spent: spentText(f.sent, c),
  });

/** Where a flow's people come from opens the right place: People, Stripe, or her product's events. */
const sourceScreen = (f: FlowRec) =>
  f.source.kind === 'list' ? 'people' : f.source.kind === 'stripe' ? 'stripe' : 'events';

/** The flows as the list shows them, on its own or beside the open one on the desk (SEND-13). */
const flowList = ({ page, dispatch, c }: Props) => ({
  rows: page.reaches.flows.list.map((f) => ({
    id: f.id,
    name: f.name,
    recipe: f.steps.map((s) => s.text).join(' · '),
    state: f.status,
    end: f.sent > 0 ? c.t('app.flows.sent', { count: f.sent }) : undefined,
  })),
  onOpen: (id: string) => dispatch({ type: 'flows-open', id }),
  onNew: () => dispatch({ type: 'flows-new' }),
  onTemplates: c.go('templates'),
});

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

export function FlowScreen({ page, dispatch, c }: Props) {
  const s = page.reaches.flows;
  const f = openFlow(page);
  if (!f) return null;
  const held = f.people.filter((x) => x.state === 'held').map((x) => x.name.split(' ')[0] ?? '');
  const names = new Intl.ListFormat(c.locale, { style: 'long', type: 'conjunction' }).format(held);
  const now = inItNow(f);
  return (
    <FlowView
      list={{ ...flowList({ page, dispatch, c }), open: f.id }}
      name={f.name}
      state={f.status}
      summary={c.t('app.flows.lead', { who: f.entry, rate: perEmail(c.locale) })}
      source={sourceText(f, c)}
      connected={f.source.connected}
      exit={f.exit}
      counts={counts(f, c)}
      cost={costText(f, page, c)}
      offNote={c.t('app.flows.offNote', { now })}
      duplicate={runningLike(s, f)?.name}
      audience={audienceOf(f, page, c)}
      hold={f.holds > 0 ? c.t('app.flows.hold.body', { names, name: f.holdVar ?? '' }) : undefined}
      onFix={f.holds > 0 && f.template ? () => dispatch({ type: 'flows-fix' }) : undefined}
      startedBy={
        f.transactional && f.template
          ? c.t('app.flows.startedByProduct', { template: f.template })
          : undefined
      }
      steps={stepRows(f.steps, page, c, dispatch)}
      editing={s.stepOpen || undefined}
      removed={s.removed?.step.text}
      edited={s.edited}
      load={c.load}
      offline={c.offline}
      onBack={c.go('flows')}
      onRetry={c.onRetry}
      onToggle={() => dispatch({ type: f.status === 'off' ? 'flows-on' : 'flows-off' })}
      onSource={c.go(sourceScreen(f))}
      onPeople={c.go('flow-people')}
      onStep={(step) => dispatch({ type: 'flows-step', step })}
      onCloseStep={() => dispatch({ type: 'flows-step-close' })}
      onPreview={(step) => {
        const id = f.steps.find((x) => x.id === step)?.template;
        if (!id) return;
        dispatch({ type: 'tpl-open', id });
        dispatch({ type: 'tpl-preview' });
      }}
      onMove={(step, delta) => dispatch({ type: 'flows-move', step, delta })}
      onRemove={(step) => dispatch({ type: 'flows-remove', step })}
      onUndo={() => dispatch({ type: 'flows-undo-remove' })}
      onDismissRemoved={() => dispatch({ type: 'flows-removed-seen' })}
      onAdd={() => dispatch({ type: 'flows-add' })}
    />
  );
}

/**
 * Some names, and the rest counted; a tap on the count shows the rest by name: the sends list's own
 * people when it has them, or sample names.
 */
function named(c: Common, list: readonly string[], total: number, from: number, all?: string[]) {
  const more = total - list.length;
  return {
    names: list,
    more: more > 0 ? c.t('app.flows.people.more', { n: c.fmt(more) }) : undefined,
    rest: all ? all.slice(list.length) : moreNames(Math.max(0, more), list, from),
  };
}

/** Where someone is and what happens next (in their time), then who finished and who replied. */
export function FlowPeopleScreen({ page, c }: Props) {
  const f = openFlow(page);
  if (!f) return null;
  const { t, locale } = c;
  const replied = f.people.filter((x) => x.state === 'replied').map((x) => x.name);
  const reached = namesOf(sendOf(f.id));
  // Who its "stops for" rule took out, each with why under the name: "Paid on Nov 18, 2026".
  const gone = f.people.filter((x) => x.state === 'left');
  const left = gone.map((x) => x.name);
  const leftWhy = gone.map((x) =>
    t(`app.flows.left.${x.why ?? 'replied'}`, {
      date: formatDate(locale, x.left ?? x.entered, { dateStyle: 'medium' }),
    }),
  );
  return (
    <FlowPeopleView
      name={f.name}
      counts={counts(f, c)}
      rows={f.people
        .filter((x) => x.state === 'waiting' || x.state === 'held')
        .map((x) => {
          const at = x.at ? new Date(x.at) : undefined;
          const day = at ? new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(at) : '';
          const time = at ? new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(at) : '';
          return {
            id: x.id,
            name: x.name,
            where: t(`app.flows.person.${x.state}`, { day, time, name: f.holdVar ?? '' }),
          };
        })}
      groups={[
        {
          id: 'finished',
          title: t('app.flows.people.finished'),
          // From the sends list: the people it reached, latest first, and never anyone it skipped.
          ...named(c, reached.slice(0, 3), reached.length, 0, reached),
        },
        {
          id: 'replied',
          title: t('app.flows.people.replied'),
          ...named(c, replied, f.replied, 200),
        },
        {
          id: 'left',
          title: t('app.flows.people.left'),
          ...named(c, left, left.length, 0, left),
          notes: leftWhy,
        },
      ].filter((g) => g.names.length > 0)}
      load={c.load}
      offline={c.offline}
      onBack={c.go('flow')}
      onRetry={c.onRetry}
    />
  );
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
      steps={stepRows(s.draft, page, c, dispatch)}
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
      onAdd={() => dispatch({ type: 'flows-add' })}
      onConfirm={() => dispatch({ type: 'flows-confirm' })}
    />
  );
}
