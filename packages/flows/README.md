# flows

The one gate every send passes, on any channel and by any way (a reply, an update, a flow). More of
`flows` (the engine, templates, triggers) arrives in later changes; this is the gate.

## What it does

`flows.gate_check` takes a message and the people it is for, and says for each person **send**, **skip**
or **hold**, with the reason in plain words (in the language of the call) and each check that led to it.
It keeps every decision in `flows_gate_decision`, so a send can always say why it was or was not sent.

Checks, in order, stopping at the first that does not say send:

1. **Consent** for the channel and the topic, asked of `contacts` by key (`contacts.can_send`). No answer
   is never a yes. A stop covers every channel and topic. Without `contacts` everyone is **held**, never
   sent unchecked.
2. **Fatigue** (C-063, marketing email): see "Too many emails, spam signals and the postal address".
3. **Content**: a marketing email must carry its unsubscribe link in its words (an `https` link), a
   marketing text the STOP line ("Reply STOP to opt out"). Without it the message is **held** until its
   sender adds it.
4. **Spam signals** and 5. **Postal address** (C-063, marketing email): the same section.
6. **Quiet hours**: 9 pm to 8 am where the person is, from their time zone (their file or event, else their
   phone's US area code, else the business's own, which the result names). A later send is **held** with
   `until`, the next 8 am there.
7. **A new workspace's daily limit** (C-096, marketing email, only when it holds): see "A new workspace's daily
   limit".
8. **Cost** (C-062), once for the whole message, for everyone still to be sent to. See "What it costs".

A person who will not be sent to at all (no yes, a stop, nobody by that ID, too many emails this week) is
**skipped** at their check, not held for the morning.

## Too many emails, spam signals and the postal address

Three checks (C-063) are about **marketing email**. A receipt, a sign-in code or a password reset is not
held back for them, a text has its own rules, and they leave no row for anything else.

- **Fatigue** (`fatigue`), per person: the person's emails from the business in the last 7 days before
  `at` are counted from the gate's own record. Every send goes through the gate, and
  `flows.gate_settle` keeps one row for each person a message went to (`costTaken`, or `costSent` when
  nothing was taken: a free send, or no `reach`). The rows of other messages with the person, in the
  window, on the email channel, are counted; a look at a message, or one that was held and never went,
  leaves no such row, and the message being checked is not counted against itself. A person who already
  has the limit is **skipped** this time (`fatigueAtLimit`) and gets the next one. The limit is the
  owner's setting, `weeklyLimit` on the call (1 to 50, **5** to start); the caller passes it, since
  the screen that sets it is its own change. It asks no other package, so it needs no grant.
