/**
 * Her waitlist page as a visitor sees it (C-035, `/join/[slug]`), as its screen and its scenes both
 * draw it: closed while the waitlist is off, full once it reaches her limit; their place once they
 * confirm, at the end of the line, moving up as friends confirm with their link. Scenes load in
 * Node, where the views can't, so this keeps to plain modules.
 */
import type {
  WaitlistPageState,
  WaitlistPageViewProps,
} from '../apps/app/src/screens/WaitlistPageView.tsx';
import { workspace } from './data/maya.ts';
import { WAITLIST_WELCOME } from './data/start-flows.ts';
import { returning, shareLink, visitor, waitlistWords } from './data/waitlist.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';
import { confirmedOf, isFull, movesOf } from './waitlist-store.ts';

/** Her welcome goes to everyone who joins: the page says so in what they agree to (C-136). */
export const welcomeOn = (page: Page) =>
  page.reaches.flows.list.some((f) => f.id === WAITLIST_WELCOME && f.status !== 'off');

/** What the page shows now. */
export function pageStateOf(page: Page): WaitlistPageState {
  const w = page.reaches.waitlist;
  if (w.state !== 'on') return 'closed';
  if ((w.visit === 'open' || w.visit === 'friend') && isFull(page)) return 'full';
  return w.visit;
}

/** The view's props, as the screen and the scenes both draw it. */
export function waitlistPageProps(
  page: Page,
  dispatch: Dispatch,
  c: Common,
): WaitlistPageViewProps {
  const w = page.reaches.waitlist;
  const friends = movesOf(page) === 'friends';
  const per = waitlistWords.placesPerFriend;
  const place = w.returning ? returning.place : confirmedOf(w);
  return {
    business: workspace.name,
    product: waitlistWords.product,
    pitch: waitlistWords.pitch,
    reward: w.reward,
    moves: friends ? c.t('app.wlpage.moves.friends', { n: per }) : c.t('app.wlpage.moves.order'),
    state: pageStateOf(page),
    // Their first name, beside the email; their place greets them by it (C-136).
    firstName: w.returning ? '' : w.first,
    onFirstName: (text) => dispatch({ type: 'waitlist-first', text }),
    welcomes: welcomeOn(page),
    email: w.email,
    onEmail: (text) => dispatch({ type: 'waitlist-email', text }),
    onJoin: () => dispatch({ type: 'waitlist-join' }),
    error: w.bad ? c.t('app.wlpage.bad') : undefined,
    place: c.t('app.wlpage.place', { n: c.fmt(place) }),
    placeLine: w.returning
      ? c.t('app.wlpage.placeMoved', {
          n: returning.friends,
          places: c.fmt(returning.friends * per),
        })
      : c.t('app.wlpage.placeNew'),
    link: shareLink(w.returning ? returning.code : visitor.code),
    copied: w.copied === 'link',
    onCopy: () => dispatch({ type: 'waitlist-copy', what: 'link' }),
    onLeave: () => dispatch({ type: 'waitlist-leave' }),
    onAgain: () => dispatch({ type: 'waitlist-visit' }),
    onResend: () => dispatch({ type: 'waitlist-resend' }),
    resent: w.resent,
    failed: page.fault,
    onRetry: c.onRetry,
    offline: c.offline,
  };
}
