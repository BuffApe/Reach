/**
 * Keeping her provider for some inboxes (C-117): the domain slice's split part mapped onto the
 * view's props. It is offered only for a domain whose mail is at a provider today. The team's
 * addresses come from every line, each member's own kept there until she says otherwise.
 */
import type { SplitAddress, SplitProps } from '../apps/app/src/screens/SplitDelivery.tsx';
import { mailToday, receiveRecord } from './data/domain-receive.ts';
import { familyOf, TEST_LOCAL } from './data/split-delivery.ts';
import type { Dispatch } from './screen-common.ts';
import { firstOf, hueOfMember, ownedLines } from './sendas-lines.ts';
import type { Page } from './store.ts';

/**
 * Every line's address on her domain, whose it is (a member by first name and face; a shared one
 * has neither, and the view says Shared), and whether it stays at the provider.
 */
export function splitAddresses(page: Page): SplitAddress[] {
  const lines = ownedLines({ ...page, domain: { ...page.domain, status: 'ready' } });
  const kept = page.domain.split.kept;
  return lines.map((x) => {
    const address = `${x.line.local}@`;
    const member = x.owner.kind === 'member' ? x.owner.member : undefined;
    return {
      address,
      owner: member ? firstOf(member) : undefined,
      face: member ? { name: member.name, hue: hueOfMember(member) } : undefined,
      // Until she ticks them, each member's own inbox stays, and the shared ones come here.
      kept: kept ? kept.includes(address) : Boolean(member),
    };
  });
}

export function splitProps(page: Page, dispatch: Dispatch, domain: string): SplitProps | undefined {
  const today = mailToday(domain);
  if (!today) return undefined;
  const s = page.domain.split;
  const addresses = splitAddresses(page);
  return {
    state: s.status,
    chosen: s.chosen,
    provider: today.provider,
    family: familyOf(today.provider),
    domain,
    // The route goes where the receiving record would point: the same inbound host.
    host: receiveRecord(domain).value ?? '',
    addresses,
    open: s.open,
    test: `${TEST_LOCAL}@${domain}`,
    why: s.why,
    looked: s.looked,
    undo: s.undo,
    onPick: () => dispatch({ type: 'domain-split-pick' }),
    onKept: (address, on) => {
      const now = addresses.filter((a) => (a.address === address ? on : a.kept));
      dispatch({ type: 'domain-split-kept', kept: now.map((a) => a.address) });
    },
    onStart: () => dispatch({ type: 'domain-split-start' }),
    onStep: (step) => dispatch({ type: 'domain-split-step', step }),
    onSend: () => dispatch({ type: 'domain-split-send' }),
    onLook: () => dispatch({ type: 'domain-split-look' }),
    onFreed: () => dispatch({ type: 'domain-split-freed' }),
    onChange: () => dispatch({ type: 'domain-split-change' }),
    onUndo: (open) => dispatch({ type: 'domain-split-undo', open }),
    onRemoved: () => dispatch({ type: 'domain-split-removed' }),
  };
}
