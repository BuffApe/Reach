/**
 * The AI's dial and switch as the screen says them (C-075, C-032): each kind with what it got this
 * week from the same record C-032 shows, its four settings with what each does and costs, who moved
 * it; the open one; what it did this week; and who switched the AI off.
 */
import type { AiDialViewProps, DialKindRow } from '../apps/app/src/screens/AiDialView.tsx';
import { type Act, actsOf, fourOf, timeOf, weekCounts, weekOf } from './ai-record-props.ts';
import { blockedOf, type DialKind, type DialRec, groupOf, SETTINGS } from './data/ai-dial.ts';
import { mates } from './data/inbox.ts';
import { DRAFT_COST, SORT_COST } from './data/inbox-ai.ts';
import { maya } from './data/maya.ts';
import { dialsOf, settingOf } from './dial-store.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';

/** What fell into a kind this week: how many mails, what they cost, and who, newest first. */
function weekFor(kind: DialKind, week: readonly Act[], remembered: number, c: Common) {
  if (kind === 'remember') return { line: c.t('app.aiDial.kept', { n: remembered }) };
  const sorts = week.filter((a) => a.purpose === 'decide' && a.dial === kind);
  if (sorts.length === 0) return { line: c.t('app.aiDial.none') };
  const cents = week.filter((a) => a.dial === kind).reduce((n, a) => n + a.cost, 0);
  const people = [...new Set(sorts.map((a) => a.with))].slice(0, 3);
  return {
    line: c.t('app.aiDial.got', { n: sorts.length, cost: fourOf(cents, c.locale) }),
    names: new Intl.ListFormat(c.locale, { type: 'conjunction' }).format(people),
  };
}

/** Who moved a dial, and when; or how every workspace starts. */
const movedOf = (rec: DialRec, setting: string, c: Common): string =>
  rec.changedBy && rec.changedAt
    ? c.t('app.aiDial.moved', {
        name: mates[rec.changedBy].first,
        setting,
        time: timeOf(rec.changedAt, c),
      })
    : c.t('app.aiDial.start');

/** A kind's words: its name, what it got, what each setting means and costs, who moved it. */
function rowOf(rec: DialRec, week: readonly Act[], remembered: number, c: Common): DialKindRow {
  const kind = rec.kind;
  const group = groupOf(kind);
  // Replies and the locked kinds share their words for each setting.
  const words = group === 'locked' ? 'reply' : group;
  const cost = { draft: fourOf(DRAFT_COST, c.locale), sort: fourOf(SORT_COST, c.locale) };
  const w = weekFor(kind, week, remembered, c);
  return {
    id: kind,
    group,
    label: c.t(`app.aiDial.kind.${kind}`),
    about: c.t(`app.aiDial.about.${kind}`),
    week: w.line,
    names: w.names,
    moved: movedOf(rec, c.t(`design.dial.${rec.setting}`), c),
    changed: rec.changedBy !== null,
    setting: rec.setting,
    options: SETTINGS.map((id) => {
      const blocked = blockedOf(kind, id);
      return {
        id,
        label: c.t(`design.dial.${id}`),
        help: blocked ? '' : c.t(`app.aiDial.help.${words}.${id}`, cost),
        blocked,
        blockedLabel: blocked ? c.t(`app.aiDial.blocked.${blocked}`) : undefined,
      };
    }),
    locked: rec.locked,
  };
}

/** The dial's screen from the page, with its actions. */
export function dialPropsOf(page: Page, c: Common, dispatch: Dispatch): AiDialViewProps {
  const d = page.ai.dial;
  const dials = dialsOf(page.inbox);
  const acts = actsOf(page.inbox, page.ai);
  const w = weekCounts(acts);
  const kind = (id: string) => id as DialKind;
  const failed = d.failed;
  const off = page.inbox.ai.off;
  return {
    rows: dials.map((x) => rowOf(x, weekOf(acts), page.inbox.ai.remembered.length, c)),
    did:
      w.sorted + w.drafts > 0
        ? { line: c.t('app.aiRecord.week.line', w), cost: fourOf(w.cents, c.locale) }
        : undefined,
    on: !off,
    off: off ? { name: mates[off.by].first, time: timeOf(off.at, c) } : undefined,
    owner: page.sendAs.viewer === 'owner',
    ownerName: maya.firstName,
    open: d.open ?? undefined,
    failed: failed
      ? {
          label: c.t(`app.aiDial.kind.${failed.kind}`),
          setting: c.t(`design.dial.${settingOf(dials, failed.kind)}`),
        }
      : undefined,
    switchFailed: page.ai.toast?.kind === 'failed',
    load: c.load,
    offline: c.offline,
    onBack: c.go('more'),
    onRetry: c.onRetry,
    onSwitch: (on) => dispatch({ type: 'ai-switch', on }),
    onOpen: (id) => dispatch({ type: 'ai-dial-open', kind: kind(id) }),
    onClose: () => dispatch({ type: 'ai-dial-close' }),
    onSet: (id, setting) => dispatch({ type: 'ai-dial-set', kind: kind(id), setting }),
    onRecord: c.go('ai-record'),
    onTryAgain: failed
      ? () => dispatch({ type: 'ai-dial-set', kind: failed.kind, setting: failed.setting })
      : undefined,
    // Try again does what didn't save: off if it is on, on if it is off.
    onSwitchAgain: () => dispatch({ type: 'ai-switch', on: Boolean(off) }),
    onDismiss: () => {
      dispatch({ type: 'ai-dial-gone' });
      dispatch({ type: 'ai-toast-gone' });
    },
  };
}