- **Spam signals** (`spam`), once for the message: fixed rules over the new `message.subject` and the
  words: a word of four or more letters in capitals, or `!!`, in the subject; a phrase such as "free
  money", "act now", "100% free" or "winner"; a link through a shortener (bit.ly, tinyurl.com, t.co,
  goo.gl, ow.ly, is.gd, buff.ly, cutt.ly, rebrand.ly). The email is **held** (`spamFound`) and the sentence
  says what was found and the fix. (A missing unsubscribe link is the content check's.)
- **Postal address** (`postal`), once for the message: the law asks for it at the bottom of every
  marketing email. Until it is saved the email is **held** (`postalMissing`). The answer's
  `postalAddress` is what goes in the footer of every email (empty until saved).

The address is one row for each workspace, `flows_postal_address`. `GET` and `PUT`
`/v1/ext/flows/postal-address` (`flows.get_postal_address`, `flows.set_postal_address`) read and save it,
for the app's `/more/settings/postal-address`; it goes out with the account's data and is deleted with it.

## A new workspace's daily limit (C-096)

One business's first sends must not hurt its sending reputation (each workspace sends as its own SES tenant),
so a new workspace sends fewer marketing emails a day until it has proved it sends cleanly. The limit is in the
gate (`daily.ts`), so every send, whoever makes it, passes it.

- **The limit:** `NEW_DAILY_LIMIT`, **50** marketing emails in any 24 hours (a rolling window ending at the
  call's `at`, not a calendar day, so it needs no time zone). It counts every email the workspace sent in that
  time, from the rows `flows.gate_settle` keeps (`costTaken`, `costSent`; the email channel only), a receipt
  included, and the earlier copies of the same update. The person being checked is not counted against
  themselves: their own row under the same `ref` is left out, as fatigue does.
- **What "sent cleanly" means:** `CLEAN_EMAILS`, **500** emails sent with no pause on bounces and spam marks since.
  Only the workspace's send rows are counted (any channel), from the moment its last pause was resumed
  (`flows_send_pause.resumed_at`, C-016), or from the start when it never was paused.
- **How it ends:** at the 500th email the workspace is not new any more, and the check says nothing again.
  It starts over, and the workspace is new again, when a pause is resumed: what it sent before does not count
  as clean. At 50 a day that takes ten days at the soonest.
- **What it does:** past the limit the email is **held** (`daily`, `dailyAtLimit`) with `until`, the moment the
  oldest email counted leaves the 24 hours. The callers wait for a hold that has a time and ask again then (an
  update's copy, a flow's run, as they do for quiet hours), so nothing needs a person. In a call with several
  people the first up to the room go and the rest are held, in order. A receipt, a sign-in code or a password
  reset is never held by it, and the check leaves no row when there is room.
- **Not a lock:** two copies that go at the very same moment may each see room, so a few more than 50 can go.
  Nothing is asked of another package, so no grant changes. The migration (`0013`) only lets
  `flows_gate_decision` hold the check and its one reason.

## What it costs

Every email costs the same, whatever sends it: what it costs us plus 20% (`MARKUP_PERCENT`, Q19), $0.10 per 1,000
and 20%, which is 0.012 of a cent (`PRICE` in `cost.ts`, in thousandths of a cent so nothing is a
fraction: 12). It shows as "about $0.0001". Emails add up in **one running total for the account**, and
a cent leaves the balance each time the total reaches one (`centsTaken`); 84 emails reach the first
cent. The markup is this package's own copy: a test in `apps/api` pins it equal to `channels`' and `reach`'s.
The answer's `cost` says the **most it can take** (`atMostCents`, the emails' share of a cent rounded
up): never less than what is taken, whatever the total already holds.

The balance is `reach`'s, asked by key (`reach.get_balance`, `reach.reserve_balance`,
`reach.settle_balance`); `flows` keeps no money and installs nothing of Reach. Without `reach` the
cost check says `costNotMetered` and the send goes. The price is the table's: `channels.quote` is not
asked, because it needs a line and the owner's price is one for every email (its number is the same,
`EMAIL_COST_CENTS`). A channel with no price yet (texts) is held (`costNoPrice`), never sent unpriced.

- **A look** (the default) asks the balance and says the cost, and takes nothing: `costWithin`.
- **`hold: true`** (a scheduled or real send) holds the most it can take under the message's `ref`, so
  asking again holds once: `costHeld`. The first sends to her own address (`toSelf: true`) are free:
  `costFree`.
- **Short of the balance**, the whole message is held, never part-sent: `costShort`, with how much is
  missing. At **$0.00** every message waits (`costZero`), receipts and sign-in codes too. If `reach`
  would not answer (a call held for a person) everyone waits (`costUnchecked`).
- **`flows.gate_settle`** `{ ref, people }` when it has gone: the emails of `people` join the running
  total, the cents that total reached are taken from the hold (never more than was held) and the rest
  is given back; nobody sent gives it all back. Settling again changes nothing. The emails are kept as
  `costTaken` rows on `flows_gate_decision`, which is also how the running total is counted; free sends
  add nothing to it, and neither do sends with no `reach` to take from: those are kept as `costSent`
  rows (C-063), once for each message, so every send is counted for fatigue.
- The answer says why in a sentence (`cost.text`, English and Spanish), and each sendable person's
  `checks` ends with the cost.

## Transactional messages

A flow marks a receipt, a sign-in code or a password reset `transactional`. The gate lets it skip marketing
consent, the unsubscribe link and quiet hours. What a stop means for it depends on the channel, and the
answer's reason says which rule applied:

- **Email:** a stop from everything ends marketing only. The receipt, sign-in code or password reset still
  goes (`consentTransactionalAfterStop`), as C-064's pages and the Home pause banner say.
- **Texts:** a STOP reply stops every text, transactional ones included, as the law requires
  (`consentStoppedText`, skipped).
- A marketing send to the same person is skipped on either channel (`consentStopped`).

