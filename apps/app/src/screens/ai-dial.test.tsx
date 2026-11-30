import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { dialPropsOf } from '../../../../prototype/ai-dial-props.ts';
import { threadAiOf } from '../../../../prototype/ai-props.ts';
import { actsOf, recordPropsOf } from '../../../../prototype/ai-record-props.ts';
import {
  blockedOf,
  cautiousStart,
  choosable,
  type DIAL_KINDS,
  LOCKED,
} from '../../../../prototype/data/ai-dial.ts';
import { workspace } from '../../../../prototype/data/maya.ts';
import { dialsOf, kindOfMail, settingOf } from '../../../../prototype/dial-store.ts';
import { commonFor } from '../../../../prototype/scenes-inbox-kit.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { AiDialView, type AiDialViewProps } from './AiDialView.tsx';
import { MoreView } from './MoreView.tsx';
import { ShellAiDialView, ShellAiRecordView } from './shell-ai-views.tsx';
import { SizeProvider } from './size.tsx';
import { AiDock, AiLines } from './ThreadAi.tsx';

function show(ui: ReactNode, locale: 'en' | 'es' = 'en', size: 'phone' | 'desktop' = 'phone') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

type Kind = (typeof DIAL_KINDS)[number];
const play = (page: Page, ...actions: Action[]) => actions.reduce(reduce, page);
const c = commonFor();
const propsOf = (page: Page, dispatch: (a: Action) => void = () => {}): AiDialViewProps =>
  dialPropsOf(page, c, dispatch);
const set = (kind: Kind, setting: 'off' | 'suggest' | 'ask' | 'alone') =>
  ({ type: 'ai-dial-set', kind, setting }) as const;
const at = (page: Page, kind: Kind) => settingOf(dialsOf(page.inbox), kind);
const row = (page: Page, kind: Kind) => propsOf(page).rows.find((r) => r.id === kind);
const TOMAS = 'conversation-tomas-seats';
const thread = (page: Page, dispatch: (a: Action) => void = () => {}) => {
  const b = { ...page.inbox, open: TOMAS };
  const x = b.convs.find((y) => y.id === TOMAS);
  return x ? threadAiOf(b, x, c, dispatch) : undefined;
};

