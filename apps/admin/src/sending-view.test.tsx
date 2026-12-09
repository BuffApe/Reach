import { adminCatalog } from '@buffcore/admin-shell/catalogs';
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { harborEntries, kettleEntries } from '../../../prototype/data/console-ledgers.ts';
import {
  bluebirdResumed,
  fernwoodPaused,
  sending,
  sendingOf,
  sendingResumed,
  sendPauses,
  WEEK,
} from '../../../prototype/data/console-sending.ts';
import { PAUSE_AT } from '../../../prototype/data/update.ts';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { PauseDialog, type PauseDialogProps } from './PauseDialog.tsx';
import { WorkspacePage } from './prototype/WorkspacePage.tsx';
import { SendingView } from './SendingView.tsx';
import {
  heldOf,
  LEVEL_IN,
  LEVELS,
  levelOf,
  MIN_SENT,
  rank,
  rateOf,
  type SendingRow,
  stateOf,
  totalOf,
} from './sending.ts';
import { SWEEP } from './test-time.ts';
import { WorkspaceSendingView, type WorkspaceSendingViewProps } from './WorkspaceSendingView.tsx';

const show = (ui: ReactNode, locale = 'en') =>
  render(
    <I18nProvider
      translator={createI18n({ catalogs: [adminCatalog, { en, es }], locale, pseudo: true })}
    >
      {ui}
    </I18nProvider>,
  );

const zone = 'America/New_York';
const range = { from: WEEK.from, to: WEEK.to };
const none = { consent: 0, fatigue: 0, spam: 0, cost: 0 };
const row = (over: Partial<SendingRow>): SendingRow => ({
  workspaceId: 'w1',
  workspace: 'Kettle & Crumb',
  owner: 'Priya Shah',
  sent: 10_000,
  bounced: 50,
  complained: 1,
  held: none,
  days: [],
  ...over,
});
const ruleOn = (on: 'bounced' | 'complained', n = 1, sent = 100) =>
  ({ by: 'rule', on, at: WEEK.to, n, sent }) as const;
const tab = (over: Partial<WorkspaceSendingViewProps>): WorkspaceSendingViewProps => ({
  row: sendingOf('Kettle & Crumb'),
  range,
  timeZone: zone,
  canPause: true,
  onPause: vi.fn(),
  onResume: vi.fn(),
  ...over,
});
const ask = (over: Partial<PauseDialogProps>): PauseDialogProps => ({
  mode: 'pause',
  workspace: 'Fernwood Yoga',
  owner: 'Daniel Mensah',
  supportEmail: 'support@buffape.com',
  timeZone: zone,
  reason: '',
  onReason: vi.fn(),
  onOk: vi.fn(),
  onMissing: vi.fn(),
  onCancel: vi.fn(),
  ...over,
});

it('draws the levels C-016’s rule pauses at: near at half of one, over at one', () => {
  expect(LEVEL_IN.bounced).toEqual(PAUSE_AT.bounced);
  expect(LEVEL_IN.complained).toEqual(PAUSE_AT.complaints);
  expect(rateOf(3, 0)).toBe(0);
  expect(stateOf(row({ bounced: 249 }))).toBe('ok');
  expect(stateOf(row({ bounced: 250 }))).toBe('near');
  expect(stateOf(row({ complained: 5 }))).toBe('near');
  expect(stateOf(row({ bounced: 500 }))).toBe('over');
  expect(levelOf(row({ bounced: 500 }))).toBe('bounced');
  expect(levelOf(row({ bounced: 0, complained: 5 }))).toBe('complained');
  // A small list's bounces aren't a signal: no rate, never near.
  expect(stateOf(row({ sent: MIN_SENT - 1, bounced: 40 }))).toBe('few');
  expect(stateOf(row({ pause: ruleOn('bounced') }))).toBe('paused-rule');
  const byStaff = { by: 'staff', who: 'Rosa Medina', at: WEEK.to, reason: 'x' } as const;
  expect(stateOf(row({ pause: byStaff }))).toBe('paused-staff');
});

