import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  BuffApeLineScreen,
  BuffApeLinesScreen,
  buffapeHome,
} from '../../../../prototype/buffape-screens.tsx';
import { bxShownLines, reduceBuffApe, stageOf } from '../../../../prototype/buffape-store.ts';
import {
  bxDomains,
  bxHues,
  bxLines,
  bxProduct,
  bxTeam,
} from '../../../../prototype/data/buffape.ts';
import { journeys } from '../../../../prototype/journeys.ts';
import { useCommon } from '../../../../prototype/screen-common.ts';
import { seedBuffApe } from '../../../../prototype/seeds-buffape.ts';
import { homeWho, viewerOf } from '../../../../prototype/sendas-owner.ts';
import { personOf } from '../../../../prototype/sendas-props.ts';
import { type Action, blank, type Page, reduce } from '../../../../prototype/store.ts';
import { shellWorkspace } from '../../../../prototype/workspaces-props.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { HomeView } from './HomeView.tsx';
import { LinesView, type LinesViewProps } from './LinesView.tsx';
import { LineView, type LineViewProps } from './LineView.tsx';
import { type Size, SizeProvider } from './size.tsx';

function show(ui: ReactNode, locale: 'en' | 'es' = 'en', size: Size = 'phone') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};
const tap = (words: string) => fireEvent.click(screen.getByText(words));
const play = (page: Page, ...actions: Action[]) => actions.reduce(reduce, page);
const PRODUCT = bxProduct.name;

const lines: LinesViewProps = {
  rows: [
    { id: 'a', address: `hello@${PRODUCT}`, purpose: 'Sales', status: 'held' },
    { id: 'b', address: 'sales@buffape.example', purpose: 'Sales', status: 'ready' },
  ],
  note: 'ready',
  canAdd: true,
  held: PRODUCT,
  onBack: noop,
  onOpen: noop,
  onAdd: noop,
};

describe('a domain whose record changed (C-087)', () => {
  it('says which, that its addresses wait and mail still arrives, and offers the fix first', () => {
    const onFix = vi.fn();
    show(<LinesView {...lines} onFix={onFix} />);
    expect(screen.getByText(/A record on buffapereach\.example changed/)).toBeTruthy();
    expect(screen.getByText(/Mail to them still arrives/)).toBeTruthy();
    // The note says "for now"; the row says it short, on line two (PEOPLE-12).
    expect(screen.getByText('Can’t send')).toBeTruthy();
    // A ready line says nothing of where it stands (PEOPLE-12).
    expect(screen.queryByText('Ready')).toBeNull();
    expect(screen.queryByText('Add an address')).toBeNull();
    tap('Fix the record');
    expect(onFix).toHaveBeenCalledOnce();
  });

  it('has no fix for someone who only reads, and says it in Spanish', () => {
    show(<LinesView {...lines} canAdd={false} />, 'es');
    expect(screen.getByText(/Cambió un registro de buffapereach\.example/)).toBeTruthy();
    expect(screen.getByText('No puede enviar')).toBeTruthy();
    expect(screen.queryByText('Arreglar el registro')).toBeNull();
  });
});

const line: LineViewProps = {
  address: `support@${PRODUCT}`,
  status: 'held',
  purpose: 'support',
  purposes: [
    { id: 'sales', label: 'Sales' },
    { id: 'support', label: 'Support' },
  ],
  hours: 'Any time',
  can: 'Sends and receives email.',
  messages: [],
  onBack: noop,
  onPurpose: noop,
};

describe('one line (C-087)', () => {
  it('held: says sending waits and mail arrives, with the fix at the bottom of a phone', () => {
    const onFix = vi.fn();
    show(<LineView {...line} held={{ domain: PRODUCT, onFix }} />);
    expect(screen.getByText('Can’t send for now')).toBeTruthy();
    expect(screen.getByText(/sending waits until it’s fixed/)).toBeTruthy();
    tap('Fix the record');
    expect(onFix).toHaveBeenCalledOnce();
  });

  it('held on a computer: the fix sits under the head; with no fix to make, none', () => {
    const onFix = vi.fn();
    const first = show(<LineView {...line} held={{ domain: PRODUCT, onFix }} />, 'en', 'desktop');
    tap('Fix the record');
    expect(onFix).toHaveBeenCalledOnce();
    first.unmount();
    show(<LineView {...line} held={{ domain: PRODUCT }} />);
    expect(screen.getByText(/sending waits/)).toBeTruthy();
    expect(screen.queryByText('Fix the record')).toBeNull();
  });

  it('on a teammate’s phone, says whose the login codes are', () => {
    show(<LineView {...line} status="ready" loginCodes codesBy="Dalia" />);
    expect(screen.getByText('Only Dalia sees the codes this address receives.')).toBeTruthy();
  });

  it('read only: what it is for is said, never chosen', () => {
    const onPurpose = vi.fn();
    show(<LineView {...line} status="ready" readOnly onPurpose={onPurpose} />);
    tap('Used for');
    expect(screen.queryByText('Sales')).toBeNull();
    expect(onPurpose).not.toHaveBeenCalled();
  });
});

