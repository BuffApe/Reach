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
- **The email footer, always, on our cloud:** "Sent with BuffApe Reach" (Q12, Q18). A server someone runs themselves may turn it off (Q16, C-139).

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

No one-off styles for a button, card, field or chip. Changing a component changes every screen that uses it.

- **Choosing is ink, never the accent** (SYS-02), so yellow stays the one thing to do.

The recipe for each part and screen (sizes, spacing, words and states, computer and phone) is in `design/screens.md`, one section each.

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
- **A pushed screen** (a person, a thread) has a top bar: back at the start, then the person (a face, the name and the kind), and at most one action at the end. On a thread, a slim bar under it says who holds it (their face, or the dashed (+) slot while nobody does) and the one quiet action, a ghost button with its glyph ("Take it", "I'm on it", "Hand to Sam"); none while the composer is already a note. A watcher's bar says "Watching", and the composer's quiet line "Read and add notes". The one email her product sent (C-137) has no holder bar, no Done and no composer until someone replies.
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