it('puts the worst first: paused by Reach, by the rule, over a level, nearest one, then sent', () => {
  const names = rank(sending).map((r) => r.workspace);
  expect(names.slice(0, 4)).toEqual([
    'Granite Studio',
    'Bluebird Supply',
    'Fernwood Yoga',
    'Kettle & Crumb',
  ]);
  const near = rank([row({ workspace: 'a', bounced: 300 }), row({ workspace: 'b', bounced: 400 })]);
  expect(near.map((r) => r.workspace)).toEqual(['b', 'a']);
  const over = rank([
    row({ workspace: 'near', bounced: 300 }),
    row({ workspace: 'less', bounced: 600 }),
    row({ workspace: 'most', bounced: 900 }),
  ]);
  expect(over.map((r) => r.workspace)).toEqual(['most', 'less', 'near']);
  // Resumed and still over the bounce level: after the pauses, before Fernwood.
  expect(
    rank(sendingResumed)
      .map((r) => r.workspace)
      .slice(0, 3),
  ).toEqual(['Granite Studio', 'Bluebird Supply', 'Fernwood Yoga']);
  expect(stateOf(bluebirdResumed)).toBe('over');
  const t = totalOf([row({ held: { ...none, cost: 3 } }), row({ held: { ...none, spam: 2 } })]);
  expect(t).toEqual({ sent: 20_000, held: 5, bounced: 100, complained: 2 });
});

it('agrees with the ledgers, pauses only where the numbers say so, and keeps each pause', () => {
  const emails = (entries: typeof kettleEntries) =>
    entries
      .filter((e) => e.sends && e.at >= WEEK.from && e.at < WEEK.to)
      .reduce((n, e) => n + (e.sends?.sent ?? 0), 0);
  expect(sendingOf('Kettle & Crumb').sent).toBe(emails(kettleEntries));
  expect(sendingOf('Harbor Bikes').sent).toBe(emails(harborEntries));
  expect(sendingOf('Harbor Bikes').held.cost).toBeGreaterThan(0);
  const bluebird = sendingOf('Bluebird Supply');
  expect(bluebird.bounced / bluebird.sent).toBeGreaterThan(LEVELS.bounced);
  // The rule paused it on that send's own numbers.
  expect(bluebird.pause).toMatchObject({ by: 'rule', n: bluebird.bounced, sent: bluebird.sent });
  expect(stateOf(sendingOf('Fernwood Yoga'))).toBe('near');
  expect(sendingOf('Fernwood Yoga').due?.people).toBeLessThan(27_400);
  expect(bluebirdResumed.due).toBeUndefined();
  for (const r of sending) {
    expect(r.id).toBe(`sending-${r.workspaceId}`);
    expect(r.owner.length).toBeGreaterThan(0);
    expect(r.days.reduce((n, d) => n + d.sent, 0)).toBe(r.sent);
    expect(r.days.reduce((n, d) => n + d.held, 0)).toBe(heldOf(r));
  }
  // Every pause, Rosa's on Fernwood too, with its own id.
  expect(sendPauses.map((p) => p.heldBy)).toEqual(['rule', 'reach', 'reach']);
  // C-016's `reason` is the rule's numbers; staff's words are C-130's own column.
  expect(sendPauses[0]).toMatchObject({ reason: { sent: 8_400, bounced: 605 } });
  expect(sendPauses[1]).not.toHaveProperty('reason');
  expect(new Set(sendPauses.map((p) => p.id)).size).toBe(sendPauses.length);
  expect(sendPauses.at(-1)?.workspaceId).toBe(fernwoodPaused.workspaceId);
});

it('lists every workspace worst first, with counts and rates only, and opens its tab', () => {
  const onOpen = vi.fn();
  const { container } = show(
    <SendingView rows={sending} range={range} timeZone={zone} onOpen={onOpen} />,
  );
  expect(screen.getByText('The last 7 days, Nov 12 to Nov 18')).toBeTruthy();
  expect(screen.getByText('Paused by Reach')).toBeTruthy();
  expect(screen.getByText('Paused on bounces')).toBeTruthy();
  expect(screen.getAllByText('Near the spam level').length).toBe(1);
  // A rate and its count on one line.
  expect(screen.getByText('7.2%')).toBeTruthy();
  expect(screen.getByText('· 605')).toBeTruthy();
  expect(screen.getAllByText('Amazon SES reviews at 5%').length).toBe(1);
  expect(screen.getByText('Amazon SES reviews at 0.1%')).toBeTruthy();
  expect(screen.getByText(/^Under 100 sent in 7 days, only counts show/)).toBeTruthy();
  // Never an address.
  expect(container.textContent).not.toContain('@');
  fireEvent.click(screen.getByText('Bluebird Supply'));
  expect(onOpen).toHaveBeenCalledWith(sendingOf('Bluebird Supply').workspaceId);
  cleanup();
  show(<SendingView rows={sendingResumed} range={range} timeZone={zone} onOpen={onOpen} />);
  expect(screen.getByText('Over the bounce level')).toBeTruthy();
});

