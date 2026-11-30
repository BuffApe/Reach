// BuffApe's own workspace (C-087): Home and Lines as its seed leaves them, on the owner's, a
// teammate's and the watcher's phones, before its domains, and with a record broken on its
// product's domain; on a phone and at 1440. Built from `data/buffape.ts`, in English.
import { type BxLine, bxDomains, bxHues, bxLines, bxTeam, bxWorkspace } from './data/buffape.ts';
import { usd } from './data/facts.ts';
import { siteReadCostCents, starterBalanceCents } from './data/maya.ts';
import type { Member } from './data/team.ts';
import { homePart } from './home-day.ts';
import { one, type Scene, tap, withStates } from './scene-kit.ts';
import { homeDay } from './scenes-balance.ts';

/** Its balance as the seed leaves it: the starter credit less the site read. */
const READ = starterBalanceCents - siteReadCostCents;

/** The rail around a section names BuffApe, its only workspace. */
const bxShell = { balance: usd(READ), workspace: { name: bxWorkspace.name }, onSelect: tap };

const member = (id: string) => bxTeam.find((m) => m.id === id) ?? bxTeam[0];
/** A member's face as the app draws it: the name, the first name and the hue (`data/buffape.ts`). */
const face = (m: Member) => ({
  name: m.name,
  first: m.name.split(' ')[0] ?? '',
  hue: bxHues[m.id] ?? 0,
});
const faceOf = (id: string) => {
  const m = member(id);
  return m ? face(m) : { name: '', first: '', hue: 0 };
};
/** The team's shared addresses wear BuffApe's mark, never the Owner's face (PEOPLE-11). */
const team = {
  kind: 'team',
  faces: bxTeam.filter((m) => m.role !== 'watcher').map(face),
  workspace: bxWorkspace.name,
} as const;

const PURPOSE = {
  sales: 'Sales',
  support: 'Support',
  signups: 'Social sign-ups',
  own: 'Your own line',
} as const;
const purposes = Object.entries(PURPOSE).map(([id, label]) => ({ id, label }));

const domainOf = (x: BxLine) => bxDomains.find((d) => d.id === x.domain)?.name ?? '';
const addressOf = (x: BxLine) => `${x.local}@${domainOf(x)}`;
const PRODUCT = bxDomains[1].name;

/**
 * Whose a line is on `viewer`'s phone, and what it is for: on its row someone's own says "Own" and
 * the owner word says whose ("Own · Nia’s", PEOPLE-12); on its page, in words ("Nia’s own line").
 */
function whose(x: BxLine, viewer: string) {
  if (!x.owner) return { owner: team, row: PURPOSE[x.purpose], page: PURPOSE[x.purpose] };
  const face = faceOf(x.owner);
  return x.owner === viewer
    ? { owner: { kind: 'you', face }, row: 'Own', page: PURPOSE.own }
    : {
        owner: { kind: 'mate', face, first: face.first },
        row: 'Own',
        page: `${face.first}’s own line`,
      };
}

/** Its lines on `viewer`'s phone: the team's, then each person's own; held on its product's domain. */
const rowsFor = (viewer: string, held = false) =>
  [...bxLines.filter((x) => !x.owner), ...bxLines.filter((x) => x.owner)].map((x) => {
    const w = whose(x, viewer);
    return {
      id: x.id,
      address: addressOf(x),
      status: held && x.domain === 'bx-product' ? 'held' : 'ready',
      owner: w.owner,
      purpose: w.row,
    };
  });

const lines = (viewer: string, extra: Record<string, unknown> = {}) => ({
  ...bxShell,
  rows: rowsFor(viewer),
  note: 'ready',
  canAdd: true,
  onOpen: tap,
  onAdd: tap,
  ...extra,
});

const heldLines = { rows: rowsFor('bx-dalia', true), held: PRODUCT, onFix: tap };

const line = (id: string, viewer: string, extra: Record<string, unknown> = {}) => {
  const x = bxLines.find((l) => l.id === id) ?? bxLines[0];
  if (!x) return {};
  const w = whose(x, viewer);
  const me = member(viewer);
  const writer = me?.role === 'teammate' ? faceOf(viewer) : faceOf('bx-nia');
  return {
    ...bxShell,
    address: addressOf(x),
    status: 'ready',
    owner: w.owner,
    purpose: x.purpose,
    purposes: purposes.map((p) => (p.id === x.purpose ? { ...p, label: w.page } : p)),
    hours: x.hours.kind === 'any' ? 'Any time' : 'Weekdays, 9:00 AM to 5:00 PM',
    can: 'Sends and receives email.',
    loginCodes: x.loginCodes,
    messages: [],
    ...(x.owner || me?.role === 'watcher'
      ? {}
      : {
          sign: {
            writer: `${writer.first} at ${bxWorkspace.name}`,
            own: x.signs ?? bxWorkspace.name,
            address: addressOf(x),
            selected: 'person',
            onSelect: tap,
          },
        }),
    onPurpose: tap,
    ...extra,
  };
};

const dalia = faceOf('bx-dalia');
const helen = faceOf('bx-helen');

/** Dalia's Home as the seed leaves it: set up, both domains connected, her people next. */
const home = {
  ...bxShell,
  name: dalia.first,
  today: homeDay(),
  // The greeting by the hour, as the store's Home says it (HOME-05).
  part: homePart(),
  me: { name: dalia.name, hue: dalia.hue },
  siteRead: true,
  emailSent: true,
  peopleCount: 0,
  domain: 'ready',
  domains: 2,
  next: 'people',
  onBalance: tap,
  onNext: tap,
  onPeople: tap,
};

