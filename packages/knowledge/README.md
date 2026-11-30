# knowledge

What a business knows (its website, prices, policies, tone, and the replies a person approved) and what
it knows about a person, behind one small interface. It has no screens, calls no host and needs no
other package. The AI that decides and writes asks it by key; nothing here calls an AI.

## What it keeps

| Table | Holds |
| --- | --- |
| `knowledge_document` | `title`, `text`, `source` and a `kind`: `website` (what the business says about itself), `price`, `policy`, `tone`, `file` (a document a person added) or `fact` (one thing a person said in a sentence) |
| `knowledge_memory` | what is known about one person: `subjectId` (their id elsewhere), `text`, `source`, `edited` |
| `knowledge_answer` | a `question`, the `reply` a person approved, and the `sourceThread` |
| `knowledge_ai_action` | the AI's one switch as an event (C-032): `kind` (`switch`), `enabled`, `member_id` (who) and `at` |

A memory's `text` and an answer's `question` and `reply` are marked sensitive (`content`). A person's name
is never stored: it is asked for when shown.

## What it offers

Other packages ask by key (`useAction`); machines and the AI doors do not reach these routes.

| Key | Does |
| --- | --- |
| `knowledge.remember` | Keeps a `document`, a `memory` or an `answer`, each with its source. A memory that holds a card number, an ID number, a password or key, or a health detail is **refused**: the answer is `{ status: 'refused', reason, item: null }` and nothing is kept. |
| `knowledge.recall` | `question` (and `subjectId`, `limit`): the best matches, best first, each with its `source` so a draft can say what it used. Documents and answers of the account always; memories only the named person's. |
| `knowledge.list` | One `type` at a time, newest first, a page at a time; memories can be limited to one `subjectId`. |
| `knowledge.update` | `id` and the new `text` of one **document**: its words change in place, its title, source and date stay. Answers 404 for anything that is not one of the account's documents. |
| `knowledge.forget` | One thing by `id`, or everything about one person by `subjectId`. Erases the rows for good. |

| `knowledge.ai_state` | Whether the AI is on for the workspace, and who last changed it and when (C-032). On until the Owner turns it off. Every AI purpose asks it before it runs. |

`knowledge.set_ai_switch` (the Owner's alone, so a Teammate and a Watcher are refused 403) turns the AI off or
on. Off, nothing new is sorted or drafted; what it did stays and drafts already waiting stay usable. Each
change is a row in `knowledge_ai_action` (`kind` `switch`, `enabled`, `member_id`, `at`); the newest is the
state, and asking for the state it is already in keeps nothing new. The AI's sorts and drafts are
`conversations`' own rows, which its record reads: they are not stored again here.

| Key | Does |
| --- | --- |
| `knowledge.ai_dials` | The AI's dial for each of twelve kinds of decision (C-075): `off`, `suggest`, `ask` or `alone`, whether the kind is `locked`, the `threshold` Alone will read (C-076), and who moved it last and when. Every AI step reads it by key and defaults to Suggest without this package. |

`knowledge.set_ai_dial` (the Owner's alone, 403 otherwise) moves one. A workspace starts on the cautious
start (spam and automated notifications Alone, everything else Suggest) and keeps a `knowledge_dial` row only
for a dial someone moved (`kind`, `setting`, `locked`, `threshold`, `changed_by`, `changed_at`). What a kind may
take is a rule (`choosable`), not a column: filing may go Alone; a reply, or keeping an answer, stops at Ask
first; money, angry messages, press, legal and about a child are locked and stop at Suggest. Any other setting
is refused with 400, and moving a dial to where it already is keeps nothing new. The dials go with the
account's export (`knowledge/ai-dials.json`) and deletion.

Routes are under `/v1/ext/knowledge/`.

## How recall works

Plain Postgres full-text search, as the text is, with nothing stored beside it: any word of the question
may match by its start ("refund" finds "refunds"), common English and Spanish words are left out, and a
hit is ranked by how much of it matches. It uses the `simple` configuration, so it works in any language
(no stemming). Because nothing is derived or copied, forgetting a row forgets everything about it.
Comparing a graph or learning memory (Graphiti, Hindsight) would add a host and waits for a
clear need; it would sit behind these same five actions.

## What it uses

`contacts.find` (optional), asked with `{ query: { id } }`, to show a person's name beside their
memories. It reads `name` from the answer. Without `contacts`, or when `contacts` does not know the
person or answers something else, the name is `null` and nothing breaks.

When a person is deleted in `contacts`, it calls `knowledge.forget` with their `subjectId`.

## Privacy

`onExportAccount` exports every table (the AI's switch events too); `onDeleteAccount` erases them with the account. A memory is
erased with its subject through `knowledge.forget`.

## Grant

`reads: ['content', 'contact']`, `hosts: []` (`content` for people's own words, `contact` for a name that
`contacts` gives). It has no places.
