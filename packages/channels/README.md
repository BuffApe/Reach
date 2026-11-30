# channels

Lines a business talks through, and the messages sent and received on them, behind one adapter
contract. It knows nothing of any product: another app can add it alone.

- **A line** has a kind (an email address; later a phone number, push, in-app), what it can do
  (`voice`, `texts`, `both`, `receive_only`; `texts` is written messages), a purpose, an owner (a
  person for now), hours, and a private-codes flag that keeps a login-code line's messages to its
  owner. `GET …/lines/:id` reads one; `PATCH …/lines/:id` changes its purpose or hours (only what is
  sent), and only its owner may.
- **A message** has a line, a channel, a direction, an optional person reference, a body, a status
  (`queued`, `sent`, `delivered`, `bounced`, `complained`; `received` for what came in), the
  provider's id and what the send cost, in cents (a fraction of one for an email).
- **An adapter** (`src/adapter.ts`) is what every channel implements: `normalize`, `cost`, `send`,
  `receive`, its `capabilities` and the `consent` kind it needs. A new channel is a new adapter and
  nothing else (`registerAdapter`). The email adapter is a simulator: nothing leaves the process.
  `bounce@…` bounces and `complaint@…` complains; everything else is delivered.

- **A domain** (`channels_domain`) is a name an account sends from, and the records the email
  service gave for it (`channels_domain_record`, C-097), in the order they are shown. Each has a
  `purpose` (`sign`, `bounces`, `allowed`, `policy`), a type (`CNAME`, `MX`, `TXT`), a name and a
  value exactly as it is pasted, and is `pending`, `ready` or `wrong`; so is the domain (ready when
  every record is and the service agrees, wrong when any is). A record missing for less than an hour
  is `pending`; with another value, or missing for longer, it is `wrong`. One name belongs to one
  account. `POST /v1/ext/channels/domains` names one, `…/domains/:id/check` looks for the records now,
  `GET …/domains` lists them, and `…/domains/:id/addresses` adds an address on a ready domain
  (`hello`, `support`, her own name) as an email line the caller owns.
- **Where the records come from** is a `RecordSource` (`src/record-source.ts`), set once with
  `setRecordSource`. With Amazon SES it gives six: three DKIM CNAMEs that sign, the MAIL FROM MX
  and SPF that catch bounces, and Reach's own DMARC, and it says whether the domain is verified
  (`check`). A mail server by SMTP, the default, gives none of its own: its SPF has no value (it is
  the provider's, so Reach only looks for a `v=spf1`) and DMARC is Reach's; no verdict. The domain
  keeps the service that gave its records. `FakeRecordSource` is SES's six, made up, for development
  and tests. SES's source is not plugged in yet: see plan/changes/C-097 ("Waits for BuffCore").
- **Mail to her own domain** (C-101) comes in to Reach on the whole domain or on a subdomain that is
  Reach's alone. `POST …/domains/:id/receive` (the Owner's) asks for it and answers the MX record
  the email service's `RecordSource.receive` gives (a source without it keeps its own mail, as a
  mail server by SMTP does), `GET …/domains/:id/mail` says where the domain's mail goes today, and
  `POST …/domains/:id/catch-all` turns "Catch everything else" on or off. Two more kinds of row
  live in `channels_domain_record` beside the records for sending: `receive` (the MX, with `since`
  and what the last check `found`) and `undo` (each mail record of the provider she replaced, kept
  because real DNS no longer has it). The domain's check looks for the MX too but never lets it
  decide whether sending is ready: it is right when it is there and no other mail record is beside
  it, not seen yet for an hour, then wrong. A subdomain is one plain name the sending records do not
  use. Inbound mail finds a line by its address, on the subdomain too; an address nobody made lands
  in the team's first shared address with the catch-all on, and otherwise is bounced to a sender the
  provider confirmed (`src/inbound-route.ts`, `src/bounce.ts`). A line on a subdomain domain sends
  from the main domain with a Reply-To on the subdomain.
- **The checker** asks a small interface (`Dns` in `src/dns.ts`), never a server: the fake DNS
  finds every record at once, except on a name that starts with `missing.` (nothing is there yet) or
  `wrong.` (the second record has another value); a test publishes or withdraws what it needs.
  `setDns` puts a real resolver in its place when a provider is connected.
- **Before its domain is ready** (Q7) an email line sends only to its owner's own address, and
  replies come back to it, whatever the send asked for: a line on a domain that is not ready, or on
  one the account never added (the shared one), is held the same way, and a ready domain that goes
  wrong holds its lines again.

- **Keeping her Gmail or Outlook** (C-099) takes no password and logs in to nothing: her mailbox
  forwards new mail to her Reach address (the oldest email line the workspace has that is on none of
  its own domains), and the customer stays the sender. `GET …/forwarding?from=` says where it stands
  for the mailbox she names: the Reach address, Gmail's confirmation code once its email reached it
  (Google's forwarding sender, not flagged as spam or as unconfirmed, the mailbox its subject names),
  how the latest test email went (`none`, `missing` for sent and not back yet, `arrived`) and the line
  once kept. `POST …/forwarding/test` sends the test from the Reach address to her mailbox by the
  usual door, so it reaches only where that address may send (its owner's own address, until a
  domain of its own is ready); its subject has a random token, and the copy that comes back through
  forwarding is known by it. Gmail's confirmation and a test that came back are kept, marked
  `providerId = reach:forwarding`, and open no conversation. `POST …/forwarding` keeps the line as
  `forwarded_from` (the mailbox, only shown to the workspace) and `forwarded_via` (`gmail`,
  `workspace`, `outlook`, `m365`, `other`) once the test came back; they stay as they were tested.

## What it grants

`reads: ['content', 'contact']` (message bodies and subjects; addresses), no hosts. A provider's
adapter declares its host and its `places` when it lands.

## What it offers other packages (`useAction`)

`channels.add_line`, `channels.list_domains`, `channels.list_lines`, `channels.list_messages`,
`channels.quote` (the cost of sending to `count` people, and the consent kind) and `channels.send`.
It uses no other package.
`send` does not check consent: whoever sends asks its gate first. It takes an optional `fromName`
(the name the mail shows beside the line's address) and `replyTo` (where a reply goes); both reach
the adapter, and the email simulator ignores them.

## What the host sets

`settings.channels.footer` in the composition: a line the adapter puts under every email's body.
None by default. (`selector`, `signingHost` and `bounceHost` are gone: the records are the email
service's, not Reach's.)

## Events

`channels.message_status`, about a `message`, each time its status changes
(`account`, the workspace it belongs to, `channel`, `direction`, `status`). It carries the workspace
because a subscriber is told the event and nothing else (Reach's success numbers, C-041).

## Provider calls

`POST /v1/ext/channels/receive/:kind` takes what a provider posts (an arrival or a report on a
send), through a key scoped to this extension, for that key's account.

`pnpm --filter channels-extension test` runs its own small product, including the first
migration's up → down → up round-trip.
