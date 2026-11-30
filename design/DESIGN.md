# Reach design system

This is the look and the words of Reach: a founding team's own email (later its phone and texts) with AI in the middle. This file is the contract that the screens, the prototype and the build are held to.

**Where the values live:** `theme.ts` is the token source, and `manifest.json` names the package. The numbers here come from look C, "The team's desk", picked on 20 November 2026 from three looks drawn after a study of eight products (`design/references.md`; the comp is `design/looks/c-desk/`, shown by `pnpm review`). Where this file and the comp disagree, this file wins; where this file is silent, match the comp.

## Direction

**A shared desk where a small team works together.**
- Who holds what, who is replying and what the team said are always in view, and so is the person you're talking to.
- Panes float on a calm, cool canvas, separated by space and soft light, not lines.
- Faces lead every list, because Reach is about people.

It learns from team inboxes and personal messaging (Front, Missive, Intercom, Apple Messages), never from CRMs or settings apps.

**The phone and the computer are both primary surfaces:**
- **Phone:** thumb first; a 44 px minimum target; the one action at the bottom.
- **Computer:** a real three-pane inbox with a person panel, keyboard first. Never a stretched phone.

Light mode is drawn first and dark is checked equally.

## Voice, tone and character

Warm and plain, never technical. We say what happened and what to do next, in short sentences, as a friend who runs a business too.
- "You" is the reader; "we" is Reach. Contractions are welcome.
- No jargon a founder would have to look up: never DKIM, SPF, carrier registration, 10DLC, throttling or "deliverability". Say "Your address isn't ready to send yet. We're setting it up and will tell you when it is."

The rules:
- **Money, consent and sending are straight.** No wink, no ape joke. Costs say what is charged and when: "This will cost $1.26. Nothing is sent until you tap Send."
- **Errors blame nothing.** Name the thing and the next step: "That text didn't go through. Nothing was charged. Try again?"
- **Buttons name the action** as a verb in sentence case: "Send to 42 people", "Use this draft".
- **Fewer words.** A number or a word beats a sentence, and a sentence beats a paragraph. The update card's cost is one line, not five.
- **No emoji, no exclamation marks.** Sentence case everywhere; uppercase never.
- **Empty states may be gentle.** One calm line and one next step. The ape speaks only in moments (a first send), never in an error.
- **The email footer, always:** "Sent with BuffApe Reach" (Q12, Q18).

Do: "Sam is replying." Don't: "Concurrent session conflict."

## Visual theme and atmosphere

**Light:**
- a cool grey canvas, `surface-canvas` `#eef0f3`, which is also a screen's page (`surface-page`), so cards lift off the ground itself;
- white panes, `surface-panel`, each with radius 12 and `shadow-panel`;
- wells inside a pane, `surface-sunken` `#f5f6f8`;
- ink `#121417`.

**Dark:** the same structure on `#0c0d10`, with panes `#16181d` and text `#f3f4f6` / `#c9cdd3`.

**What only the team sees** (notes) sits on a sticky-note cream, the product token `note` `#fff7e0` with its `note-edge`.

The sunrise illustration stays on BuffApe's own pages and is not used in Reach.

## Color roles

Draw color only from tokens: the semantic ones and the product's own (`note`, `note-edge`, `note-ink`, `live`, `risk`, `us`, `on-us`).

- **The accent budget: at most twice per screen.** Yellow (`brand-solid`) is used for:
  - the one primary action;
  - the unread dot.

  It is a fill under ink, never text on light. On dark, yellow may be text.
- **Ink:**
  - `text-strong` for names and titles;
  - `text-body` for what you read;
  - `text-muted` and `text-subtle` for meta (times, addresses, "to maya@").

  All of them hold 4.5:1 on the canvas.
- **Status is a dot, a glyph or a short word, never a tinted box:**
  - `live` (green) means someone is replying, online, or a check passes;
  - `risk` (red) means at risk;
  - `attention-*` means held.

  Status always has a word beside it. A status that needs a sentence (failed, offline, held, low, done) is one `StateLine`, never a `Banner`.
- **Faces** take a soft tint of the person's hue for people outside the team. The team's own faces are solid. A person's hue picks one of eight sets, `face-1` to `face-8` (each with `-ink` and `-solid`, and `face-on-solid`), through `Face`. Never a raw color in a screen.
- **The team's bubbles on a phone** are `us` with `on-us` text. Theirs are `surface-panel`. In dark, `us` is the ground inverted, as in light: a light bubble with dark words, so which side spoke never rests on position alone.
- A raw hex belongs in `theme.ts` only.

## Typography

Inter for everything, through the theme's font; the app loads it (`apps/app/src/fonts.ts`), and the console loads the same files (`apps/admin/src/fonts.css`). **Tabular figures** (`Text`'s `tabular`, which `Figure` always sets) for every time, count and money amount. No mono for numbers: mono is only for something a person types or copies, such as a DNS record. A long value to copy sits on one line at caption size, cut at the end, beside the copy button that carries all of it.

| Role | Token | Size / line | Weight | Tracking | Used for |
|---|---|---|---|---|---|
| Caption | `font-size-caption` | 12 / 16 | 400–500 | normal | times, meta, section heads, key hints |
| Label | `font-size-label` | 13 / 18 | 500–560 | normal | rows on a computer, the views column, the person panel |
| Body small | `font-size-body-sm` | 14 / 21 | 400 | normal | a thread on a computer |
| Body | `font-size-body` | 15 / 23 | 400 | normal | what you read on a phone |
| Body large | `font-size-body-lg` | 16 / 24 | 560 | normal | a pane's title, a phone bar's name |
| Title | `font-size-title` | 18 / 24 | 620 | tight | a thread's subject, an email preview's subject |
| Heading 3 | `font-size-heading-3` | 22 / 28 | 650 | tight | a pushed screen's or a task's title on a phone, and a section on a phone |
| Heading 2 | `font-size-heading-2` | 26 / 32 | 650 | tight | the brief's numbers |
| Heading 1 | `font-size-heading-1` | 28 / 34 | 650 | tight | the phone's large title on a section's top screen ("Good morning, Maya", "People"), never a pushed screen |
| Display | `font-size-display` | 34 / 40 | 650 | tight | rare: a first-run moment |