If a message marked transactional is about a marketing content type (`newsletter`, `offer`, `promotion`,
`update`, `win-back`), it is marketing in disguise and is checked as marketing, stop included; the answer
says `treatedAsMarketing`.

## Flows (the engine)

A flow is an ordered list of typed steps (`wait`, `decide`, `send`, `tag`, `update`, `alert`), never a graph, and a draft until it is
turned on. A run of a flow is for one person or one event: `flows.start` (flow, subject, `ref`?, `data`?) queues
it, and the worker (`flows.run`) runs its steps one after another. Each step is kept once with its result and its
reason in plain words (`GET /v1/ext/flows/runs/:id`), so a retry never does a thing twice.

- **Waiting.** A `wait` step waits for minutes, until a time, or for an event (with a time it gives up at).
  `flows.signal` (subject, event) wakes the runs waiting for that event.
- **Sending.** A `send` step passes the gate first, with its cost held, then sends through `channels` on the
  workspace's own line for the channel. A skip is said and the run goes on; a hold for quiet hours waits for
  8 am; any other hold stops the run (`held`) with the gate's reason.
- **Deciding.** A `decide` step is a rule: a value the starter gave, or a tag the person has; go on or end the run.
- **Tagging.** A `tag` step (`{ tag }`) puts the tag on the person through `contacts.add_tag`; the same tag again
  changes nothing.
- **Updating.** An `update` step (`{ field: 'name' | 'zone', value }`) writes one detail of the person through
  `contacts.update_person`; a time zone must be one `Intl` knows, checked when the flow is made, and it counts as
  given, so it wins over a guess from a phone number. The stage (lifecycle) is not a field yet: C-058 adds it to
  `contacts`, and this step takes it then.
