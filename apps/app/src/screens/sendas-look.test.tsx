import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { LinesView, type LinesViewProps } from './LinesView.tsx';
import { LineView, type LineViewProps } from './LineView.tsx';
import { OwnAddressOffer } from './OwnAddressOffer.tsx';
import type { SendAsProps } from './send-as.ts';
import { type Size, SizeProvider } from './size.tsx';
import { TeamInviteView } from './TeamInviteView.tsx';
import { TeamPersonView } from './TeamPersonView.tsx';
import { TeamSentView } from './TeamSentView.tsx';

function show(ui: ReactNode, size: Size = 'phone', locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};
const tap = (words: string | RegExp) => fireEvent.click(screen.getByText(words));

const maya = { name: 'Maya Torres', first: 'Maya', hue: 32 };
const sam = { name: 'Sam Okafor', first: 'Sam', hue: 205 };
const team = { kind: 'team', faces: [maya, sam] } as const;

const lines: LinesViewProps = {
  rows: [
    {
      id: 'hello',
      address: 'hello@lumennotes.example',
      purpose: 'Sales',
      status: 'ready',
      owner: team,
    },
    {
      id: 'maya',
      address: 'maya@lumennotes.example',
      purpose: 'Your own line',
      status: 'ready',
      owner: { kind: 'you', face: maya },
    },
    {
      id: 'sam',
      address: 'sam@lumennotes.example',
      purpose: 'Sam’s own line',
      status: 'waiting',
      owner: { kind: 'mate', face: sam, first: 'Sam' },
    },
  ],
  note: 'ready',
  canAdd: true,
  onBack: noop,
  onOpen: noop,
  onAdd: noop,
};

describe('Lines with owners (C-113)', () => {
  it('lists the team’s shared addresses, then each person’s own, each with whose it is', () => {
    const onOpen = vi.fn();
    show(<LinesView {...lines} onOpen={onOpen} />);
    expect(screen.getByText('Shared with the team')).toBeTruthy();
    expect(screen.getByText('Each person’s own')).toBeTruthy();
    expect(screen.getByText('The team’s')).toBeTruthy();
    expect(screen.getByText('Yours')).toBeTruthy();
    expect(screen.getByText('Sam’s')).toBeTruthy();
    expect(screen.getByLabelText('Sam Okafor')).toBeTruthy();
    expect(screen.getByText('Waiting')).toBeTruthy();
    tap('sam@lumennotes.example');
    expect(onOpen).toHaveBeenCalledWith('sam');
  });

  it('says on her row who may send as her, and until when', () => {
    const rows = lines.rows.map((r) =>
      r.id === 'maya' ? { ...r, sendAs: { name: 'Sam', until: 'Thu, Nov 19, 6:00 PM' } } : r,
    );
    const first = show(<LinesView {...lines} rows={rows} />, 'desktop');
    expect(screen.getByText('Sam can send as you until Thu, Nov 19, 6:00 PM')).toBeTruthy();
    first.unmount();
    const open = rows.map((r) =>
      r.id === 'maya' ? { ...r, sendAs: { name: 'Sam', until: null } } : r,
    );
    show(<LinesView {...lines} rows={open} />);
    expect(screen.getByText('Sam can send as you until you turn it off')).toBeTruthy();
  });

  it('keeps one card with no head when nobody has an address of their own', () => {
    show(
      <LinesView
        {...lines}
        rows={[{ ...lines.rows[0], owner: undefined } as LinesViewProps['rows'][number]]}
      />,
    );
    expect(screen.queryByText('Shared with the team')).toBeNull();
    expect(screen.getByText('hello@lumennotes.example')).toBeTruthy();
  });
});

const sendAs: SendAsProps = {
  viewer: 'owner',
  owner: maya,
  mate: sam,
  state: 'none',
  address: 'maya@lumennotes.example',
  untilOptions: [
    { id: 'tomorrow', label: 'Until 6:00 PM tomorrow' },
    { id: 'off', label: 'Until you turn it off' },
  ],
  selectedUntil: 'tomorrow',
  record: [],
  onUntil: noop,
  onGrant: noop,
  onTakeBack: noop,
  onAsk: noop,
  onInvite: noop,
};

