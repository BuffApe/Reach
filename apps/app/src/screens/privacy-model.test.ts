import { describe, expect, it, vi } from 'vitest';
import { LENA } from '../../../../prototype/data/privacy.ts';
import { peopleNow } from '../../../../prototype/people-now.ts';
import { convsOf, countOf, holdsOf, personEver } from '../../../../prototype/privacy-holds.ts';
import { personProps, privacyProps } from '../../../../prototype/privacy-props.ts';
import { commonFor } from '../../../../prototype/scenes-inbox-kit.ts';
import { privacyFlows, privacyScenes } from '../../../../prototype/scenes-privacy.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';

const play = (page: Page, ...actions: Action[]) => actions.reduce(reduce, page);
const lenaNow = (page: Page) => peopleNow(page.people).some((p) => p.id === LENA);
const lena = (page: Page) => personEver(page, LENA) ?? (undefined as never);
const copyMade: Action[] = [
  { type: 'privacy-copy', about: 'workspace' },
  { type: 'privacy-made', ok: true },
];

/** Every place on the page a value sits, by its path: what a forget must leave nothing of. */
function where(o: unknown, needle: string, path = ''): string[] {
  if (typeof o === 'string') return o.includes(needle) ? [path] : [];
  if (Array.isArray(o)) return o.flatMap((x, i) => where(x, needle, `${path}[${i}]`));
  if (o && typeof o === 'object') {
    return Object.entries(o).flatMap(([k, v]) => [
      ...(k.includes(needle) ? [`${path}.${k}`] : []),
      ...where(v, needle, `${path}.${k}`),
    ]);
  }
  return [];
}

describe('Privacy (C-042): forgetting someone', () => {
  const start = seed('privacy');

  it('takes Lena out of her list at once, so updates and flows skip her; keeping puts her back', () => {
    expect(lenaNow(start)).toBe(true);
    const asked = seed('privacy-forgetting');
    expect(lenaNow(asked)).toBe(false);
    expect(asked.people.total).toBe(start.people.total - 1);
    // Her conversation stays until the forget runs, so a reply can still tell her.
    expect(convsOf(asked, 'Lena Haugen').length).toBeGreaterThan(0);
    const kept = play(asked, { type: 'privacy-keep' });
    expect(lenaNow(kept)).toBe(true);
    expect(kept.people.total).toBe(start.people.total);
    expect(kept.privacy.requests[0]?.status).toBe('cancelled');
  });

  it('counts all Reach holds about her: her tag and source, and the AI’s suggestion about her', () => {
    const h = holdsOf(seed('privacy-person'), lena(seed('privacy-person')));
    expect(h).toMatchObject({ addresses: 1, tags: 1, origin: 1, suggestions: 1, memories: 2 });
    expect(countOf(h)).toBe(11);
  });

  it('erases what was counted when it runs, and leaves nothing that names her but the code', () => {
    const asked = seed('privacy-forgetting');
    const before = holdsOf(asked, lena(asked));
    const ran = play(asked, { type: 'privacy-run' });
    const done = ran.privacy.requests.find((r) => r.type === 'deletion');
    expect(done?.status).toBe('done');
    expect(done?.removed).toEqual(before);
    expect(convsOf(ran, 'Lena Haugen')).toEqual([]);
    const after = holdsOf(ran, lena(ran));
    expect(after).toMatchObject({ conversations: 0, memories: 0, suggestions: 0, sends: 0 });
    // Only `people.gone`, the prototype's stand-in for the one-way code, still matches her.
    expect(where(ran, LENA)).toEqual(['.people.gone[0]']);
    expect(where(ran, 'Lena')).toEqual([]);
    expect(where(ran, 'lena.haugen')).toEqual([]);
    // Past sends keep their totals, with the forget's anonymous ID where hers was.
    expect(ran.sent.map((s) => s.to.length)).toEqual(asked.sent.map((s) => s.to.length));
    // A file brought back in never brings her back.
    expect(lenaNow(play(ran, { type: 'people-again' }))).toBe(false);
  });

  it('ends every copy still ready that holds her when it runs, and the copy card says so', () => {
    const asked = play(seed('privacy-forgetting'), ...copyMade);
    expect(asked.privacy.requests[0]?.status).toBe('ready');
    const ran = play(asked, { type: 'privacy-run' }, { type: 'go', screen: 'privacy' });
    const copy = ran.privacy.requests.find((r) => r.type === 'export');
    const forget = ran.privacy.requests.find((r) => r.type === 'deletion');
    expect(copy).toMatchObject({ status: 'expired', endedBy: forget?.id });
    const props = privacyProps(ran, commonFor(), vi.fn());
    expect(props.everything.copy).toEqual({
      status: 'expired',
      endedAt: forget?.holdUntil,
      forgot: true,
    });
    const proof = privacyProps(
      play(ran, { type: 'privacy-proof', id: forget?.id ?? '' }),
      commonFor(),
      vi.fn(),
    );
    expect(proof.proof?.copies).toBe(1);
    // A forget never says Done while a copy that holds her is still ready.
    expect(ran.privacy.requests.some((r) => r.status === 'ready')).toBe(false);
  });

  it('leaves a copy of someone else ready', () => {
    const omar = '01928c6e-7000-7000-8000-000000000107';
    const asked = play(
      seed('privacy-forgetting'),
      { type: 'privacy-pick', id: omar },
      { type: 'privacy-copy', about: 'contact' },
      { type: 'privacy-made', ok: true },
    );
    const ran = play(asked, { type: 'privacy-run' });
    expect(ran.privacy.requests.find((r) => r.personId === omar)?.status).toBe('ready');
  });

  it('needs a recent sign-in: an old one asks again, then forgets', () => {
    const open = seed('privacy-forget');
    const stale = { ...open, privacy: { ...open.privacy, stale: true } };
    const refused = play(stale, { type: 'privacy-confirm' });
    expect(refused.privacy.requests).toEqual([]);
    expect(lenaNow(refused)).toBe(true);
    const props = personProps(stale, commonFor(), vi.fn());
    expect(props?.forget.signIn).toBe(true);
    const signed = play(stale, { type: 'privacy-sign-in' });
    expect(signed.privacy.requests[0]).toMatchObject({ type: 'deletion', status: 'waiting' });
    expect(lenaNow(signed)).toBe(false);
  });

  it('forgets nothing when it doesn’t go through', () => {
    const open = seed('privacy-forget');
    const offline = play({ ...open, net: 'offline' }, { type: 'privacy-confirm' });
    expect(offline.privacy.failed).toBe(true);
    expect(offline.privacy.requests).toEqual([]);
    expect(lenaNow(offline)).toBe(true);
  });
});

