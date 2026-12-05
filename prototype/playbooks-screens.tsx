/**
 * Ready-made playbooks (C-033): the store's playbooks mapped onto the views. Their numbers, and
 * Home's card, are `playbook-home.ts`', which the scenes read too.
 */
import type { PlaybookListProps, PlaybookRow } from '../apps/app/src/screens/PlaybookList.tsx';
import { PlaybooksView } from '../apps/app/src/screens/PlaybooksView.tsx';
import {
  type PlaybookNeed,
  type PlaybookStatus,
  PlaybookView,
} from '../apps/app/src/screens/PlaybookView.tsx';
import { betaOf } from './beta-joins.ts';
import { fine, perEmail } from './data/facts.ts';
import { OFFERS_ASKABLE, type PlaybookRec, playbooks } from './data/playbooks.ts';
import { PER_TEXT_CENTS } from './data/playbooks-later.ts';
import { allPlaybooks as all, playbookById, shared, triggers } from './data/playbooks-own.ts';
import { inItNow } from './flow-now.ts';
import { playbookStops, readWaits } from './flows-timing-steps.ts';
import { nudgeOf } from './nudges-props.ts';
import { flowOf, numbersOf } from './playbook-home.ts';
import { needsOf, reachOf } from './playbooks-flow.ts';
import { flowIdOf, type Playbooks, stepsOf } from './playbooks-store.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { starterOf, starterRow } from './starters.ts';
import type { Page } from './store.ts';
import { waitlistOf, waitlistRow } from './waitlist-props.ts';
import { welcomeOf, welcomeRow } from './welcome-props.ts';

type Props = { page: Page; dispatch: Dispatch; c: Common };

/** Where a playbook stands, from the slice: her picks may need something first (PLAY-06). */
export function statusOf(s: Playbooks, p: PlaybookRec): PlaybookStatus {
  if (p.starter) return 'starter';
  if (p.later) return 'later';
  const on = s.on[p.id];
  if (on) return on;
  return needsOf(p, stepsOf(s, p.id)) ? 'cannot' : 'ready';
}

/** A row: what a running one did, or what one still needs; nothing that repeats its heading. */
function rowOf(page: Page, p: PlaybookRec, c: Common): PlaybookRow {
  const s = page.reaches.playbooks;
  const f = s.on[p.id] === 'on' ? flowOf(page, p.id) : undefined;
  // What her picks need first: Trial ended's month off needs a yes to offers (PLAY-06).
  const needs = needsOf(p, stepsOf(s, p.id));
  return {
    id: p.id,
    icon: p.icon,
    name: p.name,
    line: p.line,
    end: f ? c.t('app.playbooks.did', { sent: f.sent }) : undefined,
    need: needs ? c.t(`app.playbooks.state.needs.${needs}`) : undefined,
    // The starters say what they did (C-082); the welcome series what it needs (C-034).
    ...starterRow(page, p, c),
    ...welcomeRow(page, p, c),
    // The waitlist says how many confirmed (C-035).
    ...waitlistRow(page, p, c),
  };
}

/** The list, on its own screen or in the desk's list pane beside an open playbook. */
export function listOf(page: Page, dispatch: Dispatch, c: Common): PlaybookListProps {
  const s = page.reaches.playbooks;
  const rows = (f: (p: PlaybookRec) => boolean) => all.filter(f).map((p) => rowOf(page, p, c));
  return {
    running: rows((p) => s.on[p.id] === 'on'),
    // What is ready: the ready-made ones, and a copied or sentence one once it has been on.
    ready: rows((p) => s.on[p.id] !== 'on' && !p.later && (playbooks.includes(p) || !!s.on[p.id])),
    later: rows((p) => Boolean(p.later)),
    open: s.open,
    onOpen: (id) => dispatch({ type: 'playbook-open', id }),
    onShared: () => dispatch({ type: 'playbook-shared-new' }),
    onSentence: () => dispatch({ type: 'playbook-sentence-new' }),
  };
}

export function PlaybooksScreen({ page, dispatch, c }: Props) {
  return (
    <PlaybooksView
      {...listOf(page, dispatch, c)}
      load={c.load}
      offline={c.offline}
      onBack={c.go('reaches')}
      onRetry={c.onRetry}
    />
  );
}

/** What her picks are missing, and the one place that fixes it. */
const needOf = (p: PlaybookRec, s: Playbooks, c: Common): PlaybookNeed | undefined =>
  needsOf(p, stepsOf(s, p.id)) === 'consent'
    ? {
        title: c.t('app.playbook.need.consent.title'),
        body: c.t('app.playbook.need.consent.body', { count: c.fmt(OFFERS_ASKABLE) }),
        action: c.t('app.playbook.need.consent.action'),
        onAction: c.go('topics'),
      }
    : undefined;

/** What one message costs, by its channel: an email's price, or a text's. */
const rateOf = (p: PlaybookRec, c: Common) =>
  p.channel === 'text' ? fine(PER_TEXT_CENTS, c.locale) : perEmail(c.locale);

/** What it costs, in full: per message from her balance, or what a starter costs. */
function costOf(p: PlaybookRec, status: PlaybookStatus, page: Page, c: Common): string {
  if (p.starter) return c.t(`app.playbook.cost.${p.id}`);
  const rate = rateOf(p, c);
  if (p.channel === 'text') return c.t('app.playbook.costText', { rate });
  const body = c.t('app.playbook.costBody', { rate, balance: c.money(page.balance) });
  return status === 'ready' ? `${body} ${c.t('app.playbook.looking')}` : body;
}