const line: LineViewProps = {
  address: 'maya@lumennotes.example',
  status: 'ready',
  owner: { kind: 'you', face: maya },
  purpose: 'own',
  purposes: [{ id: 'own', label: 'Your own line' }],
  hours: 'Any time',
  can: 'Sends and receives email.',
  messages: [],
  sendAs,
  onBack: noop,
  onPurpose: noop,
};
const at = (p: Partial<SendAsProps>, more: Partial<LineViewProps> = {}) => (
  <LineView {...line} {...more} sendAs={{ ...sendAs, ...p }} />
);

describe('Who may send as you (C-113)', () => {
  it('nobody: only she sends, she picks until when, and lets Sam', () => {
    const onGrant = vi.fn();
    const onUntil = vi.fn();
    show(at({ onGrant, onUntil }));
    expect(screen.getByText('Who may send as you')).toBeTruthy();
    expect(screen.getByText('Only you send from this address.')).toBeTruthy();
    // His face and name lead the card; the address's head says whose it is and that it works.
    expect(screen.getByText('Sam Okafor')).toBeTruthy();
    expect(screen.getByText('Yours')).toBeTruthy();
    expect(screen.getByText('Ready')).toBeTruthy();
    // The ends are rows with an ink radio, the chosen one checked.
    const chosen = screen.getByRole('radio', { name: 'Until 6:00 PM tomorrow' });
    expect(chosen.getAttribute('aria-checked')).toBe('true');
    tap('Until you turn it off');
    expect(onUntil).toHaveBeenCalledWith('off');
    tap('Let Sam send as you');
    expect(onGrant).toHaveBeenCalledOnce();
  });

  it('says what people see, and that letting Sam is free, in one caption line', () => {
    show(at({}));
    expect(
      screen.getByText('People see a normal email from you. Letting Sam is free.'),
    ).toBeTruthy();
    expect(screen.queryByText('What people see')).toBeNull();
  });

  it('on a tablet or a computer, the action sits in the card, not in a bar of its own', () => {
    const onTakeBack = vi.fn();
    show(at({ state: 'allowed', until: 'Thu, Nov 19, 6:00 PM', onTakeBack }), 'desktop');
    expect(screen.getAllByText('Take back')).toHaveLength(1);
    tap('Take back');
    expect(onTakeBack).toHaveBeenCalledOnce();
  });

  it('allowed until a time: says so, with the record and Take back', () => {
    const onTakeBack = vi.fn();
    show(
      at(
        {
          state: 'allowed',
          until: 'Thu, Nov 19, 6:00 PM',
          onTakeBack,
          record: [
            { id: 'u', kind: 'used', when: 'Nov 18, 4:20 AM', to: 'Marcus Bell' },
            { id: 'g', kind: 'granted', when: 'Nov 18, 4:20 AM', until: 'Thu, Nov 19, 6:00 PM' },
          ],
        },
        {
          messages: [
            {
              id: 'm',
              direction: 'out',
              who: 'Marcus Bell',
              subject: 'Re: A yearly plan',
              time: 'Nov 18',
              by: 'Sam',
            },
          ],
        },
      ),
    );
    expect(screen.getByText('Sam can send as you until Thu, Nov 19, 6:00 PM.')).toBeTruthy();
    expect(screen.getByText('Sam emailed Marcus Bell as you.')).toBeTruthy();
    expect(screen.getByText('You let Sam send as you until Thu, Nov 19, 6:00 PM.')).toBeTruthy();
    expect(screen.getByText('Sent by Sam as you')).toBeTruthy();
    tap('Take back');
    expect(onTakeBack).toHaveBeenCalledOnce();
  });

  it('allowed until she turns it off, and a yes with no end in the record', () => {
    show(
      at({
        state: 'allowed',
        until: null,
        record: [{ id: 'g', kind: 'granted', when: 'Nov 18', until: null }],
      }),
    );
    expect(screen.getByText('Sam can send as you until you turn it off.')).toBeTruthy();
    expect(screen.getByText('You let Sam send as you until you turn it off.')).toBeTruthy();
  });

  it('taken back: no end stays chosen, and the next yes waits for one', () => {
    show(at({ state: 'ended', how: 'taken', endedAt: 'Wed, Nov 18', selectedUntil: '' }));
    for (const r of screen.getAllByRole('radio'))
      expect(r.getAttribute('aria-checked')).toBe('false');
    const grant = screen.getByText('Let Sam send as you').closest('[role="button"]');
    expect(grant?.getAttribute('aria-disabled')).toBe('true');
  });

  it('ended by itself, taken back, or when Sam left, each in words', () => {
    const first = show(at({ state: 'ended', how: 'time', endedAt: 'Tue, Nov 17, 6:00 PM' }));
    expect(
      screen.getByText('Sam could send as you until Tue, Nov 17, 6:00 PM. It ended by itself.'),
    ).toBeTruthy();
    first.unmount();
    const second = show(at({ state: 'ended', how: 'taken', endedAt: 'Wed, Nov 18, 4:20 AM' }));
    expect(
      screen.getByText('You took it back, Wed, Nov 18, 4:20 AM. Sam can’t send as you now.'),
    ).toBeTruthy();
    second.unmount();
    show(
      at({
        state: 'ended',
        how: 'removed',
        endedAt: 'Wed, Nov 18',
        record: [{ id: 'e', kind: 'removed', when: 'Nov 18' }],
      }),
    );
    expect(screen.getByText('It ended when Sam left the team, Wed, Nov 18.')).toBeTruthy();
    expect(screen.getByText('It ended: Sam left the team.')).toBeTruthy();
  });

  it('a teammate trying after it ended: she sees nothing went', () => {
    show(
      at({
        state: 'ended',
        endedAt: 'Tue, Nov 17, 6:00 PM',
        triedAt: 'Wed, Nov 18, 4:20 AM',
        record: [{ id: 't', kind: 'tried', when: 'Nov 18' }],
      }),
    );
    expect(
      screen.getByText(
        'Sam tried to send as you, Wed, Nov 18, 4:20 AM, after it ended. Nothing went.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Sam tried to send as you. Nothing went.')).toBeTruthy();
    expect(screen.getByText('Let Sam send as you')).toBeTruthy();
  });

  it('on Sam’s phone: why nothing went, and asking her again', () => {
    const onAsk = vi.fn();
    const mine = { owner: { kind: 'mate', face: maya, first: 'Maya' } } as const;
    const first = show(
      at(
        {
          viewer: 'teammate',
          state: 'ended',
          endedAt: 'Tue, Nov 17, 6:00 PM',
          triedAt: 'Wed, Nov 18',
          onAsk,
        },
        mine,
      ),
    );
    expect(screen.getByText('Sending as Maya')).toBeTruthy();
    expect(screen.getByText(/You tried to send as Maya, Wed, Nov 18. Nothing went./)).toBeTruthy();
    expect(screen.getByText('Maya’s')).toBeTruthy();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByText(/is free/)).toBeNull();
    expect(screen.getByText('People see a normal email from Maya.')).toBeTruthy();
    tap('Ask Maya');
    expect(onAsk).toHaveBeenCalledOnce();
    first.unmount();
    const onPurpose = vi.fn();
    const said = show(
      at(
        { viewer: 'teammate' },
        { ...mine, purposes: [{ id: 'own', label: 'Maya’s own line' }], onPurpose },
      ),
    );
    tap('Maya’s own line');
    expect(onPurpose).not.toHaveBeenCalled();
    said.unmount();
    show(at({ viewer: 'teammate', state: 'ended', asked: true }, mine));
    expect(screen.getByText('Asked. Maya will see it in Reach.')).toBeTruthy();
    expect(screen.getByText('Asked')).toBeTruthy();
  });

  it('on Sam’s phone while allowed, there is nothing to press', () => {
    show(at({ viewer: 'teammate', state: 'allowed', until: 'Thu, Nov 19, 6:00 PM' }));
    expect(screen.getByText('You can send as Maya until Thu, Nov 19, 6:00 PM.')).toBeTruthy();
    expect(screen.queryByText('Ask Maya')).toBeNull();
  });

  it('alone on the team: says what comes once someone joins, and invites', () => {
    const onInvite = vi.fn();
    show(at({ mate: null, onInvite }));
    expect(screen.getByText(/Nobody else is on your team yet/)).toBeTruthy();
    expect(screen.queryByText(/People see a normal email/)).toBeNull();
    tap('Invite someone');
    expect(onInvite).toHaveBeenCalledOnce();
  });

  it('waits with the address until her domain is ready', () => {
    show(at({}, { status: 'waiting' }));
    expect(screen.queryByText('Who may send as you')).toBeNull();
  });

  it('says it in Spanish', () => {
    show(at({}), 'phone', 'es');
    expect(screen.getByText('Quién puede enviar como tú')).toBeTruthy();
    expect(screen.getByText('Dejar que Sam envíe como tú')).toBeTruthy();
  });
});

