/**
 * The new email's props from the store (C-111, C-113, C-116): its draft's people as faces and
 * addresses, the addresses she can send from, whom "To" suggests, what the checks found and what
 * it costs, the files with their sizes, and the times its sheets offer, all formatted with `Intl`.
 */
import type {
  LaterDay,
  WriteChoice,
  WriteFrom,
  WriteRecipient,
  WriteViewProps,
} from '../apps/app/src/screens/write-types.ts';
import { type AddressId, addresses, INBOX_DOMAIN, type Mate, mates } from './data/inbox.ts';
import type { Draft } from './data/inbox-drafts.ts';
import { FILE_LIMIT, herFiles } from './data/inbox-mail.ts';
import { workspace } from './data/maya.ts';
import { costCents } from './data/update.ts';
import { atHour, clockOf, dateOf, snoozeTimes, whenLabel } from './inbox-format.ts';
import { lastMessage, meOf } from './inbox-model.ts';
import { faceOf } from './inbox-rows.ts';
import type { Inbox, Signer } from './inbox-store.ts';
import { sizeOf } from './mail-props.ts';
import type { Common, Dispatch } from './screen-common.ts';
import {
  asOf,
  everyoneOn,
  fromChoices,
  isNew,
  type MayAs,
  personOf,
  ready,
  remindDates,
  remindTimes,
  stopsIn,
  suggestions,
  tooBig,
} from './write-model.ts';

/** "Tue, Nov 24" in her language and time zone: short, so each date fits on one line. */
const dayDate = (c: Common, iso: string) =>
  new Intl.DateTimeFormat(c.locale, {
    timeZone: workspace.timeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date(iso));

/** When a yes ends, said inside a sentence: "6:00 PM" today, else the day and time. */
function untilLabel(c: Common, iso: string, now: string): string {
  if (dateOf(c, iso) !== dateOf(c, now)) return whenLabel(c, iso, now);
  return new Intl.DateTimeFormat(c.locale, {
    timeZone: workspace.timeZone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));
}

/** "Remind me if no reply": in 1 day, 3 days or a week, each with when (C-116). */
export const remindChoicesOf = (c: Common, now: string): WriteChoice[] =>
  remindTimes(now).map((x) => ({
    id: x.at,
    label: c.t(`app.remind.${x.id}`),
    sub: whenLabel(c, x.at, now),
  }));

export const remindDatesOf = (c: Common, now: string): WriteChoice[] =>
  remindDates(now).map((at) => ({ id: at, label: dayDate(c, at) }));

/** The hours "Pick a time" offers on a day: on the hour, 8 AM to 5 PM in her time zone. */
const LATER_HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17] as const;

/** Send later's "Pick a time": the next seven days, each with its hours ("9:00 AM tomorrow", J10). */
export const laterDaysOf = (c: Common, now: string): LaterDay[] =>
  [1, 2, 3, 4, 5, 6, 7].map((days) => {
    const noon = atHour(now, days, 12);
    return {
      id: noon,
      label: dayDate(c, noon),
      times: LATER_HOURS.map((hour) => {
        const at = atHour(now, days, hour);
        return { id: at, label: clockOf(c, at) };
      }),
    };
  });

/** Someone on the draft: a face and a name, or the address; new to People, or asked us to stop. */
export const recipientOf = (who: string): WriteRecipient => ({
  key: who,
  label: who,
  person: personOf(who) ? faceOf(who) : undefined,
  isNew: isNew(who),
  stopped: personOf(who)?.consent.email.state === 'stopped',
});

/** One address she can send from, and whose; a teammate's says until when their yes lasts. */
function fromOf(id: AddressId, me: Mate, c: Common, now: string, mayAs: MayAs): WriteFrom {
  const owner = addresses.find((a) => a.id === id)?.owner ?? null;
  const as = asOf(id, me);
  const until = as ? mayAs(id, me)?.until : undefined;
  return {
    id,
    address: `${id}@${INBOX_DOMAIN}`,
    kind: as ? 'as' : owner ? 'own' : 'shared',
    owner: as ? mates[as].first : undefined,
    until: until ? untilLabel(c, until, now) : undefined,
  };
}

/** What the forward sends on: whose email, of which day, with how many files. */
function forwardingOf(d: Draft, b: Inbox, c: Common) {
  const x = d.forward ? b.convs.find((y) => y.id === d.forward) : undefined;
  const m = x ? lastMessage(x) : undefined;
  if (!x || !m) return undefined;
  const who = m.from === 'them' ? x.with : mates[m.from].name;
  return { name: who, day: dateOf(c, m.at), files: d.files.length };
}

