# Reach screens and parts

The detailed recipe for each part and screen, moved out of `design/DESIGN.md`'s Components so the contract stays short. The rules that apply across screens stay in DESIGN.md.

The recipes below give the computer's numbers first and the phone's after "Phone:".

## Face

- **Face:** initials in a circle on the person's hue. For people outside the team, a soft tint with deep initials; for the team, solid with white initials.
  - Sizes 20, 24, 32, 40 and 56. At 20 px and under, it shows one letter.
  - An optional presence dot (`live`, 8 px with a 2 px panel ring) and an optional small badge face at the end.
  - A photo, when there is one, replaces the initials. Never a grey glyph.

## ConversationRow

- **ConversationRow:** 58 px tall, with 12 px start and end padding.
  - A 32 px face, then two lines: line one is the name (label, 620 when unread) and the subject (label, `text-body`); line two is their kind (caption, 500, `text-muted`) and a ` · `, then the snippet (caption, `text-muted`), cut with an ellipsis.
  - At the end: the time (caption, tabular), then the holder's 20 px face, or nothing when nobody holds it.
  - Unread is a 6 px yellow dot at the start edge, in a 1 px `brand-pressed` ring, so it keeps its edge on a chosen row.
  - "Sam is replying" replaces line two's words with three `live` dots and the words, at the line's size. It, or a lead before the words, takes the kind's place on line two: it matters now, and the kind is on the person.
  - A lead is drawn as look C draws it: a 16 px glyph (`@` a mention, `bell` a reminder, `users` a teammate's send, `clock` a time) and quiet words (`text-muted`, regular, never bold), then the words after it. Words that would show only a letter or two after a lead (under 48 px) step aside. Sent says who sent only when it wasn't her ("Sam sent:", "Sent by Sam as Maya:"); her own sends have no lead. What has waited too long (Home's brief) has its lead in the red ink, glyph and words (`leadTone="risk"`, `error-ink`): the `clock` and "No answer since Sunday."
  - Selected is `surface-selected` with radius 8. No chip on the row.
  - On a computer the face is the checkbox (`SelectableList`'s `checks="face"`, as Front and Gmail): a hover or focus turns a row's face into a 20 px checkbox, and once one is chosen every face shows its checkbox. No checkbox column at rest.
  - Phone: 72 px tall, a 40 px face, body text. Line one is the name (body, 600) and their kind beside it (caption, `text-muted`); when room is short the kind leaves (under 40 px) before the name is cut. Line two is the subject (`body-sm`, `text-body`, 600 when unread); a lead is followed by the words it introduces, as the comp's "@ Sam mentioned you: "@Maya can…"", and the snippet shows too when there is no subject (a text, a voicemail). Search's results keep the words that matched.

## Timeline

- **Timeline:** a conversation, not a list of alerts.
  - Computer: messages as mail blocks, each with a 32 px face, the name, "to maya@" and the time. The first, older messages fold to one line. The newest block's head ends with Reply all (when others were on it) and Forward as quiet glyphs (look C's ↶); a phone has them in the thread's "…". Never a link floating under the mail.
  - Phone: bubbles, with theirs at the start on `surface-panel` with `shadow-raised` and ours at the end on `us`, both radius 18. The sender's 24 px face goes beside the last bubble of a group. Times sit between groups only (caption, centered).
  - Phone: plain mail stays a bubble on its own side, files and history included: its files are raised rows under the bubble, "Show earlier" a caption under it, and who was copied ("Cc: Sam Okafor") or who sent it as whom a caption under that.
  - Phone: a thread opens on its newest mail. It shows the newest group of emails and what came after it (a note, "Sam is replying"); everything older waits behind "Show 3 earlier emails" at the top, until BuffCore's frame can open a page at its end.
  - **Note:** a card on `note` with a 1 px `note-edge`, radius 10. Its head is one line that never wraps: the author's 20 px face, first name ("Sam"), the clock time (the day is in the stamp or the mail above; another day's note keeps it), then a lock glyph and "Only the team sees this" at the end; in a longer language those words fold within their own column beside the lock, never cut and never a row of their own. Mentions are 620.
  - **Replying:** three `live` dots and "Sam is replying".
  - Events (a call, a stage change) are one caption line with a glyph, never a box.

## MailBody

- **MailBody:** one email as it reads in Reach, inside the Timeline's mail block. What was safe to keep of its HTML is drawn as blocks in the theme's type, at most 640 px wide.
  - Above it, one line when the sender couldn't be confirmed, and one when its pictures wait for a tap (a sender nobody has written to).
  - Under it: the history it repeats, folded to one line; the attachments, each a row with its size; and, for an email too big to show whole, the way to see the rest.
  - Phone: mail laid out as a page (pictures, headings, links: a newsletter; a sender who couldn't be confirmed; one too big to show whole) takes the full width, never a bubble: a card on `surface-panel` with `shadow-raised` and radius 12, led by the sender's 20 px face and name. Pictures that wait are one line above the card: the image glyph, "Pictures are off", then "Show images" and "Always show" (ghost), which wrap under the words when a language runs longer.

## DraftCard

- **DraftCard:** the AI's draft as a card above the composer, on `surface-panel` with `shadow-overlay` and radius 12, in three tiers as look C draws it.
  - The head: a pen glyph and "Draft from the AI", then where it came from and how sure on one caption line ("From your sharing help page · Very sure"). On a phone the title is at the body's size (`body`, semibold) and the caption under it; on a computer the title is `label` and the caption sits beside it, as `desk-inbox.png` has it. The caption wraps inside the card, each dot bound to the word before it, so a wrapped line never starts with "·". The close (✕) sits on the title's line, its 44 px tap overhanging the head, so no band opens under the title.
  - The body: the bubbles' size on a phone (`body`, 15); on a computer `body-sm`, over the 14 px mail blocks, and with the actions it starts under the title, not under the glyph.
  - "Use this draft" (the primary, yellow, with a "Tab" key hint on a computer only), then "Edit first" (secondary). "Use this draft" puts it in her reply, and she sends it: no key sends it. "Remember this answer" waits for the line under her sent reply. The key hint sits beside the button until BuffCore's Button can hold one inside it: asked in `plan/requests/button-key-hint.md`.
  - Every kind is Suggest until the dial (C-075), angry mail and money included. With the dial, Ask first names the action and who it reaches ("Send to Ines"), never "OK", with no key hint.
  - A caption under the actions only when it says something of its own: angry mail and money never go without her ("Angry mail never goes to Kofi without you: only your Send sends it.").
  - States: drafting, ready, not sure ("Write it yourself"), edited, used, and answered: a teammate replied first ("Sam answered Kofi 1 minute ago."), with "Put it away".

## Composer

- **Composer:** inline at the foot of a thread, on `surface-panel` with `shadow-overlay` and radius 12 (Phone: a sheet with radius 16, topped by `shadow-panel`).
  - Reply and Note tabs, as a segmented control: each tab drawn 28 px tall (caption, semibold) in a 2 px well, each in a 44 px tap. Note turns the field `note`.
  - One line: "From maya@" and "To Priya", each a face and a word, each changeable. It sits beside the tabs, at the end, when it fits, and takes a row of its own when it doesn't (a Reply all). A name is never cut: To goes whole to the next line first, and no divider is left alone (each end has its word, so there is none). On a narrow composer (under 520 px) Cc and Bcc says "Cc". Writing as a teammate, From is their face with a small face of who writes.
  - The text field, a `WritingField`: two lines from the start, growing to eight (twelve in an email).
  - One quiet line: a `live` check glyph, "All checks pass", then "at most $0.01" (caption, tabular). A glyph and its words stay together: the words wrap beside it. A time it is set to go and a reminder each take a quiet row of their own under it. A failure names its cause, and Send is the one way to try again (no "Try again").
  - Send is the primary, with "⌘↵" on a computer.
  - "Cc and Bcc" ends the From line, as a caption; once someone is copied it says whom ("Cc Sam Okafor").
  - No label over the field, and no stacked form. The field is quiet (`TextField variant="quiet"`), with no box; on a phone it sits in the composer's own box (`surface-sunken`, a hairline `border-control` edge, round at its ends), which holds Send too, with "+" just outside it (a computer's search keeps the box). A new email's To field keeps its box until the quiet field has no fill, so its chips stand apart from it.
  - Phone: the sheet sits on the bottom edge in three rows, about 150 px at rest, above the home indicator (its bottom inset, then 8 px); while the keyboard is up it drops the inset, so the quiet line sits 8 px over the keyboard.
    - Reply and Note share the first row with From, and "Cc" for Cc and Bcc. To is the thread's person, already named in the bar, so only Reply all says it.
    - The field's box is the second, as Messages draws it: "+" just outside the box at its start, on the field's last line (its glyph on the gutter, its 44 px tap reaching into it), then the box holding the field and a round Send at its end (an arrow on `brand-solid`, drawn 32 px in a 44 px tap; `border-default` while it waits). Her words start at the field's own padding (12 px), in a reply as in a note. The field is a `WritingField`: it rests at two lines, its hint on the first, so it reads as a place to write, and grows with her words to eight, then scrolls inside, "+" and Send on its last line, so her words are never cut (C-134). While she writes, the box wears the focus ring, never the field inside it. A file, Send later and "Remind me if no reply" sit behind "+", one row each in its sheet; a note has no "+", and its box takes the whole row.
    - The quiet line is the third. The signature is said on a wider screen only.
    - The field's hint names a person by first name ("Reply to Priya…"); a company, a newsletter or a bare address gets "Reply…".
    - A toast rises above the sheet (and the draft card over it), never over Reply, Note or Send.
  - A new email (`open`): no panel of its own. The subject is a line between hairlines, the body fills the room left, the signature sits under it as it will arrive, and the quiet line and Send are at the foot.
  - An update's draft (`open` on a page, `inPage`): a task, with Close and no tab bar. The email is one white `Card`: its head lines first, as a new email's (To "287 beta users · product updates", When "Tomorrow, 10:00 AM their time", From the address; each a word, what it holds and a chevron, its choices opening under it), then the subject between hairlines, every line of the body (the page scrolls, never the field) and the signature. "Review before sending" is the task's one primary, at the bottom; there is no foot.

## GateRow

- **GateRow:** what the gate found, as that one line when all is clear. A warning or a block opens to one line per check, each with a fix. It is never five lines when nothing is wrong. A balance that doesn't cover it heads as a warning, never "All checks pass" (SEND-20). Each part of its line keeps its dot with its words, so no line ends in "·"; each check is drawn as the update card's are: its glyph, the name semibold over the detail (caption), the fix under the words, with no sunken well.

## ListDetail

- **ListDetail:** the computer's desk. Panes float on the canvas, 8 px apart, with 8 px margins:
  - the views column, 216 px, on the canvas itself with no pane;
  - the list, 368 px (320 px on a tablet);
  - the thread, flexible;
  - the person panel, 280 px: their head and About, then Recent (their newest three, each a glyph, its newest words and when by the inbox's rule; the open one in the selected fill, "· open now", not a button; "See all 6" to their page) and Agreed to (each yes by email with where and when hung under the word, or the stop alone), from the record their page reads (C-145).

  A tablet drops the person panel, and its thread's head gives the subject the first line, with assign (the dashed (+) slot, or the holder's face), snooze and Done under it. A phone shows one pane at a time.

  A pane's head (`PaneHead`) is 56 px tall. In a list its title starts 16 px in, where the rows' faces and the chips under it start; in a detail pane it starts 24 px in, where the detail's words start, as the thread's head does: one start edge per pane.

  A detail pane's head and words stop at the reading width (`READING`, 640 px, the thread's measure) from its start edge, and the pane's white runs on past it (C-145).

  Flows and Templates are desks from 768 px (SEND-13): the list pane (its title, and a quiet "+" at the head's end, as the inbox's, "New flow" or "Add a template" read aloud) beside the open one, its rows' heads labels at 620. With none open, the detail is the hint. A template's Save ends its column, the caption of what saving does beside it at the column's start (C-145).