- **Alerting.** An `alert` step (`{ text }`: the owner's own few words) asks `conversations.alert` by key with
  `{ text, ref, personId? }` (the ref is the run and the step, so a retry never alerts twice). `conversations` offers
  it since C-024 (a push to the team's phones that never carries the words); without it the run keeps a plain
  note, `alertNoted` ("Noted for the team: …"), which is what the team reads on the run; with it the step says
  `alerted`. The note needs no one signed in; the call does.
- **The person's timeline.** A `send` puts the person's ID on the message it hands `channels`, which is how a
  message belongs to the person's timeline.
- **Missing packages.** `contacts`, `channels` and `conversations` are asked by key and each is optional: a step
  that needs one that is not there (or does not offer the action) is skipped, and the run says which. The alert
  is the exception: it leaves its note.

### What starts a flow (triggers)

A flow's trigger is one of three kinds, set with `create_flow` or `PUT /v1/ext/flows/flows/:id/trigger`:

- **`manual`** (the default): a person or a package calls `flows.start`. Any flow that is on can be started this way, whatever its trigger.
- **`event`** (`{ kind: 'event', event: 'signed_up' }`): an event the business's product sends through `contacts`. `contacts` hands each event it takes to its hook point `contacts.event_taken` (name, person, event ID, time), in the write that took it, and `flows` answers it by name in `contributes` (no import; where `contacts` is not there the answer is skipped, so `flows` still works alone). For every flow that is on and waits for that name it starts a run for the person the event is about, and it wakes the runs of that person that wait (`wait` step) for it. BuffCore's own `contacts.event_received` carries IDs, never text, so it cannot carry the name, and a subscriber on it would make `contacts` a must for `flows`. The same event twice (same name, person and time) is one run for each flow: the run's `ref` is those three. **No one is signed in for such a run** (only the product's key was): the other packages refuse its calls, so a step that must ask `contacts` or `channels` is skipped with the reason `noAccess` and the run goes on. Until BuffCore lets a job act for an account, an event-started flow can wait, decide on what the event gave and end, but not look up the person or send.
- **`time`** (`{ kind: 'time', at: '09:00', when }`): on the wall clock of the person it is about, so in their own time zone. `when` is `{ kind: 'once', on: '2026-12-01' }`, `{ kind: 'weekly', day: 'mon' }` or `{ kind: 'relative', days: -3, from }` (days after a date, before it when negative; `from` is a day, or `{ data: 'trialEnds' }` for a date the caller gives for each person). `flows.schedule` (flow, person, `data`?) puts a person on it: it asks `contacts` for their zone, finds their next time, and queues a run that waits for it (the ref is the person and the day, so asking twice is one run). When it comes the flow must still be on and still start at a time, or the run ends before its first step. A weekly flow queues the next week's run as each one starts.

A trigger always names the person it is about, so the gate can check consent and time zone: an event's subject, or the person put on a time. Message arrives (C-019) and stage changes (C-083) are added with their own changes.

### Recipes: what the owner sees (C-068)

The app's Flows screens show a flow as a short recipe (when, then steps), never a canvas, and they read and write only these routes, all the owner's own (a member signed in; closed to machines and the AI):

- `GET /v1/ext/flows/flows` (`list_flows`) and `GET …/flows/:id` (`get_flow`): each flow with its trigger, steps in order, state and **counts** (`inIt`, `finished`, `held`, `sent`: counts of runs and of sends, never names).
- `GET …/flows/:id/people` (`get_flow_people`): who is in it and who finished, by name, the latest 30 of each and the rest counted. Names are asked of `contacts` by key, one at a time, each an audited read; without `contacts` the names are empty. Replies are not kept anywhere yet, so there is no "replied".
- `PUT …/flows/:id` (`update_flow`): the name, the trigger, or the **whole list** of steps (it replaces them). The flow keeps its state, and a run goes on from the place it is at (a run keeps what its steps did by place, so a changed list never loses history).
- `GET …/recipes` (`get_recipe_choices`): the starting points (`welcome`, `trial`, `thanks`), the messages a send step starts from (`welcome`, `trial_ended`, `trial_followup`, `thanks`) and the events a flow may start from (`signed_up`, `trial_ended`, `order_paid`), in the language of the call.
- `POST …/recipes` (`make_recipe`): `{ starter }` or `{ sentence }` in; `{ understood, name, trigger, steps }` out. **Nothing is saved.** The owner checks it and confirms with `create_flow` (a draft) and turns it on with `set_flow_state`.

**The sentence is read by BuffCore's `ai` module** (purpose `flows.sentence_to_recipe`, class `flows`, which is in `apps/api/src/ai.ts` with its profile, fixture and test set). It answers a flat `{ understood, event, steps: [{ kind, value }] }` where each value is one of the fixed choices: an event name or `none`; a wait of `1d`, `2d`, `3d` or `1w`; a message name; a tag; or "tell the team". The code writes the steps from those picks, so **the AI never writes a message, an address, a time or a rule**; a value outside the lists makes the answer unusable. Whenever the AI is off, over its cap, refuses the sentence (an email address or phone number in it is never given to it) or does not understand it, `understood` is `false` with no steps, and the app asks the owner to choose a starting point. The messages in a recipe are plain starting words in `locales/recipe-*` that the owner changes in the template (C-069); a send step made here has no unsubscribe link yet, so the gate holds a marketing send until the link is given to the step.

## Templates (C-069)

A template is what a message says, for one purpose (`sales`, `newsletter`, `transactional`, `support`,
`updates`) and a channel: `flows_template` (purpose, channel, name, the line the owner chose, the version in use)
and `flows_template_version` (number, subject, body, the variables the words name, the owner's word for an empty
one, when it was saved). Each save is a new version, numbered from 1 and never changed; the owner chooses which a
flow uses and can go back (`PUT /templates/:id/current`). Routes are the owner's own, closed to machines and the
AI: `list_templates`, `get_template`, `create_template`, `update_template` (name, purpose, line), `save_template_version`,
`use_template_version` and `test_send_template`. `flows-extension/template-page` holds the pure part (which variables
the words name, how each would fill, the words with the values put in), so a preview in the app and a real send say the
same, and `flows-extension/template-contract` the routes.

- **Variables** are written `{first name}`; the known ones are `first name`, `plan name` (person), `order total`,
  `reset link`, `code` (event) and `product` (the business's name from `reach.get_site`). A value the event gave a run
  (its `data`, by the variable's name) wins over the person's record and the business. A name that is no variable is
  refused when the template is saved (400, naming it).
- **A send step uses a template** with `{ channel, template, templateVersion?, topic?, contentType? }` in place of its
  own `subject` and `body` (the recipe's fixed messages keep theirs). Without `templateVersion` it uses the version
  the owner chose. The template's channel, purpose and line win: a `transactional` template is sent as transactional,
  on the line it names when that line can send (else the workspace's own). A template or version that is not there
  skips the step (`noTemplate`). **A variable with no value holds the run** (`variableEmpty`, naming it) instead of
  sending a gap, unless the owner gave a word to use, which fills it. The step keeps the template and version it sent
  from, so a template says what it last sent (`last`) and how many it has sent; a template says which flows use it.
- **The link at an email's foot.** A send step with no `unsubscribeLink` of its own asks `contacts.preference_link` for
  this person and this message and adds the link, made whole with the app's own address (`APE_APP_URL`), as its last
  line: "Unsubscribe or choose what you get" for marketing, "Choose which emails you get from us" for a receipt, a
  sign-in code or a reset (a transactional email never says unsubscribe). A flow's marketing send is no longer held
  for lacking a link. Where `contacts` cannot make one, a marketing email is held by the gate as before. A text has no
  link: its STOP line is the owner's own.
- **Marketing in disguise.** The gate's rule is the same: a transactional message the step says is about a marketing
  content type (`contentType`) is treated as marketing, with consent, fatigue and an unsubscribe.
- **A test** goes to the signed-in member's own address only (`test_send_template`), with a made-up person, the words
  she is editing or those in use, and the business's name. It passes the gate's cost and spam checks (the first sends
  to her own address are free); its consent, quiet-hours and postal-address checks are about her people, so they do not
  apply to her own address. Only an email can be tested. It answers `held`, with why, when a check says wait.
- **Not here yet.** A flow an event started cannot send, because no one is signed in for it (friction 53).

## Layouts and signatures (C-088)

A layout is the brand frame of the emails sent from the lines on one domain: `flows_layout` (the domain's ID or none
for the shared address, a name, how bold the frame is, whether the logo shows and where it comes from, the logo file's
name). A domain nobody has changed uses the default, drawn from the site profile (the business's name, a plain frame),
so setup needs nothing. A signature is the words that end an email: `flows_signature` (a person or a line, and the
body). A line's own signature wins on that line; else its owner's. Routes are the owner's own, closed to machines and
the AI: `get_look` (a layout for the shared address and each domain, with the addresses it frames; the caller's
signature and one for each email line), `save_layout` and `save_signature` (nobody signs for another person), and
`frame_email`, which other packages ask by key before they send. `flows-extension/look-contract` holds the routes.

- **Every email ends the same way.** A flow's send step, a template's test and `frame_email` put, after the words,
  the signature, the AI disclosure line (nothing sets it yet: it waits for C-076's setting, and `Frame.disclosure` is
  its place), the business's postal address and then the link at the foot (`contacts.preference_link`). "Sent with …"
  is the host's own line, which `channels` adds under every email from the app's `channels.footer` setting, so `flows`
  says nothing about the host. A text has no frame.
- **The workspace's own.** A layout's domain and a signature's line are asked of `channels` by key
  (`channels.list_domains`, `channels.list_lines`, the first page of each): another workspace's ID, or any ID where
  `channels` is not there, is refused (400) and nothing is stored. A person's signature is the caller's own (403
  otherwise). `frame_email` refuses a line that is not the workspace's the same way.
- **Colors and logo.** Mail is plain text through `channels`, so a layout's bar, colors and logo are drawn in the app's
  preview and wait for email that can carry them; what reaches the person today is the signature and the footer.

## Updates (C-013)

An update is what the owner wants to tell her people ("Tell my beta users the CSV export is live."). `start_update`
takes her words and the release note she may paste, picks the audience, the line and the time, has the AI draft the
email, and keeps it as a draft: nothing is sent, scheduled or charged here (scheduling and sending are C-015, the
card's cost and checks are C-014). Tables `flows_update` (her words, the note, the draft, the line, the channel, the
topic, when it goes, the template it started from, the flow it is, and where it stands) and `flows_update_audience`
(the filter, the topic and the counts). Routes are the owner's own, closed to machines and the AI: `list_updates`,
`start_update`, `get_update`, `change_update` and `get_update_people`. `flows-extension/update-contract` holds them.

- **The audience is a filter and a topic, never a list.** The filter is a tag (her beta users when anyone has the tag,
  else everyone) and the topic is Product updates to start with. Who it reaches is asked of `contacts.audience` by key
  each time (the people who fit the filter and agreed to the topic by email, a page of a hundred at a time); only
  counts are kept, with where the time zones of those people came from (their file, their phone's area code, or the
  business's own) and which zones they are in. Without `contacts` the audience is nobody.
- **Tomorrow at 10 am is on each person's own clock.** `get_update` says when 10 am first arrives anywhere and when it
  last does, from the zones, so the card can say what Undo can still stop. "Tomorrow" is counted on the UTC calendar
  until the business's own zone is on the site profile. She may choose right now instead.
- **"Write newsletters" (`flows.write_newsletter`)**, through BuffCore's ai module, writes the subject and body from
  what she typed, the release note, what Reach understood of her business (asked of `reach` by key) and the shape of
  her newest newsletter or updates template (its variables filled in a neutral way, so none is left in the draft). An
  address or a phone number in what she typed is refused by the gateway, an answer with a `{variable}` in it fails its
  check, and the AI being off gives no answer: each of these gives a plain draft from her own words.
- **An update is a broadcast, which is a flow.** Each update makes a draft flow (source `update`, kept off her list of
  flows): the time is its trigger (once, tomorrow at 10:00, or a person starting it) and the message is its one send
  step, kept in step each time she changes the words, the time or the topic. It names no line, as no flow does; the
  line she chose is kept on the update for C-015 to send from.
- **The workspace's own.** The line is asked of `channels` and must be one of the workspace's own email lines; the
  topic is asked of `contacts` (`contacts.get_topics`) and must be one of its own; the template is found by account.
  Another workspace's answers 400 (or 404 for an update or a template) and nothing is stored. An update past a draft
  cannot be changed here (409).

## The update's card (C-014)

`get_update_card` (`GET /v1/ext/flows/updates/:id/card`, the owner's own, closed to machines and the AI) is the look
the card shows before she approves: who it reaches, each check the gate runs for it, and what it costs. **A look takes
nothing and keeps nothing**: no hold on the balance and no row in `flows_gate_decision` (holding the cost and sending
are C-015's). It answers `{ total, agreed, fatigued, limit, reach, tooMany, share, checks, cost, address, ready }`.

- **Who it reaches.** `total` fit the filter and `agreed` also agreed to the topic (both are `contacts`' own answer,
  asked now). Those who have not agreed are skipped. **Too many never agreed** (more than `share`, a quarter, of her
  people: `TOO_MANY_SHARE`) means it is **not sent at all**: `tooMany`, `reach` 0 and a cost of nothing. `fatigued` are
  the people already at the weekly limit (`limit`, 5 until the screen that sets it exists), who are skipped this time
  and get the next one; `reach` is `agreed` less them.
- **The checks**, each `pass`, `warning` or `blocked`, in the order the card shows them: `consent`, `quiet-hours`,
  `fatigue`, `spam`, `content` (the unsubscribe link) and `postal`. They are **the gate's own steps** (the same
  functions `gate_check` runs, so the same verdicts and sentences, in the language of the call): spam signals in the
  subject and words (`found` says which), the unsubscribe link made by `contacts.preference_link` for the first person
  it reaches (it blocks when `contacts` cannot make one), and the postal address. It does not call `gate_check` itself,
  because that asks `contacts` twice for each person and keeps a row for every check; a look should do neither. Fatigue
  is counted for everyone in one question (`atLimitAmong`). Quiet hours are a rule each person's send keeps, so on the
  card they always pass and say so; the gate holds the send for the night where a person is, when it goes. A check that
  holds the send in the gate (spam, a missing link, a missing address) is `blocked` here too, so what the card says is
  what the gate would do.
- **The cost** is the gate's own `cost` answer for `reach` emails, asked with nothing held: the most it can take
  (`atMostCents`), the balance, `shortCents` when the balance falls short, and the sentence. **Without `reach` it is not
  metered** (`metered: false`): the card says so and nothing is short. `ready` is true when someone gets it, no check is
  blocked and the balance covers it.

## Schedule, send and undo (C-015)

`send_update` (`POST /v1/ext/flows/updates/:id/send`), `undo_update` (`…/undo`) and `release_update` (`…/release`),
all the owner's own and closed to machines and the AI, take an update from a draft to the people. Table
`flows_update_delivery` (one row for each person and update, **unique**; the line, the channel, when it is to go, its
status, `channels`' record of the email and its cost in thousandths of a cent) and `flows_update.hold_ref`.
`get_update` says where it stands (`status`) and counts the copies (`copies`, never names).

- **Approving it** (`send_update`, only a draft or an update she undid). Nothing that is blocked goes: too many who never
  agreed, a check that says no (the card's own), no active email line (the update's own line, asked of `channels`):
  409. The money is held **whole** first: the gate's own cost step with `hold: true` for everyone it reaches, under a
  reference new for each go (`update:<id>:<ms>`, also the round its runs belong to), kept the way the gate keeps it so
  `settleSend` finds it. It is `costOf`, not the `gate_check` route: one hold for the whole update, and the route asks
  `contacts` twice for every person, which a request for thousands of people should not. **Short of the balance, the
  update is `held` whole, never part-sent**: nothing is scheduled or taken, and after a top-up `release_update` (one tap)
  tries again and sends it now. Otherwise the update is `scheduled`: its flow (source `update`) is turned on, each person
  who agreed gets a copy and a run at **their own 10 am tomorrow** (their zone, Q8: where tomorrow has already begun
  for them, their next 10 am), or now when it is set to now.
- **Each person's run** is the update's one send step. It does nothing unless the update is still `scheduled`, the run
  is this go's round and the person's copy still waits (so a second tap, a wake that comes twice or a run left over from
  before an Undo cannot send twice: the copy is a unique row that a retry finds `sent`). It finds the person
  (`contacts.find`), puts the draft in her line's frame (signature and postal address, as `flows.frame_email` does) with
  **the person's own link** (`contacts.preference_link`, an unsubscribe link for a marketing email: the app's address)
  at the foot, asks the gate about them **without the cost** (consent, fatigue, words, spam, postal address, quiet
  hours, at that moment: a skip is said, their night waits for 8 am, any other hold needs a person) and sends through
  `channels.send` by key **on the line she chose on the update, or not at all**: a line that is gone or paused skips
  them, never another line. `channels.send` has no way to carry headers yet, so **`List-Unsubscribe` and
  `List-Unsubscribe-Post` do not go out**: the link is in the body (see the change's request).
- **When the provider is down** the send throws; the try is a savepoint that is rolled back, so no half-written record
  of an email that never went is left. The copy is `retrying` and the run waits 5, 15, 60, 180 and then 360 minutes
  (`RETRY_MINUTES`); the card says "The email provider is down". After a day from the first failure it is `failed`
  and the run says `gaveUp`. (Home tells her, from C-016.) The provider's own idempotency key is the job's, so a
  retry after an ambiguous failure is a new key: a duplicate is possible only if the provider delivered and still
  answered with a failure.
- **Undo** (`undo_update`, until it goes): the copies still waiting are `undone`, the flow is a draft again, what it
  held is given back and what already went stays charged (`settleSend` with the people it reached), and the update is
  `undone`, a draft she can change or send again (a new round: the people it already reached are never sent a second
  copy). Each waiting run ends at its time without sending (`undone`). A `held` update has nothing held and is only taken
  back. After the last copy there is nothing to undo (409).
- **Closing it.** Each copy that finishes (sent, skipped, given up) asks a job (`flows.update_finish`) in its own
  transaction to look; when none is left it settles once (`gate_settle`'s `settleSend`: the emails that went join the
  running total, the cents that total reached are taken from the hold and the rest given back) and the update is `sent`.
  If `reach` would not settle yet the job fails and tries again, so the update is not called sent with its money
  unsettled.
- **Where it stands.** `draft`, `scheduled`, `held`, `undone` and `sent` are kept; `sending` (some copies gone, some
  waiting) and `retrying` (any copy waiting on the provider) are told from the copies. The card says what was taken once
  it is sent, and does not measure the balance against a scheduled update again (its money is held).
- **The workspace's own.** The update is found by account (404 for another workspace's), and the line and every ID the
  run reads are asked of `channels` and `contacts` by key. The rows are in her export and are deleted with the account.

## Results and pause on bounces (C-016)

`get_update_results` (`GET /v1/ext/flows/updates/:id/results`), `get_update_result_people` (`…/results/people?kind=`),
`resume_sending` (`POST /v1/ext/flows/sending/resume`) and `home_tile` (`GET /v1/ext/flows/home-tile`), all the owner's own
and closed to machines and the AI, say how a sent update did and keep bad email from going on. Tables
`flows_update_result` (one row of counts for each update) and `flows_send_pause` (one row for each workspace: its
threshold, and whether sending is paused, since when, by which update and with what numbers); `flows_update_delivery` also
keeps what became of each person's email (`outcome`) and whether they wrote back (`replied`).

- **The results are rolled up from `channels`, by key, never from events.** A subscriber on `channels.message_status` would
  make `channels` a must for `flows` (a composition refuses a subscriber on an event nobody declares), so `flows` asks
  instead: `channels.list_messages` for the update's line, newest first, until it is past the oldest of the update's own
  emails (each copy keeps `channels`' record of its email), and for what came in on the line since. Each copy's email is found
  by its ID, so another email on the same line is never counted. The numbers are kept, and read again when they are older
  than five minutes (`RESULTS_FRESH_MINUTES`) on the results screen, on its people lists and on Home's tile. Without `channels`
  the results keep the counts they had.
- **What is counted.** `sent` (the emails that went), `delivered` (an opened or clicked email was delivered too), `opened`,
  `clicked` (a click is an open), `bounced`, `complained` (marked it as spam) and `replied`. **`channels` reports `sent`,
  `delivered`, `bounced` and `complained` today; opens and clicks are counted the day a provider reports them**, until then
  they are zero and the screen offers no list for them. A late `sent` never takes back a delivery. `replied` is a count of
  the people who wrote to the line after the update went, found by their address on the messages that came in; reading what
  they wrote comes with the inbox (C-074, C-023). **There is no opens-by-day line yet**: nothing keeps when an email was
  opened.
- **The pause rule.** More than `bouncedN` in `bouncedPer` sent (5 in 100), or `complaintsN` in `complaintsPer` (1 in 1,000)
  marked as spam, once at least 50 went (`PAUSE_MIN_SENT`: a few bounces in a handful of emails prove nothing), pauses
  sending for the whole workspace, strictly above the threshold, never at it. The threshold is the workspace's own row
  (`flows_send_pause`), with these numbers to start; no screen changes it yet. The rule looks whenever results are read:
  the results screen, Home's tile (the updates of the last week, at most five), and a people list. **Nothing looks on a
  timer**, so an update that crosses it with nobody opening Home or the results is judged at the next look.
- **What a pause stops.** Approving an update is refused (409, "Sending is paused…"; she can still draft). A copy of an update that
  is waiting waits and looks again every 15 minutes (`PAUSE_RECHECK_MINUTES`), so it goes after Resume. A marketing email
  of a flow (not transactional, or transactional about a marketing content type, as the gate counts it) waits the same way.
  A receipt, a sign-in code or a password reset still goes. The card says so as a check of its own (`paused`, `ready` is false)
  with which of her marketing flows wait, and the list of updates names the update whose results say why.
- **Who is never emailed again.** Whoever's email bounced or was marked as spam (`outcome`) is skipped by every later update copy
  and marketing flow step (`suppressed`: "Not sent: an email to this address bounced…"), paused or not, so Resume sends to no
  one who bounced. Their consent in `contacts` is not changed.
- **Resume** lifts the pause and remembers the update whose numbers caused it (`resumedFor`), which is not judged again; a
  later update is judged on its own numbers. Resuming when nothing is paused changes nothing.
- **Home's tile.** `flows.home_tile` answers `paused` (with the update to open) or `gaveUp` (a copy of an update failed after a day
  of the provider being down, in the last three days, with the update whose card says what happened), or nothing. `reach` asks
  it by key and shows it; there is no import between the two.
- **The workspace's own.** Every update is found by account (404 for another workspace's); the pause is a row for the
  workspace and nobody else's resume touches it. The rows are in her export and are deleted with the account.

## Asking it

From another package: `useAction(ctx, 'flows.gate_check', { body: { message, people, at?, hold?, toSelf? } })`,
and handle `done`, `waiting` and `missing`. `at` is when the send would go (a scheduled send gives its time);
without it, now. `hold` holds what it costs (a scheduled or real send); `toSelf` says it is her own address.

```
message: { ref, channel: 'email' | 'text', topic?, transactional?, contentType?, subject?, body, unsubscribeLink? }
people:  contact IDs (at most 1000)
weeklyLimit?: the most marketing emails one person gets in a week (1 to 50, 5 by default)
```

Each person answers `{ person, result, check, reason, text, until, zone, checks }`, and the message answers
`cost` (`{ metered, emails, atMostCents, balanceCents, held, shortCents, text }`, empty when nobody is left
to send to), and `postalAddress`. The later gate change (promises) adds its check to the same list.