describe('A shared address’s sender name (C-113)', () => {
  it('signs with the writer’s name by default, or its own', () => {
    const onSelect = vi.fn();
    const sign = {
      writer: 'Sam at Lumen Notes',
      own: 'Lumen Notes',
      address: 'hello@lumennotes.example',
      selected: 'person',
      onSelect,
    } as const;
    const first = show(<LineView {...line} sendAs={undefined} owner={team} sign={sign} />);
    expect(screen.getByText('Replies go out as')).toBeTruthy();
    expect(screen.getByText('From: Sam at Lumen Notes · hello@lumennotes.example')).toBeTruthy();
    expect(screen.getByText('The team’s')).toBeTruthy();
    expect(
      screen.getByRole('radio', { name: 'Sam at Lumen Notes' }).getAttribute('aria-checked'),
    ).toBe('true');
    tap('Lumen Notes');
    expect(onSelect).toHaveBeenCalledWith('address');
    first.unmount();
    show(
      <LineView
        {...line}
        sendAs={undefined}
        owner={team}
        sign={{ ...sign, selected: 'address' }}
      />,
    );
    expect(screen.getByText('From: Lumen Notes · hello@lumennotes.example')).toBeTruthy();
  });
});

describe('Their own address, offered on Team (C-113)', () => {
  const own = { address: 'sam@lumennotes.example', first: 'Sam', on: true, onChange: noop };

  it('says what it does in each state, and turns off', () => {
    const onChange = vi.fn();
    const a = show(<OwnAddressOffer {...own} pending onChange={onChange} />);
    expect(screen.getByText(/When Sam joins, it’s theirs/)).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Give Sam this address'));
    expect(onChange).toHaveBeenCalledWith(false);
    a.unmount();
    const b = show(<OwnAddressOffer {...own} />);
    expect(screen.getByText(/Only Sam can let someone send from it/)).toBeTruthy();
    b.unmount();
    const c = show(<OwnAddressOffer {...own} waiting />);
    expect(screen.getByText('It works once your domain is ready.')).toBeTruthy();
    c.unmount();
    show(<OwnAddressOffer {...own} on={false} />);
    expect(screen.getByText('Sam sends from the team’s shared addresses only.')).toBeTruthy();
  });

  it('an address on her domain nobody reads yet: says so in one line, and won’t send', () => {
    const onSend = vi.fn();
    const typed = { email: 'sam@lumennotes.example', role: 'teammate' } as const;
    show(
      <TeamInviteView
        {...typed}
        unread="sam"
        onBack={noop}
        onEmail={noop}
        onRole={noop}
        onSend={onSend}
      />,
    );
    expect(
      screen.getByText('Nobody reads sam@ yet. Send it to the address they read now.'),
    ).toBeTruthy();
    tap('Send invite');
    expect(onSend).not.toHaveBeenCalled();
  });

  it('shows on an invite, on Invite sent and on one person', () => {
    const base = { email: 'sam.okafor@example.com', role: 'teammate', onBack: noop } as const;
    const a = show(
      <TeamInviteView {...base} onEmail={noop} onRole={noop} onSend={noop} own={own} />,
    );
    expect(screen.getByText('Their own address')).toBeTruthy();
    a.unmount();
    const b = show(
      <TeamSentView
        email={base.email}
        joinsAs="teammate"
        onBack={noop}
        onDone={noop}
        ownAddress="sam@lumennotes.example"
      />,
    );
    expect(screen.getByText('sam@lumennotes.example is theirs once they join.')).toBeTruthy();
    b.unmount();
    show(
      <TeamPersonView
        name="Sam Okafor"
        {...base}
        own={own}
        onRole={noop}
        onResend={noop}
        onCancel={noop}
        onRemove={noop}
      />,
    );
    expect(screen.getByText('Their own address')).toBeTruthy();
  });
});
