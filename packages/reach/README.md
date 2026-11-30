# reach

`packages/reach` is Reach as a product, written as an extension; this repository is its first
sample product. It holds no outside host.

- **What it understood about the business** (C-002): name, one line, tone and common questions,
  read from a website's text by the AI (`reach.read_website`) or made from three answers, and the
  $2.00 starter credit a read draws on.
- **The first email to yourself** (C-004): `reach.welcome_draft` writes a welcome from that
  profile (the plain welcome in `locales/` is its fallback), `POST /v1/ext/reach/first-email/draft`
  keeps it, and `POST /v1/ext/reach/first-email/send` sends it to the caller's own address and
  nowhere else (Q7), free (Q1). A changed word in the profile throws an unsent draft away; a sent one
  stays.

- **The brain's first documents** (C-030): what the read gave (the business and its tone, and from a
  website the questions people ask) moves into `knowledge` once, asked by key
  (`knowledge.remember`): when the first email is drafted (where setup ends), and when the brain
  first opens (`POST /v1/ext/reach/site/knowledge`), which is how a workspace set up before this
  gets its documents. `knowledge_moved_at` on the profile makes it once, so what she erases or
  changes there never comes back. With no `knowledge` nothing moves and it is asked again.
  `./knows-page` holds the words a document's `source` is kept in (`website`, `answers`,
  `file:<name>`, `sentence`), which the app reads back.
- **The prepaid balance** (C-012): one append-only ledger every cost draws, `reach_balance_entry`.
  A new workspace's ledger begins with the $2.00 starter credit (Q1) the first time anything looks at
  it. The balance is the sum of what every entry moved; it never goes below zero. It is fine, running
  low (under $1.00: a heads-up) or zero (sending stops, and the screen says what still works).
  What exists draws it today: C-002's 1¢ website read, and C-004's first email, which is recorded
  free. The next five sends to her own address are free too (Q1); everything else is metered by
  the packages that send, through the keys below.
- **Adding money** goes through `topup` (C-094 renamed it from `payments`; BuffCore's own
  `@buffcore/payments` takes the real money): `POST /v1/ext/reach/balance/topups` (from $10) opens a
  checkout and answers where to pay, or `unavailable`; when the provider sends her back,
  `POST …/topups/:id/check` asks how it went and, once paid, adds the money once (the checkout's
  id is the entry's reference, so asking twice writes it once). For real money in Stripe's test
  mode (C-094) the product sells one one-off plan per amount (`TOPUP_PLANS`: $10, $20, $50, $100),
  and `creditPaidLine` adds a paid `topup` line once (the entry's reference is `line:<lineId>`); it
  waits on two requests to BuffCore, drafted in `plan/changes/C-094-stripe-checkout.md`.

## What it grants and asks

`reads: ['content', 'contact']`: the business's words, and the owner's own address (from
identity's `findPeople`) and the lines and sends it asks `channels` for. No hosts.

It offers the balance to other packages by key, so `flows` and `channels` meter a send without
installing anything of Reach (with no Reach they answer "missing" and a send is not metered):

| Key | Does |
| --- | --- |
| `reach.get_balance` | What is left, how it is (ok, low, zero), free sends left, and the latest entries. |
| `reach.reserve_balance` | Holds what something will cost before it goes. Answers `reserved` with the hold, or `short` with how much is missing and nothing held (a send is held whole). `toSelf` makes a send to her own address free while the first ones last. The same `reference` answers the same hold. |
| `reach.settle_balance` | Settles a hold with what it really cost, never more than was held; `0` gives it all back. Once per hold. |
| `reach.reverse_balance` | Takes a draw back (a send that bounced and is not charged). Once per draw. |

Amounts are whole cents. A cost under a cent (an email is $0.10 per thousand) is held for the send
as a whole, not per message.

It uses `channels` by key and installs nothing of it: `channels.list_lines`, `channels.add_line`
and `channels.send` through `useAction`. With no `channels`, a send answers `failed`. It uses
`topup` by key the same way (`topup.create_checkout`, `topup.check_checkout`): with no
`topup`, adding money answers `unavailable`. Two holds or draws for the same workspace at the same
moment are taken one after the other (a per-workspace lock), so they can't both pass the balance check. Mail goes from
`<business name>@<shared domain>` (a line of its own per workspace, as an address is unique across
workspaces), with the business name as the sender's name and the owner as the reply address. The
name is the business's on its site profile, else the workspace's public ID:
lowercase letters and digits with single hyphens, accents dropped, at most 40 characters, and `-2`,
`-3` and so on when another workspace has it. A workspace that already has its shared line keeps it.

## What the host sets

`settings.reach.sharedDomain` in the composition: the shared Reach domain mail goes from before a
business has its own domain. The sample product sets a placeholder (`mail.reach.example`) until the
real one exists. `FOOTER` ("Sent with BuffApe Reach", always on, Q12) is exported for the host to
put in `settings.channels.footer`.

`pnpm --filter reach-extension test` runs its own small product and its views; the tests include
the migrations' up → down → up round-trip.

## What home shows (C-005)

`GET /v1/ext/reach/setup/next`, offered as `reach.setup_next`, answers what is done (website read,
first email sent, people in, her own domain) and the one next step, or none when nothing is left
that works yet. It reads its own tables and asks `contacts.audience` (how many people are in,
answered as `{ total }`) and `channels.list_lines` by key; a package that isn't there is skipped,
so with no `contacts` there is no people step. The views are the app's (`HomeView`) and the
console's (`HomeView`); this package holds only the route.
