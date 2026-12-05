import { defineExtension } from '@buffcore/server';
import { gateCheck, gateSettle } from './contract.ts';
import { UpdateDeliveryEntity } from './delivery-entity.ts';
import { GateDecisionEntity, PostalAddressEntity, WeeklyLimitEntity } from './entity.ts';
import { signal, start } from './flow-contract.ts';
import { FlowEntity, RunEntity, RunStepEntity, StepEntity } from './flow-entity.ts';
import { flowRoutes } from './flow-routes.ts';
import { runJob } from './flow-run.ts';
import { forgetting } from './forget.ts';
import en from './locales/en.ts';
import es from './locales/es.json' with { type: 'json' };
import flowEn from './locales/flow-en.ts';
import flowEs from './locales/flow-es.json' with { type: 'json' };
import lookEn from './locales/look-en.ts';
import lookEs from './locales/look-es.json' with { type: 'json' };
import nudgeEn from './locales/nudge-en.ts';
import nudgeEs from './locales/nudge-es.json' with { type: 'json' };
import onceEn from './locales/once-en.ts';
import onceEs from './locales/once-es.json' with { type: 'json' };
import playbookEn from './locales/playbook-en.ts';
import playbookEs from './locales/playbook-es.json' with { type: 'json' };
import recipeEn from './locales/recipe-en.ts';
import recipeEs from './locales/recipe-es.json' with { type: 'json' };
import sendEn from './locales/send-en.ts';
import sendEs from './locales/send-es.json' with { type: 'json' };
import templateEn from './locales/template-en.ts';
import templateEs from './locales/template-es.json' with { type: 'json' };
import updateEn from './locales/update-en.ts';
import updateEs from './locales/update-es.json' with { type: 'json' };
import waitlistEn from './locales/waitlist-en.ts';
import waitlistEs from './locales/waitlist-es.json' with { type: 'json' };
import welcomeEn from './locales/welcome-en.ts';
import welcomeEs from './locales/welcome-es.json' with { type: 'json' };
import { frameEmail } from './look-contract.ts';
import { LayoutEntity, SignatureEntity } from './look-entity.ts';
import { lookRoutes } from './look-routes.ts';
import migrations from './migrations/index.ts';
import { onceRoutes } from './once-routes.ts';
import { PendingEntity } from './pending-entity.ts';
import { PlaybookTemplateEntity } from './playbook-entity.ts';
import { playbookRoutes } from './playbook-routes.ts';
import { privacy } from './privacy.ts';
import { sentenceToRecipe } from './recipe-purpose.ts';
import { recipeRoutes } from './recipe-routes.ts';
import { findUpdate } from './reply-contract.ts';
import { replyRoutes } from './reply-routes.ts';
import { homeTile } from './results-contract.ts';
import { SendPauseEntity, UpdateResultEntity } from './results-entity.ts';
import { resultsRoutes } from './results-routes.ts';
import { routes } from './routes.ts';
import { SendRequestEntity } from './send-entity.ts';
import { forgetSendsJob, sendOneJob } from './send-job.ts';
import { sendRoutes } from './send-routes.ts';
import { listSending, pauseWorkspaceSending, resumeWorkspaceSending } from './sending-contract.ts';
import { sendingRoutes } from './sending-routes.ts';
import { starterRoutes } from './starter-routes.ts';
import { takeNowJob, takePendingJob } from './take-pending.ts';
import { TemplateEntity, TemplateVersionEntity } from './template-entity.ts';
import { templateRoutes } from './template-routes.ts';
import { schedule } from './trigger-contract.ts';
import { answerEvents } from './trigger-event.ts';
import { triggerRoutes } from './trigger-routes.ts';
import { UpdateAudienceEntity, UpdateEntity } from './update-entity.ts';
import { finishJob } from './update-finish.ts';
import { writeNewsletter } from './update-purpose.ts';
import { updateRoutes } from './update-routes.ts';
import { waitingRoutes } from './waiting-routes.ts';
import { WaitlistEntity, WaitlistEntryEntity } from './waitlist-entity.ts';
import { waitlistMailJob } from './waitlist-mail.ts';
import { waitlistRoutes } from './waitlist-routes.ts';
import { writeWelcomeSeries } from './welcome-purpose.ts';

