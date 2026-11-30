import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { render, screen } from '@testing-library/react';
import type { ComponentType } from 'react';
import { describe, expect, it } from 'vitest';
import { AlertsScreen } from '../../../../prototype/alerts-screen.tsx';
import { buzzes, noAlerts, reduceAlerts } from '../../../../prototype/alerts-store.ts';
import { JOIN_CODE } from '../../../../prototype/data/join.ts';
import { replies } from '../../../../prototype/data/replies.ts';
import { everyone } from '../../../../prototype/data/roster.ts';
import { pastGrant, SAM_ID, samReply } from '../../../../prototype/data/send-as.ts';
import { updateSend } from '../../../../prototype/data/sends.ts';
import { sam } from '../../../../prototype/data/team.ts';
import { named, results, risky } from '../../../../prototype/data/update.ts';
import { JoinScreen } from '../../../../prototype/join-screen.tsx';
import { LineScreen, LinesScreen } from '../../../../prototype/lines-screens.tsx';
import { type Common, useCommon } from '../../../../prototype/screen-common.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { ResultsScreen } from '../../../../prototype/send-results-screens.tsx';
import { ownedLines } from '../../../../prototype/sendas-lines.ts';
import { homeWho } from '../../../../prototype/sendas-owner.ts';
import {
  activeGrant,
  lastGrant,
  noSendAs,
  reduceSendAs,
} from '../../../../prototype/sendas-store.ts';
import { unreadLocal } from '../../../../prototype/sendas-team.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';
import {
  TeamInviteScreen,
  TeamPersonScreen,
  TeamSentScreen,
} from '../../../../prototype/team-screens.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { SizeProvider } from './size.tsx';

const play = (page: Page, ...actions: Action[]) => actions.reduce(reduce, page);
const NOW = '2026-11-18T09:20:00Z';
const send = { type: 'sendas-send', line: 'maya', member: SAM_ID, ...samReply } as const;

type Screen = ComponentType<{ page: Page; dispatch: (a: Action) => void; c: Common }>;
function Host({ page, of: Of }: { page: Page; of: Screen }) {
  const dispatch = () => {};
  return <Of page={page} dispatch={dispatch} c={useCommon(page, dispatch)} />;
}
function show(page: Page, of: Screen) {
  const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">
        <Host page={page} of={of} />
      </SizeProvider>
    </I18nProvider>,
  );
}

describe('who may send as whom (C-113)', () => {
  const grant = (s = noSendAs) =>
    reduceSendAs(s, { type: 'sendas-grant', line: 'maya', member: SAM_ID, by: 'maya' }, NOW);

  it('a yes ends at the time she picked, and only one is in force', () => {
    const yes = grant();
    expect(activeGrant(yes, 'maya', NOW)?.until).toBe('2026-11-19T23:00:00Z');
    expect(grant(yes).grants).toHaveLength(1);
    const open = reduceSendAs(yes, { type: 'sendas-until', line: 'maya', until: 'off' }, NOW);
    expect(activeGrant(open, 'maya', NOW)?.until).toBeNull();
    // It ends by itself at its time.
    expect(activeGrant(yes, 'maya', '2026-11-19T23:00:00Z')).toBeUndefined();
  });

  it('what Sam sends goes under the yes; after it ends nothing goes, and the try is kept', () => {
    const used = reduceSendAs(grant(), send, NOW);
    expect(used.uses).toHaveLength(1);
    const back = reduceSendAs(used, { type: 'sendas-take-back', line: 'maya' }, NOW);
    expect(lastGrant(back, 'maya')?.how).toBe('taken');
    // The old end goes with it: no new yes until she picks an end again.
    expect(back.until).toBeNull();
    expect(grant(back).grants).toHaveLength(1);
    const picked = reduceSendAs(back, { type: 'sendas-until', line: 'maya', until: 'friday' }, NOW);
    expect(grant(picked).grants).toHaveLength(2);
    const tried = reduceSendAs(back, send, NOW);
    expect(tried.uses).toHaveLength(1);
    expect(tried.tries).toHaveLength(1);
  });

  it('removing Sam from the team ends his yes', () => {
    const yes = play(seed('send-as-allowed'), { type: 'team-remove', id: SAM_ID });
    expect(activeGrant(yes.sendAs, 'maya', yes.now)).toBeUndefined();
    expect(lastGrant(yes.sendAs, 'maya')?.how).toBe('removed');
  });

  it('signs, offers an own address, asks, and switches whose phone it is', () => {
    let s = reduceSendAs(noSendAs, { type: 'sendas-sign', line: 'hello', sign: 'address' }, NOW);
    expect(s.signs.hello).toBe('address');
    s = reduceSendAs(s, { type: 'sendas-own', email: 'a@b.co', on: false }, NOW);
    expect(s.noOwn).toEqual(['a@b.co']);
    s = reduceSendAs(s, { type: 'sendas-own', email: 'a@b.co', on: true }, NOW);
    expect(s.noOwn).toEqual([]);
    s = reduceSendAs(s, { type: 'sendas-ask' }, NOW);
    expect(s.asked).toBe(true);
    expect(grant(s).asked).toBe(false);
    expect(reduceSendAs(s, { type: 'sendas-viewer', viewer: 'teammate' }, NOW).viewer).toBe(
      'teammate',
    );
  });

  it('each named state stands as its name says', () => {
    expect(activeGrant(seed('send-as-allowed').sendAs, 'maya', NOW)).toBeDefined();
    expect(seed('send-as-allowed').sendAs.uses).toHaveLength(1);
    expect(lastGrant(seed('send-as-ended').sendAs, 'maya')).toEqual(pastGrant);
    expect(lastGrant(seed('send-as-taken').sendAs, 'maya')?.how).toBe('taken');
    const tried = seed('send-as-tried');
    expect(tried.sendAs.tries).toHaveLength(1);
    expect(tried.sendAs.viewer).toBe('teammate');
    expect(seed('send-as-none').screen).toBe('line');
    expect(seed('send-as-offer').screen).toBe('team-person');
  });
});

