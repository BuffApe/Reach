import { defaultRules } from '@buffcore/modules/rules';
import { defineExtension } from '@buffcore/server';
import { z } from 'zod';
import {
  addTag,
  audience,
  canSend,
  find,
  getTopics,
  isNotSpam,
  markNotSpam,
  recordConsent,
  updatePerson,
  upsert,
} from './contract.ts';
import {
  AddressEntity,
  ConsentEntity,
  ContactEntity,
  EventEntity,
  EventSourceEntity,
  ImportJobEntity,
  ImportRowEntity,
  MergeEntity,
  TagEntity,
  TopicEntity,
} from './entity.ts';
import { eventFacts, hasSignUps } from './event-contract.ts';
import { forgetJob } from './forget.ts';
import { forgetting } from './forget-delete.ts';
import { ForgetEntity, KeptEntity } from './forget-entity.ts';
import { forgetRoutes } from './forget-routes.ts';
import { importJob } from './import-run.ts';
import { getKinds, suggestKind } from './kind-contract.ts';
import { makeLink } from './link-contract.ts';
import { PreferenceTokenEntity } from './link-entity.ts';
import { linkRoutes } from './link-routes.ts';
import en from './locales/en.ts';
import es from './locales/es.json' with { type: 'json' };
import migrations from './migrations/index.ts';
import { privacy } from './privacy.ts';
import { answeringSends } from './product-sender.ts';
import { routes } from './routes.ts';
import { recordStartEvent } from './start-contract.ts';
import { startRoutes } from './start-routes.ts';
import { StripeConnectionEntity } from './stripe-entity.ts';
import { readPaymentsJob } from './stripe-payments.ts';
import { getStripeNumbers } from './stripe-revenue-route.ts';
import { EVENT_RECEIVED, FALLBACK_ZONE } from './vocabulary.ts';
import { validZone } from './zone.ts';

/** The key an offer is asked for by: `<this extension>.<route name>`. */
const offer = (route: { name: string }) => `contacts.${route.name}`;

/**
 * Every person a business talks to is one contact: their email addresses and phone numbers, tags,
 * and a time zone with where it came from. It finds the same person written two ways, merges two
 * records into one and keeps both histories. It knows nothing of any product: who a member is and
 * what they may do comes from the host's account roles, and it asks no other package for anything.
 */
