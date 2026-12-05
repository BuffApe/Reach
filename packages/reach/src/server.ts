import { defaultRules } from '@buffcore/modules/rules';
import { defineExtension } from '@buffcore/server';
import { z } from 'zod';
import { WHATS } from './balance-words.ts';
import { emailInStatus } from './email-in-status.ts';
import {
  AiCostEntity,
  BalanceEntryEntity,
  FirstEmailEntity,
  RefundEntity,
  SiteProfileEntity,
} from './entity.ts';
import en from './locales/en.ts';
import es from './locales/es.json' with { type: 'json' };
import { CHANNELS, MEASURES, MESSAGE, WORKSPACE } from './measure-events.ts';
import { measureMessages } from './measure-messages.ts';
import { signUpAnswer } from './measure-signup.ts';
import migrations from './migrations/index.ts';
import { privacy } from './privacy.ts';
import { readWebsite, welcomeDraft } from './purpose.ts';
import { routes } from './routes.ts';

export { TOPUP_LINE_TYPE, TOPUP_PLANS } from './balance-words.ts';
export { FOOTER } from './first-email.ts';
export { settleLineRefund } from './refund-events.ts';
export { creditPaidLine } from './topup.ts';

/**
 * Reach as a product (C-002 is its first change): what it understood about the business, from the
 * website's text or from three answers, and the prepaid balance (C-012: a $2.00 starter credit, the
 * ledger every cost draws, adding money through `topup`) the read is drawn from. The
 * website itself is fetched by the app's own module, which hands the text here: a business's site
 * can be any address, and an extension may call only the hosts in its grant (none). The first
 * email to herself (C-004) is written here and sent through `channels`, asked by key. What home
 * shows (C-005) is worked out here too: what is done and the one next step.
 */