describe('the AI’s dial (C-075)', () => {
  it('starts cautious: spam and notifications filed alone, everything else suggested', () => {
    for (const d of cautiousStart) {
      const filing = d.kind === 'spam' || d.kind === 'notification';
      expect(d.setting, d.kind).toBe(filing ? 'alone' : 'suggest');
      expect(d.locked, d.kind).toBe(LOCKED.includes(d.kind));
      expect(d.workspace).toBe(workspace.id);
      expect(d.changedBy).toBeNull();
    }
  });

  it('filing goes alone; a reply stops at Ask first; a locked kind stays at a draft', () => {
    const page = seed('ai-dial');
    expect(at(play(page, set('sales-lead', 'alone')), 'sales-lead')).toBe('suggest');
    expect(at(play(page, set('sales-lead', 'ask')), 'sales-lead')).toBe('ask');
    expect(at(play(page, set('angry', 'ask')), 'angry')).toBe('suggest');
    expect(at(play(page, set('angry', 'off')), 'angry')).toBe('off');
    expect(at(play(page, set('spam', 'suggest')), 'spam')).toBe('suggest');
    expect(choosable('remember')).toEqual(['off', 'suggest', 'ask']);
    // Every dial shows four settings: Alone later on a reply, locked past Suggest.
    for (const r of propsOf(page).rows) {
      expect(
        r.options.map((o) => o.id),
        r.id,
      ).toEqual(['off', 'suggest', 'ask', 'alone']);
      for (const o of r.options)
        expect(o.blocked, `${r.id} ${o.id}`).toBe(blockedOf(r.id as Kind, o.id));
    }
    expect(row(page, 'sales-lead')?.options[3]).toMatchObject({
      blocked: 'later',
      blockedLabel: 'Later',
    });
    expect(row(page, 'legal')?.options[2]).toMatchObject({
      blocked: 'locked',
      blockedLabel: 'Locked',
    });
    expect(row(page, 'spam')?.options[3]?.blocked).toBeUndefined();
  });

  it('only the owner moves or opens a dial, and not offline', () => {
    const sam = seed('ai-dial-teammate');
    expect(at(play(sam, set('sales-lead', 'ask')), 'sales-lead')).toBe('suggest');
    expect(play(sam, { type: 'ai-dial-open', kind: 'sales-lead' }).ai.dial.open).toBeNull();
    const away = seed('ai-dial-offline');
    expect(at(play(away, set('sales-lead', 'ask')), 'sales-lead')).toBe('suggest');
    expect(play(away, { type: 'ai-dial-open', kind: 'sales-lead' }).ai.dial.open).toBeNull();
    expect(propsOf(sam).owner).toBe(false);
  });

  it('says who moved a dial and when', () => {
    const page = seed('ai-dial-ask');
    const rec = dialsOf(page.inbox).find((d) => d.kind === 'sales-lead');
    expect(rec).toMatchObject({ changedBy: 'maya', changedAt: page.inbox.now });
    expect(row(page, 'sales-lead')).toMatchObject({
      moved: 'Maya moved it to Ask first at 8:20 AM.',
      changed: true,
    });
    expect(row(page, 'support')?.moved).toBe('Nobody has moved it.');
  });

  it('each kind says what it got this week and what it cost, from the same record', () => {
    const page = seed('ai-dial');
    expect(row(page, 'sales-lead')).toMatchObject({
      week: '3 this week · $0.0126',
      names: 'Omar Haddad, Marcus Bell, and Tomas Rivera',
    });
    expect(row(page, 'legal')?.week).toBe('1 this week · $0.0002');
    expect(row(page, 'minor')?.week).toBe('None this week');
    expect(row(page, 'remember')?.week).toBe('None kept this week');
    expect(row(page, 'sales-lead')?.options[1]?.help).toBe(
      'A draft you can change, then send. About $0.0040 a draft.',
    );
    // A flag wins over the kind: a child, then the law.
    expect(kindOfMail('support', ['legal'])).toBe('legal');
    expect(kindOfMail('support', ['legal', 'minor'])).toBe('minor');
    expect(kindOfMail('support')).toBe('support');
  });

  it('says what it did this week and its cost, and who switched the AI off', () => {
    expect(propsOf(seed('ai-dial')).did).toEqual({
      line: '18 sorted · 12 drafts · 4 sent by your team',
      cost: '$0.0516',
    });
    expect(propsOf(seed('ai-dial-first-day')).did).toBeUndefined();
    const off = propsOf(seed('ai-dial-off'));
    expect(off.on).toBe(false);
    expect(off.off).toEqual({ name: 'Maya', time: '8:20 AM' });
    // Switched off, the dials keep their places.
    expect(dialsOf(seed('ai-dial-off').inbox)).toEqual(dialsOf(seed('ai-dial').inbox));
    expect(propsOf(seed('ai-dial-switch-failed')).switchFailed).toBe(true);
  });

  it('a move that didn’t save leaves the dial where it was', () => {
    const page = seed('ai-dial-failed');
    expect(at(page, 'sales-lead')).toBe('suggest');
    expect(propsOf(page).failed).toEqual({ label: 'Sales leads', setting: 'Suggest' });
    const again = vi.fn();
    propsOf(page, again).onTryAgain?.();
    expect(again).toHaveBeenCalledWith(set('sales-lead', 'ask'));
    expect(play(page, { type: 'ai-dial-gone' }).ai.dial.failed).toBeNull();
  });

  it('its actions go to the store', () => {
    const dispatch = vi.fn();
    const p = propsOf(seed('ai-dial'), dispatch);
    p.onSwitch(false);
    p.onOpen('sales-lead');
    p.onClose();
    p.onSet('sales-lead', 'ask');
    p.onSwitchAgain?.();
    p.onDismiss?.();
    expect(dispatch.mock.calls.map(([a]) => a)).toEqual([
      { type: 'ai-switch', on: false },
      { type: 'ai-dial-open', kind: 'sales-lead' },
      { type: 'ai-dial-close' },
      set('sales-lead', 'ask'),
      { type: 'ai-switch', on: false },
      { type: 'ai-dial-gone' },
      { type: 'ai-toast-gone' },
    ]);
    expect(propsOf(seed('ai-dial')).onTryAgain).toBeUndefined();
  });
});