export default defineExtension({
  key: 'contacts',
  description:
    "Every person a business talks to as one contact: their email addresses and phone numbers (one primary of each, the one updates go to), tags such as \"beta user\", where they came from, and their time zone with where it came from (their file or event, a guess from a US phone area code, or the business's own). It finds people who hold the same address however it was written, and merges two records into one: both histories are kept, the first record's primary addresses stay the ones updates go to, and a merge can be undone for ten minutes. It also keeps what each person said about email and texts, as an append-only history with where and when (agreed, said no, asked us to stop; no answer is never a yes), and says who may be sent to: a stop counts on every channel and nothing undoes it. It brings in a spreadsheet of people saved as CSV: it guesses the columns, shows what the import would do, and on the worker makes each person one contact (people who share an address are one), tags them, and writes what the consent column of the file says with the file as its source; anyone it does not answer for starts on not yet, only a yes from the owner herself says yes for them, and a stop already on record is never overwritten. It also brings in her customers from Stripe (C-110): she connects her own Stripe account read only on Stripe's own page (Reach never sees her Stripe password or a card; it keeps only her account's id and name and the token, sealed, never shown, logged or exported), and her customers' names and emails are read, page by page up to 10,000, only when she taps Connect Stripe or Read again, never cards (development and tests use a simulator with made-up customers; a live-mode account is refused anywhere but production). Payments start her flows (C-136): every 5 minutes the worker reads her connected account's new events through the same read-only connection (nothing is added to her Stripe account and nothing needs a public address), from the last one read, which is kept with the connection and when. A Checkout or a paid invoice becomes `order_paid` (with `order_total` in its own currency, `plan`, the price's nickname or the product's name, and `stripe_customer`); one payment, known by its invoice's ID or else its PaymentIntent's, counts once. A subscription leaving its trial becomes `trial_ended` and one that ends `subscription_ended`, each with `plan`. The person is matched by email or added with Stripe as their source and no consent (a receipt is transactional), and each event carries Stripe as its origin, so a flow that starts when Stripe says they paid never starts from her product's `order_paid`. A connection Stripe won't list events for says so, and she connects again. Her waitlist records `waitlist_joined` the same way (contacts.record_start), with the waitlist as its origin. For the investor update (C-036), get_stripe_numbers reads one UTC month of her charges and answers only two numbers: the net captured USD revenue and how many distinct customers paid; nothing about who paid what is kept. Disconnecting removes Reach's access at Stripe and deletes the token, and the people already brought in stay. Each customer read is matched to the person already in her list by email, or added with Stripe as their source, and all are tagged \"paying\". Stripe says nothing about email, so anyone new starts on not yet and only a yes from the owner herself says yes for them; someone already there keeps what they agreed to, and a stop is never overwritten. The review names the customers with no email, who cannot come in. It also takes the events her product sends, with a key she makes in the app (shown once, kept only as a hash, stopped at once on request): a person who signed up or turned email off is added or matched, a time zone sent with the event is used first, and what the event says about consent is written down with the event as its source. A sign-up should say what the person agreed to; one that does not is kept with no answer and never emailed. A stop counts on every channel, and nothing is ever a yes by default. Her product's last events are listed with the business's own time zone (`contacts.get_events`), and `contacts.event_facts` answers, for any event name, which people did it, since a time when asked (C-138: a flow's stop rules). Each event is carried onward as contacts.event_received for playbooks to start from. Each marketing email and each double opt-in email asks for a link for one person and one message (a random token, kept only as a hash, good for 90 days), which opens a page the business's own person needs no sign-in for: they choose their topics, or stop everything, and a stop is written for every channel with their page as its source and honored on the next send; they can take back a stop their page made, and the topics they had return; a double opt-in page writes their yes only when the page itself confirms, never when a mail reader opens the link, and never over a stop. An unknown or out-of-date link shows its own state and changes nothing but a stop, which is never refused. Each link also has a one-click address (C-139, RFC 8058's List-Unsubscribe-Post, that a mail reader's own Unsubscribe button presses): one POST writes a no to the email's topic, or a stop for email when it names none, with the page as its source, and asks nothing more. Consent is also kept by topic: a business starts with Newsletter, Product updates and Offers (renamed and described, never removed) and adds topics of its own (which can be removed, and brought back); what each person said about each topic on each channel is the same append-only history, with where and when. A file's or an event's yes to email counts for the Newsletter and Product updates only: Offers and every topic she adds ask first, and nobody is a yes by default. A yes to a topic only counts while the person stands agreed to the channel, and a stop from everything covers every topic and channel. A watcher reads; an owner and a teammate change people. A person's name or time zone can be changed (a time zone set this way counts as given, so it wins over a guess from a phone number). Other packages find a person by an address, add one, tag one, change their name or time zone, write down what they said about a channel (channels does, when a reply says stop), ask whether one may be sent to (about a topic or not), and choose who to send to by key, and work without it. Who may do what (C-125): reading needs no action; every route that changes people needs the action of its own key (contacts.upsert, add_tag, update_person, remove_tag, record_consent, add_topic, change_topic, remove_topic, restore_topic, create_import, get_import, connect_stripe, match_column, start_import, create_event_source, revoke_event_source, send_test_event, merge, undo_merge, preference_link and mark_not_spam), which the Owner and a Teammate hold and a Watcher does not (403 forbidden). The pages a person opens from an email and the events a product sends carry no role and need none. An address can be marked not spam (C-112, mark_not_spam; is_not_spam asks): mail from it then comes into the inbox whatever the provider's checks say. The mark is on the address, so an address nobody held becomes a contact with consent unknown and nothing is asked of them; one written another way (Gmail dots, a +tag) is the same address. Kinds of people (C-115): each person is one kind (customer, investor, partner, supplier, candidate, advisor, press, personal or other) or none, which reads as New until a member picks one; tags hold the rest. A kind only sorts: it changes nothing about consent (an update to investors still needs their yes for that topic) and nobody is told. Someone who comes in from Stripe or from her product's events is a customer; a file's kind column (matched like the others, in any case) fills a person who has none; someone who writes in, or is typed into a new email, starts as New; a member's own choice is never overwritten by an import. A member sets a kind, or New again, with contacts.set_kind (the action of its key, held by the Owner and a Teammate, not a Watcher); People lists by kind (audience takes kind, or new for those nobody sorted) and says which kinds somebody is (get_summary), and contacts.get_kinds says what up to a hundred people are, for a list of senders. The AI's guess is contacts.suggest_kind (offered by key, for the front desk's sort to ask; the action of its key): it is kept with why in its own words and waits on a member, who takes it (set_kind) or throws it away (dismiss_kind_suggestion); it never sets a kind, a person who already has one is left alone, and going back to New brings it back. Merging keeps the kept person's kind, or takes the other's when they had none; undoing the merge puts it back. Her product's key also sends one email (C-137): `flows` asks by hook (`flows.product_sender`) whose key it is, and contacts adds the person it goes to with no consent; a key keeps who made it. A forgotten person's name no longer stays on Stripe's last payment.",
  requires: { buffcore: '0.8.16' },
  reads: ['contact'],
  // Her own Stripe account (C-110): Stripe's sign-in page trades its code for a token at connect, and her
  // customers are read from the API. Her customers' names and emails come from there, and nothing else.
  hosts: ['connect.stripe.com', 'api.stripe.com'],
  places: [
    {
      host: 'api.stripe.com',
      who: 'Stripe, the payment service her customers pay through',
      fields: [
        "customer's name",
        "customer's email",
        'captured charge totals and Stripe customer IDs',
        // C-136: what each new payment was for, and trials and subscriptions that end.
        "payments' amounts and plans, and the trials and subscriptions that end",
      ],
    },
  ],
  // What other packages may ask or do by key; all of it works with no other package installed.
  offers: [
    find,
    upsert,
    addTag,
    updatePerson,
    audience,
    canSend,
    makeLink,
    getTopics,
    recordConsent,
    isNotSpam,
    markNotSpam,
    suggestKind,
    getKinds,
    hasSignUps,
    eventFacts,
    getStripeNumbers,
    recordStartEvent,
  ].map(offer),
  entities: [
    ContactEntity,
    AddressEntity,
    TagEntity,
    MergeEntity,
    ConsentEntity,
    TopicEntity,
    ImportJobEntity,
    ImportRowEntity,
    EventSourceEntity,
    EventEntity,
    PreferenceTokenEntity,
    StripeConnectionEntity,
    ForgetEntity,
    KeptEntity,
  ],
  migrations,
  routes: [...routes, ...linkRoutes, ...forgetRoutes, ...startRoutes],
  // Each event her product sends is carried onward, in the write that took it, for `flows` to listen to:
  // which event (an ID in `contacts_event`), from which key, about whom, and whether it made or stopped
  // someone. The event's name is for `contacts.event_taken` (`event-hook.ts`), which carries text.
  events: {
    [EVENT_RECEIVED]: {
      subject: 'contact',
      props: { event: 'id', source: 'id', created: 'boolean', stopped: 'boolean' },
    },
  },
  // Bringing a file's people in runs on the worker, so a long list never holds the screen; so does reading
  // her Stripe account's new payments, every 5 minutes (C-136).
  jobs: [importJob, forgetJob, readPaymentsJob],
  // The business's own time zone, for a person whose file and phone say nothing of theirs (Q8), and Reach's
  // own Stripe Connect client id and secret (C-110): from the server's environment, never written in code.
  // With neither, development and tests use the simulator and nowhere else can connect Stripe.
  settings: z.object({
    zone: z
      .string()
      .default(FALLBACK_ZONE)
      .refine((zone) => validZone(zone) !== null),
    stripe: z
      .object({ clientId: z.string().default(''), secret: z.string().default('') })
      .default({ clientId: '', secret: '' }),
  }),
  // A flow her product starts (C-135) tags, changes and links a person with the product's own authority:
  // these three actions run for it at once, as they do for a member. None is offered at a door, so no
  // key or AI client reaches them this way.
  // `flows.product_sender` (C-137): one email her product sends with its key says whose key it is and
  // who it goes to, matched or added here as an event's person is.
  contributes: [
    ...privacy,
    forgetting,
    answeringSends,
    defaultRules.add(
      ...['contacts.add_tag', 'contacts.update_person', 'contacts.preference_link'].map(
        (action) => ({ action, who: ['machines' as const], do: 'run' as const }),
      ),
    ),
  ],
  catalog: { en, es },
});