/** A store screen with the page's own words and load state, as the prototype's app draws it. */
function Screen({ page, one }: { page: Page; one?: boolean }) {
  const c = useCommon(page, noop);
  return one ? (
    <BuffApeLineScreen page={page} dispatch={noop} c={c} />
  ) : (
    <BuffApeLinesScreen page={page} dispatch={noop} c={c} />
  );
}

describe('a watcher’s Home (C-087 round 2)', () => {
  const helen = {
    name: 'Helen',
    today: 'Wednesday, November 18',
    balance: '$1.99',
    siteRead: true,
    emailSent: true,
    domain: 'ready',
    owner: false,
    next: null,
    onBalance: noop,
    onNext: noop,
  } as const;
  const words = (locale: 'en' | 'es') =>
    createI18n({ catalogs: [{ en, es }], locale }).forLocale(locale)('app.home.watcher', {
      first: 'Dalia',
      workspace: 'BuffApe',
    });

  it('says who takes the steps, with the Owner’s face, in the step’s place and in Spanish', () => {
    const ownerLine = { owner: { name: 'Dalia Vale', hue: 32 }, words: words('en') };
    const first = show(<HomeView {...helen} ownerLine={ownerLine} />);
    expect(
      screen.getByText(
        'Dalia and the team set up BuffApe and bring its people in. You read and add notes.',
      ),
    ).toBeTruthy();
    // Dalia's 20 px face shows one letter.
    expect(screen.getByText('D')).toBeTruthy();
    expect(screen.queryByText(/^Done:/)).toBeNull();
    first.unmount();
    show(<HomeView {...helen} ownerLine={{ ...ownerLine, words: words('es') }} />, 'es');
    expect(screen.getByText(/^Dalia y el equipo configuran BuffApe/)).toBeTruthy();
  });

  it('gives way to a step', () => {
    const ownerLine = { owner: { name: 'Dalia Vale' }, words: words('en') };
    show(<HomeView {...helen} next="people" ownerLine={ownerLine} />);
    expect(screen.queryByText(/You read and add notes/)).toBeNull();
  });
});