describe('the invitation reaches Sam (C-124)', () => {
  it('goes to an address he can already read, never one on her domain that waits for him', () => {
    const page = seed('team-sent');
    const domain = `@${page.domain.name || 'lumennotes.example'}`;
    for (const invite of page.team.invites) expect(invite.email.endsWith(domain)).toBe(false);
    // sam@ on her domain is offered as his own, beside the invitation, not as where it goes.
    expect(
      ownedLines(play(seed('team-join'), { type: 'join-provider' })).map((x) => x.line.id),
    ).toContain('sam');
  });

  it('says so when she types an address on her domain nobody reads yet, and offers nothing', () => {
    const typed = { type: 'team-email', email: 'sam@lumennotes.example' } as const;
    // Mail to her domain lands in Reach once it receives there, for all of it (C-101).
    const receiving = play(
      seed('team-invite'),
      { type: 'domain-receive-start' },
      { type: 'domain-check' },
      typed,
    );
    expect(receiving.domain.receive).toMatchObject({ status: 'on', way: 'domain' });
    show(receiving, TeamInviteScreen);
    expect(screen.getByText(/Nobody reads sam@ yet/)).toBeTruthy();
    expect(screen.queryByText('Their own address')).toBeNull();
  });

  it('while her domain sends but does not receive, an address on it is still read elsewhere', () => {
    const sending = play(seed('team-invite'), {
      type: 'team-email',
      email: 'sam@lumennotes.example',
    });
    expect(sending.domain.status).toBe('ready');
    expect(unreadLocal(sending)).toBeUndefined();
    const sub = play(
      seed('team-invite'),
      { type: 'domain-receive-way', way: 'subdomain' },
      { type: 'domain-receive-start' },
      { type: 'domain-check' },
      { type: 'team-email', email: 'sam@lumennotes.example' },
    );
    expect(sub.domain.receive.status).toBe('on');
    expect(unreadLocal(sub)).toBeUndefined();
  });
});

describe('own addresses on Lines (C-113)', () => {
  const ids = (page: Page) => ownedLines(page).map((x) => x.line.id);

  it('Sam gets sam@ once he joins; not as a Watcher, and not when she turned it off', () => {
    const page = seed('send-as-lines');
    expect(ids(page)).toEqual(['hello', 'support', 'maya', 'sam']);
    const watcher = play(page, { type: 'team-set-role', id: SAM_ID, role: 'watcher' });
    expect(ids(watcher)).not.toContain('sam');
    const off = play(page, { type: 'sendas-own', email: sam.email, on: false });
    expect(ids(off)).not.toContain('sam');
  });

  it('waits with hers while her domain is checked', () => {
    const page = seed('send-as-lines');
    const checking = { ...page, domain: { ...page.domain, status: 'records' as const } };
    const sam = ownedLines(checking).find((x) => x.line.id === 'sam');
    expect(sam?.status).toBe('waiting');
  });

  it('draws each screen from the page', () => {
    const a = show(seed('send-as-lines'), LinesScreen);
    expect(screen.getByText('sam@lumennotes.example')).toBeTruthy();
    // His own line says "Own", and whose after it: "Own · Sam’s" (PEOPLE-12).
    expect(screen.getAllByText('Own').length).toBeGreaterThan(0);
    expect(screen.getByText('Sam’s')).toBeTruthy();
    a.unmount();
    const b = show(seed('send-as-allowed'), LineScreen);
    expect(screen.getByText('Sam can send as you until Thu, Nov 19, 6:00 PM.')).toBeTruthy();
    expect(screen.getByText('Sent by Sam as you')).toBeTruthy();
    b.unmount();
    const c = show(seed('send-as-tried'), LineScreen);
    expect(screen.getByText('Sending as Maya')).toBeTruthy();
    c.unmount();
    const d = show(seed('send-as-shared'), LineScreen);
    expect(screen.getByText('From: Sam at Lumen Notes · hello@lumennotes.example')).toBeTruthy();
    d.unmount();
    const e = show(seed('send-as-offer'), TeamPersonScreen);
    expect(screen.getByText('Their own address')).toBeTruthy();
    e.unmount();
    const typing = play(seed('team-invite'), {
      type: 'team-email',
      email: sam.email,
    });
    const f = show(typing, TeamInviteScreen);
    expect(screen.getByText('Their own address')).toBeTruthy();
    f.unmount();
    show(seed('team-sent'), TeamSentScreen);
    expect(screen.getByText('sam@lumennotes.example is theirs once they join.')).toBeTruthy();
  });
});

