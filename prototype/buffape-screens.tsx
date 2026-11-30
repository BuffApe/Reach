/**
 * BuffApe's own workspace on the product's own screens (C-087): Lines, one line and what Home adds,
 * from the phone of whoever holds it (the owner, a teammate or the watcher), mapped from the store
 * onto the same views Maya's workspace uses.
 */
import type { HomeViewProps } from '../apps/app/src/screens/HomeView.tsx';
import type { LineOwner } from '../apps/app/src/screens/LineOwner.tsx';
import { type LineRow, LinesView } from '../apps/app/src/screens/LinesView.tsx';
import { LineView } from '../apps/app/src/screens/LineView.tsx';
import type { SenderNameProps } from '../apps/app/src/screens/SenderName.tsx';
import { type BxShown, bxShownLines, isBuffApe, stageOf } from './buffape-store.ts';
import { bxProduct, bxWorkspace } from './data/buffape.ts';
import { type Purpose, purposes, sharedDomain } from './data/lines.ts';
import type { Member } from './data/team.ts';
import { hoursOf } from './lines-screens.tsx';
import { canAdd } from './lines-store.ts';
import { homeDomain } from './more-screens.tsx';
import type { Common, Dispatch } from './screen-common.ts';
import { usesOf, viewerOf } from './sendas-owner.ts';
import { personOf, sendAsOf } from './sendas-props.ts';
import type { Page } from './store.ts';

type Props = { page: Page; dispatch: Dispatch; c: Common };

/** Whose phone it is, and whether they only read: a Watcher adds, changes and fixes nothing (C-125). */
function phoneOf(page: Page) {
  const me = viewerOf(page);
  return { me, reads: me?.role === 'watcher' };
}

/**
 * The team's: those who send from its shared addresses (never the watcher), under BuffApe's mark, so
 * "The team’s" never wears the Owner's face (PEOPLE-11).
 */
const teamOf = (page: Page): LineOwner => ({
  kind: 'team',
  faces: page.team.members.filter((m) => m.role !== 'watcher').map(personOf),
  workspace: bxWorkspace.name,
});

/** Whose a line is, from this phone: yours, a teammate's own, or the team's. */
function ownerOf(page: Page, x: BxShown, me?: Member): LineOwner {
  if (!x.owner) return teamOf(page);
  const face = personOf(x.owner);
  return x.owner.id === me?.id ? { kind: 'you', face } : { kind: 'mate', face, first: face.first };
}

/** What it is for, in words: someone else's own address is "Nia’s own line". */
function purposeOf(x: BxShown, c: Common, me?: Member): string {
  if (x.purpose === 'own' && x.owner && x.owner.id !== me?.id) {
    return c.t('app.line.purpose.theirs', { name: personOf(x.owner).first });
  }
  return c.t(`app.line.purpose.${x.purpose}`);
}

const SHARED = 'shared';

/** Before its own domains are ready, Reach's shared address is what it sends from (Q7). */
const sharedRow = (page: Page, c: Common): LineRow => ({
  id: SHARED,
  address: `${bxWorkspace.shared}@${sharedDomain}`,
  purpose: c.t('app.line.purpose.starter'),
  status: 'ready',
  owner: teamOf(page),
});

/** On its row someone's own says "Own", and the owner word after it says whose (PEOPLE-12). */
const rowPurpose = (x: BxShown, c: Common, me?: Member): string =>
  x.purpose === 'own' ? c.t('app.lines.row.own') : purposeOf(x, c, me);

const rowOf = (page: Page, x: BxShown, c: Common, me?: Member): LineRow => ({
  id: x.line.id,
  address: x.address,
  purpose: rowPurpose(x, c, me),
  status: x.status,
  owner: ownerOf(page, x, me),
});

/** Its product's domain, while a record on it is broken. */
const heldDomain = (page: Page) => (page.domain.status === 'wrong' ? bxProduct.name : undefined);

export function BuffApeLinesScreen({ page, dispatch, c }: Props) {
  const { me, reads } = phoneOf(page);
  const stage = stageOf(page.domain.status);
  const own = bxShownLines(page).map((x) => rowOf(page, x, c, me));
  const held = heldDomain(page);
  return (
    <LinesView
      rows={stage === 'ready' ? own : [sharedRow(page, c), ...(stage === 'waiting' ? own : [])]}
      note={stage}
      // Before its domains, Add an address is how they come; after, while one is left to add.
      canAdd={!reads && (stage !== 'ready' || canAdd(page.lines))}
      held={held}
      onFix={held && !reads ? c.go('domain') : undefined}
      load={c.load}
      offline={c.offline}
      onBack={c.go('more')}
      onRetry={c.onRetry}
      onOpen={(id) => dispatch({ type: 'lines-open', id })}
      onAdd={() => dispatch({ type: 'lines-add' })}
    />
  );
}