**Tracking:**
- `tracking-tight` is -0.018em, for 18 px and up;
- `tracking-normal` is -0.006em;
- `tracking-caps` is +0.04em, for the few short labels that are tracked.

**Weights:** 400, 500, 560 (`weight-semibold`), 620 (`weight-bold`) and 650 (`weight-heading`). Unread is 620, read is 500. A phone draws from four static Inter faces (400, 500, 600, 700), and a weight between them draws with the face above it: 560 as 600, and 620 and 650 as 700 (`apps/app/src/fonts.ts`). The web keeps every exact weight.

## Components

Screens draw from `@buffcore/ui` first, then Reach's own parts in `design/components/`. Each part has a showcase of every state, and every word is a prop.

The recipes below give the computer's numbers first and the phone's after "Phone:". The parts of the team's desk:

- **Face:** initials in a circle on the person's hue. For people outside the team, a soft tint with deep initials; for the team, solid with white initials.
  - Sizes 20, 24, 32, 40 and 56. At 20 px and under, it shows one letter.
  - An optional presence dot (`live`, 8 px with a 2 px panel ring) and an optional small badge face at the end.
  - A photo, when there is one, replaces the initials. Never a grey glyph.
- **ConversationRow:** 58 px tall, with 12 px start and end padding.
  - A 32 px face, then two lines: line one is the name (label, 620 when unread) and the subject (label, `text-body`); line two is their kind (caption, 500, `text-muted`) and a ` · `, then the snippet (caption, `text-muted`), cut with an ellipsis.
  - At the end: the time (caption, tabular), then the holder's 20 px face, or nothing when nobody holds it.
  - Unread is a 6 px yellow dot at the start edge, in a 1 px `brand-pressed` ring, so it keeps its edge on a chosen row.
  - "Sam is replying" replaces line two's words with three `live` dots and the words, at the line's size. It, or a lead before the words, takes the kind's place on line two: it matters now, and the kind is on the person.
  - A lead is drawn as look C draws it: a 16 px glyph (`@` a mention, `bell` a reminder, `users` a teammate's send, `clock` a time) and quiet words (`text-muted`, regular, never bold), then the words after it. Words that would show only a letter or two after a lead (under 48 px) step aside. Sent says who sent only when it wasn't her ("Sam sent:", "Sent by Sam as Maya:"); her own sends have no lead. What has waited too long (Home's brief) has its lead in the red ink, glyph and words (`leadTone="risk"`, `error-ink`): the `clock` and "No answer since Sunday."
  - Selected is `surface-selected` with radius 8. No chip on the row.
  - On a computer the face is the checkbox (`SelectableList`'s `checks="face"`, as Front and Gmail): a hover or focus turns a row's face into a 20 px checkbox, and once one is chosen every face shows its checkbox. No checkbox column at rest.
  - Phone: 72 px tall, a 40 px face, body text. Line one is the name (body, 600) and their kind beside it (caption, `text-muted`); when room is short the kind leaves (under 40 px) before the name is cut. Line two is the subject (`body-sm`, `text-body`, 600 when unread); a lead is followed by the words it introduces, as the comp's "@ Sam mentioned you: "@Maya can…"", and the snippet shows too when there is no subject (a text, a voicemail). Search's results keep the words that matched.
- **Timeline:** a conversation, not a list of alerts.
  - Computer: messages as mail blocks, each with a 32 px face, the name, "to maya@" and the time. The first, older messages fold to one line. The newest block's head ends with Reply all (when others were on it) and Forward as quiet glyphs (look C's ↶); a phone has them in the thread's "…". Never a link floating under the mail.
  - Phone: bubbles, with theirs at the start on `surface-panel` with `shadow-raised` and ours at the end on `us`, both radius 18. The sender's 24 px face goes beside the last bubble of a group. Times sit between groups only (caption, centered).
  - Phone: plain mail stays a bubble on its own side, files and history included: its files are raised rows under the bubble, "Show earlier" a caption under it, and who was copied ("Cc: Sam Okafor") or who sent it as whom a caption under that.
  - Phone: a thread opens on its newest mail. It shows the newest group of emails and what came after it (a note, "Sam is replying"); everything older waits behind "Show 3 earlier emails" at the top, until BuffCore's frame can open a page at its end.
  - **Note:** a card on `note` with a 1 px `note-edge`, radius 10. Its head is one line that never wraps: the author's 20 px face, first name ("Sam"), the clock time (the day is in the stamp or the mail above; another day's note keeps it), then a lock glyph and "Only the team sees this" at the end; in a longer language those words fold within their own column beside the lock, never cut and never a row of their own. Mentions are 620.
  - **Replying:** three `live` dots and "Sam is replying".
  - Events (a call, a stage change) are one caption line with a glyph, never a box.
- **MailBody:** one email as it reads in Reach, inside the Timeline's mail block. What was safe to keep of its HTML is drawn as blocks in the theme's type, at most 640 px wide.
  - Above it, one line when the sender couldn't be confirmed, and one when its pictures wait for a tap (a sender nobody has written to).
  - Under it: the history it repeats, folded to one line; the attachments, each a row with its size; and, for an email too big to show whole, the way to see the rest.
  - Phone: mail laid out as a page (pictures, headings, links: a newsletter; a sender who couldn't be confirmed; one too big to show whole) takes the full width, never a bubble: a card on `surface-panel` with `shadow-raised` and radius 12, led by the sender's 20 px face and name. Pictures that wait are one line above the card: the image glyph, "Pictures are off", then "Show images" and "Always show" (ghost), which wrap under the words when a language runs longer.
- **DraftCard:** the AI's draft as a card above the composer, on `surface-panel` with `shadow-overlay` and radius 12, in three tiers as look C draws it.
  - The head: a pen glyph and "Draft from the AI", then where it came from and how sure on one caption line ("From your sharing help page · Very sure"). On a phone the title is at the body's size (`body`, semibold) and the caption under it; on a computer the title is `label` and the caption sits beside it, as `desk-inbox.png` has it. The caption wraps inside the card, each dot bound to the word before it, so a wrapped line never starts with "·". The close (✕) sits on the title's line, its 44 px tap overhanging the head, so no band opens under the title.
  - The body: the bubbles' size on a phone (`body`, 15); on a computer `body-sm`, over the 14 px mail blocks, and with the actions it starts under the title, not under the glyph.
  - "Use this draft" (the primary, yellow, with a "Tab" key hint on a computer only), then "Edit first" (secondary). "Use this draft" puts it in her reply, and she sends it: no key sends it. "Remember this answer" waits for the line under her sent reply. The key hint sits beside the button until BuffCore's Button can hold one inside it: asked in `plan/requests/button-key-hint.md`.
  - Every kind is Suggest until the dial (C-075), angry mail and money included. With the dial, Ask first names the action and who it reaches ("Send to Ines"), never "OK", with no key hint.
  - A caption under the actions only when it says something of its own: angry mail and money never go without her ("Angry mail never goes to Kofi without you: only your Send sends it.").
  - States: drafting, ready, not sure ("Write it yourself"), edited, used, and answered: a teammate replied first ("Sam answered Kofi 1 minute ago."), with "Put it away".
- **Composer:** inline at the foot of a thread, on `surface-panel` with `shadow-overlay` and radius 12 (Phone: a sheet with radius 16, topped by `shadow-panel`).
  - Reply and Note tabs, as a segmented control: each tab drawn 28 px tall (caption, semibold) in a 2 px well, each in a 44 px tap. Note turns the field `note`.
  - One line: "From maya@" and "To Priya", each a face and a word, each changeable. It sits beside the tabs, at the end, when it fits, and takes a row of its own when it doesn't (a Reply all). A name is never cut: To goes whole to the next line first, and no divider is left alone (each end has its word, so there is none). On a narrow composer (under 520 px) Cc and Bcc says "Cc". Writing as a teammate, From is their face with a small face of who writes.
  - The text field.
  - One quiet line: a `live` check glyph, "All checks pass", then "at most $0.01" (caption, tabular). A glyph and its words stay together: the words wrap beside it. A time it is set to go and a reminder each take a quiet row of their own under it. A failure names its cause, and Send is the one way to try again (no "Try again").
  - Send is the primary, with "⌘↵" on a computer.
  - "Cc and Bcc" ends the From line, as a caption; once someone is copied it says whom ("Cc Sam Okafor").
  - No label over the field, and no stacked form. The field is quiet (`TextField variant="quiet"`), with no box; on a phone it sits in the composer's own pill (`surface-sunken`, a hairline `border-control` edge), which holds "+" and Send too (a computer's search keeps the box). A new email's To field keeps its box until the quiet field has no fill, so its chips stand apart from it.
  - Phone: the sheet sits on the bottom edge in three rows, about 130 px, above the home indicator (its bottom inset, then 8 px).
    - Reply and Note share the first row with From, and "Cc" for Cc and Bcc. To is the thread's person, already named in the bar, so only Reply all says it.
    - The pill is the second: "+" at its start, the field, and a round Send at its end (an arrow on `brand-solid`, drawn 32 px in a 44 px tap; `border-default` while it waits). It grows with her words, two rows as soon as they wrap, up to nine, with "+" and Send at its foot, so her words are never cut. A file, Send later and "Remind me if no reply" sit behind "+", one row each in its sheet; a note has no "+".
    - The quiet line is the third. The signature is said on a wider screen only.
    - The field's hint names a person by first name ("Reply to Priya…"); a company, a newsletter or a bare address gets "Reply…".
    - A toast rises above the sheet (and the draft card over it), never over Reply, Note or Send.
  - A new email (`open`): no panel of its own. The subject is a line between hairlines, the body fills the room left, the signature sits under it as it will arrive, and the quiet line and Send are at the foot.
  - An update's draft (`open` on a page, `inPage`): a task, with Close and no tab bar. The email is one white `Card`: its head lines first, as a new email's (To "287 beta users · product updates", When "Tomorrow, 10:00 AM their time", From the address; each a word, what it holds and a chevron, its choices opening under it), then the subject between hairlines, every line of the body with one spare (the page scrolls, never the field) and the signature. "Review before sending" is the task's one primary, at the bottom; there is no foot.
- **GateRow:** what the gate found, as that one line when all is clear. A warning or a block opens to one line per check, each with a fix. It is never five lines when nothing is wrong. A balance that doesn't cover it heads as a warning, never "All checks pass" (SEND-20). Each part of its line keeps its dot with its words, so no line ends in "·"; each check is drawn as the update card's are: its glyph, the name semibold over the detail (caption), the fix under the words, with no sunken well.
- **ListDetail:** the computer's desk. Panes float on the canvas, 8 px apart, with 8 px margins:
  - the views column, 216 px, on the canvas itself with no pane;
  - the list, 368 px (320 px on a tablet);
  - the thread, flexible;
  - the person panel, 280 px.

  A tablet drops the person panel, and its thread's head gives the subject the first line, with assign (the dashed (+) slot, or the holder's face), snooze and Done under it. A phone shows one pane at a time.

  A pane's head (`PaneHead`) is 56 px tall, and its title starts 16 px in, where the rows' faces and the chips under it start: one start edge per pane.

  Flows and Templates are desks from 768 px (SEND-13): the list pane (its title, and a quiet "+" at the head's end, as the inbox's, "New flow" or "Add a template" read aloud) beside the open one, its rows' heads labels at 620. With none open, the detail is the hint. A template's Save ends its column, the caption of what saving does under it.