/** The draft's files, with their sizes and whether each is still going up or too big. */
export const filesOf = (d: Draft, c: Common) =>
  d.files.map((f) => ({
    id: f.id,
    name: f.name,
    size: sizeOf(c, f.bytes),
    state: tooBig(f) ? ('too-big' as const) : f.uploading ? ('uploading' as const) : undefined,
  }));

/** The new email open, with its actions; none when it is closed. */
export function writeOf(
  b: Inbox,
  sign: Signer,
  c: Common,
  dispatch: Dispatch,
  mayAs: MayAs,
): WriteViewProps | undefined {
  const w = b.writing;
  const d = b.drafts.find((x) => x.id === w?.draft);
  const me = meOf(b.as);
  if (!w || !d || me === null) return undefined;
  const as = asOf(d.from, me);
  const files = filesOf(d, c);
  return {
    ...writeData(b, d, w, me, c, mayAs),
    fromWho: mates[as ?? me],
    files,
    held: files.some((f) => f.state === 'too-big')
      ? 'too-big'
      : files.some((f) => f.state === 'uploading')
        ? 'uploading'
        : undefined,
    signature: sign(d.from, as ?? me) || undefined,
    ...writeActions(dispatch),
  };
}

/** Everything the composer shows, as data. */
function writeData(
  b: Inbox,
  d: Draft,
  w: NonNullable<Inbox['writing']>,
  me: Mate,
  c: Common,
  mayAs: MayAs,
) {
  const taken = everyoneOn(d);
  return {
    forwarding: forwardingOf(d, b, c),
    from: fromOf(d.from, me, c, b.now, mayAs),
    fromChoices: fromChoices(me, mayAs).map((id) => fromOf(id, me, c, b.now, mayAs)),
    to: d.to.map(recipientOf),
    cc: d.cc.map(recipientOf),
    bcc: d.bcc.map(recipientOf),
    field: w.field,
    typed: w.typed,
    suggestions: suggestions(w.typed, taken).map(recipientOf),
    copies: w.copies,
    subject: d.subject,
    body: d.body,
    cost: c.money(costCents(Math.max(1, taken.length))),
    limit: sizeOf(c, FILE_LIMIT),
    stopped: stopsIn(d).map((name) => {
      const at = personOf(name)?.consent.email.at;
      return { name, on: at ? dateOf(c, at) : undefined };
    }),
    asking: w.asking,
    status: c.offline
      ? ('offline' as const)
      : w.failed
        ? ('failed' as const)
        : ('editing' as const),
    ready: ready(d),
    sendAt: d.sendAt ? whenLabel(c, d.sendAt, b.now) : undefined,
    remindOn: d.remindAt ? whenLabel(c, d.remindAt, b.now) : undefined,
    sheet: w.sheet,
    laterChoices: snoozeTimes(b.now).map((id) => ({ id, label: whenLabel(c, id, b.now) })),
    laterDays: laterDaysOf(c, b.now),
    remindChoices: remindChoicesOf(c, b.now),
    remindDates: remindDatesOf(c, b.now),
    attachChoices: herFiles.map((f) => ({ id: f.id, label: f.name, sub: sizeOf(c, f.bytes) })),
    load: c.load,
    offline: c.offline,
    onRetry: c.onRetry,
  };
}

/** What each control does: every one an action on the slice. */
const writeActions = (dispatch: Dispatch) => ({
  onClose: () => dispatch({ type: 'inbox-write-close' }),
  onField: (field: 'to' | 'cc' | 'bcc') => dispatch({ type: 'inbox-write-field', field }),
  onType: (text: string) => dispatch({ type: 'inbox-write-type', text }),
  onAdd: (who: string) => dispatch({ type: 'inbox-write-add', who }),
  onRemove: (field: 'to' | 'cc' | 'bcc', who: string) =>
    dispatch({ type: 'inbox-write-remove', field, who }),
  onCopies: () => dispatch({ type: 'inbox-write-copies' }),
  onFrom: (id: string) => dispatch({ type: 'inbox-write-from', from: id as AddressId }),
  onSubject: (text: string) => dispatch({ type: 'inbox-write-subject', text }),
  onBody: (text: string) => dispatch({ type: 'inbox-write-body', text }),
  onAttach: (file: string) => dispatch({ type: 'inbox-write-attach', file }),
  onUnattach: (file: string) => dispatch({ type: 'inbox-write-unattach', file }),
  onSheet: (sheet: WriteViewProps['sheet']) => dispatch({ type: 'inbox-write-sheet', sheet }),
  onLater: (at: string | null) => dispatch({ type: 'inbox-write-later', at }),
  onRemind: (at: string | null) => dispatch({ type: 'inbox-write-remind', at }),
  onSend: () => dispatch({ type: 'inbox-write-send' }),
  onSendAnyway: () => dispatch({ type: 'inbox-write-send-anyway' }),
  onAskCancel: () => dispatch({ type: 'inbox-write-ask-cancel' }),
});
