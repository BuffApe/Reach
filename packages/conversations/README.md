# conversations

Every two-way exchange is a conversation with one holder. It knows nothing of any product: another
app can add it alone.

- **A conversation** (`conversations_thread`) is one for each line and address: a new message joins
  it, reopens it when it was done and wakes it when it was snoozed. It holds the line's ID and the
  contact's ID by reference (both optional to the package that owns them), and the address it is on
  (`peer`, kept in lower case), so a conversation exists with no `channels` and no `contacts`.
- **An item** (`conversations_item`) is something that happened in it: a `message`, a `call`, a
  `voicemail` or an `ai_action`, `in` or `out`, with its words, the channel's own reference and the
  time. The same reference twice adds nothing.
- **One holder** (`conversations_holder`): one row at most for each conversation, enforced by a
  unique index. The first to pick it up holds it (`take`); its holder hands it over (`assign`); the
  owner takes back any. A holder lets go with `assign` and no member (Undo of "I'm on it").
  Mail to a member's own address (a personal line in `channels`, C-113) is held by that member from
  the start, and no one else takes it, is handed it or takes it back, the owner too: they ask in a
  note (C-021).
- **A private note** (`conversations_note`) is the team's own words, never sent to the other party.
  It joins the timeline when a conversation is read, as an item of kind `note` with its author.
- **A reply link** (`conversations_reply_link`, C-023) remembers what a reply answered: the message
  that came in, the email it answered, the update that email was a copy of (asked of `flows` by key
  with `flows.find_update`; without `flows` it links to the message alone), what it was taken as
  (`unsubscribe`, `stop` or `conversation`, until the front desk, C-018, adds the rest), the
  conversation it became (none for a stop or an unsubscribe) and the first line they wrote.
  `channels` makes it when mail comes in (`conversations.link_reply`); `conversations.list_replies`
  lists an update's replies, oldest first, and a conversation read says which update it answers.
- **Snooze and done** are on the conversation: `PATCH …/threads/:id` with `snoozedUntil` (a time
  to come, or null to wake it) and `status` (`open` or `done`).

## Who may do what (Q9)

The roles are the host's: the workspace's Owner, and the account roles it declares (`teammate`,
`watcher`). This package reads them through identity and keeps no roles of its own; any other role
reads as a watcher. Until teams exist (C-072) a member is a person, not a team.

| | owner | teammate | watcher |
| --- | --- | --- | --- |
| read, list, search, add a private note | yes | yes | yes |
| open (add to a conversation), take | yes | yes (a conversation nobody holds) | no |
| reply | yes | yes | no |
| take back one someone else holds | yes | no | no |
| hand over, snooze, finish | any | the ones they hold | no |
| hear a call, read a voicemail's words | any | the ones they hold | no |

A hidden call or voicemail shows no words and no reference to its audio, and search does not find
it. A hand-over goes only to an owner or a teammate.

## What it grants

`reads: ['content', 'contact']` (items and notes; the address), no hosts, no places. It never calls
out.

## What it offers other packages (`useAction`)

`conversations.open` (start or add to a conversation from a message), `conversations.assign`,
`conversations.take`, `conversations.list` (`view`: `mine`, `unassigned`, `open`, `snoozed`, `done`
or `all`, and `lineId` for one line's), `conversations.note`, `conversations.search`,
`conversations.alert` (buzz the team's phones, C-024), `conversations.link_reply` and
`conversations.list_replies` (C-023). It also
has `GET …/threads/:id` (a conversation with its timeline), `PATCH …/threads/:id` (snooze, done)
and `POST …/threads/:id/reply` (answer it); these are for people, not offered. Each listed
conversation says who it is with (`name`, from `contacts`, else the address) and its newest words
(`last`, none where the caller may not hear them).

## A reply (C-020)

`POST …/threads/:id/reply` answers a conversation on its own line, to its person. The reply passes
the sending gate first (`flows.gate_check`, as a one-to-one answer, with its cost held), then goes
through `channels.send`, then joins the timeline as an item `out`, and the gate is told who it went
to (`flows.gate_settle`). When the gate holds or skips it, nothing goes and the answer is
`sent: false` with the gate's reason in plain words. A conversation with nobody in `contacts` cannot
be gated, so it answers 409; so does a missing gate or a missing `channels`. Only an owner or a
teammate may (`conversations.reply`); a watcher never answers.

## Team push alerts (C-024)

The team's phones buzz when something needs them, through BuffCore's push (the `push` feature),
never a provider's SDK, and it builds no device table: a phone registers its token with BuffCore.

- **Six kinds**, each a BuffCore notification kind to a member by push alone
  (`conversations.alert.<kind>`): `mine` (mail that came to someone's own address, C-113), `mention`
  (C-114), `reminder` (C-116), `handed` (a conversation handed to them), `paused` (a sending pause)
  and `milestone` ("100 confirmed"). A push says only that something needs them: no name, no
  subject, no words, because it shows on a lock screen. Its text is the member's own language.
- **What buzzes by itself:** new mail on a personal line (not a shared address such as `hello@`,
  which buzzes nobody: it waits in Unassigned), and `assign` to someone else (never to yourself).
  **What is asked by key:** `conversations.alert` (`{ ref, kind?, memberId?, personId?, text? }`),
  for a flow's alert step, a mention, a reminder or a sending pause. It tells owner and teammates
  (never a watcher) unless it names one member; the same `ref` buzzes nobody the second time (kept
  seven days). A flow's `text` is the owner's own words and is never in the push.
- **Each member's own choice** (`conversations_alert_preference`: member, kind, on; `get_alert_settings`
  and `set_alert_settings`): a kind on or off, or all alerts off at once (the `all` row), which
  leaves each kind's own choice for when they turn alerts back on. A member who never chose has no
  rows, and everything buzzes. A watcher changes their own too, never another member's.
- **Quiet hours are BuffCore's** (`/v1/notifications/settings`, in the member's own time zone): a
  push in them waits until they end. The kinds are not `optional` there, so this table is the one
  place that says what buzzes.

## What it uses by key

`channels.list_lines`, for each conversation's `lineAddress`; `contacts.find`, for the name of the
person it is with; `flows.gate_check` and `flows.gate_settle`, and `channels.send`, for a reply.
Each is optional: without `channels` `lineAddress` is null, without `contacts` there is no `name`,
and a reply needs the gate and `channels` (409 without them); everything else works. The AI's
drafts (`knowledge`) and routing come with the changes that need them, which add their keys to
`uses` when they call them.

`pnpm --filter conversations-extension test` runs its own small product, including the first
migration's up → down → up round-trip.