describe('alerts (C-024)', () => {
  it('each kind, all off, quiet hours and the phone’s own setting', () => {
    let a = reduceAlerts(noAlerts, { type: 'alerts-kind', kind: 'milestone', on: false });
    expect(buzzes(a, 'milestone')).toBe(false);
    expect(buzzes(a, 'mine')).toBe(true);
    a = reduceAlerts(a, { type: 'alerts-kind', kind: 'milestone', on: true });
    expect(a.off).toEqual([]);
    a = reduceAlerts(a, { type: 'alerts-quiet-from', time: '22:00' });
    a = reduceAlerts(a, { type: 'alerts-quiet-to', time: '06:30' });
    a = reduceAlerts(a, { type: 'alerts-quiet', on: false });
    expect(a.quiet).toEqual({ on: false, from: '22:00', to: '06:30' });
    expect(buzzes(reduceAlerts(a, { type: 'alerts-all', on: false }), 'mine')).toBe(false);
    expect(buzzes(reduceAlerts(a, { type: 'alerts-phone', phone: 'blocked' }), 'mine')).toBe(false);
  });

  it('its states, and the screen', () => {
    expect(seed('alerts-off').alerts.none).toBe(true);
    expect(seed('alerts-blocked').alerts.phone).toBe('blocked');
    expect(seed('alerts-offline').net).toBe('offline');
    show(seed('alerts-on'), AlertsScreen);
    expect(screen.getByText('Anything that comes to maya@lumennotes.example.')).toBeTruthy();
  });
});

describe('Sam joins from the invitation (C-124)', () => {
  it('the code joins him once; a wrong one says so; then the shared Home is his', () => {
    const open = seed('team-join');
    expect(open.screen).toBe('join');
    const code = play(open, { type: 'join-start' }, { type: 'join-code', code: '000000' });
    expect(play(code, { type: 'join-confirm' }).join.wrong).toBe(true);
    const joined = play(code, { type: 'join-code', code: JOIN_CODE }, { type: 'join-confirm' });
    expect(joined.join.state).toBe('joined');
    expect(joined.team.members.map((m) => m.name)).toEqual(['Maya Torres', 'Sam Okafor']);
    expect(joined.team.invites).toEqual([]);
    const home = play(joined, { type: 'join-home' });
    expect(home.screen).toBe('home');
    expect(homeWho(home).name).toBe('Sam');
    expect(homeWho(play(home, { type: 'sendas-viewer', viewer: 'owner' })).name).toBe('Maya');
  });

  it('each way it can’t be used stands as its name says, and asks', () => {
    expect(seed('team-join-cancelled').team.invites).toEqual([]);
    expect(seed('team-join-used').team.members).toHaveLength(2);
    expect(seed('team-join-own').join.own).toBe(true);
    expect(play(seed('team-join-expired'), { type: 'join-ask' }).join.asked).toBe(true);
    show(seed('team-join-other'), JoinScreen);
    expect(screen.getByText('This invitation is for another address')).toBeTruthy();
  });
});

describe('an update’s replies (C-023)', () => {
  it('are the results’ count, each from someone it went to, and named the same in both lists', () => {
    expect(results.replies).toBe(replies.length);
    expect(risky.replies).toBeLessThanOrEqual(replies.length);
    for (const r of replies) {
      expect(updateSend.to, r.id).toContain(r.person);
      expect(Boolean(r.conversation), r.id).toBe(r.kind === 'conversation');
    }
    const names = replies.map((r) => everyone.find((p) => p.id === r.person)?.name);
    expect(named.replied.map((x) => x.who)).toEqual(names);
  });

  it('show on the results, as many as it counts', () => {
    const a = show(seed('update-results'), ResultsScreen);
    expect(screen.getByText('Unsubscribed at once')).toBeTruthy();
    expect(screen.getByText('Stopped at once')).toBeTruthy();
    a.unmount();
    show(seed('results-paused'), ResultsScreen);
    expect(screen.queryByText('Stopped at once')).toBeNull();
    expect(screen.getByText('Unsubscribed at once')).toBeTruthy();
  });
});