- **ProfileHeader:** a 56 px face, the name (title), the kind and organization, the address, then quiet buttons (Email, Note, more).
  - Below it, facts as label rows: the label in `text-muted`, the value in `text-body`.
  - A customer's stage is a glyph and a word.
  - Phone (`size="page"`, a person's page and their privacy page): the face beside the name at `heading-3`, the kind line at `body` (a kind changed in one tap keeps its chevron), the address at `body-sm` muted, on the canvas; Email and Note under it as quiet buttons at `body-sm` medium with an ink glyph.
  - A person's page (polish PC-15): "Talking since October" under the address (`since`), from their first conversation. Under "Agreed to", a "Recent" `Card` with their newest three conversations as 44 px rows (the newest words `body-sm`, the time a tabular caption, then the holder's 20 px face, as the inbox's row ends), "2 conversations" quiet at the head's end; none before they have written. Each opens in the inbox. A grid cell's where and when are a few words on two lines ("Your import · Nov 15", "Signup · Oct 3"); a stop from everything is said once above the grid and each cell is the dash with "Stopped". A kind changed, a merge and what didn't go through are toasts above the tabs, so the cards never move. Offline, Email, Note and Ask wait (an action's `disabled`).
- **Card:** every screen's card. It is white (`surface-panel`) on the canvas, with radius 12 and `shadow-panel`, and no drawn border. It has a quiet head (an optional glyph, or a workspace's 24 px mark in its place, the title at `body-lg` 560, and a quiet word or a link such as "See all" at `label` 500 at the end), then the content, then an optional band at the foot on `surface-sunken` (who on the team holds what). A list of people runs edge to edge inside it (`flush`): with no head, its first row starts at the card's top edge. `dense` (12 px padding, 4 px between lines) is for small cards. Home's figure tiles keep those numbers on a panel of their own that is a link, since each opens the list it counts, and the three stand one height. In a desk pane a section's head is `label` 620, over the pane's 13 px rows.
- **FactRows:** facts and settings as one calm part, for what is content (a person's About, what Reach holds about someone, a line, a playbook's details, an import's counts), never settings rows (tell 2).
  - Each row: the label (`label`, `text-muted`) in a column of its own (30%, 96 to 160 px), then the value (`body`, `text-body`; `body-sm` on a computer), wrapping by word, with one caption line under it for where it came from. Hairlines between rows, 12 px above and below each.
  - A chevron at the end only when the row opens something (a sheet, a screen), and then the whole row presses.
  - Counts and amounts (`ends`): the label takes the row, its help under it, and the value sits at the end in tabular figures.
  - It sits in a `Card`, whose padding is its edge: no empty band above the first row or under the last. Labels are short ("Came from", "Record", "AI remembers").
  - Navigation (More's sections) is `MenuRows`, below.
- **MenuRows** (PEOPLE-16): More's ways in, as rows in one flush `Card` with its quiet head, never `SettingRow`s on the bare canvas. Each row: a 20 px `text-muted` glyph, the name semibold over one short muted line (no period) that wraps rather than cuts in a longer language, then at the end an amount in tabular figures or where it stands (a `success-ink` check and the word when done, the word alone when not yet; never a chip), and a `text-subtle` chevron. 56 px on a phone (`body` over `body-sm`), 44 on a desk (`label` over `caption`), hairlines from where the words start. More is three of them: Your workspace (the business, its own address, Lines, the postal address, layouts), You and your team (Team, Alerts), and Reach (Balance, What Reach knows, The AI, Privacy, Settings). On a computer they sit in two columns at the page's reading width, the workspace's at the start.
- **ApprovalCard** (the compact form: a playbook's update, the first email):
  - the email's preview is the hero: a well with the sender line, the subject (title) and the body's first lines with the variable chips, its line breaks folded into spaces so a greeting never fills it: three lines on a phone, two wider;
  - then one summary line, "287 people · tomorrow 10 AM their time · $0.03 · all checks pass": each dot is held to the word before it by a no-break space, so the line breaks after a dot and never starts with one;
  - then "Review" (the primary). Where the screen's bar holds the primary (the first email: "Send it to yourself"), the card has no foot (PC-17).
- **The update card** (`UpdateCardView`, polish PC-08) is the full form, look C's four rows and Send: the email, then one white card of To, When, Checks and Cost, each value one line where it can be.
  - To: up to three 20 px faces, "287 people" (semibold), the topic on a muted caption line under it ("Product updates"), and "13 held back: they haven't agreed" with a small muted chevron, since it opens them by name (why each is held back is said there). Who is held back for too many emails is said once: in its check while that is open, else here.
  - When: "Tomorrow, 10:00 AM their time". A check's finding is `body-sm` on a phone.
  - The foot says where it stands in one line, with one more only when it adds something: "Goes out tomorrow, 5:00 AM to 1:00 PM your time.", "Going out now" with "Undo stops it for anyone it hasn't reached.", "Sending · 142 of 287" with Undo kept, "Undone. Nothing was sent.", "Held: add $0.01 to send it.", and once the money is in, "Your balance covers it now." with "Send to 287 people" and the undo hint.
- **Balance and Add money** (polish PC-16):
  - Balance is one card: what is left as the `lg` Figure, one state line only when it isn't fine ("Running low: about 3,300 emails left", "Sending is paused until you add money"), the price in one muted line, and the free sends to herself in its foot band. Then "Recent" as a flush card of 64 px rows (what, semibold, over when; at the end only what moved the balance, or a quiet "Free" or "In the total"), with the running-total rule once, as a caption under it.
  - Add money is a task: the amounts as `ChoiceChips` (`md`) on the canvas, so choosing one never reflows them, with Stripe's line and a lock glyph under them, and Pay names the chip she chose ("Pay $20.00"). Done shows the new balance as the `lg` Figure, with "$20.00 added" over it.
  - On Home at zero the money leads the next step's card (the pause glyph, "Your balance is $0.00, so sending is paused") and Add money is its one primary; the step waits as a muted line. Running low, the balance's hint leads the card with a ghost Add money after it.
- **SideRail:** the views column on a computer, with:
  - the workspace open: its mark (its first letter on ink, 24 px) and its name, with a chevron to switch only when there is another;
  - search ("/");
  - the views with counts;
  - Addresses;
  - the folders;
  - Team, with presence;
  - the balance at the foot; running low or paused, the `triangle-alert` glyph and its word ("Running low") take the label's place before the amount (polish PC-16).

  On a computer (from 1200 px) items are drawn 32 px tall with a radius of 8, 4 px apart (a 36 px pitch, as look C's rail), each in a 44 px tap that reaches 4 px into its neighbours'; a tablet's compact rail keeps its own 44 px taps. The open view wears the one raised chip; the section it is in (Inbox, while For me is open) is marked by ink and 600 alone, so one place reads "you are here".
- **TabBar** (phone): the five sections, each as a glyph and a word, on the panel with a hairline top. The current section is ink, the others `text-subtle`, and there is no pill. Inbox is the tray (`inbox`), Reaches the broadcast (`broadcast`), never a sparkle, and More the grid (`grid`).
- **Back** (`design/parts/Back.tsx`): the one way back on a pushed screen, a thread and a getting-started step: `chevron-left` at `md` in `text-strong`, with the section's word beside it at `body-lg` 500 when it helps ("‹ People"), in a 44 px tap area. Never an arrow, never a second style.
- **The frame's bar** (`PageFrame`, polish PC-04): 44 px with no hairline.
  - A pushed screen's sits on the canvas: Back at the start, and a list's name (`body-lg` 560, its count muted) beside it when the name belongs there (For me, Search), with at most one action at its end (a list's Kind). On a computer its start lines up with the page's column.
  - A task's sits on the panel with `shadow-raised`: Close (×) at the start, its name centered (`body-lg` 560), and nothing else; a later step's way back is a ghost "Back" in its foot.
  - The frame owns the page's title: `heading-1` on a section's top screen, `heading-3` everywhere else, with its one muted line held 4 px under it. A task's bar names it, so its page heading is only there when it says more ("258 people are ready to come in").
- **The workspace mark** (`design/parts/Mark.tsx`): its first letter on ink, 24 px on the rail and in rows, 20 inside a line of text, and a face's size (32 on a desk, 40 on a phone) where it stands for the team in a list of people: the team's shared addresses wear it on Lines and a line's page (PEOPLE-11), so "The team's" never looks like the Owner's own face. Its corners grow with it (6, 8, then 12).
- **The team** (PEOPLE-07): one `Card` of 72 px rows (58 on a desk), each a 40 px solid face, the name semibold ("Maya Torres (you)") and one muted line, "Owner · maya@example.com", which wraps rather than cuts in a longer language; an invite waiting is a row in the same card, a soft face, its address (cut in its middle when long) and "Invited as Watcher · not joined yet". No chip. A member's page leads with `ProfileHeader` at `size="page"` with the team's solid face.
- **WorkspaceRow:** a workspace you belong to, as a row in a Card: the rail's mark, the name (semibold), and your role in it ("Teammate · Maya’s team").
  - The open one carries an ink check, never the accent, and doesn't press.
  - At the top of More it says "Switch" before its chevron. More shows it only when there is another workspace, so a person with one sees More as it was.
- **OwnerLine:** who does what the reader's role can't, said once: the Owner's 20 px solid face and one sentence (`label`, `text-body`), never a grey glyph or a box. It takes the place of the button a role has no use for, on Team, Privacy, Balance, a Watcher's People ("Maya and the team bring people in and sort them. You read and add notes.") and a Watcher's Home, in the next step's place (C-087). A role sees no control it can't use; where one would stand, this line says who does it.
- **StateLine:** where something stands, as one calm line with no fill and no border, in place of every tinted `Banner` (polish PC-03).
  - A 20 px glyph in its ink, a semibold line (`body`, `text-strong`), one muted line (`body-sm`), and an optional ghost next step under the words, its word on their start edge ("Try again", "See why").
  - Tones: error (`circle-alert`, `error-ink`), offline (`wifi-off`, `text-muted`), held (`pause`, `attention-ink`), low (`triangle-alert`, `attention-ink`), done (`circle-check`, `success-ink`) and waiting (`clock`, or a loader while Stripe opens, `text-muted`).
  - Loading is `StateRows`: three rows of `surface-sunken` bars, 12 over 8 px, where the content will be (in a `Card` on the canvas, bare in a pane), under the screen's heading; never a box of words, and they don't pulse.
  - A failed read is the error line, "That didn't load" with Try again; it never says "nothing was charged", since a read charges nothing. Only a write that could have charged says so.
  - Offline is the page's first line, inside the 16 px gutter (and the page's column on a wider screen), never edge to edge.
  - On the update card, a check that waits on someone else (a pause, money only the Owner adds) is `held`: the pause glyph and what it waits for ("Waits for Reach’s team", "Waits for Maya to add money"), never a red "Fix this to send" for what she can't fix.

- **Getting started** (polish PC-17): each step says where it is in one muted `label` line ("Step 2 of 3"), never a path of dots, and has one primary in its bar. A copy button is a 16 px `text-muted` glyph in a 44 px tap that turns into a `success-ink` check for two seconds once it has copied, so no "Copied" toast covers the page. A date says what the inbox says: today's the hour, this year's the day and the hour, no year.

**The rest of the system:**
- **BalanceChip, Figure:** a number in the body font with tabular figures. Large only when the number is the answer (`lg`, one a screen); `stat` (`heading-3`) when a few answers stand side by side, as a send's results do.
- **ConsentChip, ConsentGrid, StatusChip:** a glyph and a word, at most one per row. In a grid's cell the glyph and word keep one line, and where the yes came from wraps to two ("Jun 12, her reply"), never cut to letters.
- **EmptyState:** on Card's surface (white, `shadow-panel`, no drawn border, radius 12): its glyph `text-muted` on a `surface-sunken` disc, never the accent, then the title, one muted line and at most one button.
- **Results** (polish PC-08): one `Card`.
  - Each figure is its label (caption, muted) over its number (`Figure size="stat"`, `text-strong`) over its rate ("51% opened", caption): three by two on a phone, six in a row when the card has room (a tablet or computer).
  - Chart and Table are a segmented control (`design/parts/Segments.tsx`, the composer's Reply and Note well). The charts draw in `text-strong` on a `surface-sunken` track in both themes, never the accent; numbers still coming in are a caption with a clock glyph, never a box.
  - The people behind each number: one `Card`, a row per count with up to three 20 px faces (`design/parts/FaceStack.tsx`, the update card's), the label semibold with what Reach does about them under it, the count at the end and a chevron.
  - A list of people behind a count, or in a flow, is `PeopleCard`: a 40 px face, the name, and why they are on it in a muted line ("Paid on Nov 18, 2026"), with "and 11 more" as the card's last row.
- **Toast:** keeps the recipe of its change, on the tokens above.
- **Choosing is ink, never the accent** (SYS-02), so yellow stays the one thing to do:
  - **ChoiceRows** (pick one, in a `Card` on a page, plain in a sheet): rows with an ink radio in the middle of the first line, the words (the chosen one semibold) and a muted second line, hairlines between. A one-tap choice in a sheet (snooze until Monday) is the words alone; short ones (a reminder's dates, Send later's days and hours) run in two columns, each one line ("Tue, Nov 24"), never broken in two. Every picker sheet is `placement="auto"`: a bottom sheet in thumb reach on a phone, a dialog on a computer. A moment ahead is said one way (`backAt`): the day, a comma, the hour ("Today, 5:00 PM", "Monday, 8:00 AM"). It stands in for BuffCore's `OptionList` and `BigChoice`, which ring the choice in yellow.
  - **ChoiceNav** (a way in that goes somewhere, polish PC-17: where her people are now, where her mail is now): rows in one flush `Card`, each a 20 px glyph `text-muted` on a 32 px `surface-sunken` tile (or no glyph, for a list of names), the words semibold over one muted line, and a `text-subtle` chevron at the end; 64 px with a glyph, 44 without, hairlines starting where the words start. No cream tile, no ring, no radio: it goes, it doesn't choose. Topics are its rows with no glyph, the name over "287 agreed" (or "Nobody has answered yet"), with where the counts come from said once in a caption under the card (PEOPLE-17); a topic leads with "287 of 300 agreed to email" and one muted line of where, then who agreed as a `PeopleCard` ("Your import · Nov 15").
  - **SignInWith** (sign in): full-width buttons at `control-lg`, one per provider, each its mark and "Continue with …". Apple's is ink (`surface-inverse`, `text-inverse`), as Apple asks; Google's is the panel with a hairline `border-default` ring and its own colored mark. "Use your email" is a ghost under them.
  - **ChoiceChips** (content: a template, a line, a topic, a frame, an amount): FilterBar's chips, the chosen one solid ink with an ink check, its second line muted under the chips. `TemplatePicker` draws its templates this way.
  - **SelectableList:** a chosen row is `surface-selected` with no edge; an on checkbox is `surface-inverse` with a `text-inverse` check. On a computer the checkbox is the face's (20 px, in the face's place on hover, focus, and on every row once one is chosen); on a phone a long press starts choosing. The bar is on the panel with `shadow-overlay` at the top of a list on a computer; on a phone it docks in the screen's action bar in New email's place, its actions on one row.
  - **Dial:** look C's well (`surface-sunken`, 2 px around the settings), the chosen setting lifted on `surface-panel` with `shadow-raised` and semibold, with no check, so "Ask first" keeps one line on a phone (a longer language wraps, never cut).
  - The email preview's frame and sample logo draw in ink until her brand color is data.
  - BuffCore's `Switch` stays yellow until it takes a tone: it is the one accent on a selection that Reach can't change.
- **PlaybookTile:** a row in one white card (`PlaybookRows`), never a bordered tile: a quiet glyph on `surface-sunken`, the name over its one line, and at the end what a running one did ("4 sent", a caption) or the one chip for what it needs ("Needs a yes"). No accent, and no chip that repeats its heading ("On" under Running). The chip or the end caption sits on the name's line; the name and its line wrap rather than end in “…” (the snapshot counts cut interface words as cut off). In a desk pane the rows run plain and inset, the open one on `surface-selected` at `radius-control`, and its section heads are labels at 620, never titles. The top of Reaches uses the same rows: under its one quiet field (a pill with no label, "+ Add a release note" and one caption with the drafting cost), Playbooks, Flows and Templates in one card, then "Recent updates" in a `Card`, each the status glyph, the subject, "287 people · tomorrow at 10:00 AM" and the status word at the end, never a chip. Flows list the same rows (polish PC-09): each flow's name over its short recipe and "126 sent" at the end, and only one that waits for her carries a chip ("Needs you").
- **Recipe:** steps as rows in one card (between hairlines in a desk pane). A step's kind is a caption word over its title, which is `body` semibold, never smaller than its detail; a send step shows its email's opening with each `{variable}` as a chip. A decide step's chosen option is FilterBar's chosen chip, solid ink with an ink check. One pencil a step opens its sheet (a bottom sheet on a phone): the words, a send step's whole email, a flow's own settings (its template, line or wait, kept as she picks, so its foot says Done), then Move up and Move down at the start and Remove alone at the end, its trash glyph and word in `error-ink`, 16 px from the moves. Remove closes the sheet and a toast above the tabs says "Removed “Tell me if they reply”" with Undo; never a box left in the list, and never a silent delete. What starts it stays first: it neither moves nor goes. Once the flow is on the recipe only reads (no pencils, no Add a step), with "To change its steps, turn it off first." over it. Playbooks and flows share it, in one frame: the name, one muted line of who, cost and checks, the switch, what it did since it went on, the recipe, and the rest behind one fold row.
- **New flow** (SEND-17): her sentence leads, one quiet box with no label over it ("Say what should happen" is the frame's line), and "Make the steps" is the bottom primary until there are steps. The templates follow as `ChoiceNav` rows with the `list-checks` glyph, and "Step by step" last (`plus`). Once steps exist they lead, under one line of where they came from with "Start again" at its end; the box and the templates wait behind it. No "Start blank", no sparkle.
- **Templates** (SEND-14, SEND-15): each row's one meta line is what it sent, when and who uses it ("14 sent · last Nov 17 · used by Welcome new people", this year's day with no year); one her product starts says "Your product starts it ·" first, in place of a chip. "Add a template" is the phone's bottom primary. A template leads with the email as it arrives, each value a chip; then her words in one `Card` as the composer's open shape, read as words (each `{variable}` a chip, never raw braces, no label over them), a tap opening the quiet field. What holds a send is one `StateLine` under them. In the Variables card a name is plain when it has a value, and the chip only when it is empty or unknown (`VariableChip`: one chip, its glyph inside). Versions end with "In use" and a check, or a small secondary "Use this one". What saving does is one caption by Save.
- **The email as it arrives** (`EmailPreview`, the update card's `CardMail`): who it is from is the name, semibold, over its address (caption, muted), never "Name <address>" in one string (SEND-19); its words keep their paragraphs, each `{variable}` a chip.
- **Look** (SEND-16): Layouts and Signatures are each one flush `Card` of one-line rows: a layout led by a 40 by 32 thumbnail of its band (bold, soft or plain), a signature by its 32 px face, or the workspace's mark for an address; the name semibold over one muted line ("lumennotes.example · 3 addresses"), a chevron at the end. Each explanation on a layout or signature is one caption, never a box.
- **People** (polish PC-15): on a phone the large title holds its one muted line ("300 people · 287 agreed to email", Topics at its end) 4 px under it, its 44 px taps drawn into the space around, then the search pill, the chips and the list 16 px apart. A row ends with what they said about email only when it isn't a yes ("Hasn't answered", "Asked us to stop"): the header already counts the yeses. On a computer the pane's head counts everyone, so its line says only "287 agreed to email".
- **SearchField:** search, drawn one way everywhere (Inbox, People, Privacy's find, Inbox search): a `search` glyph at the start, then the quiet field with its hint ("A name or an email"), on `surface-sunken` with a hairline `border-control` edge, 44 px tall. A pill on a phone; the box (radius 8) on a computer. No label over it (tell 11): the label ("Search people") is read aloud, never drawn. Where search opens elsewhere (the Inbox's views on a phone), it is the same shape as one button. The rail's own "Search /" chip stays the rail's.
- **FilterBar:** a chosen filter's chip is solid ink (`text-strong` fill, `text-inverse` words; the rest the sunken well with a hairline), drawn by `design/parts/InkChip.tsx`, since BuffCore's `Chip` has no ink tone; People's kinds and tags use the same chip (PEOPLE-18). Its menu (`design/parts/FilterMenu.tsx`) floats under the chips with `shadow-overlay`, from their start. At a bar's end (the inbox's Kind on a phone and in a computer's pane head) the chips stand alone, with no Clear (the menu's first choice clears), and the page draws the menu from the end over the top of its rows, since BuffCore's `AppFrame` lays the page over its top bar: hairline rows, the chosen one with an ink check, never the accent. Nothing matching says so, and the chips' own Clear is the only way out: no second button. Results' charts draw with tokens only.

No one-off styles for a button, card, field or chip. Changing a component changes every screen that uses it.

## Layout, spacing and density

**Space:** a 4 px base (`space-1` is 4 … `space-20`), used in steps of 4, 8, 12, 16, 24 and 32.

**Phone:**
- 16 px gutters;
- every target at least 44 px, with 8 px between neighbours;
- the primary action at the bottom, inside thumb reach;
- large titles at the top of a section's first screen;
- lists of 72 px rows;
- a thread hides the tab bar and keeps the composer at the bottom.

**Computer:**
- the three panes and the person panel of `ListDetail`;
- 58 px rows, a 14 px thread body, and 24 px padding inside a pane;
- the thread's text at most about 640 px wide;
- every control still taps at 44 px, because a tablet shows the desk and is used with a finger. A smaller control (a 28 px icon button) draws its shape at that size, centered in a 44 px tap area. The density comes from the drawn shapes and the gaps, never from smaller tap areas. The wide rail's views (from 1200 px) go furthest: 32 px items at a 36 px pitch, whose 44 px taps overlap their neighbours' by 4 px each way, so the column fits a computer's height (SYS-11).

**Radii:** keys 4 (`radius-key`), controls and rows 8, cards inside a pane 10 (`radius-card`), panes 12, sheets and overlays 16, bubbles 18 (`radius-bubble`), and faces and pills fully round.

**Direction words:** start and end, never left and right.

## Navigation

The sections and where every screen lives are in `plan/structure.md`. This is how they look.

- **Phone (under 768 px):** a `TabBar` with the five sections, visible on a section's top screen. A thread is pushed full screen, with no tab bar, and the composer sits at the bottom.
- **Tablet (768 to 1199 px):** the views column and the list beside the thread.
- **Computer (1200 px and up):** the full desk: views, list and thread, and the person panel from 1440 px; from 1200 to 1439, views, list and thread.
- The sizes are the app's own width, measured where it sits (`SizeRoot`), not the window's: beside the prototype's panel, or in any narrower frame, the app lays out for the room it has.
- **A pushed screen** (a person, a thread) has a top bar: back at the start, then the person (a face, the name and the kind), and at most one action at the end. On a thread, a slim bar under it says who holds it (their face, or the dashed (+) slot while nobody does) and the one quiet action, a ghost button with its glyph ("Take it", "I'm on it", "Hand to Sam"); none while the composer is already a note. A watcher's bar says "Watching", and the composer's quiet line "Read and add notes".
- **A pushed screen's actions** sit at the bottom on a phone; on a tablet or computer they end the page's column, at its foot, never the window's corner. A thread's More is its bar's one action, at the end edge.
- **A task with steps** (bringing people in, your address, a new update, Add money, an invite) opens over the section, with Close at the start of its bar, no tab bar, and its one primary button at the bottom, the bar's whole width on a phone. On a tablet or a computer it is a centered sheet, 640 px at most, with the same bar and its cards on the canvas inside it; its actions are the sheet's foot.
- **Getting started** is a full-screen flow with no tabs, and it ends on Home.
- **Later:** a sixth section, Phone, arrives with calls in the app (Q18).

Do:
- **Do** keep the five sections in the same order and words on every size.
- **Do** mark the current section with ink and its glyph, never color alone.
- **Do** give every pushed screen a back and every task a Close.

Don't:
- **Don't** put a tab bar on a thread, a task or getting started.
- **Don't** add a hamburger menu or a second bar.
- **Don't** put the primary button in a top corner.

## The console

The console (`apps/admin`) is for Reach's staff, the people who run Reach as a service, on a computer: every workspace, the money, sending health and providers (C-128 to C-131). Founders never open it; their computer is the app's desk. It is BuffCore's admin shell on Reach's theme, opening on Overview.

What holds there:
- Inter and JetBrains Mono from the app's own files (`apps/admin/src/fonts.css`), on the same tokens, light and dark.
- The budgets: the accent at most twice per screen, one primary button, at most one chip per row.
- Sentence case, start and end, every word through `t()` in English and Spanish, and every amount, count and time through `Intl`.
- The canvas and its panes, drawn only with `@buffcore/admin-shell`'s components.

What differs:
- **Words:** staff may read the trade's terms (domain, DNS record, bounce, audit log) where they name what staff act on. Never an ID where a name exists, and still no walls of explanation.
- **Density:** lists with sortable columns across the screen, not the desk's three panes. A status may be a chip, since staff scan for exceptions, but one per row.
- **People:** a workspace leads with its name, then its owner by name and email. On Money and Sending, where staff refund or pause, the name cell holds the owner's name under it, muted (`NameCell`). Faces wait for a console face component (tell 6).
- **Audited reads:** a screen or tab that shows people's contact data shows the audit line (Workspaces, Money, Sending and a workspace's page).
- **Figures** end their column: a balance's chip ("Low", "Empty") comes before the amount, so every amount shares one end edge. A row's Refund starts at one edge, and the audit log's glyph ("Open the audit log") ends the row.
- **The zone line** ("Days and times in Eastern Time.", `ZoneLine`) is a caption, shown only where a day or a time is on screen; the Money tab leads it with the balance every refund is measured against ("Balance $14.20 · Days and times in Eastern Time.").
- **State:** where a workspace stands (nothing left to send with, a domain that waits, sending on but held until money is added) is one calm line, a glyph in `attention-ink` and a body sentence (`StateLine` in `apps/admin/src`), never a tinted `Banner`; a done write is `DoneLine`. The providers panel keeps BuffCore's `Banner` for the one service that needs the Owners; one that is down or struggling has what Status heard as its second line ("9 of 9 refused in 15 minutes · last heard 1 minute ago"), so See errors sits between two lines.
- **Money that left outside Reach** says so: a bank's win is "Taken back", never "Given back"; a refund made in Stripe is "Money given back in Stripe · $20.00, Reach paid $5.80"; and under "Markup earned", "Reach paid $20.80 in fees and refunds beyond a balance".
- **Nothing here:** every list says it with `EmptyState`: its glyph, a title and one line, with the next step when there is one ("Try the owner’s email, or clear the search."); the page's subtitle never repeats a zero. A by-day list shows only the days something happened, and "No sends on the other 4 days." under it.
- **Scenes** draw each console page whole, in BuffCore's bar and rail (`apps/admin/src/prototype/InConsole.tsx`), so its density is judged on the frame that ships.
- **Writes the audit keeps** (a refund, a pause, a resume) ask why in one `ReasonField` (`apps/admin/src/ReasonField.tsx`): two rows, the prompt as its placeholder, "Only Reach’s staff read it" under it, and "Say why first." once OK was pressed with it empty. A refund requires it, since it can’t be undone. An OK is never a dead button: an amount too high or unread turns the red Refund into "Use $14.20", which corrects it. Over the rule’s pause, the dialog says "Make Bluebird Supply’s pause Reach’s?", and "Pause as Reach’s" is the quieter button beside Resume.

Until BuffCore's requests land, six things are BuffCore's and not worked around: a `Switch` that is on is yellow (it takes no tone), DataList's headings are in capitals, the rail's current page has no raised fill in light, DayBars are in the accent (keep them off Reach's screens until then), a Panel's head is no bigger than its text, and a row with a `sm` button stands taller than one without (its 44 px box).

## Motion

Short and calm: 140 ms for a press, 220 ms for a panel opening, 360 ms for a result arriving. Motion explains a change and never decorates. The replying dots pulse slowly, and that is the one loop. Reduced motion stops it, and the shells respect it.

## Depth and elevation

Four levels, felt rather than drawn:
1. **The canvas** has no shadow.
2. **Small things lifted inside a pane** (the selected Reply or Note tab, their bubbles on a phone) take `shadow-raised`: a 1 px ink ring at 5% and a 2 px soft drop.
3. **Panes and cards on the canvas** (the update card included) take `shadow-panel`: a 1 px ink ring at 3.5%, a 2 px soft drop and a 24 px diffuse one.
4. **What floats** (the composer, the draft card, menus, sheets and toasts) takes `shadow-overlay`.

Notes, check lines and wells inside a pane take no shadow: a hairline ring of their edge color and radius 10 (`radius-card`).

Hairlines (`border-hairline`) only separate list rows and a pane's header from its body. A selected row is a fill, not a border or a glow. No glassmorphism except the phone's tab and status bars, and no gradients.

## Do's and don'ts

**Budgets:**
- the accent at most twice per screen;
- at most one chip per row, usually none;
- an icon before a title only in navigation;
- one primary button per screen.

Do:
- **Do** lead every list of people with faces.
- **Do** show who holds a conversation as a face, and who is replying as live dots and words.
- **Do** put what only the team sees on the note cream, marked as such.
- **Do** show costs, counts and times with tabular figures, and before the person commits.
- **Do** ask before mail goes that she didn't just approve (Resume sending): a sheet that names what goes, to how many people and the most it takes, then what carries on, with a primary that says exactly that ("Resume and send to 239 people") and "Keep it paused" beside it. Nothing sends in one tap.
- **Do** design and check light first, then dark; both pass contrast.
- **Do** say what happened and what to do next, in plain words.

Refuse (the tells Reach showed until 20 November 2026; friction 49):
1. A chip on every row: a holder chip, a status chip or a channel chip.
2. Settings rows (an icon, a title, a subtitle and a chevron) used for content.
3. The timeline as a stack of tinted alert boxes.
4. Mono as costume, for times and costs.
5. A phone layout stretched onto a computer.
6. A grey glyph where a face belongs.
7. Flat type, where everything is 14 to 16 px told apart only by weight.
8. Walls of explanation.
9. Stock blue info boxes and orange warnings.
10. The "AI look": gradients, sparkles and glowing borders.
11. A label over every field, or a stacked form for a composer.
12. Technical words a founder would have to look up, yellow text on light, and color alone for a status.

## Agent guide

Read this file and look at the comp (`pnpm review`, look C) before changing a screen or a component.
- **Drawing:** draw with `@buffcore/ui` and `design/components/`, use only tokens, and send every word through `t()` (English and Spanish). Format every cost, count and time with `Intl`, in tabular figures.
- **Before the snapshot:** run `pnpm ape design check`, then `pnpm ape prototype snapshot` for every scene.
- **When the look changes:**
  1. Run the look check (the `look-check` skill). It compares the snapshot with `design/references.md` and the comp, before anything else.
  2. Run `ape-critique`, and answer both Fix lists.
- **A new component** is its own change: add it to `design/components/` with a showcase first, then use it.
- **When the design system can't express a need,** file a request (`ape-request`) rather than working around it.
