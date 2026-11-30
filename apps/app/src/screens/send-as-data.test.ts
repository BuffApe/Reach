import type { T } from '@buffcore/i18n';
import { describe, expect, it, vi } from 'vitest';
import { hasSendAsAction } from './SendAsCard.tsx';
import {
  type Grant,
  ownerOf,
  sendAsProps,
  standingOf,
  type Use,
  untilChoices,
  untilOptions,
} from './send-as-data.ts';
import type { TeamMember } from './TeamView.tsx';

// Wednesday, November 18, 2026, 9 AM in the reader's own zone.
const now = new Date(2026, 10, 18, 9, 0);
const t = ((key: string, vars?: Record<string, unknown>) =>
  vars && Object.keys(vars).length ? `${key} ${JSON.stringify(vars)}` : key) as T;

const maya: TeamMember = { id: 'maya', name: 'Maya Ortiz', email: '', role: 'owner', you: true };
const sam: TeamMember = { id: 'sam', name: 'Sam Okafor', email: '', role: 'teammate' };
const ana: TeamMember = { id: 'ana', name: 'Ana Reyes', email: '', role: 'watcher' };
const people = [maya, sam, ana];

const at = (hours: number) => new Date(now.getTime() + hours * 3_600_000).toISOString();
const grant = (extra: Partial<Grant> = {}): Grant => ({
  id: 'g1',
  lineId: 'line',
  memberId: 'sam',
  grantedBy: 'maya',
  startsAt: at(-3),
  endsAt: at(24),
  endedAt: null,
  endedHow: null,
  ...extra,
});
const use = (extra: Partial<Use> = {}): Use => ({
  id: 'u1',
  memberId: 'sam',
  peer: 'marcus@example.com',
  subject: 'Re: A yearly plan',
  at: at(-1),
  ...extra,
});

const calls = {
  onUntil: vi.fn(),
  onGrant: vi.fn(),
  onTakeBack: vi.fn(),
  onInvite: vi.fn(),
};
const card = (extra: Partial<Parameters<typeof sendAsProps>[0]> = {}) =>
  sendAsProps({
    t,
    locale: 'en',
    now,
    line: { id: 'line', address: 'maya@lumen.example', ownerId: 'maya' },
    people,
    meId: 'maya',
    grants: [],
    uses: [],
    picked: 'tomorrow',
    canInvite: true,
    ...calls,
    ...extra,
  });

describe('whose a line is (C-113)', () => {
  it('is the team’s with its first two faces, hers, or a teammate’s own', () => {
    const team = ownerOf({ personal: false, ownerId: null }, people, 'maya');
    // A Watcher never sends, so the shared address shows no face for them.
    expect(team).toEqual({
      kind: 'team',
      faces: [
        { name: 'Maya Ortiz', hue: expect.any(Number) },
        { name: 'Sam Okafor', hue: expect.any(Number) },
      ],
    });
    expect(ownerOf({ personal: true, ownerId: 'maya' }, people, 'maya').kind).toBe('you');
    expect(ownerOf({ personal: true, ownerId: 'sam' }, people, 'maya')).toMatchObject({
      kind: 'mate',
      first: 'Sam',
    });
    // Someone who has left the team is still named by nobody, not by a guess.
    expect(ownerOf({ personal: true, ownerId: 'gone' }, people, 'maya')).toMatchObject({
      kind: 'mate',
      first: '',
    });
  });
});

describe('the ends she can pick', () => {
  it('are 6 PM today, 6 PM tomorrow, 6 PM Friday and until she turns it off', () => {
    const ids = untilChoices(now).map((x) => x.id);
    expect(ids).toEqual(['tonight', 'tomorrow', 'friday', 'off']);
    const [tonight, tomorrow, friday, off] = untilChoices(now);
    expect(tonight?.at?.getHours()).toBe(18);
    expect(tomorrow?.at).toEqual(new Date(2026, 10, 19, 18));
    expect(friday?.at).toEqual(new Date(2026, 10, 20, 18));
    expect(off?.at).toBeNull();
  });

  it('leave out tonight when it is near, and Friday when it is tomorrow or today', () => {
    const late = new Date(2026, 10, 18, 17, 30);
    expect(untilChoices(late).map((x) => x.id)).not.toContain('tonight');
    const thursday = new Date(2026, 10, 19, 9);
    expect(untilChoices(thursday).map((x) => x.id)).toEqual(['tonight', 'tomorrow', 'off']);
    const friday = new Date(2026, 10, 20, 9);
    expect(untilChoices(friday).map((x) => x.id)).toEqual(['tonight', 'tomorrow', 'off']);
  });

  it('are worded with their time and day', () => {
    const options = untilOptions(t, 'en', now);
    expect(options.map((o) => o.id)).toEqual(['tonight', 'tomorrow', 'friday', 'off']);
    expect(options[2]?.label).toContain('Friday');
    expect(options[3]?.label).toBe('app.sendas.until.off {"time":"","day":""}');
  });
});