describe('the thread obeys the dial (C-075)', () => {
  it('Ask first: a finished reply, and one tap sends it as hers', () => {
    const page = seed('ai-dial-thread-ask');
    const ai = thread(page);
    expect(ai?.draft).toMatchObject({ state: 'ready', ask: true });
    const actions: Action[] = [];
    thread(page, (a) => actions.push(a))?.onSend?.();
    expect(actions.map((a) => a.type)).toEqual(['inbox-ai-use', 'inbox-send']);
    const sent = play(page, ...actions);
    const rows = recordPropsOf(play(sent, { type: 'ai-earlier' }), c, () => {}).days.flatMap(
      (d) => d.rows,
    );
    expect(rows.find((r) => r.conv === TOMAS && r.result === 'sent')?.resultLabel).toBe(
      'Sent by Maya',
    );
  });

  it('Off: no draft, the thread says why, and the record agrees; back on Suggest it returns', () => {
    const page = seed('ai-dial-thread-off');
    const ai = thread(page);
    expect(ai?.draft).toBeUndefined();
    expect(ai?.sort?.dial).toEqual({ label: 'Sales leads', setting: 'Off', off: true, ask: false });
    const draft = actsOf(page.inbox, page.ai).find(
      (a) => a.conv === TOMAS && a.purpose === 'write',
    );
    expect(draft?.result).toBe('not-offered');
    const back = play(page, set('sales-lead', 'suggest'));
    expect(thread(back)?.draft?.state).toBe('ready');
  });

  it('a thread opens its kind’s dial', () => {
    const actions: Action[] = [];
    thread(seed('ai-dial'), (a) => actions.push(a))?.onDial?.();
    expect(actions).toEqual([
      { type: 'go', screen: 'ai' },
      { type: 'ai-dial-open', kind: 'sales-lead' },
    ]);
  });

  it('the card says Send to Tomas, and the line under the sort names the dial and opens it', () => {
    const page = seed('ai-dial-thread-ask');
    const ai = thread(page);
    if (!ai) throw new Error('no thread');
    const onSend = vi.fn();
    const onDial = vi.fn();
    show(
      <>
        <AiLines ai={{ ...ai, onDial }} />
        <AiDock ai={{ ...ai, onSend }} />
      </>,
    );
    fireEvent.click(screen.getByText('Send to Tomas'));
    expect(onSend).toHaveBeenCalled();
    // Why one tap sends, said before the button, with Why closed (HOME-13).
    expect(screen.getByText('Its dial: Ask first. One tap sends it.')).toBeTruthy();
    fireEvent.click(screen.getByText('See the dial'));
    expect(onDial).toHaveBeenCalled();
  });

  it('on Off the line says the draft it wrote is put aside, without opening Why', () => {
    const ai = thread(seed('ai-dial-thread-off'));
    if (!ai) throw new Error('no thread');
    show(<AiLines ai={ai} />);
    expect(screen.getByText('Its dial is Off, so a draft is put aside.')).toBeTruthy();
  });

  it('on Off with no draft written, the line says only that it offers none', () => {
    const ai = thread(seed('ai-dial-thread-off'));
    if (!ai?.sort) throw new Error('no thread');
    show(<AiLines ai={{ ...ai, sort: { ...ai.sort, drafted: false } }} />);
    expect(
      screen.getByText('The dial for Sales leads is Off, so it offers no draft.'),
    ).toBeTruthy();
  });
});

