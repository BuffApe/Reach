/**
 * The store's slices that keep to themselves (funds, lines, what Reach knows, the team, the domain):
 * each action goes to its slice by its prefix, and the page takes the slice back with the screen
 * it moves to. Undefined when the action isn't one of theirs.
 */
import { type AlertsAction, reduceAlerts } from './alerts-store.ts';
import { type FundsAction, fundsScreen, reduceFunds } from './balance-store.ts';
import { isBuffApeAction, reduceBuffApe } from './buffape-store.ts';
import { type DomainAction, domainScreen, reduceDomain } from './domain-store.ts';
import { type ForwardAction, forwardScreen, reduceForward } from './forward-store.ts';
import { type JoinAction, reduceJoin } from './join-store.ts';
import { type KindsAction, reduceKinds } from './kinds-store.ts';
import { itemsOf, type KnowsAction, knowsScreen, reduceKnows } from './knows-store.ts';
import { type LinesAction, linesScreen, reduceLines } from './lines-store.ts';
import { isPrivacy, reducePrivacy } from './privacy-store.ts';
import { endForMember, reduceSendAs, type SendAsAction } from './sendas-store.ts';
import type { Action, Page } from './store.ts';
import { reduceStripe, type StripeAction } from './stripe-store.ts';
import { reduceTeam, type TeamAction, teamScreen } from './team-store.ts';
import { reduceWorkspaces, type WorkspacesAction } from './workspaces-store.ts';

const isFunds = (a: Action): a is FundsAction => a.type.startsWith('funds-');
const isLines = (a: Action): a is LinesAction => a.type.startsWith('lines-');
const isKnows = (a: Action): a is KnowsAction => a.type.startsWith('knows-');
const isTeam = (a: Action): a is TeamAction => a.type.startsWith('team-');
const isDomain = (a: Action): a is DomainAction => a.type.startsWith('domain-');
const isSendAs = (a: Action): a is SendAsAction => a.type.startsWith('sendas-');
const isAlerts = (a: Action): a is AlertsAction => a.type.startsWith('alerts-');
const isJoin = (a: Action): a is JoinAction => a.type.startsWith('join-');
const isWorkspaces = (a: Action): a is WorkspacesAction => a.type.startsWith('workspaces-');
const isStripe = (a: Action): a is StripeAction => a.type.startsWith('stripe-');
const isKinds = (a: Action): a is KindsAction => a.type.startsWith('kinds-');
const isForward = (a: Action): a is ForwardAction => a.type.startsWith('forward-');

/**
 * What only the Owner does (C-125): add money, and invite or change who is on the team and their
 * role. Anyone else looking (Sam, a Teammate on Maya's) is refused here, not only by the screens.
 */
const OWNER_ONLY = new Set<Action['type']>([
  'funds-add',
  'funds-amount',
  'funds-pay',
  'funds-paid',
  'funds-fail',
  'funds-done',
  'team-invite',
  'team-email',
  'team-role',
  'team-send',
  'team-copy',
  'team-open',
  'team-resend',
  'team-cancel',
  'team-set-role',
  'team-remove',
  'team-undo',
]);

export function reduceSlice(page: Page, action: Action): Page | undefined {
  if (page.sendAs.viewer !== 'owner' && OWNER_ONLY.has(action.type)) return page;
  if (isFunds(action)) {
    const moved = reduceFunds(page.funds, action, page.balance, page.net === 'offline', page.now);
    return {
      ...page,
      funds: moved.funds,
      balance: moved.cents,
      screen: fundsScreen(action) ?? page.screen,
      fault: false,
    };
  }
  // BuffApe's own (C-087): whose phone it is, and a record that breaks; each takes the page.
  if (isBuffApeAction(action)) return { ...reduceBuffApe(page, action), fault: false };
  if (isLines(action)) {
    const status = page.domain.status;
    return {
      ...page,
      lines: reduceLines(page.lines, action, status),
      screen: linesScreen(action, status) ?? page.screen,
      fault: false,
    };
  }
  if (isKnows(action)) {
    const items = itemsOf(page.knows, page.profile);
    return {
      ...page,
      knows: reduceKnows(page.knows, action, items),
      screen: knowsScreen(action, page.knows) ?? page.screen,
      fault: false,
    };
  }
  if (isTeam(action)) {
    return {
      ...page,
      team: reduceTeam(page.team, action),
      // Removing someone ends every yes they held to send as a teammate (C-113).
      sendAs:
        action.type === 'team-remove'
          ? endForMember(page.sendAs, action.id, page.now)
          : page.sendAs,
      screen: teamScreen(action, page.team) ?? page.screen,
      fault: false,
    };
  }
  if (isSendAs(action)) {
    return { ...page, sendAs: reduceSendAs(page.sendAs, action, page.now), fault: false };
  }
  if (isAlerts(action)) return { ...page, alerts: reduceAlerts(page.alerts, action), fault: false };
  if (isJoin(action)) return { ...reduceJoin(page, action), fault: false };
  if (isWorkspaces(action)) return { ...reduceWorkspaces(page, action), fault: false };
  if (isStripe(action)) {
    const stripe = reduceStripe(page.stripe, action, page.now, page.net === 'offline');
    return { ...page, stripe, fault: false };
  }
  if (isForward(action)) {
    const forward = reduceForward(page.forward, action, page.net === 'offline');
    return {
      ...page,
      forward,
      screen: forwardScreen(action, forward) ?? page.screen,
      fault: false,
    };
  }
  if (isKinds(action)) {
    const kinds = reduceKinds(page.kinds, action, page.net === 'offline');
    return { ...page, kinds, fault: false };
  }
  // Copies and forgetting (C-042): a forget changes her list and the inbox, so it takes the page.
  if (isPrivacy(action)) return reducePrivacy(page, action);
  if (isDomain(action)) {
    const domain = reduceDomain(page.domain, action);
    return { ...page, domain, screen: domainScreen(action) ?? page.screen, fault: false };
  }
  return undefined;
}
