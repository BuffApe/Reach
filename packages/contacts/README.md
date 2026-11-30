# contacts

Every person a business talks to is one contact: their email addresses and phone numbers (one
primary of each, the one updates go to), their tags ("beta user"), where they came from, and a time
zone with where it came from. It finds the same person written two ways and merges two records into
one, keeping both histories, with an undo for ten minutes. It knows nothing of any product and asks
no other package for anything.

Consent is kept here too, per person, channel and topic (email and texts; newsletter, product
updates, offers and the topics a business adds). Stages come in a later change.

## What it keeps

`contacts_contact` (the person), `contacts_address` (email or phone, with the form two addresses
are compared in), `contacts_tag`, `contacts_merge` (the kept person, the one merged into them,
when, until when it can be undone, and what moved), `contacts_consent` (what a person said about a
channel, or about a topic on a channel) and `contacts_topic` (the topics a business added, and the
words it gave any topic). Names and addresses are marked `contact`.

## Consent (C-007)

BuffCore's consent records are for account holders, not a business's customers, so this keeps its
own. `contacts_consent` is an append-only history: a person agreed, said no, or asked us to stop on
a channel, with where it came from (an import file, a sign-up, a reply or the owner), the file or
message that said it, and when. A change is a new row, never an edit, and the same answer again
writes none. No row means the person has not answered, and that is "unknown": **nothing ever
defaults to yes**, and only an agreement lets a send go.

- **A stop counts everywhere.** A stop said on one channel is written for every channel, takes
  effect at once, and nothing but another stop is written after it: an import or the owner's yes
  never undoes an opt-out. (Only the person can start again, which a later change gives them.)
- **A merged person answers for every record merged into them**, so a stop on either record is a
  stop for the person; undoing the merge gives each record its own history back.
- **`POST /v1/ext/contacts/people/:id/consent { channel, state, source, evidence }`** writes an
  answer (an owner and a teammate; each is an audit line). **`GET /v1/ext/contacts/consent`** counts
  people by answer and channel, and says how many have not answered about email and may be asked,
  and who asked us to stop and never is.
- Each person and each row of the list says where they stand; a person lists both channels with
  their source and date. Deleting or exporting an account includes the whole history.

## What other packages may ask, by key (consent)

- `contacts.can_send` (`{ query: { id, channel, topic? } }`): `{ allowed, state }`. The one check
  every send goes through: allowed only when they agreed to that channel and have not stopped. With
  a `topic` (a key from `get_topics`) they must also have agreed to it. A person we do not know, and
  a topic that is not one of hers, are not allowed. A message with no topic is a reply or a
  transactional message.
- `contacts.audience` with `channel` and `topic`: only the people who may be sent to, and `total`
  counts just those (a topic alone means by email).

## Her own Stripe account (C-110)

The one place `contacts` calls out. She connects her Stripe account read only on Stripe's own page
(Reach never sees her Stripe password or a card), and her customers' names and emails are read only
when she taps Connect Stripe or Read again, then go through the import's review like any file.