it('says plainly when nobody sent, and shows no totals or note', () => {
  const { container } = show(
    <SendingView rows={[]} range={range} timeZone={zone} onOpen={vi.fn()} />,
  );
  // Its glyph, a title and one line; no zone named over an empty page (CONSOLE-07, CONSOLE-14).
  expect(screen.getByText('No workspace sent in the last 7 days')).toBeTruthy();
  expect(
    screen.getByText('When a workspace sends, its week shows here, worst first.'),
  ).toBeTruthy();
  expect(container.textContent).not.toContain('Days and times');
  expect(screen.queryByText(/^The last 7 days/)).toBeNull();
  expect(screen.queryByText(/^Under 100 sent/)).toBeNull();
  expect(screen.queryByText('Paused on spam marks')).toBeNull();
  show(
    <SendingView
      rows={[row({ pause: ruleOn('complained') })]}
      range={range}
      timeZone={zone}
      onOpen={vi.fn()}
    />,
  );
  expect(screen.getByText('Paused on spam marks')).toBeTruthy();
});

it('shows a workspace by day, newest first, what the gate held and why, and offers Pause', () => {
  const onPause = vi.fn();
  show(<WorkspaceSendingView {...tab({ row: sendingOf('Harbor Bikes'), onPause })} />);
  // On, but held whole until money is added: said where "on" stands (CONSOLE-06).
  expect(
    screen.getByText('Its sending is on, but nothing goes until money is added: 24,000 held.'),
  ).toBeTruthy();
  expect(screen.getByText('Held by the gate: 24,000 until money is added.')).toBeTruthy();
  // Only the days something happened, and the quiet ones in one caption (CONSOLE-19).
  const days = screen.getAllByText(/^[A-Z][a-z]{2}, Nov \d+$/).map((d) => d.textContent);
  expect(days).toEqual(['Wed, Nov 18', 'Sun, Nov 15', 'Fri, Nov 13']);
  expect(screen.getByText('No sends on the other 4 days.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Pause sending' }));
  expect(onPause).toHaveBeenCalled();
});

it('says which level a workspace is near or over, and by how much', () => {
  const { unmount } = show(<WorkspaceSendingView {...tab({ row: sendingOf('Fernwood Yoga') })} />);
  expect(screen.getByText('Near the spam level: 0.07% of 0.1%. Its sending is on.')).toBeTruthy();
  unmount();
  show(<WorkspaceSendingView {...tab({ row: bluebirdResumed })} />);
  expect(screen.getByText('Over the bounce level: 7.2% of 5%, and still sending.')).toBeTruthy();
});