## ProfileHeader

- **ProfileHeader:** a 56 px face, the name (title), the kind and organization, the address, then quiet buttons (Email, Note, more).
  - Below it, facts as label rows: the label in `text-muted`, the value in `text-body`.
  - A customer's stage is a glyph and a word.
  - Phone (`size="page"`, a person's page and their privacy page): the face beside the name at `heading-3`, the kind line at `body` (a kind changed in one tap keeps its chevron), the address at `body-sm` muted, on the canvas; Email and Note under it as quiet buttons at `body-sm` medium with an ink glyph.
  - A person's page (polish PC-15): "Talking since October" under the address (`since`), from their first conversation. Under "Agreed to", a "Recent" `Card` with their newest three conversations as 44 px rows (the newest words `body-sm`, the time a tabular caption, then the holder's 20 px face, as the inbox's row ends), "2 conversations" quiet at the head's end; none before they have written. Each opens in the inbox. A grid cell's where and when are a few words on two lines ("Your import · Nov 15", "Signup · Oct 3"); a stop from everything is said once above the grid and each cell is the dash with "Stopped". A kind changed, a merge and what didn't go through are toasts above the tabs, so the cards never move. Offline, Email, Note and Ask wait (an action's `disabled`).

## Card

- **Card:** every screen's card. It is white (`surface-panel`) on the canvas, with radius 12 and `shadow-panel`, and no drawn border. It has a quiet head (an optional glyph, or a workspace's 24 px mark in its place, the title at `body-lg` 560, and a quiet word or a link such as "See all" at `label` 500 at the end), then the content, then an optional band at the foot on `surface-sunken` (who on the team holds what). A list of people runs edge to edge inside it (`flush`): with no head, its first row starts at the card's top edge. `dense` (12 px padding, 4 px between lines) is for small cards. Home's figure tiles keep those numbers on a panel of their own that is a link, since each opens the list it counts, and the three stand one height. In a desk pane a section's head is `label` 620, over the pane's 13 px rows.

## FactRows

- **FactRows:** facts and settings as one calm part, for what is content (a person's About, what Reach holds about someone, a line, a playbook's details, an import's counts), never settings rows (tell 2).
  - Each row: the label (`label`, `text-muted`) in a column of its own (30%, 96 to 160 px), then the value (`body`, `text-body`; `body-sm` on a computer), wrapping by word, with one caption line under it for where it came from. Hairlines between rows, 12 px above and below each.
  - A chevron at the end only when the row opens something (a sheet, a screen), and then the whole row presses.
  - Counts and amounts (`ends`): the label takes the row, its help under it, and the value sits at the end in tabular figures.
  - It sits in a `Card`, whose padding is its edge: no empty band above the first row or under the last. Labels are short ("Came from", "Record", "AI remembers").
  - Navigation (More's sections) is `MenuRows`, below.

## MenuRows

- **MenuRows** (PEOPLE-16): More's ways in, as rows in one flush `Card` with its quiet head, never `SettingRow`s on the bare canvas. Each row: a 20 px `text-muted` glyph, the name semibold over one short muted line (no period) that wraps rather than cuts in a longer language, then at the end an amount in tabular figures or where it stands (a `success-ink` check and the word when done, the word alone when not yet; never a chip), and a `text-subtle` chevron. 56 px on a phone (`body` over `body-sm`), 44 on a desk (`label` over `caption`), hairlines from where the words start. More is three of them: Your workspace (the business, its own address, Lines, the postal address, layouts), You and your team (Team, Alerts), and Reach (Balance, What Reach knows, The AI, Privacy, Settings). On a computer they sit in two columns at the page's reading width, the workspace's at the start.

## ApprovalCard

- **ApprovalCard** (the compact form: a playbook's update, the first email):
  - the email's preview is the hero: a well with the sender line, the subject (title) and the body's first lines with the variable chips, its line breaks folded into spaces so a greeting never fills it: three lines on a phone, two wider;
  - then one summary line, "287 people · tomorrow 10 AM their time · $0.03 · all checks pass": each dot is held to the word before it by a no-break space, so the line breaks after a dot and never starts with one;
  - then "Review" (the primary). Where the screen's bar holds the primary (the first email: "Send it to yourself"), the card has no foot (PC-17).

## The update card

- **The update card** (`UpdateCardView`, polish PC-08) is the full form, look C's four rows and Send: the email, then one white card of To, When, Checks and Cost, each value one line where it can be.
  - To: up to three 20 px faces, "287 people" (semibold), the topic on a muted caption line under it ("Product updates"), and "13 held back: they haven't agreed" with a small muted chevron, since it opens them by name (why each is held back is said there). Who is held back for too many emails is said once: in its check while that is open, else here.
  - When: "Tomorrow, 10:00 AM their time". A check's finding is `body-sm` on a phone.
  - The foot says where it stands in one line, with one more only when it adds something: "Goes out tomorrow, 5:00 AM to 1:00 PM your time.", "Going out now" with "Undo stops it for anyone it hasn't reached.", "Sending · 142 of 287" with Undo kept, "Undone. Nothing was sent.", "Held: add $0.01 to send it.", and once the money is in, "Your balance covers it now." with "Send to 287 people" and the undo hint.

## Balance and Add money

- **Balance and Add money** (polish PC-16):
  - Balance is one card: what is left as the `lg` Figure, one state line only when it isn't fine ("Running low: about 3,300 emails left", "Sending is paused until you add money"), the price in one muted line, and the free sends to herself in its foot band. Then "Recent" as a flush card of 64 px rows (what, semibold, over when; at the end only what moved the balance, or a quiet "Free" or "In the total"), with the running-total rule once, as a caption under it.
  - Add money is a task: the amounts as `ChoiceChips` (`md`) on the canvas, so choosing one never reflows them, with Stripe's line and a lock glyph under them, and Pay names the chip she chose ("Pay $20.00"). Done shows the new balance as the `lg` Figure, with "$20.00 added" over it.
  - On Home at zero the money leads the next step's card (the pause glyph, "Your balance is $0.00, so sending is paused") and Add money is its one primary; the step waits as a muted line. Running low, the balance's hint leads the card with a ghost Add money after it.

## SideRail

- **SideRail:** the views column on a computer, with:
  - the workspace open: its mark (its first letter on ink, 24 px) and its name, with a chevron to switch only when there is another;
  - search ("/");
  - the views with counts;
  - the folders (Sent, Drafts, Snoozed, Done, Spam);
  - Addresses, last because they grow with the team: on a laptop's window the column scrolls them, never Sent (C-145; the phone's list of views keeps the same order);
  - Team, with presence;
  - the balance at the foot; running low or paused, the `triangle-alert` glyph and its word ("Running low") take the label's place before the amount (polish PC-16).

  On a computer (from 1200 px) items are drawn 32 px tall with a radius of 8, 4 px apart (a 36 px pitch, as look C's rail), each in a 44 px tap that reaches 4 px into its neighbours'; a tablet's compact rail keeps its own 44 px taps. The open view wears the one raised chip; the section it is in (Inbox, while For me is open) is marked by ink and 600 alone, so one place reads "you are here".

## TabBar

- **TabBar** (phone): the five sections, each as a glyph and a word, on the panel with a hairline top. The current section is ink, the others `text-subtle`, and there is no pill. Inbox is the tray (`inbox`), Reaches the broadcast (`broadcast`), never a sparkle, and More the grid (`grid`).

## Back

- **Back** (`design/parts/Back.tsx`): the one way back on a pushed screen, a thread and a getting-started step: `chevron-left` at `md` in `text-strong`, with the section's word beside it at `body-lg` 500 when it helps ("‹ People"), in a 44 px tap area. Never an arrow, never a second style.

## The frame's bar

- **The frame's bar** (`PageFrame`, polish PC-04): no hairline. A pushed screen's is as tall as BuffCore's top bar (`height-top-bar`), so back sits where a thread's does; a task's is 44 px. Under a pushed screen's bar its page starts at the bar's edge (`UnderBar`): as much room under the bar's words as over them. A task's page and a section's top keep BuffCore's room.
  - A pushed screen's sits on the canvas: Back at the start, and a list's name (`body-lg` 560, its count muted) beside it when the name belongs there (For me, Search), with at most one action at its end (a list's Kind). On a computer its start lines up with the page's column.
  - A task's sits on the panel with `shadow-raised`: Close (×) at the start, its name centered (`body-lg` 560), and nothing else; a later step's way back is a ghost "Back" in its foot.
  - The frame owns the page's title: `heading-1` on a section's top screen, `heading-3` everywhere else, with its one muted line held 4 px under it. A task's bar names it, so its page heading is only there when it says more ("258 people are ready to come in").

## The workspace mark

- **The workspace mark** (`design/parts/Mark.tsx`): its first letter on ink, 24 px on the rail and in rows, 20 inside a line of text, and a face's size (32 on a desk, 40 on a phone) where it stands for the team in a list of people: the team's shared addresses wear it on Lines and a line's page (PEOPLE-11), so "The team's" never looks like the Owner's own face. Its corners grow with it (6, 8, then 12).

## The team

- **The team** (PEOPLE-07): one `Card` of 72 px rows (58 on a desk), each a 40 px solid face, the name semibold ("Maya Torres (you)") and one muted line, "Owner · maya@example.com", which wraps rather than cuts in a longer language; an invite waiting is a row in the same card, a soft face, its address (cut in its middle when long) and "Invited as Watcher · not joined yet". No chip. A member's page leads with `ProfileHeader` at `size="page"` with the team's solid face.

## WorkspaceRow

- **WorkspaceRow:** a workspace you belong to, as a row in a Card: the rail's mark, the name (semibold), and your role in it ("Teammate · Maya’s team").
  - The open one carries an ink check, never the accent, and doesn't press.
  - At the top of More it says "Switch" before its chevron. More shows it only when there is another workspace, so a person with one sees More as it was.

## OwnerLine

- **OwnerLine:** who does what the reader's role can't, said once: the Owner's 20 px solid face and one sentence (`label`, `text-body`), never a grey glyph or a box. It takes the place of the button a role has no use for, on Team, Privacy, Balance, a Watcher's People ("Maya and the team bring people in and sort them. You read and add notes.") and a Watcher's Home, in the next step's place (C-087). A role sees no control it can't use; where one would stand, this line says who does it.

## StateLine

- **StateLine:** where something stands, as one calm line with no fill and no border, in place of every tinted `Banner` (polish PC-03).
  - A 20 px glyph in its ink, a semibold line (`body`, `text-strong`), one muted line (`body-sm`), and an optional ghost next step under the words, its word on their start edge ("Try again", "See why").
  - Tones: error (`circle-alert`, `error-ink`), offline (`wifi-off`, `text-muted`), held (`pause`, `attention-ink`), low (`triangle-alert`, `attention-ink`), done (`circle-check`, `success-ink`) and waiting (`clock`, or a loader while Stripe opens, `text-muted`).
  - Loading is `StateRows`: three rows of `surface-sunken` bars, 12 over 8 px, where the content will be (in a `Card` on the canvas, bare in a pane), under the screen's heading; never a box of words, and they don't pulse.
  - A failed read is the error line, "That didn't load" with Try again; it never says "nothing was charged", since a read charges nothing. Only a write that could have charged says so.
  - Offline is the page's first line, inside the 16 px gutter (and the page's column on a wider screen), never edge to edge.
  - On the update card, a check that waits on someone else (a pause, money only the Owner adds) is `held`: the pause glyph and what it waits for ("Waits for Reach’s team", "Waits for Maya to add money"), never a red "Fix this to send" for what she can't fix.

## Getting started

- **Getting started** (polish PC-17): each step says where it is in one muted `label` line ("Step 2 of 3"), never a path of dots, and has one primary in its bar. A copy button is a 16 px `text-muted` glyph in a 44 px tap that turns into a `success-ink` check for two seconds once it has copied, so no "Copied" toast covers the page. A date says what the inbox says: today's the hour, this year's the day and the hour, no year.

## BalanceChip, Figure

- **BalanceChip, Figure:** a number in the body font with tabular figures. Large only when the number is the answer (`lg`, one a screen); `stat` (`heading-3`) when a few answers stand side by side, as a send's results do.

## ConsentChip, ConsentGrid, StatusChip

- **ConsentChip, ConsentGrid, StatusChip:** a glyph and a word, at most one per row. In a grid's cell the glyph and word keep one line, and where the yes came from wraps to two ("Jun 12, her reply"), never cut to letters.

## EmptyState

- **EmptyState:** on Card's surface (white, `shadow-panel`, no drawn border, radius 12): its glyph `text-muted` on a `surface-sunken` disc, never the accent, then the title, one muted line and at most one button.

## Results

- **Results** (polish PC-08): one `Card`.
  - Each figure is its label (caption, muted) over its number (`Figure size="stat"`, `text-strong`) over its rate ("51% opened", caption): three by two on a phone, six in a row when the card has room (a tablet or computer).
  - Chart and Table are a segmented control (`design/parts/Segments.tsx`, the composer's Reply and Note well). The charts draw in `text-strong` on a `surface-sunken` track in both themes, never the accent; numbers still coming in are a caption with a clock glyph, never a box.
  - The people behind each number: one `Card`, a row per count with up to three 20 px faces (`design/parts/FaceStack.tsx`, the update card's), the label semibold with what Reach does about them under it, the count at the end and a chevron.
  - A list of people behind a count, or in a flow, is `PeopleCard`: a 40 px face, the name, and why they are on it in a muted line ("Paid on Nov 18, 2026"), with "and 11 more" as the card's last row. Where the day or time matters (who a flow stopped for, when someone's next email goes), the reason is a word or two ("Replied", "Paid", "Finished setup") and the moment ends the row as a tabular caption ("Nov 24", "Monday, 9:00 AM"), as an inbox row ends, so no row is cut. Every count over a flow's people ("In it now 1 · Finished 6 · Replied 1 · Stopped 2") opens the names behind it, each person in one place.

## Toast

- **Toast:** keeps the recipe of its change, on the tokens above.

## WritingField

- **WritingField** (C-134): the one place long text is typed: a reply, a note, an email's body, an update, a template, an answer of a sentence or more. BuffCore's multi-line `TextField`, never a pill.
  - It starts at a stated number of lines (3 in a form, 2 for the docked reply), so it reads as a place to write, and grows with her words to a stated most (8 for a reply, 12 for an email), then scrolls inside. On a page or sheet that scrolls and shows the whole email (an update's draft, the investor update) it shows every line, and the page scrolls.
  - Its lines are the real line breaks plus the lines her words wrap to at its measured width and the body's size, never a fixed count of characters a line: each character counts as wide as Inter draws its kind (narrow letters and spaces, the rest of the lowercase, capitals and figures, the widest), a little over, and another script or an emoji wider than any Latin letter, so when unsure it adds a line rather than hiding one. Empty, its hint's lines count.
  - **One empty line under her words, in every field alike** (C-134): room for her next line, until the field reaches its most. Now and then a line that nearly fills the field counts as two and shows a second; the empty line is also the margin for text the count gets wrong, until BuffCore's field grows by itself (`plan/requests/text-field-grows.md`). The hint of an empty field has none under it.
  - Return adds a line; it never sends or drafts. Sending is the button's; on a computer ⌘↵ (Ctrl+Enter) presses it where the key is drawn beside it ("Draft it ⌘↵" on Reaches).
  - Subjects, names, addresses, codes, links, amounts and search stay one line.

## KeyboardSafe

- **KeyboardSafe** (C-134): keeps the field she is in above the keyboard. A person checks it on a phone, since a snapshot has no keyboard.
  - It holds a screen she writes on: the thread on a phone, a new email, a page she writes on (an update's draft, a template, a topic and a new topic) and the onboarding answers. React Native's `KeyboardAvoidingView` fills the screen and pads its foot by the keyboard on an iPhone; Android resizes the window (`softwareKeyboardLayoutMode`); the web draws it unchanged.
  - A bottom sheet she writes in (the investor update, the waitlist's reward) holds `KeyboardSafeSheet`: what she writes scrolls inside the sheet, never past the screen, and the sheet's one action sits under it rather than in BuffCore's footer. On an iPhone its foot rises by the keyboard less the sheet's own padding and the home indicator, so the action sits on the keyboard and the title stays on the screen.
  - While the keyboard is up, the docked composer drops its bottom inset, so its quiet line sits right on the keyboard.

## Choosing is ink, never the accent

- **Choosing is ink, never the accent** (SYS-02), so yellow stays the one thing to do:
  - **ChoiceRows** (pick one, in a `Card` on a page, plain in a sheet): rows with an ink radio in the middle of the first line, the words (the chosen one semibold) and a muted second line, hairlines between. A one-tap choice in a sheet (snooze until Monday) is the words alone; short ones (a reminder's dates, Send later's days and hours) run in two columns, each one line ("Tue, Nov 24"), never broken in two. Every picker sheet is `placement="auto"`: a bottom sheet in thumb reach on a phone, a dialog on a computer. A moment ahead is said one way (`backAt`): the day, a comma, the hour ("Today, 5:00 PM", "Monday, 8:00 AM"). It stands in for BuffCore's `OptionList` and `BigChoice`, which ring the choice in yellow.
  - **ChoiceNav** (a way in that goes somewhere, polish PC-17: where her people are now, where her mail is now): rows in one flush `Card`, each a 20 px glyph `text-muted` on a 32 px `surface-sunken` tile (or no glyph, for a list of names), the words semibold over one muted line, and a `text-subtle` chevron at the end; 64 px with a glyph, 44 without, hairlines starting where the words start. No cream tile, no ring, no radio: it goes, it doesn't choose. Topics are its rows with no glyph, the name over "287 agreed" (or "Nobody has answered yet"), with where the counts come from said once in a caption under the card (PEOPLE-17); a topic leads with "287 of 300 agreed to email" and one muted line of where, then who agreed as a `PeopleCard` ("Your import · Nov 15").
  - **SignInWith** (sign in): full-width buttons at `control-lg`, one per provider, each its mark and "Continue with …". Apple's is ink (`surface-inverse`, `text-inverse`), as Apple asks; Google's is the panel with a hairline `border-default` ring and its own colored mark. "Use your email" is a ghost under them.
  - **ChoiceChips** (content: a template, a line, a topic, a frame, an amount): FilterBar's chips, the chosen one solid ink with an ink check, its second line muted under the chips. `TemplatePicker` draws its templates this way.
  - **SelectableList:** a chosen row is `surface-selected` with no edge; an on checkbox is `surface-inverse` with a `text-inverse` check. On a computer the checkbox is the face's (20 px, in the face's place on hover, focus, and on every row once one is chosen); on a phone a long press starts choosing. The bar is on the panel with `shadow-overlay` at the top of a list on a computer; on a phone it docks in the screen's action bar in New email's place, its actions on one row.
  - **Dial:** look C's well (`surface-sunken`, 2 px around the settings), the chosen setting lifted on `surface-panel` with `shadow-raised` and semibold, with no check, so "Ask first" keeps one line on a phone (a longer language wraps, never cut).
  - The email preview's frame and sample logo draw in ink until her brand color is data.
  - BuffCore's `Switch` stays yellow until it takes a tone: it is the one accent on a selection that Reach can't change.

## PlaybookTile

- **PlaybookTile:** a row in one white card (`PlaybookRows`), never a bordered tile: a quiet glyph on `surface-sunken`, the name over its one line, and at the end what a running one did ("4 sent", a caption) or the one chip for what it needs ("Needs a yes"). No accent, and no chip that repeats its heading ("On" under Running). The chip or the end caption sits on the name's line; the name and its line wrap rather than end in “…” (the snapshot counts cut interface words as cut off). In a desk pane the rows run plain and inset, the open one on `surface-selected` at `radius-control`, and its section heads are labels at 620, never titles. The top of Reaches uses the same rows: under its one quiet field (a `WritingField` of three lines with no label; "+ Add a release note", whose box a muted caption names "Release note" once it holds words; one caption with the drafting cost; and on a computer "⌘↵" beside Draft it), Playbooks, Flows and Templates in one card, then "Recent updates" in a `Card`, each the status glyph, the subject, "287 people · tomorrow at 10:00 AM" and the status word at the end, never a chip. Flows list the same rows (polish PC-09): each flow's name over its short recipe and "126 sent" at the end, and only one that waits for her carries a chip ("Needs you").

## Recipe

- **Recipe:** steps as rows in one card (between hairlines in a desk pane). A step's kind is a caption word over its title, which is `body` semibold, never smaller than its detail; a send step shows its email's opening with each `{variable}` as a chip. A decide step's chosen option is FilterBar's chosen chip, solid ink with an ink check. One pencil a step opens its sheet (a bottom sheet on a phone): the words, a send step's whole email, a flow's own settings (its template, line or wait, kept as she picks, so its foot says Done; a send step's email is one `ChoiceRows` list, her templates first, then the emails Reach wrote under a quiet head, "Written by Reach", C-135), then Move up and Move down at the start and Remove alone at the end, its trash glyph and word in `error-ink`, 16 px from the moves. Remove closes the sheet and a toast above the tabs says "Removed “Tell me if they reply”" with Undo; never a box left in the list, and never a silent delete. What starts it stays first: it neither moves nor goes. Once the flow is on the recipe only reads (no pencils, no Add a step), with "To change its steps, turn it off first." over it. Playbooks and flows share it, in one frame: the name, one muted line of who, cost and checks, the switch, what it did since it went on, the recipe, "Stop when…", and the rest behind one fold row.
  - **Timing** (C-138): a wait reads back as a sentence, on flows and playbooks alike ("Then, 2 days later", "Then, at 9:00 AM their time on a weekday"). Its sheet's three kinds are `ChoiceRows` with no label over them; a length is the number, then its units as chips on a line of their own. A wait that can't be kept (empty, or past a year) says why, Done waits, and the row keeps the last wait that fit. Decide's "What it checks" is `ChoiceRows`, and "They did setup_done while waiting" is offered only after a wait for something, which it names.
  - **When it stops** (C-138): under what starts it, inside its row, one line sums up the stop rules ("Stops when they reply or pay", a chevron down) and leads to "Stop when…" under the steps, where they are changed: They reply (a switch), They do something (her product's events, each with Remove, and "Add an event"), They unsubscribe ("Always", a word, never a control). While it runs, one muted line under that head says a change reaches the people in it from their next step; it never waits for the flow to be off.

## New flow

- **New flow** (SEND-17): her sentence leads, one quiet box with no label over it ("Say what should happen" is the frame's line), and "Make the steps" is the bottom primary until there are steps. The templates follow as `ChoiceNav` rows with the `list-checks` glyph, and "Step by step" last (`plus`). Once steps exist they lead, under one line of where they came from with "Start again" at its end; the box and the templates wait behind it. No "Start blank", no sparkle.

## Templates

- **Templates** (SEND-14, SEND-15): each row's one meta line is what it sent, when and who uses it ("14 sent · last Nov 17 · used by Welcome new people", this year's day with no year); one her product starts says "Your product starts it ·" first, in place of a chip. "Add a template" is the phone's bottom primary. A template leads with the email as it arrives, each value a chip; then her words in one `Card` as the composer's open shape, read as words (each `{variable}` a chip, never raw braces, no label over them), a tap opening the quiet field. What holds a send is one `StateLine` under them. In the Variables card a name is plain when it has a value, and the chip only when it is empty or unknown (`VariableChip`: one chip, its glyph inside). Versions end with "In use" and a check, or a small secondary "Use this one"; one not saved yet has no Versions card, and its test waits for the first save (C-135). What saving does is one caption by Save.

## The email as it arrives

- **The email as it arrives** (`EmailPreview`, the update card's `CardMail`): who it is from is the name, semibold, over its address (caption, muted), never "Name <address>" in one string (SEND-19); its words keep their paragraphs, each `{variable}` a chip. Punctuation right after a chip is held to it ("plan,"), so no line starts with it; a variable with no value wears `VariableChip`'s glyph inside its chip, so the gap never reads as a word (C-135).

## Look

- **Look** (SEND-16): Layouts and Signatures are each one flush `Card` of one-line rows: a layout led by a 40 by 32 thumbnail of its band (bold, soft or plain), a signature by its 32 px face, or the workspace's mark for an address; the name semibold over one muted line ("lumennotes.example · 3 addresses"), a chevron at the end. Each explanation on a layout or signature is one caption, never a box.

## People

- **People** (polish PC-15): on a phone the large title holds its one muted line ("300 people · 287 agreed to email", Topics at its end) 4 px under it, its 44 px taps drawn into the space around, then the search pill, the chips and the list 16 px apart. A row ends with what they said about email only when it isn't a yes ("Hasn't answered", "Asked us to stop"): the header already counts the yeses. On a computer the pane's head counts everyone, so its line says only "287 agreed to email".

## SearchField

- **SearchField:** search, drawn one way everywhere (Inbox, People, Privacy's find, Inbox search): a `search` glyph at the start, then the quiet field with its hint ("A name or an email"), on `surface-sunken` with a hairline `border-control` edge, 44 px tall. A pill on a phone; the box (radius 8) on a computer. No label over it (tell 11): the label ("Search people") is read aloud, never drawn. Where search opens elsewhere (the Inbox's views on a phone), it is the same shape as one button. The rail's own "Search /" chip stays the rail's.

## FilterBar

- **FilterBar:** a chosen filter's chip is solid ink (`text-strong` fill, `text-inverse` words; the rest the sunken well with a hairline), drawn by `design/parts/InkChip.tsx`, since BuffCore's `Chip` has no ink tone; People's kinds and tags use the same chip (PEOPLE-18). Its menu (`design/parts/FilterMenu.tsx`) floats under the chips with `shadow-overlay`, from their start. At a bar's end (the inbox's Kind on a phone and in a computer's pane head) the chips stand alone, with no Clear (the menu's first choice clears), and the page draws the menu from the end over the top of its rows, since BuffCore's `AppFrame` lays the page over its top bar: hairline rows, the chosen one with an ink check, never the accent. A menu can end with one row that keeps the choice as how the list opens (Sent's "Open Sent like this each time"): a step of space and a hairline over it, an ink check while it is kept, and pressing it leaves the menu open so the check shows; nothing stands over the rows to say so. Nothing matching says so, and the chips' own Clear is the only way out: no second button. Results' charts draw with tokens only.