describe('BuffApe’s own workspace on the store (C-087)', () => {
  const owner = seedBuffApe('buffape-lines');

  it('is shaped like BuffApe: two domains, one owner, a watcher with no address', () => {
    expect(new Set(bxLines.map((x) => x.domain))).toEqual(new Set(bxDomains.map((d) => d.id)));
    expect(owner.team.members.filter((m) => m.role === 'owner')).toHaveLength(1);
    const watchers = bxTeam.filter((m) => m.role === 'watcher').map((m) => m.id);
    expect(watchers).toHaveLength(1);
    expect(bxLines.some((x) => x.owner && watchers.includes(x.owner))).toBe(false);
    expect(shellWorkspace(owner, { go: () => noop } as never).name).toBe('BuffApe');
  });

  it('draws each face with the hue the scenes give it', () => {
    for (const m of bxTeam) expect(personOf(m).hue, m.name).toBe(bxHues[m.id]);
  });

  it('holds only the lines on the domain that broke, and frees them once it is checked', () => {
    const held = play(owner, { type: 'buffape-break' });
    const shown = bxShownLines(held);
    for (const x of shown) {
      expect(x.status, x.address).toBe(x.address.endsWith(`@${PRODUCT}`) ? 'held' : 'ready');
    }
    const fixed = play(held, { type: 'go', screen: 'domain' }, { type: 'domain-check' });
    expect(bxShownLines(fixed).every((x) => x.status === 'ready')).toBe(true);
    // Only a ready domain breaks; one being set up is the domain task's.
    const empty = seedBuffApe('buffape-empty');
    expect(reduceBuffApe(empty, { type: 'buffape-break' })).toBe(empty);
    expect(reduceBuffApe(blank, { type: 'buffape-break' })).toBe(blank);
  });

  it('agrees whose phone it is on Home and Lines, and leaves a removed member’s address out', () => {
    for (const m of bxTeam) {
      const page = play(owner, { type: 'buffape-phone', member: m.id });
      expect(viewerOf(page)?.id).toBe(m.id);
      expect(homeWho(page).me.name).toBe(m.name);
      const mine = bxShownLines(page).filter((x) => x.owner?.id === m.id);
      expect(mine.length, m.name).toBe(m.role === 'watcher' ? 0 : 1);
    }
    expect(reduceBuffApe(owner, { type: 'buffape-phone', member: 'nobody' })).toBe(owner);
    const gone = { ...owner, team: { ...owner.team, members: bxTeam.slice(0, 2) } };
    expect(bxShownLines(gone).some((x) => x.address.startsWith('marco@'))).toBe(false);
  });

  it('says its stage from the product domain', () => {
    expect(stageOf('none')).toBe('shared');
    expect(stageOf('checking')).toBe('waiting');
    expect(stageOf('wrong')).toBe('ready');
  });

  it('lists its lines for the owner, with the fix while a record is broken', () => {
    const first = show(<Screen page={owner} />);
    expect(screen.getByText(`hello@${PRODUCT}`)).toBeTruthy();
    // Someone's own says "Own", and whose after it, once (PEOPLE-12).
    expect(screen.getAllByText('Own')).toHaveLength(3);
    expect(screen.getByText('Nia’s')).toBeTruthy();
    expect(screen.queryByText('Nia’s own line')).toBeNull();
    // The team's four wear BuffApe's mark; Dalia's face is on her own line only (PEOPLE-11).
    expect(screen.getAllByText('B')).toHaveLength(4);
    expect(screen.getAllByText('DV')).toHaveLength(1);
    expect(screen.getByText('Add an address')).toBeTruthy();
    first.unmount();
    show(<Screen page={seedBuffApe('buffape-held')} />);
    expect(screen.getByText('Fix the record')).toBeTruthy();
    expect(screen.getAllByText('Can’t send')).toHaveLength(2);
  });

  it('adds nothing and fixes nothing on the watcher’s phone', () => {
    const helen = play(seedBuffApe('buffape-watcher'), { type: 'buffape-break' });
    show(<Screen page={helen} />);
    expect(screen.getByText('Dalia’s')).toBeTruthy();
    expect(screen.queryByText('Add an address')).toBeNull();
    expect(screen.queryByText('Fix the record')).toBeNull();
  });

  it('shows only Reach’s shared address before its domains, and its own page', () => {
    const empty = seedBuffApe('buffape-empty');
    const first = show(<Screen page={empty} />);
    expect(screen.getByText('buffape@send.reach.example')).toBeTruthy();
    first.unmount();
    show(<Screen page={play(empty, { type: 'lines-open', id: 'shared' })} one />);
    expect(screen.getAllByText('buffape@send.reach.example').length).toBeGreaterThan(0);
  });

  it('opens signup@ on Nia’s phone: only Dalia sees its codes', () => {
    const nia = play(seedBuffApe('buffape-mate'), { type: 'lines-open', id: 'bx-signup' });
    show(<Screen page={nia} one />);
    expect(screen.getByText('Only Dalia sees the codes this address receives.')).toBeTruthy();
  });

  it('opens a held line with its fix, and Dalia’s own with who may send as her', () => {
    const held = play(seedBuffApe('buffape-held'), { type: 'lines-open', id: 'bx-support' });
    const first = show(<Screen page={held} one />);
    expect(screen.getByText(/sending waits until it’s fixed/)).toBeTruthy();
    // Its empty state agrees with the note: mail still arrives (PEOPLE-13).
    expect(screen.getByText('Nothing yet. Mail to it still arrives here.')).toBeTruthy();
    expect(screen.getByText('B')).toBeTruthy();
    first.unmount();
    show(<Screen page={play(owner, { type: 'lines-open', id: 'bx-dalia' })} one />);
    expect(screen.getByText('dalia@buffape.example', { selector: '*' })).toBeTruthy();
  });

  it('Home never says a held domain is connected, and the watcher reads no done line (PEOPLE-13)', () => {
    const c = { t: (key: string) => key, go: () => noop } as never;
    expect(buffapeHome(owner, c)).toMatchObject({ domains: 2, domainHeld: false });
    const held = play(owner, { type: 'buffape-break' });
    expect(buffapeHome(held, c)).toMatchObject({ domainHeld: true, onPaused: noop });
    const helen = play(held, { type: 'buffape-phone', member: 'bx-helen' });
    expect(homeWho(helen)).toMatchObject({ name: 'Helen', owner: false });
    expect(buffapeHome(helen, c)).toMatchObject({
      next: null,
      domainHeld: true,
      ownerLine: {
        owner: { name: 'Dalia Vale', hue: bxHues['bx-dalia'] },
        words: 'app.home.watcher',
      },
    });
    expect(buffapeHome(held, c)).not.toHaveProperty('ownerLine');
    expect(homeWho(held)).not.toHaveProperty('owner');
    expect(buffapeHome(blank, c)).toEqual({});
  });

  it('plays both journeys from BuffApe’s own states', () => {
    const mine = journeys.filter((j) => j.key.startsWith('j-buffape'));
    expect(mine.map((j) => j.key)).toEqual(['j-buffape', 'j-buffape-held']);
    for (const j of mine) {
      let page = seedBuffApe(j.base as Parameters<typeof seedBuffApe>[0]);
      for (const step of j.steps) {
        page = step.actions.reduce(reduce, page);
        expect(page.screen, `${j.key} ${step.caption}`).toBe(step.screen);
      }
    }
  });
});