it('holds a pause as one line: who, when, why and what waits, and offers Resume to Owners', () => {
  const onResume = vi.fn();
  const { container, unmount } = show(
    <WorkspaceSendingView {...tab({ row: sendingOf('Granite Studio'), onResume })} />,
  );
  expect(screen.getByText('Paused by Rosa Medina, Nov 17, 3:30 PM')).toBeTruthy();
  expect(container.textContent).toContain('“Complaints rose on each of its last three sends.');
  expect(screen.getByText(/^Updates and flows’ marketing emails wait\./)).toBeTruthy();
  expect(screen.getByText('Waiting: 1 update to 6,800 people, due Nov 18, 9:00 AM.')).toBeTruthy();
  expect(screen.getByText('Held by the gate: 2,100 at their weekly limit.')).toBeTruthy();
  // Reach's own pause: Resume only, nothing to make it Reach's.
  expect(screen.queryByRole('button', { name: 'Pause as Reach’s' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Resume sending' }));
  expect(onResume).toHaveBeenCalled();
  unmount();
  const onPause = vi.fn();
  const rule = show(
    <WorkspaceSendingView {...tab({ row: sendingOf('Bluebird Supply'), onPause })} />,
  );
  expect(screen.getByText('Paused by the bounce rule, Nov 13, 7:52 PM')).toBeTruthy();
  expect(screen.getByText('605 of 8,400 bounced, above 5 in 100.')).toBeTruthy();
  // Over the rule's pause, an Owner can make it Reach's own.
  fireEvent.click(screen.getByRole('button', { name: 'Pause as Reach’s' }));
  expect(onPause).toHaveBeenCalled();
  rule.unmount();
  const spam = row({ sent: 4000, complained: 9, pause: ruleOn('complained', 9, 4000) });
  const after = show(
    <WorkspaceSendingView {...tab({ row: spam, done: 'resumed', onDone: vi.fn() })} />,
  );
  expect(screen.getByText(/^9 of 4,000 marked it as spam, above 1 in 1,000\./)).toBeTruthy();
  expect(screen.getByText(/^Paused by the spam rule, Nov 18/)).toBeTruthy();
  expect(screen.getByText(/^Sending resumed for Kettle & Crumb\./)).toBeTruthy();
  expect(screen.getByText('None held by the gate')).toBeTruthy();
  expect(screen.queryByText(/^Waiting:/)).toBeNull();
  after.unmount();
});

it('shows staff who aren’t Owners everything, and why there’s no Pause or Resume', () => {
  const { unmount } = show(
    <WorkspaceSendingView {...tab({ row: sendingOf('Granite Studio'), canPause: false })} />,
  );
  expect(screen.getByText('Only an Owner pauses or resumes a workspace’s sending.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Pause|Resume/ })).toBeNull();
  unmount();
  show(<WorkspaceSendingView {...tab({ row: sendingOf('Bluebird Supply'), canPause: false })} />);
  expect(screen.queryByRole('button', { name: /Pause|Resume/ })).toBeNull();
  cleanup();
  // Whether it's on, too: only the button is the Owners'.
  show(<WorkspaceSendingView {...tab({ canPause: false })} />);
  expect(screen.getByText('Its sending is on.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Pause|Resume/ })).toBeNull();
});

it('asks for a reason before pausing; says what waits, what goes and who is told; and pauses', () => {
  const onMissing = vi.fn();
  const { unmount } = show(<PauseDialog {...ask({ onMissing, tried: true })} />);
  expect(screen.getByText('Pause sending for Fernwood Yoga?')).toBeTruthy();
  expect(screen.getByText('Its updates wait, and its flows’ marketing emails.')).toBeTruthy();
  expect(
    screen.getByText(/^Texts, replies to one person, receipts and sign-in codes still go/),
  ).toBeTruthy();
  expect(screen.getByText('No update is due yet; any it schedules waits.')).toBeTruthy();
  expect(screen.getByText('Say why first.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Pause sending' }));
  expect(onMissing).toHaveBeenCalled();
  unmount();
  const onOk = vi.fn();
  const onReason = vi.fn();
  const due = { updates: 1, people: 26_900, at: '2026-11-19T15:00:00Z' };
  show(<PauseDialog {...ask({ reason: '  Checked the list.  ', due, onOk, onReason })} />);
  expect(screen.queryByText('Say why first.')).toBeNull();
  // In the tab's order: what waits, to whom, then when (CONSOLE-17).
  expect(screen.getByText('Waits: 1 update to 26,900 people, due Nov 19, 10:00 AM.')).toBeTruthy();
  // Who is told, and where the team will write: Reach's support address, a setting.
  expect(screen.getByText(/^Daniel Mensah gets a push, and Home says/)).toBeTruthy();
  expect(screen.getByText(/Write to us opens a mail to support@buffape\.com\.$/)).toBeTruthy();
  expect(screen.queryByText(/^Its team can resume the bounce rule’s pause/)).toBeNull();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'x' } });
  expect(onReason).toHaveBeenCalledWith('x');
  fireEvent.click(screen.getByRole('button', { name: 'Pause sending' }));
  expect(onOk).toHaveBeenCalledWith('Checked the list.');
  cleanup();
  // Over the rule's pause it only becomes Reach's (CONSOLE-05): the title and OK say so, and nothing else changes.
  const onAsReach = vi.fn();
  show(
    <PauseDialog
      {...ask({ rulePaused: 'bounced', reason: 'x', due: { ...due, updates: 2 }, onOk: onAsReach })}
    />,
  );
  expect(screen.getByText('Make Fernwood Yoga’s pause Reach’s?')).toBeTruthy();
  expect(screen.queryByText('Pause sending for Fernwood Yoga?')).toBeNull();
  expect(screen.getByText(/^Its team can resume the bounce rule’s pause/)).toBeTruthy();
  expect(screen.getByText(/^Daniel Mensah gets a push/)).toBeTruthy();
  expect(screen.queryByText(/updates wait/)).toBeNull();
  expect(screen.queryByText('Its updates wait, and its flows’ marketing emails.')).toBeNull();
  expect(screen.queryByText(/^Texts, replies to one person/)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Pause sending' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Pause as Reach’s' }));
  expect(onAsReach).toHaveBeenCalledWith('x');
  cleanup();
  show(<PauseDialog {...ask({ rulePaused: 'complained' })} />);
  expect(screen.getByText(/^Its team can resume the spam rule’s pause/)).toBeTruthy();
  cleanup();
  // Resuming over the rule's pause is the resume as it always is.
  show(<PauseDialog {...ask({ mode: 'resume', rulePaused: 'bounced', reason: 'x' })} />);
  expect(screen.getByText(/^Resume sending for/)).toBeTruthy();
  expect(screen.queryByText(/^Its team can resume/)).toBeNull();
});

it('resumes: what waited goes in order, the stopped addresses stay stopped; and says when it failed', () => {
  show(
    <WorkspacePage
      name="Bluebird Supply"
      tab="sending"
      sending={tab({
        row: sendingOf('Bluebird Supply'),
        dialog: ask({ mode: 'resume', workspace: 'Bluebird Supply', reason: 'x', failed: true }),
      })}
    />,
  );
  expect(screen.getByRole('tab', { name: 'Sending' })).toBeTruthy();
  expect(screen.getByText('Reach couldn’t save it, so nothing changed. Try again.')).toBeTruthy();
  cleanup();
  const bluebird = sendingOf('Bluebird Supply');
  show(
    <WorkspaceSendingView
      {...tab({
        row: bluebird,
        dialog: ask({
          mode: 'resume',
          workspace: 'Bluebird Supply',
          owner: bluebird.owner,
          reason: 'Clean list.',
          ...(bluebird.due ? { due: bluebird.due } : {}),
        }),
      })}
    />,
  );
  expect(screen.getByText('Resume sending for Bluebird Supply?')).toBeTruthy();
  expect(
    screen.getByText(
      '1 update to 8,100 people, due Nov 14, 10:00 AM, goes now; then its flows’ marketing emails.',
    ),
  ).toBeTruthy();
  expect(
    screen.getByText('Addresses that bounced or marked it as spam stay stopped.'),
  ).toBeTruthy();
  expect(screen.getByText('Elif Eze’s Home stops saying sending is paused.')).toBeTruthy();
  cleanup();
  show(
    <PauseDialog
      {...ask({ mode: 'resume', reason: 'x', due: { updates: 3, people: 900, at: WEEK.to } })}
    />,
  );
  expect(
    screen.getByText(/^3 updates to 900 people go now, in order, the first due Nov 18/),
  ).toBeTruthy();
  cleanup();
  show(<PauseDialog {...ask({ mode: 'resume', reason: 'x' })} />);
  expect(screen.getByText('Nothing waited; its flows’ marketing emails go again.')).toBeTruthy();
});

it('says a quiet week in one caption, and draws no days or zone for a tab with none (CONSOLE-19)', () => {
  const quiet = { day: '2026-11-17', sent: 0, held: 0, bounced: 0, complained: 0 };
  const { container, unmount } = show(
    <WorkspaceSendingView
      {...tab({ row: row({ days: [quiet, { ...quiet, day: '2026-11-18' }] }) })}
    />,
  );
  expect(screen.getByText('No sends in these 7 days.')).toBeTruthy();
  expect(screen.queryByText(/^No sends on the other/)).toBeNull();
  expect(container.textContent).not.toContain('Days and times');
  unmount();
  const { container: bare } = show(<WorkspaceSendingView {...tab({ row: row({ days: [] }) })} />);
  expect(bare.textContent).not.toContain('No sends');
  expect(bare.textContent).not.toContain('Days and times');
});

it('says a pause’s done line with the owner by name (CONSOLE-17)', () => {
  show(<WorkspaceSendingView {...tab({ row: row({ days: [] }), done: 'paused' })} />);
  expect(
    screen.getByText(
      'Sending paused for Kettle & Crumb. Priya Shah got a push, and their Home says so.',
    ),
  ).toBeTruthy();
});

it(
  'says it in Spanish, and has a catalog word for every word in en-XA',
  () => {
    const { unmount } = show(
      <WorkspaceSendingView {...tab({ row: sendingOf('Bluebird Supply') })} />,
      'es',
    );
    expect(screen.getByText(/^Pausado por la regla de rebotes, 13 nov/)).toBeTruthy();
    unmount();
    const granite = { ...sendingOf('Granite Studio'), workspace: 'G1', owner: 'D1' };
    if (granite.pause?.by === 'staff') granite.pause = { ...granite.pause, who: 'R1' };
    // No workspace names, people, reasons or days: those are the data's and Intl's, not the catalog's.
    const due = { updates: 2, people: 900, at: WEEK.to };
    const dialog = { workspace: 'G1', owner: 'D1', supportEmail: 's@b.c', due };
    for (const ui of [
      <SendingView
        key="page"
        rows={[
          granite,
          row({ workspace: 'K1', owner: 'D1', sent: 50 }),
          row({ workspace: 'O1', owner: 'D1', bounced: 600 }),
          row({ workspace: 'N1', owner: 'D1', complained: 6 }),
          row({ workspace: 'S1', owner: 'D1', complained: 12 }),
          row({ workspace: 'B1', owner: 'D1', bounced: 300 }),
          row({ workspace: 'P1', owner: 'D1', pause: ruleOn('complained') }),
        ]}
        range={range}
        timeZone={zone}
        onOpen={vi.fn()}
      />,
      <WorkspaceSendingView
        key="tab"
        {...tab({
          row: granite,
          done: 'paused',
          dialog: ask({ ...dialog, tried: true, failed: true }),
        })}
      />,
      <WorkspaceSendingView
        key="rule"
        {...tab({
          row: { ...sendingOf('Bluebird Supply'), workspace: 'B1', owner: 'D1' },
          dialog: ask({ ...dialog, rulePaused: 'bounced' }),
        })}
      />,
      <WorkspaceSendingView
        key="resume"
        {...tab({
          row: row({ workspace: 'O1', owner: 'D1', bounced: 600, complained: 0 }),
          dialog: ask({ ...dialog, mode: 'resume' }),
        })}
      />,
      <WorkspaceSendingView
        key="spam"
        {...tab({
          row: row({
            workspace: 'S1',
            owner: 'D1',
            complained: 12,
            bounced: 0,
            pause: ruleOn('complained'),
          }),
        })}
      />,
      <WorkspaceSendingView
        key="near"
        {...tab({ row: row({ workspace: 'N1', owner: 'D1', complained: 6 }) })}
      />,
      <WorkspaceSendingView
        key="nearB"
        {...tab({ row: row({ workspace: 'B1', owner: 'D1', bounced: 300 }) })}
      />,
      <WorkspaceSendingView
        key="overS"
        {...tab({ row: row({ workspace: 'S1', owner: 'D1', complained: 12, bounced: 0 }) })}
      />,
    ]) {
      const { container, unmount: done } = show(ui, 'en-XA');
      for (const data of container.querySelectorAll('[translate="no"]')) data.remove();
      const words = (container.textContent ?? '').replace(
        /([A-Z][a-z]{2}, )?\b[A-Z][a-z]{2} \d+/g,
        ' ',
      );
      expect(words.match(/\b[A-Za-z]{3,}\b/g)).toBeNull();
      done();
    }
  },
  SWEEP,
);