describe('the send-as card', () => {
  it('says nobody is allowed while there is no yes, and lets her pick an end and say yes', () => {
    const p = card();
    expect(p).toMatchObject({ viewer: 'owner', state: 'none', selectedUntil: 'tomorrow' });
    expect(p.mate?.first).toBe('Sam');
    expect(p.record).toEqual([]);
    p.onGrant();
    expect(calls.onGrant).toHaveBeenCalledWith('sam', new Date(2026, 10, 19, 18));
    p.onUntil('off');
    expect(calls.onUntil).toHaveBeenCalledWith('off');
    // Nothing chosen after Take back: no yes until she picks an end.
    calls.onGrant.mockClear();
    card({ picked: '' }).onGrant();
    expect(calls.onGrant).not.toHaveBeenCalled();
    // Until she turns it off goes as no end at all.
    card({ picked: 'off' }).onGrant();
    expect(calls.onGrant).toHaveBeenCalledWith('sam', null);
  });

  it('says Sam is allowed until a time, with the record, and takes it back in one tap', () => {
    const p = card({ grants: [grant()], uses: [use(), use({ id: 'u2', memberId: 'ana' })] });
    expect(p.state).toBe('allowed');
    expect(p.until).toBeTruthy();
    // The yes, then the email sent with it (Ana's is not Sam's), newest first.
    expect(p.record.map((r) => r.kind)).toEqual(['used', 'granted']);
    expect(p.record[0]).toMatchObject({ to: 'marcus@example.com' });
    expect(p.record[1]?.until).toBeTruthy();
    p.onTakeBack();
    expect(calls.onTakeBack).toHaveBeenCalledWith('g1');
  });

  it('says until she turns it off when the yes has no end', () => {
    expect(card({ grants: [grant({ endsAt: null })] }).until).toBeNull();
    expect(card({ grants: [grant({ endsAt: null })] }).state).toBe('allowed');
  });

  it('says how it ended: taken back, by its time, or when he left the team', () => {
    for (const how of ['taken', 'time', 'removed'] as const) {
      const p = card({ grants: [grant({ endedAt: at(-1), endedHow: how })] });
      expect(p).toMatchObject({ state: 'ended', how });
      expect(p.endedAt).toBeTruthy();
      expect(p.record.map((r) => r.kind)).toEqual([how, 'granted']);
    }
    // Nothing to take back once it has ended.
    calls.onTakeBack.mockClear();
    card({ grants: [grant({ endedAt: at(-1), endedHow: 'taken' })] }).onTakeBack();
    expect(calls.onTakeBack).not.toHaveBeenCalled();
  });

  it('is Sam’s card on his phone, and a Watcher is never the one she lets', () => {
    const own = { id: 'line', address: 'maya@lumen.example', ownerId: 'maya' };
    const p = card({ line: own, meId: 'sam', grants: [grant()] });
    expect(p).toMatchObject({ viewer: 'teammate', state: 'allowed' });
    expect(p.mate?.first).toBe('Sam');
    expect(p.owner.first).toBe('Maya');
    const alone = card({ people: [maya, ana] });
    expect(alone.mate).toBeNull();
    // The Owner may invite someone; a teammate may not.
    expect(alone.onInvite).toBeDefined();
    expect(card({ people: [maya], canInvite: false }).onInvite).toBeUndefined();
  });

  it('on Sam’s own address in Maya’s workspace, lets Maya send as him, and offers him no invite (C-126)', () => {
    // Maya, the Owner, is the only other: she is the one he lets, not "nobody else on the team".
    const sams = { id: 'line-sam', address: 'sam@lumen.example', ownerId: 'sam' };
    const p = card({ line: sams, meId: 'sam', people: [maya, sam], canInvite: false });
    expect(p.viewer).toBe('owner');
    expect(p.mate?.first).toBe('Maya');
    expect(p.owner.first).toBe('Sam');
    expect(p.onInvite).toBeUndefined();
    expect(hasSendAsAction(p)).toBe(true);
    // Her yes to send as him is one tap: the end he picked, for Maya.
    p.onGrant();
    expect(calls.onGrant).toHaveBeenLastCalledWith('maya', expect.any(Date));
  });

  it('shows the teammate no Ask button until asking can reach her', () => {
    const own = { id: 'line', address: 'maya@lumen.example', ownerId: 'maya' };
    expect(hasSendAsAction(card({ line: own, meId: 'sam' }))).toBe(false);
    expect(hasSendAsAction(card({ line: own, meId: 'sam' }))).toBe(false);
    expect(hasSendAsAction({ ...card({ line: own, meId: 'sam' }), onAsk: () => {} })).toBe(true);
    expect(hasSendAsAction(card())).toBe(true);
    expect(hasSendAsAction(card({ line: own, meId: 'sam', grants: [grant()] }))).toBe(false);
  });
});

describe('who may send as her, on her row in Lines', () => {
  it('is the teammate allowed now, with when it ends, and nothing once it ended', () => {
    expect(standingOf('en', [grant()], people)).toMatchObject({ name: 'Sam' });
    expect(standingOf('en', [grant({ endsAt: null })], people)?.until).toBeNull();
    expect(standingOf('en', [grant({ endedAt: at(-1), endedHow: 'taken' })], people)).toBe(
      undefined,
    );
    expect(standingOf('en', [grant({ memberId: 'gone' })], people)).toBeUndefined();
    expect(standingOf('en', [], people)).toBeUndefined();
  });
});