describe('AiDialView', () => {
  it('switches the AI, opens a kind, and moves its dial', () => {
    const onSwitch = vi.fn();
    const onOpen = vi.fn();
    const onSet = vi.fn();
    const onClose = vi.fn();
    const { unmount } = show(
      <AiDialView {...propsOf(seed('ai-dial'))} onSwitch={onSwitch} onOpen={onOpen} />,
    );
    fireEvent.click(screen.getByRole('switch'));
    expect(onSwitch).toHaveBeenCalledWith(false);
    fireEvent.click(screen.getByLabelText('Sales leads, Suggest'));
    expect(onOpen).toHaveBeenCalledWith('sales-lead');
    unmount();
    show(<AiDialView {...propsOf(seed('ai-dial-open'))} onSet={onSet} onClose={onClose} />);
    expect(screen.getByText('This week: Omar Haddad, Marcus Bell, and Tomas Rivera.')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Ask first' }));
    expect(onSet).toHaveBeenCalledWith('sales-lead', 'ask');
    fireEvent.click(screen.getByRole('radio', { name: 'Alone, Later' }));
    expect(onSet).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Done')).toBeNull();
  });

  it('shows a locked kind as staying with a person', () => {
    show(<AiDialView {...propsOf(seed('ai-dial-locked'))} />);
    expect(
      screen.getByText('Locked: it writes a draft at most, and a person sends it.'),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'Anything about money, anger, the press, the law or a child stays with a person, whatever its kind.',
      ),
    ).toBeTruthy();
    expect(screen.getByLabelText('Angry messages, Suggest, locked')).toBeTruthy();
  });

  it('reads only, for Sam, with who moved a dial', () => {
    const page = play(seed('ai-dial-moved'), { type: 'sendas-viewer', viewer: 'teammate' });
    show(<AiDialView {...propsOf(page)} />);
    // One line says whose it is: the switch's own line doesn't repeat it.
    expect(screen.getAllByText(/Only Maya/)).toHaveLength(1);
    expect(screen.getByText('Only Maya can switch it or change these.')).toBeTruthy();
    expect(screen.getByText('Maya moved it to Ask first at 8:20 AM.')).toBeTruthy();
    expect(screen.queryByLabelText('Sales leads, Ask first')).toBeNull();
  });

  it('offline, the switch waits and says so', () => {
    show(<AiDialView {...propsOf(seed('ai-dial-offline'))} offline />);
    expect(screen.getByText(/Switch it when you’re back online/)).toBeTruthy();
  });

  it('switched off, it says who and when', () => {
    show(<AiDialView {...propsOf(seed('ai-dial-off'))} />);
    expect(screen.getByText(/Maya switched it off at 8:20 AM/)).toBeTruthy();
  });

  it('a move or the switch that didn’t save says so, with Try again', () => {
    const onTryAgain = vi.fn();
    const onSwitchAgain = vi.fn();
    const { unmount } = show(
      <AiDialView {...propsOf(seed('ai-dial-failed'))} onTryAgain={onTryAgain} />,
    );
    expect(screen.getByText('That didn’t save. Sales leads stays on Suggest.')).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    expect(onTryAgain).toHaveBeenCalled();
    unmount();
    show(<AiDialView {...propsOf(seed('ai-dial-switch-failed'))} onSwitchAgain={onSwitchAgain} />);
    expect(screen.getByText('That didn’t save. The AI is still on.')).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    expect(onSwitchAgain).toHaveBeenCalled();
  });

  it('switched off, a failed switch says it is still off', () => {
    const page = play(seed('ai-dial-off'), { type: 'ai-switch-failed' });
    show(<AiDialView {...propsOf(page)} />);
    expect(screen.getByText('That didn’t save. The AI is still off.')).toBeTruthy();
  });

  it('opens its record', () => {
    const onRecord = vi.fn();
    show(<AiDialView {...propsOf(seed('ai-dial-first-day'))} onRecord={onRecord} />);
    expect(screen.getByText(/Nothing yet/)).toBeTruthy();
    fireEvent.click(screen.getByText('See all'));
    expect(onRecord).toHaveBeenCalled();
  });

  it('speaks Spanish', () => {
    const props = dialPropsOf(seed('ai-dial'), commonFor(undefined, 'es'), () => {});
    show(<AiDialView {...props} />, 'es');
    expect(screen.getByText('Posibles ventas')).toBeTruthy();
  });

  it('at 1440, a kind opens in a dialog; one with no mail this week says only that', () => {
    const page = play(seed('ai-dial-first-day'), { type: 'ai-dial-open', kind: 'spam' });
    const props = propsOf(page);
    expect(props.rows.find((r) => r.id === 'spam')?.names).toBeUndefined();
    show(<AiDialView {...props} />, 'en', 'desktop');
    expect(screen.getByText('Cold offers nobody asked for.')).toBeTruthy();
    expect(screen.getAllByText('None this week').length).toBeGreaterThan(1);
    expect(screen.queryByText(/^This week: /)).toBeNull();
  });

  it('leaves out a group with no kinds in it', () => {
    const props = propsOf(seed('ai-dial'));
    const rows = props.rows.filter((r) => r.group !== 'memory');
    show(<AiDialView {...props} rows={rows} />);
    expect(screen.getByText('Filing mail')).toBeTruthy();
    expect(screen.queryByText('Remembering')).toBeNull();
  });

  it('draws the dial and the record inside the shell, under More', () => {
    const shell = { balance: '$1.94', onSelect: () => {}, workspace: { name: 'Lumen Notes' } };
    const { unmount } = show(<ShellAiDialView {...propsOf(seed('ai-dial'))} {...shell} />);
    expect(screen.getByText('Sales leads')).toBeTruthy();
    unmount();
    const record = recordPropsOf(seed('ai-record'), c, () => {});
    show(<ShellAiRecordView {...record} {...shell} />);
    expect(screen.getAllByText('Dev Raman').length).toBeGreaterThan(0);
  });

  it('has a row in More', () => {
    const onAi = vi.fn();
    show(
      <MoreView
        balance="$1.94"
        address="ready"
        business="Lumen Notes"
        onBalance={() => {}}
        onSettings={() => {}}
        onAi={onAi}
      />,
    );
    fireEvent.click(screen.getByText('The AI'));
    expect(onAi).toHaveBeenCalled();
  });
});