- **Routes:** `GET /v1/ext/contacts/stripe` (where it stands), `POST …/stripe/begin` (Stripe's page to go to),
  `POST …/stripe/return` (what she comes back with: `code` and `state`, or `error`), `DELETE …/stripe`
  (disconnect), and `connect_stripe` (the read). The way back is her own screen calling `return_stripe`;
  its `state` is sealed with BuffCore's key and holds her workspace, her ID and a 30-minute deadline.
- **What it keeps:** `contacts_stripe_connection`, one row for each workspace: her account's id and name,
  the token (encrypted, marked sensitive, never shown, logged or exported) and when it was connected and
  last read. Deleting the workspace deletes it; the export says a connection exists and never holds the token.
- **Disconnecting** removes Reach's access at Stripe first and deletes the token only when that worked; her
  people stay, with Stripe as their source.
- **Grant:** `hosts` `connect.stripe.com` and `api.stripe.com`, and the place `api.stripe.com` (customer
  name and email). A person approves it (`ape extension approve-places`).
- **Settings:** `settings.contacts.stripe` is Reach's own Stripe Connect client id and secret, from the
  server's environment (`STRIPE_CONNECT_CLIENT_ID`, `STRIPE_CONNECT_SECRET`), never from code. With neither,
  development and tests use the simulator (made-up customers) and nowhere else can connect. A live-mode
  account is refused anywhere but production.

## Topics (C-059)

A business starts with Newsletter, Product updates and Offers (renamed and described, never
removed) and adds topics of its own (which can be removed, and brought back). What a person said
about a topic on a channel is a row of `contacts_consent` with the topic's key: the same append-only
history, with where and when.

- **Where one stands:** stopped if they stopped (a stop from everything covers every topic and
  channel); else what they said about the channel if it is not a yes; else what they last said about
  the topic, or "hasn't answered". A yes to a topic counts only while they stand agreed to the channel.
- **A file's or an event's "did they agree to email?" counts for Newsletter and Product updates
  only.** Its yes is also written for those two, from the same file or event, unless the person
  already answered the topic themselves. Offers and every topic she adds ask first.
- **Routes:** `GET /topics` and `GET /topics/:key` (who agreed, by name, with where and when; and the
  ask's audience with whom it skips and why), `POST /topics`, `PATCH`, `DELETE` and
  `POST /topics/:key/restore`; `POST /people/:id/consent` takes a `topic`; `GET /people/:id` gives the
  grid. The ask itself sends once the send checks land.

## The pages her people open (C-064)

The link in an email's footer opens one page: choose topics, or stop everything. A double opt-in
email opens "You're confirmed". Neither needs a sign-in. The app shows them at `/u/[token]` and
`/confirmed/[token]` with the business's name and no navigation.

- **The link** (`contacts.preference_link`, `POST /links { id, business, message?, confirms? }`; an
  owner and a teammate, and other packages by key): a random token for one person and one message,
  **in the answer once** and kept only as a sha-256 hash (`contacts_preference_token`: the person, the
  message it came from, the business's name as the sender knew it, the topics a double opt-in
  confirms, when it ends, and when it was used). It is never a person's ID. It works for 90 days.
  `business` is given because this package knows no product: the page carries it from here.
- **Public routes** (`GET /pages/:token`, and `POST` `/topics { on }`, `/stop`, `/undo`, `/confirm`; at
  most 60 a minute from one address): each answers the page as it stands (`state` `open`, `stopped`,
  `expired` or `unknown`, the address, each topic and whether they get it). A token that was never
  ours answers `unknown` with no name and no address, the same for every call, so a guesser learns
  nothing. Opening a page writes nothing: a mail reader that only opens the link confirms nobody.
- **Everything they do is consent history with its source** `page` and the message as evidence, read
  at once by `contacts.can_send` and so by the gate on the next send:
  - **Choose topics:** the ones listed are the ones they want. A topic turned on is a yes to it, and
    a yes to email too when they had not said one; a topic they had said yes to and left off is a no.
    A topic that is not hers is refused.
  - **Stop everything:** every channel not already stopped, which every topic follows. A link that is
    out of date still stops: a stop is never refused for age.
  - **Undo:** takes back a stop **the page wrote**: each channel goes back to what they said before it
    (nothing said before reads as a no), and their topics come back with it. This is the one way a
    stop ends (C-007: "only they can start again"): a `page` answer after a stop stands, an import's,
    an event's and the owner's never do, and a stop from a reply, the owner or an import stays.
  - **Confirm:** writes their yes to email and to the topics the link names, once (`usedAt`); the same
    link again writes nothing, and it never overrides a stop. A link that names no topic is not a
    confirmation link (`unknown`).
- **Out of date:** `expired` changes nothing but a stop. **Export and deletion** hold the links (never
  a token) with the rest.

## Import a spreadsheet (C-008)

The owner drops in a list as text (a `.csv`, or comma, semicolon or tab separated; the first line
names the columns). Nothing is added until she has seen what it would do and starts it.

- **`POST /v1/ext/contacts/imports { file, text }`** keeps the file (`contacts_import_job`, and each row
  as it was read in `contacts_import_row`) and guesses what each column is from its name: email,
  name, phone, signed up on, agreed to email. A column of addresses is found by its cells when no
  name says "email". It answers the columns, and what the import would do: rows, people, duplicates
  folded into one, rows it cannot use (no address, or not an address), how many said yes and how many
  did not answer. **`GET /imports/:id`** reads it again; **`POST /imports/:id/match { header, field }`**
  fixes a column (a meaning belongs to one column); **`POST /imports/:id/start { answer, where }`**
  brings them in on the worker (`contacts.run_import`). An owner and a teammate import; a watcher
  does not. A file is at most 700,000 characters and 10,000 rows.
- **People:** rows that hold the same email or phone, however written, are one person; each person
  goes through the same path as `contacts.upsert`, so someone already in the list gets only what is
  new (their name if they had none, addresses, the tag `beta user`). Origin is the spreadsheet and
  the file's name.
- **Consent comes from the file's column, with the file named as its source:** yes (`yes`, `y`, `true`,
  `1`, `sí`, `subscribed`…) is agreed on email, `no` is not agreed, and `unsubscribed` or `stop` is a
  stop (on every channel). Blank, or anything it does not recognise, is **no answer**: those people
  start on "not yet". Several rows of one person read carefully: a stop beats a no beats a yes.
- **Saying yes for the others is only her choice** (`answer: 'yes'`): then each person who gave no
  answer, and has none on record, is written as agreed by the owner, with her `where` note as the
  evidence (the file's name when she wrote none). `answer: 'unsure'`, the default, writes nothing.
- **An import never overwrites what is on record.** A stop already on record is never written over, by
  the file or by her yes. A recorded answer is never turned into a yes; an import fills in people who
  have not answered, and may turn a yes into a no or a stop. Nothing defaults to yes.
- It runs again safely (a finished import does nothing), and an import's files and rows are in an
  account's export and go with its deletion. The same job and rows are for the Stripe import (C-010).

## Her Stripe customers (C-010)

**`POST /v1/ext/contacts/imports/stripe`** reads her customers (names and emails, never payments)
through a `CustomerReader` and keeps them as an import (`source: 'stripe'`, file `Stripe`, tag `paying`),
one row per customer, in the same job and rows as a spreadsheet. It answers the same import view, so
`GET`, `start` and the worker are the ones above. Nobody is added until she starts it.

- **Who reads:** only the fake reader, in development and tests (`stripe.ts`: made-up customers, none
  real); anywhere else the route answers 409 "Stripe is not connected here yet". A live reader is a
  later change: it calls out, so it declares Stripe's API host in `hosts` and the customer fields it
  reads in `places`, and a person approves them.
- **Matched by email.** A customer whose email is already in her list is the same person: they get
  the tag `paying` (and their name if they had none) and keep their origin and every answer. A new
  customer is added with origin `stripe` and the detail `Stripe`. A customer with no email cannot come
  in: the review names them as Stripe does.
- **The review counts it that way:** `people` are the new ones, `merged` those already there (and
  customers sharing an email), `blank` the new ones (Stripe never says yes), `said` is 0.
- **Consent:** Stripe says nothing about email, so paying is never a yes: new people start on "not
  yet". Her `answer: 'yes'` (with her `where` note, `Stripe` when none) is for the new people only;
  someone already there keeps what they agreed to, and a stop is never overwritten. `result` counts
  the new people's answers.

## Her product's events (C-009)

Her product tells Reach about a sign-up, a payment or a stop, and each becomes a person or an answer.

- **The key.** `POST /v1/ext/contacts/events/source { name }` (an owner or teammate) makes the key her
  product sends with: `rn_` and 48 letters and numbers, **in the answer once** and kept only as a
  sha-256 hash (`contacts_event_source`), with its last four characters to tell it apart. A second
  key waits until the first is stopped (`DELETE /events/source`, at once: the next event is refused).
  `GET /events` answers the key's name and end and the last ten events, newest first, each with its
  name, who it was about, what it said about consent, and when. `POST /events/test` records a test on
  her key; it is about nobody, adds no one, writes no answer and starts nothing.
- **The ingest.** `POST /v1/ext/contacts/events` is public and takes the key in its body (a route
  cannot read headers), at most 300 a minute from one address. Anything wrong with the key (unknown,
  wrong, stopped) is one `401`, so it tells a guesser nothing. The body is
  `{ key, name, at?, person: { email?, phone?, name?, zone? }, consent?: { email?, text? }, properties? }`
  with Zod at the edge: `name` is `signed_up` or `order_paid` (lower case and underscores), `at` is
  never later than now, `properties` are at most twenty names with a number, yes or no, or a short
  word (`[A-Za-z0-9_.:-]`, up to forty): **never free text**.
- **People.** The person goes through `upsertPerson`, as every other way in does: matched by either
  address, never duplicated, and a zone sent with the event is used before any guess (Q8). A new person's
  origin is `events` and the key's name. They get no tag.
- **Consent.** What the event says about each channel (`agreed`, `not-agreed`, `stopped`, or `unknown`)
  is written as new history with the **event as its source** (`source: event`, the event's name as the
  evidence), by the same rules as an import: **a stop counts on every channel** and is written first;
  nothing is written over a stop; a recorded answer is never turned into a yes; it fills in someone
  who had not answered and may turn a yes into a no. `unknown`, or no `consent` at all, writes
  nothing: the person is kept, has "not yet" answered, and is never emailed. **Nothing defaults to yes.**
- **Onward.** Each event is stored (`contacts_event`: the key, the name, the person, what it said, its
  properties, when) and carried on as BuffCore's `contacts.event_received` about the contact, with
  props `event` (the stored event's ID), `source` (the key's), `created` and `stopped`, in the same
  transaction as the write, so `flows` can start from it. A refused event stores and carries
  nothing. The account's export holds the keys (their end only) and every event; deleting it removes both.

## Time zone (Q8)

From the spreadsheet column or product event when there is one (`from: 'file'`), else a guess from
the area code of a US phone number (`'area-code'`), else the business's own (`'business'`). A later
source replaces an earlier one only when it is worth more. The business's own zone is the host's
setting, `settings: { contacts: { zone } }` in `defineApp`, America/New_York when it gives none; a
workspace has no zone of its own yet, and `businessZone` in `src/zone.ts` is the one place to read it
from when it does.

## Merge

`POST /v1/ext/contacts/people/:id/merge { otherId }` keeps the person in the path. The other record
stays, pointing at them, so both histories are kept; its addresses (all but one the kept person
holds already) and tags join the kept person, whose primary addresses stay the ones updates go to
(an address of a channel they had none of becomes their primary). A person merged away answers as
the one they became. `POST /v1/ext/contacts/merges/:id/undo` puts every bit back for ten minutes;
it is refused later, a second time, or after the kept person was merged into someone else.

## What other packages may ask, by key

- `contacts.find` (`{ query: { id | email | phone } }`): `{ id, name, email, phone, tags }`, every
  field empty when nobody matches.
- `contacts.upsert`: add a person by email or phone, or add what is new to the one who holds either.
- `contacts.audience` (`{ query: { limit, cursor, q, tag, channel } }`): `{ items, nextCursor,
  total }`, the people for a search and a tag, each with where they stand on email. Without a
  `channel` it does not say who may be sent to.

Roles (Q9): the host's Owner and a `teammate` change people; any other member only reads.

## Using it

Add it with `pnpm ape add ./packages/contacts` (or its name from a catalog). It reads `contact` and
calls no host. The app's People screens import `contacts-extension/contract`.
