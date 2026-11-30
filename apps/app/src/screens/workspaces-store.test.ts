import { describe, expect, it } from 'vitest';
import { commonFor } from '../../../../prototype/scenes-inbox-kit.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { sendAsOf } from '../../../../prototype/sendas-props.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';

const play = (page: Page, ...actions: Action[]) => actions.reduce(reduce, page);
const open = (id: 'team' | 'own'): Action => ({ type: 'workspaces-open', id });
const names = (page: Page) => page.team.members.map((m) => m.name);
/** Everything a workspace's page holds, apart from where it stands and the switch itself. */
const held = ({ screen: _screen, workspaces: _workspaces, ...rest }: Page) => rest;

describe('Sam switches between Maya’s workspace and his own (C-126)', () => {
  it('opens his own on its Home: his own site and nobody else’s people', () => {
    const team = seed('workspace-more');
    const own = play(team, open('own'));
    expect(own.screen).toBe('home');
    expect(own.workspaces.open).toBe('own');
    expect(own.profile?.businessName).toBe('Okafor Studio');
    expect(own.people.total).toBe(0);
    expect(own.inbox.convs).toEqual([]);
    expect(names(own)).toEqual(['Sam Okafor']);
  });

  it('comes back to Maya’s as he left it, and his own waits the same way', () => {
    const team = seed('workspace-more');
    const back = play(team, open('own'), open('team'));
    expect(back.workspaces.open).toBe('team');
    // Whole: its people, team, balance, funds, sends, lines, domain and drafts, as he left them.
    expect(held(back)).toEqual(held(team));
    // A page set aside never holds another.
    expect(back.workspaces.away?.workspaces.away).toBeNull();
    const ownAgain = play(back, open('own'));
    expect(ownAgain.profile?.businessName).toBe('Okafor Studio');
  });

  it('drops Maya’s when he is no longer on her team, opens his own, and says so once', () => {
    const dropped = seed('workspace-dropped');
    expect(dropped.workspaces).toMatchObject({ open: 'own', away: null, dropped: true });
    expect(play(dropped, { type: 'workspaces-dismiss' }).workspaces.dropped).toBe(false);
  });

  it('never reopens a team that dropped him, before or after the notice goes', () => {
    const dropped = seed('workspace-dropped');
    expect(play(dropped, open('team'))).toEqual(dropped);
    const dismissed = play(dropped, { type: 'workspaces-dismiss' });
    expect(play(dismissed, open('team'))).toEqual(dismissed);
  });

  it('refuses a Teammate what only the Owner does, and lets Maya do it (C-125)', () => {
    const sams = seed('workspace-more');
    const owners: Action[] = [
      { type: 'team-invite' },
      { type: 'team-open', id: 'maya' },
      { type: 'funds-add' },
      { type: 'funds-pay' },
    ];
    for (const a of owners) expect(play(sams, a)).toEqual(sams);
    expect(play(seed('section-more'), { type: 'team-invite' }).screen).toBe('team-invite');
  });

  it('on his own address, offers to let Maya send as him, not an invite (C-113)', () => {
    const page = seed('workspace-more');
    const sam = page.team.members.find((m) => m.role === 'teammate');
    if (!sam) throw new Error('Sam is not on the team');
    const line = { id: 'line-sam', address: 'sam@lumennotes.example', owner: sam };
    const card = sendAsOf(page, commonFor(), () => {}, line);
    expect(card.viewer).toBe('owner');
    expect(card.mate?.first).toBe('Maya');
  });

  it('does not switch offline', () => {
    const offline: Page = { ...seed('workspace-switch'), net: 'offline' };
    expect(play(offline, open('own'))).toEqual(offline);
  });

  it('opening the one already open only goes to its Home', () => {
    const team = seed('workspace-switch');
    expect(play(team, open('team'))).toEqual({ ...team, screen: 'home' });
  });

  it('starts every page on Maya’s, and signing out forgets the other', () => {
    expect(seed('section-more').workspaces.open).toBe('team');
    const out = play(seed('workspace-more'), open('own'), { type: 'signed-out' });
    expect(out.workspaces).toEqual({ open: 'team', away: null, dropped: false });
  });
});
