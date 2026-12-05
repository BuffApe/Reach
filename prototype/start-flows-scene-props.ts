// The props behind C-136's scenes, "Waitlist and payments start flows": each scene is a named
// state played through the store, then put into words as the prototype's app does
// (`waitlistPageProps`, `frameProps`, `flowProps`, `stripePayments`), in English, so a scene and
// the app say the same. Sample text, in English.
import { whenShort } from '../apps/app/src/screens/inbox-words.ts';
import { starters } from './data/flows.ts';
import { NOW } from './data/ledger.ts';
import { workspace } from './data/maya.ts';
import { stripeReview } from './data/reviews.ts';
import { waitlister } from './data/start-flows.ts';
import { stripeAccount } from './data/stripe.ts';
import { flowProps } from './flow-props.ts';
import { stepRows } from './flows-steps.ts';
import { likeSource } from './flows-store.ts';
import { stopsProps } from './flows-timing-steps.ts';
import { stopsOf } from './flows-timing-store.ts';
import { shell, tap } from './scene-kit.ts';
import { frameProps } from './scenes-founders-kit.ts';
import { commonFor } from './scenes-inbox-kit.ts';
import { type State, seed } from './seeds.ts';
import { type Action, type Page, reduce } from './store.ts';
import { stripePayments } from './stripe-payments-props.ts';
import { keptFromStripe, stripeStatus } from './stripe-props.ts';
import { waitlistPageProps } from './waitlist-page-props.ts';

export const c = commonFor();

/** A named state, then the actions a scene adds. */
export const play = (state: State, ...more: Action[]): Page => more.reduce(reduce, seed(state));

/** Her welcome, turned on from the waitlist's page in one step: its sheet, then Turn it on. */
const welcomeOn: Action[] = [{ type: 'flows-welcome-sheet' }, { type: 'flows-welcome-on' }];

/** Priya on the page, a week after it went on, with Maya's welcome on: her first name typed. */
const typed = (first: string): Action[] => [
  ...welcomeOn,
  { type: 'waitlist-visit' },
  { type: 'waitlist-first', text: first },
  { type: 'waitlist-email', text: waitlister.email },
];

/** She checked her email and confirmed: her place, greeted by her name. */
const confirmed = (first: string): Action[] => [
  ...typed(first),
  { type: 'waitlist-join' },
  { type: 'waitlist-confirm' },
];

export const pages = {
  /** On the waitlist's page a week on: Welcome them when they join, its sheet open. */
  sheet: () => play('waitlist-week', welcomeOn[0] as Action),
  /** Turn it on: the sheet closes on the page, and the welcome is on. */
  on: () => play('waitlist-week', ...welcomeOn),
  typed: () => play('waitlist-week', ...typed(waitlister.first)),
  placed: (first = waitlister.first) => play('waitlist-week', ...confirmed(first)),
  /** Back on the waitlist's page after Priya confirmed: her welcome went. */
  welcomed: () =>
    play('waitlist-week', ...confirmed(waitlister.first), {
      type: 'playbook-open',
      id: 'waitlist',
    }),
};

/** The join page as a visitor sees it. */
export const joinPage = (page: Page) => ({ ...waitlistPageProps(page, tap, c), offline: false });

/** The waitlist's playbook page, as the app builds it. */
export const playbookPage = (page: Page, frame: 'phone' | 'desktop' = 'phone') =>
  frameProps(page, frame) as unknown as Record<string, unknown>;

/** The open flow's screen as the app draws it, inside the shell. */
export function flowScene(page: Page): Record<string, unknown> {
  const p = flowProps({ page, dispatch: tap, c });
  if (!p) throw new Error('no open flow');
  return { ...shell, ...p };
}

/** Her welcome, on, opened from the waitlist's page: it starts when someone joins her waitlist. */
export const welcomeFlow = (...more: Action[]) =>
  play('waitlist-week', ...welcomeOn, { type: 'flows-waitlist-welcome' }, ...more);

/** Maya's thank-you, started when Stripe says they paid; Stripe disconnected first when `off`. */
export const paidFlow = (o: { off?: boolean } = {}, ...more: Action[]) =>
  play(
    'section-reaches',
    ...(o.off ? [{ type: 'stripe-disconnect' } as Action] : []),
    { type: 'flows-paid-sample' },
    ...more,
  );

/** Its first step's sheet, open: turned off first, since an on flow only reads. */
export const startOpen: Action[] = [{ type: 'flows-off' }, { type: 'flows-step', step: 'when' }];

/**
 * A new flow from "Thank someone who pays", its first step's sheet open, with Stripe disconnected:
 * each start from Stripe says so, and the group offers to connect it.
 */
export function newFlow(): Record<string, unknown> {
  const page = play(
    'section-reaches',
    { type: 'stripe-disconnect' },
    { type: 'flows-new' },
    { type: 'flows-pick', id: 'thanks' },
    { type: 'flows-step', step: 'when' },
    { type: 'flows-start', step: 'when', start: 'stripe:order_paid' },
  );
  const s = page.reaches.flows;
  return {
    ...shell,
    templates: starters,
    selected: s.template,
    sentence: '',
    origin: s.origin,
    steps: stepRows(s.draft, page, c, tap, likeSource(s), stopsOf(s, 'new').reply),
    stops: stopsProps(page, 'new', tap),
    editing: s.stepOpen,
    onSelect: tap,
    onSentence: tap,
    onMake: tap,
    onConfirm: tap,
    onAdd: tap,
    onStep: tap,
    onCloseStep: tap,
    onMove: tap,
    onRemove: tap,
    onChoose: tap,
    onUndo: tap,
    onDismissRemoved: tap,
  };
}

/** The Stripe page as the app builds it (`StripeScreen`), with "Payments start your flows". */
export function stripePage(page: Page): Record<string, unknown> {
  const s = page.stripe;
  return {
    status: stripeStatus(s),
    account: stripeAccount.name,
    customers: c.fmt(stripeReview.rows),
    readAt: s.readAt ? whenShort('en', s.readAt, Date.parse(NOW), workspace.timeZone) : undefined,
    kept: keptFromStripe(page),
    payments: stripePayments(page, c, tap),
    onBack: tap,
    onClose: tap,
    onRetry: tap,
    onConnect: tap,
    onReview: tap,
    onRead: tap,
    onDisconnect: tap,
  };
}