/** Who it reaches, what one message costs and that every send is checked, in one line. */
function summaryOf(p: PlaybookRec, short: string, c: Common): string {
  const parts = p.starter
    ? [short, c.t(`app.playbook.short.${p.id}`)]
    : [
        short,
        c.t(`app.playbook.short.${p.channel ?? 'email'}`, { rate: rateOf(p, c) }),
        c.t('app.playbook.short.checks'),
      ];
  return parts.join(' · ');
}

const gateOf = (p: PlaybookRec, c: Common) =>
  c.t(
    p.starter
      ? `app.playbook.gate.${p.id}`
      : p.channel === 'text'
        ? 'app.playbook.gateText'
        : 'app.playbook.gateBody',
  );

export function PlaybookScreen({ page, dispatch, c }: Props) {
  const s = page.reaches.playbooks;
  const p = playbookById(s.open);
  if (!p) return null;
  const status = statusOf(s, p);
  const sentence = p.id === 'sentence';
  // A sentence shows no steps until it is read; read, they wait for "Looks right".
  const unread = sentence && (s.made === 'none' || s.made === 'cannot');
  const asking = p.id === 'shared' && !s.linked;
  const steps = unread || asking ? [] : stepsOf(s);
  const flow = flowOf(page, p.id);
  const reach = reachOf(p, steps);
  return (
    <PlaybookView
      name={unread ? c.t('app.playbooks.sentence') : asking ? c.t('app.playbooks.shared') : p.name}
      line={unread ? c.t('app.playbooks.sentenceHelp') : asking ? '' : p.line}
      status={status}
      steps={readWaits(p.id, steps, c, page.reaches.flows)}
      summary={unread ? undefined : summaryOf(p, reach.short, c)}
      who={reach.who}
      words={p.words}
      cost={costOf(p, status, page, c)}
      gate={gateOf(p, c)}
      next={s.justOn ? c.t('app.playbook.nextBody') : undefined}
      need={needOf(p, s, c)}
      shared={
        p.id === 'shared' && s.linked
          ? {
              by: shared.by,
              title: c.t('app.playbook.shared.title', { by: shared.by, business: shared.business }),
              changes: shared.changes,
            }
          : undefined
      }
      link={
        asking
          ? { value: s.link, onChange: (text) => dispatch({ type: 'playbook-link', text }) }
          : undefined
      }
      onLink={() => dispatch({ type: 'playbook-link-open' })}
      triggers={
        sentence && s.made === 'cannot'
          ? {
              options: triggers.map((x) => ({ id: x.id, label: x.title })),
              onPick: (id) => dispatch({ type: 'playbook-trigger', id }),
            }
          : undefined
      }
      offNote={flow ? c.t('app.flows.offNote', { now: inItNow(flow) }) : undefined}
      numbers={status === 'on' || status === 'off' ? numbersOf(page, p.id, c) : undefined}
      onNumbers={() => dispatch({ type: 'flows-open', id: flowIdOf(p.id) })}
      sentence={
        sentence
          ? {
              label: c.t('design.recipe.sentenceLabel'),
              hint: c.t('design.recipe.sentenceHint'),
              value: s.sentence,
              onChange: (text) => dispatch({ type: 'playbook-sentence', text }),
              buttonLabel: c.t('design.recipe.make'),
              onSubmit: () => dispatch({ type: 'playbook-make' }),
            }
          : undefined
      }
      fromSentence={sentence && s.made === 'made'}
      onCheck={() => dispatch({ type: 'playbook-check' })}
      edited={Boolean(s.steps[p.id])}
      editing={s.editing || undefined}
      editValue={s.editValue}
      editBody={s.editBody}
      list={listOf(page, dispatch, c)}
      load={c.load}
      offline={c.offline}
      onBack={() => dispatch({ type: 'playbook-list' })}
      onRetry={c.onRetry}
      onToggle={() => dispatch({ type: status === 'on' ? 'playbook-off' : 'playbook-on' })}
      onAdd={() => dispatch({ type: 'playbook-add' })}
      onEdit={(step) => dispatch({ type: 'playbook-edit', step })}
      onMove={(step, delta) => dispatch({ type: 'playbook-move', step, delta })}
      onRemove={(step) => dispatch({ type: 'playbook-remove', step })}
      removed={s.removed?.step.title}
      onUndo={() => dispatch({ type: 'playbook-undo-remove' })}
      onDismissRemoved={() => dispatch({ type: 'playbook-removed-seen' })}
      onChoose={(step, option) => dispatch({ type: 'playbook-choose', step, option })}
      onEditValue={(text) => dispatch({ type: 'playbook-edit-value', text })}
      onEditBody={(text) => dispatch({ type: 'playbook-edit-body', text })}
      onSave={() => dispatch({ type: 'playbook-save' })}
      onCloseEdit={() => dispatch({ type: 'playbook-close-edit' })}
      // A starter's own part (C-082), and the welcome series' (C-034).
      {...starterOf(page, p, c)}
      {...welcomeOf(page, p, c, dispatch)}
      // The waitlist's own part (C-035), and the nudges' (C-037).
      {...waitlistOf(page, p, c, dispatch)}
      {...nudgeOf(page, p, c, dispatch)}
      // When it stops for someone (C-138).
      {...playbookStops(page, p.id, dispatch)}
      // Beta feedback asking each one who joins (C-036, PLAY-06).
      {...betaOf(page, p, c, dispatch)}
    />
  );
}