const homeHeld = {
  ...home,
  // A domain that needs a fix is never said connected (PEOPLE-13).
  domainHeld: true,
  paused: { title: `${PRODUCT} needs a fix`, action: 'Fix it' },
  onPaused: tap,
};

/** Helen watches: no step to take, and Dalia's setup isn't hers to read as done (PEOPLE-13). */
const homeWatcher = {
  ...home,
  name: helen.first,
  me: { name: helen.name, hue: helen.hue },
  next: null,
  owner: false,
  // In the step's place, who takes them, with Dalia's face (C-087 round 2).
  ownerLine: {
    owner: { name: dalia.name, hue: dalia.hue },
    words: `${dalia.first} and the team set up ${bxWorkspace.name} and bring its people in. You read and add notes.`,
  },
};

const desk = (scene: Scene): Scene =>
  ({
    ...scene,
    key: scene.key.replace('buffape-', 'buffape-desk-'),
    title: `${scene.title} · 1440`,
    frame: 'admin',
  }) as Scene;

const H = 'ShellHomeView';
const L = 'ShellLinesView';
const O = 'ShellLineView';

const phone: Scene[] = [
  one('buffape-home', 'BuffApe · Dalia’s Home', H, home),
  one('buffape-home-held', 'BuffApe · Home, a record broke', H, homeHeld),
  one('buffape-home-watcher', 'BuffApe · Helen’s Home, a watcher', H, homeWatcher),
  one('buffape-home-offline', 'BuffApe · Home offline', H, { ...home, offline: true }),
  one('buffape-lines', 'BuffApe · its lines on two domains', L, lines('bx-dalia')),
  one('buffape-lines-offline', 'BuffApe · lines offline', L, {
    ...lines('bx-dalia'),
    offline: true,
  }),
  one('buffape-lines-empty', 'BuffApe · before its domains', L, {
    ...lines('bx-dalia'),
    note: 'shared',
    rows: [
      {
        id: 'shared',
        address: `${bxWorkspace.shared}@send.reach.example`,
        purpose: 'Until your domain is ready',
        status: 'ready',
        owner: team,
      },
    ],
  }),
  one('buffape-lines-mate', 'BuffApe · lines on Nia’s phone', L, lines('bx-nia')),
  one('buffape-lines-watcher', 'BuffApe · lines on Helen’s phone', L, {
    ...lines('bx-helen'),
    canAdd: false,
  }),
  one('buffape-lines-held', 'BuffApe · lines, a record broke', L, lines('bx-dalia', heldLines)),
  one('buffape-line-codes', 'BuffApe · signup@, its login codes', O, line('bx-signup', 'bx-dalia')),
  one('buffape-line-codes-mate', 'BuffApe · signup@ on Nia’s phone', O, {
    ...line('bx-signup', 'bx-nia'),
    codesBy: dalia.first,
  }),
  one('buffape-line-held', 'BuffApe · support@, held', O, {
    ...line('bx-support', 'bx-dalia'),
    status: 'held',
    held: { domain: PRODUCT, onFix: tap },
  }),
  one('buffape-line-watcher', 'BuffApe · hello@ on Helen’s phone', O, {
    ...line('bx-hello', 'bx-helen'),
    readOnly: true,
  }),
];

const wide: Scene[] = [
  desk(one('buffape-home', 'BuffApe · Dalia’s Home', H, home)),
  desk(one('buffape-home-held', 'BuffApe · Home, a record broke', H, homeHeld)),
  desk(one('buffape-lines', 'BuffApe · its lines on two domains', L, lines('bx-dalia'))),
  desk(
    one('buffape-lines-held', 'BuffApe · lines, a record broke', L, lines('bx-dalia', heldLines)),
  ),
  ...withStates('buffape-lines', 'BuffApe · lines', L, lines('bx-dalia'))
    .filter((s) => s.key.endsWith('-loading') || s.key.endsWith('-error'))
    .map(desk),
  desk(
    one(
      'buffape-line-codes',
      'BuffApe · signup@, its login codes',
      O,
      line('bx-signup', 'bx-dalia'),
    ),
  ),
];

export const buffapeScenes: Scene[] = [...phone, ...wide];

export const buffapeFlows = [
  {
    key: 'buffape-own-workspace',
    title: 'BuffApe’s own workspace',
    steps: [
      {
        scene: 'buffape-home',
        caption: 'Dalia’s Home: set up on two domains; its people come next.',
      },
      {
        scene: 'buffape-lines',
        caption: 'Its lines: the team’s shared ones, then each person’s own.',
      },
      { scene: 'buffape-line-codes', caption: 'signup@ keeps its login codes to Dalia.' },
      {
        scene: 'buffape-lines-mate',
        caption: 'On Nia’s phone her own is hers; the others say whose.',
      },
      {
        scene: 'buffape-line-codes-mate',
        caption: 'Nia sees signup@, and that only Dalia sees its codes.',
      },
      { scene: 'buffape-lines-watcher', caption: 'Helen watches: every line, nothing to add.' },
      { scene: 'buffape-home-watcher', caption: 'Her Home has no step to take.' },
      {
        scene: 'buffape-lines-held',
        caption: 'A record breaks on one domain: its addresses wait.',
      },
      {
        scene: 'buffape-line-held',
        caption: 'support@ says sending waits and mail still arrives.',
      },
      { scene: 'buffape-home-held', caption: 'Home says it once, with Fix it.' },
      { scene: 'buffape-desk-lines', caption: 'At 1440: the same lines beside the rail.' },
    ],
  },
];