describe('Privacy (C-042): copies and who asks', () => {
  const start = seed('privacy');

  it('a copy is made, ready for a week, then ends; one being made answers a second ask', () => {
    const asked = play(start, { type: 'privacy-copy', about: 'workspace' });
    const twice = play(asked, { type: 'privacy-copy', about: 'workspace' });
    expect(twice.privacy.requests.length).toBe(1);
    const ready = play(asked, { type: 'privacy-made', ok: true });
    const r = ready.privacy.requests[0];
    expect(r?.status).toBe('ready');
    expect(Date.parse(r?.expiresAt ?? '') - Date.parse(start.now)).toBe(7 * 86_400_000);
    expect(play(ready, { type: 'privacy-expire' }).privacy.requests[0]?.status).toBe('expired');
    expect(privacyProps(ready, commonFor(), vi.fn()).everything.copy).toMatchObject({
      status: 'ready',
      madeAt: start.now,
    });
  });

  it('an old sign-in asks for a new one before the copy, then makes it', () => {
    const stale = seed('privacy-sign-in');
    expect(stale.privacy.requests).toEqual([]);
    expect(stale.privacy.signIn).toBe('workspace');
    const signed = play(stale, { type: 'privacy-sign-in' });
    expect(signed.privacy.requests[0]?.status).toBe('waiting');
  });

  it('only the Owner asks for a copy or a forget, keeps, or downloads', () => {
    const sam = play(start, { type: 'sendas-viewer', viewer: 'teammate' });
    expect(play(sam, { type: 'privacy-copy', about: 'workspace' }).privacy.requests).toEqual([]);
    const picked = play(sam, { type: 'privacy-pick', id: LENA }, { type: 'privacy-forget' });
    expect(picked.privacy.asking).toBe(false);
    expect(play(picked, { type: 'privacy-confirm' }).privacy.requests).toEqual([]);
    const teammate = seed('privacy-teammate');
    expect(privacyProps(teammate, commonFor(), vi.fn())).toMatchObject({
      owner: 'Maya',
      onlyLooking: true,
    });
  });

  it('opens a request: a forget that ran opens its proof, one in its hold opens the person', () => {
    const asked = seed('privacy-forgetting');
    const dispatch = vi.fn();
    const id = asked.privacy.requests[0]?.id ?? '';
    privacyProps(asked, commonFor(), dispatch).onOpen(id);
    expect(dispatch).toHaveBeenCalledWith({ type: 'privacy-pick', id: LENA });
    const ran = play(asked, { type: 'privacy-run' });
    privacyProps(ran, commonFor(), dispatch).onOpen(id);
    expect(dispatch).toHaveBeenCalledWith({ type: 'privacy-proof', id });
  });
});

describe('Privacy (C-042): the scenes', () => {
  it('every scene starts with privacy, and every flow step names one', () => {
    // No scene of one person's own copy: the build can't make one yet (PEOPLE-21).
    expect(privacyScenes.length).toBe(26);
    expect(privacyScenes.some((s) => s.key === 'privacy-person-copy')).toBe(false);
    for (const s of privacyScenes) expect(s.key.startsWith('privacy')).toBe(true);
    const keys = new Set(privacyScenes.map((s) => s.key));
    for (const f of privacyFlows) for (const s of f.steps) expect(keys.has(s.scene)).toBe(true);
  });
});
