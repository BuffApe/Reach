/**
 * The playbook screens' props for the starters' and the welcome series' scenes (C-082, C-034),
 * from a page, as the prototype's app says them (`playbooks-screens.tsx`). Scenes load in Node,
 * where the views can't, so this keeps to plain modules; `starters.test.tsx` checks that it says
 * what the app says for every state these scenes draw.
 */
import type { PlaybookListProps, PlaybookRow } from '../apps/app/src/screens/PlaybookList.tsx';
import type { PlaybookViewProps } from '../apps/app/src/screens/PlaybookView.tsx';
import { perEmail } from './data/facts.ts';
import { type PlaybookRec, playbooks } from './data/playbooks.ts';
import { allPlaybooks, playbookById } from './data/playbooks-own.ts';
import { inItNow } from './flow-now.ts';
import { playbookStops, readWaits } from './flows-timing-steps.ts';
import { flowOf, numbersOf } from './playbook-home.ts';
import { needsOf, reachOf } from './playbooks-flow.ts';
import { stepsOf } from './playbooks-store.ts';
import { tap } from './scene-kit.ts';
import type { Common } from './screen-common.ts';
import { starterOf, starterRow } from './starters.ts';
import type { Page } from './store.ts';
import { welcomeOf, welcomeRow } from './welcome-props.ts';

/** The founders' email playbooks this change draws beside: the list's rows, as the app says them. */
function rowOf(page: Page, p: PlaybookRec, c: Common): PlaybookRow {
  const s = page.reaches.playbooks;
  const f = s.on[p.id] === 'on' ? flowOf(page, p.id) : undefined;
  const needs = needsOf(p, stepsOf(s, p.id));
  return {
    id: p.id,
    icon: p.icon,
    name: p.name,
    line: p.line,
    end: f ? c.t('app.playbooks.did', { sent: f.sent }) : undefined,
    need: needs ? c.t(`app.playbooks.state.needs.${needs}`) : undefined,
    ...starterRow(page, p, c),
    ...welcomeRow(page, p, c),
  };
}

/** The list: what runs, what is ready, what comes later. */
export function listPropsOf(page: Page, c: Common): PlaybookListProps {
  const on = page.reaches.playbooks.on;
  const rows = (f: (p: PlaybookRec) => boolean) =>
    allPlaybooks.filter(f).map((p) => rowOf(page, p, c));
  return {
    running: rows((p) => on[p.id] === 'on'),
    ready: rows((p) => on[p.id] !== 'on' && !p.later && (playbooks.includes(p) || !!on[p.id])),
    later: rows((p) => Boolean(p.later)),
    open: page.reaches.playbooks.open,
    onOpen: tap,
    onShared: tap,
    onSentence: tap,
  };
}

/** The open playbook: a starter or the welcome series, with its own part. */
export function playbookPropsOf(page: Page, c: Common): PlaybookViewProps {
  const s = page.reaches.playbooks;
  const p = playbookById(s.open) ?? playbooks[0];
  if (!p) throw new Error('No playbook open');
  const steps = stepsOf(s);
  const status = p.starter ? 'starter' : (s.on[p.id] ?? (needsOf(p, steps) ? 'cannot' : 'ready'));
  const reach = reachOf(p, steps);
  const rate = perEmail(c.locale);
  const f = flowOf(page, p.id);
  const body = c.t('app.playbook.costBody', { rate, balance: c.money(page.balance) });
  const numbers = status === 'on' || status === 'off' ? numbersOf(page, p.id, c) : undefined;
  return {
    name: p.name,
    line: p.line,
    status,
    steps: readWaits(p.id, steps, c),
    summary: (p.starter
      ? [reach.short, c.t(`app.playbook.short.${p.id}`)]
      : [reach.short, c.t('app.playbook.short.email', { rate }), c.t('app.playbook.short.checks')]
    ).join(' · '),
    who: reach.who,
    words: p.words,
    cost: p.starter
      ? c.t(`app.playbook.cost.${p.id}`)
      : status === 'ready'
        ? `${body} ${c.t('app.playbook.looking')}`
        : body,
    gate: c.t(p.starter ? `app.playbook.gate.${p.id}` : 'app.playbook.gateBody'),
    next: s.justOn ? c.t('app.playbook.nextBody') : undefined,
    offNote: f ? c.t('app.flows.offNote', { now: inItNow(f) }) : undefined,
    numbers,
    edited: Boolean(s.steps[p.id]),
    editing: s.editing || undefined,
    editValue: s.editValue,
    editBody: s.editBody,
    list: listPropsOf(page, c),
    load: c.load,
    offline: c.offline,
    onBack: tap,
    onRetry: tap,
    onToggle: tap,
    onAdd: tap,
    onEdit: tap,
    onMove: tap,
    onRemove: tap,
    onChoose: tap,
    onNumbers: tap,
    onCheck: tap,
    onLink: tap,
    onEditValue: tap,
    onEditBody: tap,
    onSave: tap,
    onCloseEdit: tap,
    ...starterOf(page, p, c),
    ...welcomeOf(page, p, c, tap),
    ...playbookStops(page, p.id, tap),
  };
}
