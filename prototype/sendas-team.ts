/**
 * A teammate's own address on her domain (C-113), as Team's page for one person offers it: on by
 * default for someone who sends, waiting while her domain is not ready, and theirs once they join.
 */
import type { OwnAddress } from '../apps/app/src/screens/OwnAddressOffer.tsx';
import { domain as sample } from './data/people.ts';
import type { Role } from './data/team.ts';
import type { Dispatch } from './screen-common.ts';
import { firstOf, localOf, ownedLines } from './sendas-lines.ts';
import { offered } from './sendas-store.ts';
import type { Page } from './store.ts';

export function ownAddressOf(
  page: Page,
  who: { email: string; role: Role; name?: string },
  pending: boolean,
  dispatch: Dispatch,
): OwnAddress | undefined {
  // A Watcher never sends, so gets no address of their own; the owner's is on Lines.
  if (who.role !== 'teammate') return undefined;
  const person = { name: who.name ?? who.email, email: who.email };
  const on = offered(page.sendAs, who.email);
  return {
    address: `${localOf(person)}@${page.domain.name.trim() || sample.name}`,
    first: firstOf(person),
    on,
    pending,
    waiting: page.domain.status !== 'ready',
    onChange: (next) => dispatch({ type: 'sendas-own', email: who.email, on: next }),
  };
}

/**
 * The address she typed is on her own domain, which now lands in Reach, and no line reads it: the
 * invitation and its code would never reach them (C-124). Its part before the @, or undefined.
 * Mail to her domain lands in Reach once it receives there, for the whole domain (C-101): sending
 * ready is not enough, and a subdomain leaves the domain's own mail where it was.
 */
export function unreadLocal(page: Page): string | undefined {
  const r = page.domain.receive;
  if (r.status !== 'on' || r.way !== 'domain') return undefined;
  const [local, at] = page.team.email.trim().toLowerCase().split('@');
  const domain = (page.domain.name.trim() || sample.name).toLowerCase();
  if (!local || at !== domain) return undefined;
  return ownedLines(page).some((x) => x.line.local === local) ? undefined : local;
}

/** While she types an invite: their own address, once the email reads right and can be read. */
export function inviteOffer(page: Page, dispatch: Dispatch): OwnAddress | undefined {
  const email = page.team.email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || unreadLocal(page)) return undefined;
  return ownAddressOf(page, { email, role: page.team.role }, true, dispatch);
}

/** "Invite sent" names the address they get, when she kept it on. */
export function sentAddress(page: Page, invite: { email: string; role: Role }): string | undefined {
  const own = ownAddressOf(page, invite, true, () => {});
  return own?.on ? own.address : undefined;
}