/**
 * Everything Reach sends passes one gate, on any channel and by any way (a reply, an update, a flow).
 * The gate asks `contacts` by key whether each person may be sent to for that channel and topic, and
 * says send, skip or hold for each, with the reason in plain words. A person's own quiet hours are
 * 9 pm to 8 am where they are, and an email needs its unsubscribe link or a text its STOP line. It
 * keeps each decision, so a send can always say why it was or was not sent.
 */
export default defineExtension({
  key: 'flows',
  description:
    "The one gate every send passes, on any channel and by any way: a reply, an update, a flow. For each person it says send, skip or hold, and why in plain words, and keeps each decision. It checks consent for the channel and the topic by asking contacts, and without contacts it holds everyone and sends nothing unchecked. A receipt, a sign-in code or a password reset skips marketing consent, quiet hours and the unsubscribe link (one marked as such that is about a newsletter or an offer is treated as marketing). A stop from everything ends every marketing send, but by email those three still go to that person; a STOP reply stops every text, those included, as the law requires; each answer says which rule applied. It holds a send for the next 8 am when it is between 9 pm and 8 am where the person is, using their time zone from their file or event, else their phone area code, else the business's own, and says which. A marketing email must carry its unsubscribe link and a marketing text its STOP line, or it is held until it does. It says what a message costs before it is spent: every email costs the same, about $0.0001 (what it costs us plus 10%), added to one running total for the account, and a cent leaves the balance each time the total reaches one. The answer gives the most it can take, which is never less than what is taken, and the money is held while the message waits, then taken when it goes (`flows.gate_settle`) or given back when it does not. A message that costs more than the balance is held whole, at $0.00 every message waits (receipts and sign-in codes too), and each answer says why; without `reach` a send is not metered. A marketing email is also checked for fatigue (a person who already got the week's limit of emails, 5 unless the owner sets another, is skipped this time and gets the next one), for spam signals in its subject and words (capital letters, !!, phrases like free money, link shorteners: it waits until they are fixed) and for the business's postal address, which the owner saves once (`flows.get_postal_address`, `flows.set_postal_address`) and which waits the email until it is there. A new workspace sends at a lower daily limit (C-096): until it has sent 500 emails with no pause on bounces since (a pause that is resumed starts the count again), no more than 50 marketing emails go in any 24 hours, counting every email it sent in that time; the 51st waits (a hold, with `until`, when the oldest leaves the 24 hours) and goes out by itself when there is room, as a copy of an update or a run of a flow waits for any hold with a time, and a receipt or a sign-in code is never held by it. Other packages ask it by key before sending, and the check for promises is added to it as it comes. It also runs flows, the one engine for everything Reach does on its own: a flow is an ordered list of typed steps (wait, decide, send, tag, update, alert; never a graph) that is a draft until it is turned on. A run of a flow for one person or one event (`flows.start`, safe to repeat with a ref) keeps what each step did and why, and runs on the worker: a step can wait for a time or for an event (`flows.signal` tells it an event happened) and wakes by itself. Every step is kept once, so a retry never does a thing twice. A send step passes the gate first, and a skip is said and the run goes on; a send held for quiet hours waits for 8 am. A decide step is a rule for now. A tag step puts a tag on the person (the same tag twice changes nothing); an update step changes one detail of them, their name or their time zone (their stage comes with the lifecycle stage); both ask contacts by key. An alert step tells the team through conversations by key, with the owner's own few words and who the run is about, never someone's message; until conversations can alert (C-024) the run keeps a plain note of what it would have said, and that is what the team reads on the run. A send writes on the person's timeline through channels, with the person's ID on the message. A step that needs a package that is not there (contacts to find or change the person, channels to send) is skipped and the run says so. What starts a flow is its trigger: a person or a package starting it (manual); an event from the business's product by its name (every flow that is on and waits for that name starts a run for the person the event is about, and the runs of theirs waiting for it go on; the same event twice, with the same name, person and time, is one run; the run's data is the event's properties, a number kept as one, and `event`, its ID; the events route only records the event, and the worker's own job, flows.take_pending, starts its runs within about a minute, since it runs every minute, the shortest schedule BuffCore's worker keeps (C-135)); or a time (once on a day, every week on a day of the week, or some days before or after a date, at a time of day on the clock of the person it is about, in their own time zone: `flows.schedule` puts a person on it and the run starts at their time, and a flow that starts every week queues the next week as each one starts; a flow turned off or changed by then ends the run before its first step). The owner sees and changes them as short recipes, never a canvas (the app's Flows screens): the flows with how many are in each, finished and held (`flows.list_flows`, `flows.get_flow`), who is in one by name (`flows.get_flow_people`, the latest few, from contacts), and a flow's name, trigger or whole list of steps changed at once (`flows.update_flow`, which keeps its state). A new flow starts from a starting point or from the owner's own sentence (`flows.make_recipe`): the AI, through BuffCore's ai module and its purpose `flows.sentence_to_recipe`, reads the sentence into an event and steps chosen only from fixed lists (three events, four messages, four waits, tag, tell the team), never writing a message or a rule; when it cannot, nothing is made and the owner is asked to choose a starting point. The recipe is shown back and nothing is saved until the owner confirms it (`flows.create_flow`, a draft), and nothing runs until it is turned on. Message arrives and stage changes come with their own changes, and so do reply and assign steps, push and in-app messages, and layouts and signatures. A template is what a message says, for one purpose (sales, newsletter, transactional, support or updates) and a channel: a subject and a body with variables written like {first name}, {plan} or {order total}: any name of letters, digits and spaces, up to 40 (C-135), filled in this order from the run's data (the event's properties, a space reading an underscore), the person (first name, last name, full name, email, company) and the business ({product}); braces around anything else are refused when the template is saved. A send step's Sent from (C-144, its `line` setting, kept in the step's settings with no new column) names the address its email goes from, over the line its template names, else the workspace's own; a line that is not one of the workspace's own is refused with 400 when a flow is made or its steps change, and nothing is kept. Each save is a version, numbered from 1 and never changed, and the owner chooses which one a flow uses and can go back to an earlier one; a send step names a template (and may name a version, else it uses the chosen one) in place of its own words, and a template can name the line it goes from. A variable with no value holds the send and names the variable, unless the owner gave that variable a fallback (each version keeps one for each variable); a template or a version that is not there skips the step and says so. A transactional template is marked for the gate (no marketing consent, and a message that is marketing in disguise is treated as marketing) and carries a link to preferences, not an unsubscribe; every other email carries an unsubscribe. A send step asks contacts for the person's link (`contacts.preference_link`) when it has none of its own, so a flow's marketing send is no longer held for lacking one. The owner sends a test of a template to her own address only, through the cost and spam checks of the gate, with a made-up person. Each template says the last message sent from it and which flows use it. A flow her product starts (C-135) runs with the product's own authority through BuffCore's runAsFlowSystem, from the worker's own job only, within the activation the flow keeps from when it was last turned on (flows_flow: who turned it on, when, and the action keys its steps may take: finding, tagging and changing the person, consent, the preference link, lines and domains, sending, opens, alerts, replies, the site and the balance); its audit names Reach. A run woken from a request or a member's job is handed to that job (flows_pending). Reach's playbooks run the same way, no longer as the workspace's Owner. A flow changed after it was turned on says so (`activation.changedSince`) and asks to be turned on again. A run a member starts (`flows.start`, an update) acts as that member, as before. A layout is the brand frame of the emails sent from the lines on one domain, or on the shared address, with a plain default drawn from the site profile until the owner changes it (`flows.get_look`, `flows.save_layout`); a signature ends an email, the sender's own or a line's, which wins on that line (`flows.save_signature`). Every email a flow sends, and every email another package asks to frame (`flows.frame_email`), ends with the signature, the business's postal address and the footer link; a layout's domain, a signature's line and a signature's person must be the workspace's own, which `channels` is asked by key. Where the AI disclosure line goes is kept for C-076's setting, which is not built; the layout's colors and logo are drawn in the app's preview until email can carry them. An update is what the owner wants to tell her people (`flows.start_update`, \"Tell my beta users the CSV export is live.\"): Reach picks who it goes to, which email line it goes from, and when, and the AI drafts the email, and nothing is sent or scheduled yet. The audience is a saved filter (a tag, her beta users when anyone has it, else everyone) and a topic (Product updates to start with), asked of contacts by key each time and never kept as a list; only counts are kept, with where the time zones of the people it reaches came from (their file, their phone's area code, or the business's own). It goes tomorrow at 10 am on each person's own clock, or right now when she chooses (`flows.change_update`), and says when 10 am first and last arrives across their zones. The AI purpose `flows.write_newsletter`, through BuffCore's ai module, writes the subject and body from what she typed, the release note she pasted, what Reach understood of her business (asked of reach by key) and the shape of her newest newsletter or updates template; with no AI, an answer that fails its check, or an address or phone number in what she typed (which the AI is never given), the draft is her own words in plain form. An update is a broadcast, which is a flow: the update makes a draft flow (source `update`, not listed with her flows) whose trigger is the time and whose one send step is the message, kept in step each time she changes the words, the time or the topic; scheduling and sending it are C-015's. The line and the topic she names must be the workspace's own, asked of channels and contacts by key; another workspace's answers 400 and nothing is stored, and an update past a draft answers 409. The owner reads who it goes to by name (`flows.get_update_people`). Before she approves, the update's card is a look (`flows.get_update_card`): who it reaches (how many fit the filter, how many agreed to the topic, how many are at their weekly limit, and whether too many never agreed, more than a quarter, in which case it is not sent at all), each check the gate runs for it (consent and topic, quiet hours, fatigue, spam signals, the unsubscribe link, the postal address) as pass, warning or blocked with what it found, and the most it can cost against the balance, short of it or not metered without reach. A look holds nothing and keeps no decision. She approves an update with `flows.send_update` (only a draft or one she undid; nothing that is blocked goes): its cost is held whole first (a send that costs more than the balance is held whole, never part-sent, and goes only after a top-up and one tap, `flows.release_update`), then it is a flow that is on and each person who agreed gets a run that goes at their own 10 am tomorrow (or right now), through `channels.send` on the line she chose, with their own unsubscribe link (`contacts.preference_link`) at the foot of an email framed by the line's signature and her postal address, after the gate checks them at that moment (without the cost). One row for each person and update, unique, makes a send idempotent: a retry or a second tap never sends twice. While the provider is down a person's copy waits and tries again (5 minutes, 15, an hour, three, then every six, for a day) and the card says so; the failed try leaves no half-written record. `flows.undo_update`, until it goes, stops everyone it has not reached, gives back what was held (what already went stays charged) and makes it a draft again; each person's run ends at its time without sending. When the last copy is done a job settles the money once (`gate_settle`) and the update is sent. `channels.send` cannot carry the `List-Unsubscribe` headers yet, so the link is in the body only. How a sent update did is rolled up from `channels`' message status, asked by key for the update's own emails and read again when a few minutes old (`flows.get_update_results`): how many it went to, were delivered, opened, clicked, bounced and marked as spam, and how many people wrote back to the line (a count only; opens and clicks are counted the day a provider reports them), each count opening to the people behind it by name (`flows.get_update_result_people`). The pause rule is a threshold for each workspace on bounces and spam marks: more than 5 in 100 bounced or 1 in 1,000 marked it as spam, once at least 50 went, pauses sending for the whole workspace. Updates (approving one is refused, a copy that is waiting waits) and marketing flows wait with the reason, receipts, sign-in codes and resets still go, nobody whose email bounced or was marked as spam is emailed again, and `flows.resume_sending` lifts it (the update whose numbers did it is not judged again). Home is offered a tile by key (`flows.home_tile`): sending is paused, or an update could not go out because the provider stayed down for a day. Reach's team can pause a workspace's sending too (C-130): a pause is held by the rule or by Reach (`flows_send_pause.held_by`), with the operator who paused it and their words, which are for Reach's staff only. Reach's own pause is the same pause (updates and flows' marketing emails wait; texts, replies to one person, receipts and sign-in codes go), but the team cannot lift it: `flows.resume_sending` answers 409 in Reach's words with where to write to them (`reach.get_support`), approving an update is refused the same way, and Home's tile is `paused-by-reach`; only an Owner in the console resumes it (`flows.resume_workspace_sending`), and `flows.pause_workspace_sending` (the Owner operator role, with a reason) makes a pause Reach's, over the rule's too, leaving the rule's numbers as they were, tells the owner by push (conversations) and keeps who, when and why in the audit. `flows.list_sending` gives the console, for each workspace, what the gate held since a time by reason and by day in a named zone, its pause and what waits (counts and times only; the Owner and Support operator roles). Who may do what (C-125): reading needs no action, nor does framing an email for a preview (flows.frame_email); every route that writes, sends or spends needs the action of its own key: flows.start_update, change_update, send_update, undo_update, release_update, resume_sending, create_template, update_template, save_template_version, use_template_version, test_send_template, save_layout, save_signature, set_postal_address, create_flow, set_flow_state, update_flow, set_flow_trigger, set_flow_stops, set_playbook_state, make_recipe, start, signal, schedule, gate_check and gate_settle. The Owner and a Teammate hold them all and a Watcher none (403 forbidden naming the action). A reply knows what it answered (C-023): `flows.find_update` says which update an email it sent was a copy of (by `channels`' ID for the message), which `conversations` asks to link a reply to its update, and `flows.get_update_replies` lists an update's replies by name, each with its words and what it was taken as (an unsubscribe or a stop honored at once, or a conversation), asked of `conversations` by key; without it there are none. Starter playbooks (C-082) show how many email recipients the gate checked or skipped for consent, how many flows are held for missing words, and the workspace’s weekly marketing-email limit. The workspace Owner saves that limit in the app (flows_weekly_limit); the gate and update preview read it. The workspace waitlist (C-035) has a public page, double opt-in, ranked referrals and seven-day invitations. Its emails are checked and metered, and its milestones appear on Home. The welcome series (C-034) starts from a new sign-up with Product updates consent, replaces the single welcome flow, and sends three gated emails on days zero, two and seven. Its optional decision checks the last sent message’s provider opens; replies stay in Inbox and can appear on Home. Pausing holds active runs and resuming wakes them. Ready-made playbooks (C-033) are short recipes from a table of templates (`flows_playbook_template`): the two starters, which are always on and never send by themselves; the founding team's Welcome series, Launch announcement, Investor update, Beta feedback, Trial ended: two emails and Onboarding nudges; and, for a shop, a salon or a clinic, Ask for a review, Win back and Missed-call text back, which come after the first release and only read. `flows.list_playbooks` and `flows.get_playbook` show each as the owner reads it, in the language of the call: its steps with their words filled for her business (an email's `{first name}` and `{product}` are left to fill when it sends), who it reaches, where its words came from, its numbers (what its flow sent and what the gate skipped) and what is missing before it can turn on (nobody has said yes to its topic, asked of `contacts` by key). `flows.set_playbook_state` turns one on with the recipe as she has it (her pick, the steps she moved, removed or reworded, and her email) or off. On makes a flow of source `playbook` (one for each playbook and workspace) from that recipe, with her email kept as a template of her own, a new version each time she changes it; it sends nothing and reaches no one already there, since a flow only runs for what happens after it is on, and every send passes the gate. Off stops anyone new getting in and keeps the people in it and its numbers; turned on again it is the same flow with the steps as they are then. A playbook that is on takes no new steps until it is turned off, a starter or one for later cannot be turned on, and one nobody has said yes to answers 409. Trial nudges replace the older trial-ending flow for new entrants, check for payment or a reply, and can send a second email with an offer to people who also opted into offers. Onboarding requires a real first-note event and stops if a person makes a note or replies. Both start once per person, send through the gate, resume waiting emails when sending and the balance allow, and tell the Owner who still has not acted after both emails. Other playbooks’ reply steps are kept with the recipe for display. Timing you can set (C-138): a wait can also last until a time of day on the person's own clock, every day or on weekdays only (`{at, weekdays}`), in their zone as a time trigger finds it (asked of contacts, else UTC); a wait for an event keeps whether it came (`waitedEvent`, or `waitTimedOut` when it gave up), and a decide step can check it (`{waited: true}`: they did it while waiting), ending the run or going on, with the event kept on the step. Every flow has stop rules (flows_flow.stops; none kept is the flow's starting ones): a reply (on by default) and any of her product's events; before each send, alert and decide step of a run about a person, the run ends if they replied to one of its emails (`stopReply`, asked of conversations by key) or did one of those events since the run started (`stopEvent`, asked of contacts' event facts with `since`), and unsubscribing always ends it. The trial nudge starts with stop on reply and payment and onboarding with reply and the first note, which keeps their old behaviour; the welcome series stops on a reply. `flows.set_flow_stops` changes them at once on a running flow, reaching the people in it from their next step, and `flows.set_playbook_state` takes the rules she set before a playbook had a flow. `flows.get_flow_people` adds who replied and who a rule stopped (why: an event, unsubscribing, or a Decide on what they did while waiting), and each person in it with their zone; the flow's counts add replied and stopped. Waitlist and payments start flows (C-136): an event trigger may name where its event comes from (`from`: `stripe` or `waitlist`; her product when left out), and a flow starts only on events from there, so Stripe's `order_paid` and her product's are two starts and one payment never thanks twice. The waitlist's page asks for a first name (it may be left empty), which the confirmation greets them by; confirming makes or matches the person (from the waitlist) and records `waitlist_joined` with `position`, `waitlist` and `referred_by` (the referrer's first name, when a friend's link brought them). `flows.turn_on_waitlist_welcome` makes the waitlist's welcome on in one step: a transactional template of her own greeting each person by first name (or there) with their place, and a flow that starts when someone joins her waitlist; `flows.get_waitlist` says whether it is on and whom it welcomed last. Her product sends one email with one call (C-137): `POST /v1/ext/flows/send` with its key in the body, a transactional template (its ID or name), the person and the data; 422 at once for a wrong key, a template it can't send, a marketing one or an empty variable; the same idempotencyKey within 24 hours answers the first answer; 300 calls a minute per key. The worker's every-minute job sends it with the product's authority through the gate as transactional; `/send/status` says queued, sent, held or skipped with why, and `/send/sent` lists them for a person's Recent and Sent. Each request (flows_send_request) is kept 30 days, exported, forgotten with the person and deleted with the account.",
  requires: { buffcore: '0.8.16' },
  // `content` because a send step holds the owner's message text and hands it to `channels` (C-065).
  reads: ['content', 'contact'],
  hosts: [],
  // What other packages may ask by key: `flows.gate_check`, which `conversations` and the senders call before anything goes.
  // `flows.list_sending` is what `reach` joins to `channels`' counts for the console's `/sending` (C-130).
  offers: [
    gateCheck,
    gateSettle,
    start,
    signal,
    schedule,
    frameEmail,
    homeTile,
    findUpdate,
    listSending,
    pauseWorkspaceSending,
    resumeWorkspaceSending,
  ].map((route) => `flows.${route.name}`),
  // Asks `contacts` for who a person is (and their time zone) and for consent, by key; without it every
  // message is held. Asks `reach` for the balance, to hold what a message costs and to settle it: without
  // `reach` a send is not metered. Fatigue (C-063) counts from its own rows, which `gate_settle` keeps, so it asks
  // no one.
  uses: [
    'contacts.find',
    'contacts.upsert',
    'contacts.has_sign_ups',
    'contacts.event_facts',
    'contacts.get_stripe_numbers',
    'channels.message_opens',
    'conversations.playbook_replies',
    'knowledge.recall',
    'contacts.can_send',
    'reach.get_balance',
    'reach.reserve_balance',
    'reach.settle_balance',
    // The flow engine's send step sends through `channels`; a step that needs a package that is not there
    // is skipped and the run says so.
    'channels.list_lines',
    'channels.list_domains',
    'channels.send',
    // The tag, update and alert steps ask `contacts` and `conversations` the same way (C-067). Until
    // `conversations` offers an alert (C-024) the alert step leaves a plain note on the run.
    'contacts.add_tag',
    'contacts.update_person',
    'conversations.alert',
    // A send step asks `contacts` for the link at an email's foot, and `reach` for the business's name, which
    // fills `{product}` and names the sender on the preferences page (C-069). Both are optional.
    'contacts.preference_link',
    'reach.get_site',
    // A layout is per domain and a signature may be a line's (C-088): `channels` says which domains and lines are
    // the workspace's own, and which address is on which domain. Optional.
    'channels.list_domains',
    // An update asks `contacts` who it goes to (the people who fit its filter and agreed to its topic, with their zones)
    // and which topics are the workspace's own, and `reach` for the business's voice; all optional (C-013).
    'contacts.audience',
    'contacts.get_topics',
    // The results of a sent update are rolled up from `channels`' message status: the emails that went, and what came
    // in on the line since (C-016). Optional: without it the results keep the counts they had.
    'channels.list_messages',
    // An update's replies are listed by `conversations`, which links each to what it answered (C-023). Optional.
    'conversations.list_replies',
    // Reach's pause says where to write to Reach's team, and tells the owner by push (C-130). Both optional.
    'reach.get_support',
    'conversations.alert_paused_by_reach',
    // A confirmed place on her waitlist records `waitlist_joined` (C-136). Optional.
    'contacts.record_start',
  ],
  entities: [
    GateDecisionEntity,
    PostalAddressEntity,
    WeeklyLimitEntity,
    FlowEntity,
    StepEntity,
    RunEntity,
    RunStepEntity,
    TemplateEntity,
    TemplateVersionEntity,
    LayoutEntity,
    SignatureEntity,
    UpdateEntity,
    UpdateAudienceEntity,
    UpdateDeliveryEntity,
    UpdateResultEntity,
    SendPauseEntity,
    PlaybookTemplateEntity,
    WaitlistEntity,
    WaitlistEntryEntity,
    PendingEntity,
    SendRequestEntity,
  ],
  migrations,
  routes: [
    ...routes,
    ...flowRoutes,
    ...triggerRoutes,
    ...recipeRoutes,
    ...playbookRoutes,
    ...onceRoutes,
    ...starterRoutes,
    ...templateRoutes,
    ...lookRoutes,
    ...updateRoutes,
    ...resultsRoutes,
    ...sendingRoutes,
    ...replyRoutes,
    ...waitlistRoutes,
    ...waitingRoutes,
    ...sendRoutes,
  ],
  // "Sentence to recipe" (C-068): the owner's sentence in, a trigger and steps out, from fixed lists only.
  // "Write newsletters" (C-013): what she wants to tell people, a release note and her business's voice in, an update's words out.
  purposes: [sentenceToRecipe, writeNewsletter, writeWelcomeSeries],
  // Each run's next step goes on the worker, so a wait never holds anything and a retry is safe.
  // `flows.update_finish` closes an update when its last copy is done (C-015): it settles the money and says sent.
  // `flows.take_pending` (C-135) is the worker's own job, every minute: it starts the runs of the
  // events her product sent and wakes the runs handed on, as the product, which a request can't.
  // `flows.forget_sends` (C-137) deletes what her product asked to send once it is 30 days old.
  jobs: [
    runJob,
    finishJob,
    waitlistMailJob,
    takePendingJob,
    takeNowJob,
    sendOneJob,
    forgetSendsJob,
  ],
  // Records the events the business's product sends, by answering `contacts`' hook point for each event
  // received; `flows.take_pending` starts their flows. Skipped where `contacts` is not there.
  contributes: [...privacy, forgetting, answerEvents],
  catalog: {
    en: {
      ...en,
      ...flowEn,
      ...recipeEn,
      ...templateEn,
      ...lookEn,
      ...updateEn,
      ...playbookEn,
      ...nudgeEn,
      ...onceEn,
      ...welcomeEn,
      ...waitlistEn,
      ...sendEn,
    },
    es: {
      ...es,
      ...flowEs,
      ...recipeEs,
      ...templateEs,
      ...lookEs,
      ...updateEs,
      ...playbookEs,
      ...nudgeEs,
      ...onceEs,
      ...welcomeEs,
      ...waitlistEs,
      ...sendEs,
    },
  },
});
