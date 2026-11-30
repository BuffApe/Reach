/** Telling her beta users something (C-013 to C-016): the store's update mapped onto the views. */
import { SendView, type UpdateStatus } from '../apps/app/src/screens/SendView.tsx';
import { UpdateCardView } from '../apps/app/src/screens/UpdateCardView.tsx';
import { UpdateView } from '../apps/app/src/screens/UpdateView.tsx';
import { hueFor } from './data/people.ts';
import { topicById } from './data/topics.ts';
import { FIRST_HOUR, LAST_HOUR, line, QUIET, SEND_HOUR, zones } from './data/update.ts';
import { addressLine, oneLine } from './email-parts.ts';
import { waitingFlows } from './flow-audience.ts';
import { layoutNow, signatureNow } from './look-store.ts';
import { peopleNow } from './people-now.ts';
import { onCount } from './playbooks-store.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { checks, draftCost, factsOf, hourText, takenOf } from './send-card.ts';
import { type Gate, gateNow, updateNow } from './send-gate.ts';
import type { Page } from './store.ts';
import { topicInSentence, topicLabel } from './topics-screens.tsx';
import { inputs } from './topics-store.ts';
import { addMoney } from './workspaces-props.ts';
import { writeToUs } from './write-to-us.ts';

type Props = { page: Page; dispatch: Dispatch; c: Common };

/** Tomorrow at ten, as her language writes a time; or right now. */
export function whenText(c: Common, when: 'later' | 'now'): string {
  if (when === 'now') return c.t('app.update.when.now');
  return c.t('app.update.when.later', { time: hourText(c, SEND_HOUR) });
}

export function SendScreen({ page, dispatch, c }: Props) {
  const s = page.send;
  const gate = gateNow(page);
  const help = (status: UpdateStatus) =>
    c.t(`app.send.help.${status}`, { time: hourText(c, SEND_HOUR), people: c.fmt(gate.reach) });
  // Held, but her balance covers it now: ready, as the card says, waiting for her "Send it now".
  const status: UpdateStatus = s.delivery === 'held' && !gate.short ? 'ready' : s.delivery;
  const current = s.drafted
    ? [{ id: 'current', subject: s.subject, status, help: help(status) }]
    : [];
  return (
    <SendView
      intent={s.intent}
      note={s.note}
      draftCost={draftCost(c)}
      balance={c.money(page.balance)}
      // Her first update is this one: nothing went before it (the sends list has no other).
      recent={current}
      paused={s.paused}
      pausedBy={s.pausedBy}
      flows={{
        help: c.t('app.flows.summary', {
          running: c.fmt(page.reaches.flows.list.filter((f) => f.status === 'running').length),
          waiting: c.fmt(page.reaches.flows.list.filter((f) => f.status === 'waiting').length),
        }),
        onOpen: c.go('flows'),
      }}
      templates={{ onOpen: c.go('templates') }}
      playbooks={{
        help: c.t('app.playbooks.summary', { on: onCount(page.reaches.playbooks) }),
        onOpen: () => dispatch({ type: 'playbook-list' }),
      }}
      load={c.load}
      offline={c.offline}
      onRetry={c.onRetry}
      onIntent={(text) => dispatch({ type: 'send-intent', text })}
      onNote={(text) => dispatch({ type: 'send-note', text })}
      onPaused={s.pausedBy === 'reach' ? writeToUs : () => dispatch({ type: 'send-results' })}
      onDraft={() => dispatch({ type: 'send-start' })}
      onOpen={(id) => id === 'current' && dispatch({ type: 'send-open' })}
    />
  );
}

/** The update's topic, the way a sentence says it ("product updates"). */
export function topicWords(page: Page, c: Common): string {
  const topic = topicById(inputs(page.topics, page.people.consent.email.agreed), page.send.topic);
  return topic ? topicInSentence(topic, c) : '';
}

/** The update's topic as she named it ("Product updates"), for a line of its own. */
function topicName(page: Page, c: Common): string {
  const topic = topicById(inputs(page.topics, page.people.consent.email.agreed), page.send.topic);
  return topic ? topicLabel(topic, c) : '';
}

/** Who gets it, in a few words: how many of the beta users agreed to the topic, and the topic. */
function whoText(page: Page, c: Common, gate: Gate): string {
  return c.t('app.update.who.value', { n: c.fmt(gate.agreed), topic: topicWords(page, c) });
}

