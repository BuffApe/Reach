/**
 * The nudges (C-037) on the playbook frame: what stops one turning on (an event her app doesn't send
 * yet), the older flow the trial one takes over from, what waits on sending or the balance, and a
 * week on, what each did and who she is told about. Every count goes through `Intl`.
 */
import type { PlaybookSeriesProps } from '../apps/app/src/screens/PlaybookSeries.tsx';
import type { PlaybookViewProps } from '../apps/app/src/screens/PlaybookView.tsx';
import { spentText } from './cost-words.ts';
import { maya } from './data/maya.ts';
import type { PlaybookRec } from './data/playbooks.ts';
import { FIRST_THING_EVENT, NUDGE_WEEK } from './data/playbooks-nudges.ts';
import { isNudge, likeFlow, type NudgeId, nudgeNeed } from './nudges-store.ts';
import { flowIdOf } from './playbooks-flow.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { overlapOf } from './sign-up-week.ts';
import type { Page } from './store.ts';

/** Her older trial flow's name (C-068), as her flows list has it. */
const trialFlowName = (page: Page) =>
  page.reaches.flows.list.find((f) => f.id === 'trial')?.name ?? '';

/** What waits while it runs: every email while sending is paused, the next ones on an empty balance. */
function waits(page: Page, c: Common, dispatch: Dispatch): PlaybookSeriesProps['short'] {
  if (page.send.paused) {
    return {
      title: c.t('app.nudge.paused.title'),
      body: c.t('app.nudge.paused.body'),
      action: {
        label: c.t('app.nudge.paused.action'),
        onPress: () => dispatch({ type: 'send-results' }),
      },
    };
  }
  if (page.balance > 0) return undefined;
  const owner = page.sendAs.viewer === 'owner';
  return {
    title: c.t('app.nudge.empty.title'),
    body: c.t('app.nudge.empty.body'),
    action: owner
      ? { label: c.t('app.nudge.empty.action'), onPress: c.go('balance-add') }
      : undefined,
    only: owner ? undefined : c.t('app.nudge.empty.only', { name: maya.firstName }),
  };
}

/** A week on: who got in, who did the thing, the emails, the replies, and what it cost. */
function weekOf(id: NudgeId, c: Common, dispatch: Dispatch) {
  const w = NUDGE_WEEK[id];
  return {
    numbers: {
      line: c.t(`app.nudge.numbers.${id}`, {
        in: c.fmt(w.in),
        did: c.fmt(w.did),
        sent: c.fmt(w.sent),
        replied: c.fmt(w.replied),
      }),
      spent: c.t('app.playbook.numbers.spent', { spent: spentText(w.sent, c) }),
    },
    told: {
      text: c.t(`app.nudge.told.${id}`, { n: w.told }),
      action: c.t('app.nudge.told.see'),
      onPress: () => dispatch({ type: 'flows-open', id: flowIdOf(id) }),
    },
  };
}

export function nudgeOf(
  page: Page,
  p: PlaybookRec,
  c: Common,
  dispatch: Dispatch,
): Partial<PlaybookViewProps> {
  if (!isNudge(p.id)) return {};
  const on = page.reaches.playbooks.on[p.id];
  const toggle = { onToggle: () => dispatch({ type: on === 'on' ? 'playbook-off' : 'nudge-on' }) };
  if (!on && nudgeNeed(page, p.id)) {
    return {
      ...toggle,
      status: 'cannot',
      need: {
        title: c.t('app.nudge.event.title'),
        body: c.t('app.nudge.event.body'),
        action: c.t('app.nudge.event.action'),
        onAction: () => dispatch({ type: 'nudge-event' }),
      },
      // The event's name is for whoever builds her app: in "How to send it", never in the words.
      event: { name: FIRST_THING_EVENT, onCopy: () => {} },
    };
  }
  const old = p.id === 'trial-ending' ? likeFlow(page) : undefined;
  // Turned off after a week, its numbers and who didn't pay stay: nothing it sent is undone.
  const week = on && page.reaches.nudges.week[p.id] ? weekOf(p.id, c, dispatch) : undefined;
  const series: PlaybookSeriesProps = {
    takeover:
      !on && old
        ? c.t('app.nudge.takeover', { flow: old.name })
        : on && p.id === 'trial-ending' && page.reaches.nudges.tookOver
          ? c.t('app.nudge.tookOver', { flow: trialFlowName(page) })
          : on
            ? undefined
            : // The sign-up playbooks it overlaps, and a sign-up's first week (PLAY-06).
              overlapOf(page, p, c),
    short: on === 'on' ? waits(page, c, dispatch) : undefined,
    told: week?.told,
  };
  return {
    ...toggle,
    // At the button: what it starts, and the older flow it turns off.
    turnOnHint:
      !on && old
        ? c.t('app.playbook.hint.takeover', { flow: old.name })
        : c.t(`app.nudge.hint.${p.id}`),
    series,
    ...(week ? { numbers: week.numbers } : {}),
  };
}