export default defineExtension({
  key: 'reach',
  description:
    "Home's morning brief reads the inbox and the AI record when opened, with the oldest unanswered mail first and the whole cents the record reports since yesterday. " +
    "Reach as a product: what it understood about a workspace's business (name, one line, tone, common questions), read from its website's text by the AI or made from three short answers, the prepaid balance every cost draws on (a $2.00 starter credit, adding money from $10 through a payments package, a low-balance heads-up and a clear stop at zero, and a hold, settle and reverse that other packages call by key, and what the AI's sorts and drafts cost: each is a fraction of a cent, in millionths of a dollar, which other packages hand over by key (reach.carry_ai_cost) and Reach adds up for each workspace, drawing one whole cent from the balance, as a line of its own for the AI, each time the total reaches a cent and keeping the rest for the next, never rounding up, never drawing under a cent and never going below zero; the same cost is counted once), and the welcome email it drafts for the owner to send to their own address. It also says what setup is done and the one next step, and shows Home the tile `flows` offers by key (`flows.home_tile`): that sending is paused for bounces or spam marks, or that an update could not go out because the email provider stayed down for a day, with the update to open. Who may do what (C-125): adding money (reach.create_topup, reach.check_topup) needs the action of that key, which only the Owner holds; reach.read_site, reach.save_answers, reach.edit_site, reach.move_site, reach.draft_first_email, reach.send_first_email, reach.reserve_balance, reach.settle_balance, reach.reverse_balance and reach.carry_ai_cost each need theirs, which the Owner and a Teammate hold and a Watcher does not; every read (the site, the balance, the first email, setup) needs none. A person alone in a workspace holds every action; a refusal is 403 forbidden naming the action. The success numbers (C-041) are events, names and numbers only, never a message's words and never a table, each kept for its workspace: reach.signed_up (said when the workspace is made, answering identity's sign-up hook, since nothing else emits a sign-up); reach.first_message_sent (seconds from sign-up to the first message that went out, and its channel, said once); reach.send_counted and reach.reply_counted (one for each message that went out and each that came in, counted once however often its status changes, so replies per send is the one count over the other); and reach.cost_recorded (each draw or reversal on the balance: the month as 202611, what it was for, what the workspace was charged and what it cost us with the 20% taken back off, a reversal as a minus, so a business's real cost for a month is their sum). It listens to channels.message_status, which names the workspace of its message, so Reach needs channels composed to start. A workspace made before this has no sign-up and says nothing of its first message; sends and replies are counted from the day this runs. Return in week 4, opt-outs honored within the hour, flows or playbooks turned on in week one and AI drafts sent without edits wait for sources that do not exist yet (plan/changes/C-041). Reach's console (C-128) reads two operator-only routes (the Owner role, never a workspace member): reach.list_workspaces (every workspace on Reach with its business's name, its owner's name and email, its own addresses and last send and receive from channels, and its balance; newest activity first, then the ones with none newest joined first, a page at a time; q searches a name or an owner's email; an audited read of contact data) and reach.list_workspace_balance (one workspace's entries newest first, from the starter credit on; it only reads, and a workspace with no ledger yet shows the starter credit it will start with). The console's Overview and Operations › Status (C-131) show whether each service Reach depends on is working: reach.get_providers (the Owner role; it only reads and never returns a key or a token) lists email out, email in, payments and the AI, each with the state BuffCore's own Status gives it (healthy, degraded, down, unknown, or off while not set up), the service in use, test or live, and when it last worked, read from one opsStatus answer. Reach adds one line to Status, Email in (reach.email-in): the mail BuffCore's inbound hook heard in the last 15 minutes by BuffCore's own rule (nothing heard is unknown, 20% refused is degraded, off while no inbound service is on), with one floor, that down needs at least 3 refused and none received, so one odd mail in a quiet window never pages the Owners; mail that stops arriving reads unknown and shows when the hook last heard. Money given back (C-129): reach.refund_topup (the Owner role, never a workspace member) gives part or all of a paid top-up back to its card through Stripe, once for each press (its own key; a retry sends the same one). A press takes its amount from the balance as one refund entry when Stripe accepts it, never below zero; until Stripe answers it holds its amount, so refunds in flight together can never take the balance below zero, and a refund Stripe refuses changes nothing. A refund made in Stripe's Dashboard, told by payments.line_refunded (settleLineRefund), takes the balance down by what went back and stops at $0.00 as one entry, and settles Reach's own press for that amount instead of writing a second entry; a negative amount, a refund that failed after it went, puts what it took back as a credit. The staff's money page (C-129) reads reach.list_topups (the Owner role; an audited read of contact data): every top-up across workspaces, or one workspace's own with accountId, newest first, each with what went back and by whom, the refund waiting on Stripe with its key, a refund that failed, the workspace's balance and what its waiting refunds hold of it, and a period's totals (paid, given back, what sends cost Reach and the markup earned), its days counted in Eastern Time; failed payments come from topup.list_failed_checkouts. Sending health (C-130): reach.list_sending (the Owner and Support roles; an audited read of contact data, for the owners' names) joins what `channels` counted (emails sent, bounced and marked as spam, by day in one named zone, America/New_York) to what `flows` held by reason, who has paused and what waits, for every workspace that sent, was held or is paused in the last 7 days, or for one workspace (accountId); counts and times only, never an address or a message's words. reach.pause_sending and reach.resume_sending (the Owner role only, enforced on the route, each with a reason) ask `flows`, which holds the pause: Reach's own pause is kept apart from the bounce rule's, and only an Owner here lifts it. Where a workspace writes to Reach's team is the host's setting settings.reach.supportEmail (support@buffape.com): reach.get_support says it to `flows`, and Home's tile (setup_next) gains a third kind, paused-by-reach, which carries it.",
  requires: { buffcore: '0.8.16' },
  // `contact`: the owner's own address, and the lines and sends it asks `channels` for.
  reads: ['content', 'contact'],
  hosts: [],
  // What other packages may ask. `reach.setup_next` is the planned `reach.setup.next` (a route's name
  // is snake_case): what is done and the next step, for Home. The balance (C-012) is held, settled
  // and reversed by key, so `flows` and `channels` meter a send without installing anything of
  // Reach: `reach.reserve_balance` before it goes, `reach.settle_balance` after, `reach.reverse_balance`
  // for a draw that is taken back. With no Reach they answer "missing" and the send is not metered.
  offers: [
    'reach.get_site',
    'reach.get_balance',
    'reach.reserve_balance',
    'reach.settle_balance',
    'reach.reverse_balance',
    // What the AI's sorts and drafts cost, in millionths of a dollar, carried toward the next cent (C-022).
    'reach.carry_ai_cost',
    'reach.setup_next',
    // Where to write to Reach's team (C-130): `flows` says it when Reach's team has paused a workspace's sending.
    'reach.get_support',
  ],
  // What it asks of other packages, by key: `knowledge` keeps what the site read gave as its first
  // documents (C-030), `channels` adds the line, sends on it and says whether the first email was
  // delivered (C-107), Home asks
  // `contacts` how many people are in and `channels` whether her own domain is ready, and a top-up
  // is paid through `topup`. A package that isn't there answers "missing" and is skipped.
  uses: [
    'knowledge.remember',
    'channels.list_lines',
    'channels.list_messages',
    'channels.list_domains',
    // Whether the server sends only from its own address, so Home leads her to that page (C-144).
    'channels.sending_from',
    // How many addresses each workspace has and when it last sent and received: the console's list (C-128).
    'channels.list_workspace_activity',
    'channels.add_line',
    'channels.send',
    'contacts.audience',
    // The tile `flows` offers Home when sending is paused or an update could not go out (C-016); optional.
    'flows.home_tile',
    // The console's sending health (C-130): what `channels` counted, what `flows` held and paused, and Reach's own
    // Pause and Resume, which `flows` holds. Optional: without them the page says nothing was sent.
    'channels.list_sending_counts',
    'flows.list_sending',
    'flows.pause_workspace_sending',
    'flows.resume_workspace_sending',
    'topup.create_checkout',
    'topup.check_checkout',
    // Gives a paid line back through BuffCore's Stripe connection, one idempotency key for each press (C-129).
    'payments.refund_line',
    // The payments that failed, across workspaces, for the staff's money page (C-129); optional.
    'topup.list_failed_checkouts',
  ],
  entities: [SiteProfileEntity, FirstEmailEntity, BalanceEntryEntity, AiCostEntity, RefundEntity],
  migrations,
  routes,
  purposes: [readWebsite, welcomeDraft],
  // The success numbers (C-041), made of names and numbers only. The subscriber listens to
  // `channels.message_status`; the sign-up is answered from identity's hook point and the cost comes
  // from the ledger's own writes. Each event belongs to its workspace (its `account`).
  events: {
    [MEASURES.signedUp]: { subject: WORKSPACE, props: {} },
    [MEASURES.firstMessage]: {
      subject: WORKSPACE,
      props: { seconds: 'number', channel: CHANNELS },
    },
    [MEASURES.sendCounted]: { subject: MESSAGE, props: { channel: CHANNELS } },
    [MEASURES.replyCounted]: { subject: MESSAGE, props: { channel: CHANNELS } },
    [MEASURES.cost]: {
      subject: WORKSPACE,
      props: { month: 'number', what: WHATS, chargedCents: 'number', costCents: 'number' },
    },
  },
  jobs: [measureMessages],
  // The shared Reach domain mail goes from until a business has its own (Q7); the host sets the real one,
  // and development uses its placeholder when it set none (C-139). The footer's setting, shown in the console.
  settings: z.object({
    sharedDomain: z.string().trim().min(3).max(253).optional(),
    footer: z.boolean().default(true),
    // Where a workspace writes to Reach's team when it has paused their sending (C-130).
    supportEmail: z.string().trim().email().max(254).default('support@buffape.com'),
  }),
  // Email in is Reach's one line on Operations › Status (C-131); BuffCore's own lines cover the rest.
  // A flow her product starts (C-135) holds and settles what its sends cost at once, as a member's flow
  // does. Neither is offered at a door, so no key or AI client reaches them this way.
  contributes: [
    ...privacy,
    signUpAnswer,
    emailInStatus,
    defaultRules.add(
      ...['reach.reserve_balance', 'reach.settle_balance'].map((action) => ({
        action,
        who: ['machines' as const],
        do: 'run' as const,
      })),
    ),
  ],
  catalog: { en, es },
});