export function UpdateScreen({ page, dispatch, c }: Props) {
  const s = page.send;
  const gate = gateNow(page);
  const lines = [line.address, 'billing@lumennotes.example', 'support@lumennotes.example'].map(
    (x) => ({ id: x, label: x }),
  );
  return (
    <UpdateView
      who={whoText(page, c, gate)}
      how={s.line}
      when={
        s.when === 'now'
          ? c.t('app.update.when.now')
          : c.t('app.update.when.their', { time: hourText(c, SEND_HOUR) })
      }
      zones={c.t('app.update.zones', {
        file: c.fmt(zones.file),
        area: c.fmt(zones.area),
        business: c.fmt(zones.business),
      })}
      span={
        s.when === 'now'
          ? c.t('app.update.span.now', { from: hourText(c, QUIET.from), to: hourText(c, QUIET.to) })
          : c.t('app.update.span', { first: hourText(c, FIRST_HOUR), last: hourText(c, LAST_HOUR) })
      }
      whenOptions={[
        { id: 'later', label: whenText(c, 'later') },
        { id: 'now', label: whenText(c, 'now') },
      ]}
      lines={lines}
      line={s.line}
      fromNote={s.note.trim() !== ''}
      subject={s.subject}
      body={s.body}
      signature={line.signature}
      whenValue={s.when}
      load={c.load}
      offline={c.offline}
      onBack={c.go('reaches')}
      onRetry={c.onRetry}
      onSubject={(text) => dispatch({ type: 'send-subject', text })}
      onBody={(text) => dispatch({ type: 'send-body', text })}
      onWhen={(when) => dispatch({ type: 'send-when', when })}
      onLine={(next) => dispatch({ type: 'send-line', line: next })}
      onWho={() => dispatch({ type: 'send-list', kind: 'recipients' })}
      onReview={() => dispatch({ type: 'send-review' })}
    />
  );
}

/** Who is skipped and why: those who never agreed, and those who got too many this week. */
const skippedText = (gate: Gate, c: Common) =>
  gate.skipped > 0
    ? c.t('app.card.skipped', {
        skipped: c.fmt(gate.skipped),
        unanswered: c.fmt(gate.skipped - gate.stopped - gate.declined),
        stopped: gate.stopped,
        declined: gate.declined,
      })
    : undefined;

const fatiguedText = (gate: Gate, c: Common) =>
  gate.fatigued > 0
    ? c.t('app.card.fatigued', { n: c.fmt(gate.fatigued), limit: c.fmt(gate.limit) })
    : undefined;

/** The first few people it goes to, as faces: each in their own hue. */
function facesOf(page: Page) {
  const to = updateNow(page).to;
  return peopleNow(page.people)
    .filter((p) => to.includes(p.id))
    .slice(0, 3)
    .map((p) => ({ name: p.name, hue: hueFor(p.name) }));
}

export function UpdateCardScreen({ page, dispatch, c }: Props) {
  const s = page.send;
  const gate = gateNow(page);
  const layout = layoutNow(page.reaches.look, 'layout-main');
  // Only the Owner adds money (C-125): for anyone else, whose money it is.
  const { owner } = addMoney(page, dispatch);
  // Once it went, what it took is its line in her history; before, the most it can take.
  const taken = s.delivery === 'sent' ? takenOf(page) : undefined;
  const facts = factsOf(c, gate, taken);
  return (
    <UpdateCardView
      subject={s.subject}
      draft={s.body}
      faces={gate.tooMany ? [] : facesOf(page)}
      people={
        gate.tooMany
          ? c.t('app.card.people.none')
          : c.t('app.card.people', { agreed: c.fmt(gate.reach), total: c.fmt(gate.total) })
      }
      // The topic as she named it, under the count (SEND-10).
      topic={gate.tooMany ? undefined : topicName(page, c)}
      skipped={skippedText(gate, c)}
      fatigued={fatiguedText(gate, c)}
      time={
        s.delivery === 'sent'
          ? facts.sentAt
          : s.delivery === 'held'
            ? c.t(gate.short ? 'app.card.when.heldShort' : 'app.card.when.held')
            : whenText(c, s.when)
      }
      cost={c.money(taken ?? gate.cost)}
      facts={facts}
      email={{
        from: `${line.signature} <${s.line}>`,
        layout: layout?.name ?? '',
        style: layout?.color ?? 'bold',
        logo: layout?.logo ?? false,
        signature: oneLine(signatureNow(page.reaches.look, 'sig-maya') ?? line.signature),
        address: addressLine(page),
      }}
      checks={checks(gate, c, dispatch, topicWords(page, c))}
      delivery={s.delivery}
      tooMany={gate.tooMany}
      notEnough={gate.short}
      paused={s.paused}
      pausedBy={s.pausedBy}
      waits={waitingFlows(page, c)}
      now={s.when === 'now'}
      load={c.load}
      offline={c.offline}
      onBack={c.go('update')}
      onRetry={c.onRetry}
      onLater={() => {
        dispatch({ type: 'send-when', when: 'later' });
        dispatch({ type: 'send-approve' });
      }}
      onNow={() => {
        dispatch({ type: 'send-when', when: 'now' });
        dispatch({ type: 'send-approve' });
      }}
      onUndo={() => dispatch({ type: 'send-undo' })}
      // Only the Owner adds money (C-125); a Teammate is told who does.
      onTopUp={owner ? undefined : () => dispatch({ type: 'go', screen: 'balance-add' })}
      topUpBy={owner?.first}
      onRelease={() => dispatch({ type: 'send-release' })}
      onResults={() => dispatch({ type: 'send-results' })}
      onRecipients={() => dispatch({ type: 'send-list', kind: 'recipients' })}
      onUnagreed={() => dispatch({ type: 'send-list', kind: 'unagreed' })}
      onFatigued={() => dispatch({ type: 'send-list', kind: 'fatigued' })}
      onAsk={c.go('consent')}
      onEdit={() => dispatch({ type: 'send-edit' })}
      onPaused={s.pausedBy === 'reach' ? writeToUs : () => dispatch({ type: 'send-results' })}
    />
  );
}