/** A shared address's sender name: the writer's ("Nia at BuffApe"), or its own (C-113). */
function signOf(page: Page, x: BxShown, c: Common, dispatch: Dispatch): SenderNameProps {
  const me = viewerOf(page);
  const writer =
    me?.role === 'teammate' ? me : page.team.members.find((m) => m.role === 'teammate');
  return {
    writer: c.t('app.sendas.sign.writer', {
      name: writer ? personOf(writer).first : '',
      business: bxWorkspace.name,
    }),
    own: x.line.signs ?? bxWorkspace.name,
    address: x.address,
    selected: page.sendAs.signs[x.line.id] ?? 'person',
    onSelect: (sign) => dispatch({ type: 'sendas-sign', line: x.line.id, sign }),
  };
}

/** The shared address's own page, before its domains: what it is for, and that it works now. */
function SharedLine({ page, c }: Omit<Props, 'dispatch'>) {
  const row = sharedRow(page, c);
  return (
    <LineView
      address={row.address}
      status="ready"
      owner={row.owner}
      purpose="own"
      purposes={[{ id: 'own', label: row.purpose }]}
      hours={c.t('app.line.hours.any')}
      can={c.t('app.line.can.email')}
      readOnly
      messages={[]}
      load={c.load}
      offline={c.offline}
      onBack={c.go('lines')}
      onRetry={c.onRetry}
      onPurpose={() => {}}
    />
  );
}

export function BuffApeLineScreen({ page, dispatch, c }: Props) {
  const { t } = c;
  const { me, reads } = phoneOf(page);
  const shown = bxShownLines(page);
  const x = shown.find((l) => l.line.id === page.lines.selected) ?? shown[0];
  if (stageOf(page.domain.status) === 'shared' || page.lines.selected === SHARED || !x) {
    return <SharedLine page={page} c={c} />;
  }
  const owner = page.team.members.find((m) => m.role === 'owner');
  const theirs = x.line.loginCodes && owner && owner.id !== me?.id;
  return (
    <LineView
      address={x.address}
      status={x.status}
      owner={ownerOf(page, x, me)}
      purpose={x.purpose}
      purposes={purposes.map((id) => ({
        id,
        label: id === x.purpose ? purposeOf(x, c, me) : t(`app.line.purpose.${id}`),
      }))}
      hours={hoursOf(x.line.hours, c)}
      can={t('app.line.can.email')}
      loginCodes={x.line.loginCodes}
      // The codes are the owner's: anyone else's phone says whose (J7, J8).
      codesBy={theirs && owner ? personOf(owner).first : undefined}
      readOnly={reads}
      held={
        x.status === 'held'
          ? { domain: bxProduct.name, onFix: reads ? undefined : c.go('domain') }
          : undefined
      }
      sendAs={
        x.owner && !reads
          ? sendAsOf(page, c, dispatch, { id: x.line.id, address: x.address, owner: x.owner })
          : undefined
      }
      sign={!x.owner && !reads ? signOf(page, x, c, dispatch) : undefined}
      messages={usesOf(page, x.line.id, c)}
      load={c.load}
      offline={c.offline}
      onBack={c.go('lines')}
      onRetry={c.onRetry}
      onPurpose={(id) => dispatch({ type: 'lines-purpose', id: x.line.id, purpose: id as Purpose })}
    />
  );
}

/** "Dalia and the team set up BuffApe and bring its people in. You read and add notes." */
function watcherLine(owner: Member, c: Common): NonNullable<HomeViewProps['ownerLine']> {
  const face = personOf(owner);
  return {
    owner: { name: face.name, hue: face.hue },
    words: c.t('app.home.watcher', { first: face.first, workspace: bxWorkspace.name }),
  };
}

/**
 * What Home says differently in BuffApe's workspace: its company's domain stays connected while its
 * product's is fixed, a broken record is the one line to act on (or, for the watcher, to see), and a
 * watcher has no step to take. Nothing for Maya's workspace.
 */
export function buffapeHome(page: Page, c: Common): Partial<HomeViewProps> {
  if (!isBuffApe(page)) return {};
  const { reads } = phoneOf(page);
  const held = heldDomain(page);
  const owner = page.team.members.find((m) => m.role === 'owner');
  return {
    domain: stageOf(page.domain.status) === 'ready' ? 'ready' : homeDomain(page),
    // Its company's domain and its product's: "domains connected", never while one needs a fix.
    domains: 2,
    domainHeld: Boolean(held),
    // A watcher has no step: in its place, who takes them, with the Owner's face (C-087 round 2).
    ...(reads ? { next: null } : {}),
    ...(reads && owner ? { ownerLine: watcherLine(owner, c) } : {}),
    ...(held
      ? {
          paused: {
            title: c.t('app.home.domainHeld.title', { domain: held }),
            action: c.t(reads ? 'app.home.domainHeld.see' : 'app.home.domainHeld.fix'),
          },
          onPaused: c.go(reads ? 'lines' : 'domain'),
        }
      : {}),
  };
}
