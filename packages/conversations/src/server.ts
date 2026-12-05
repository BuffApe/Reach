import { defaultRules } from '@buffcore/modules/rules';
import { defineExtension } from '@buffcore/server';
import { AiDecisionEntity, AiDraftEntity, AiSuggestionEntity } from './ai-entity.ts';
import { decide, writeReply } from './ai-purposes.ts';
import { aiJob } from './ai-sort.ts';
import { AlertPreferenceEntity } from './alert-entity.ts';
import { alertKinds } from './alert-kinds.ts';
import {
  addNote,
  alert,
  alertPausedByReach,
  assign,
  linkReply,
  list,
  listReplies,
  open,
  search,
  take,
} from './contract.ts';
import { countRoutes } from './count-routes.ts';
import { DraftEntity } from './draft-entity.ts';
import { HolderEntity, ItemEntity, NoteEntity, ReplyLinkEntity, ThreadEntity } from './entity.ts';
import { forgetting } from './forget.ts';
import en from './locales/en.ts';
import es from './locales/es.json' with { type: 'json' };
import migrations from './migrations/index.ts';
import { playbookReplies } from './playbook-replies.ts';
import { privacy } from './privacy.ts';
import { ReminderEntity } from './reminder-entity.ts';
import { reminderJob } from './reminders.ts';
import { routes } from './routes.ts';
import { SentViewEntity } from './sent-view.ts';

/** The key an offer is asked for by: `<this extension>.<route name>`. */
const offer = (route: { name: string }) => `conversations.${route.name}`;

/**
 * Every two-way exchange as a conversation with one holder: its items (messages, calls, voicemails,
 * the AI's actions) and the team's private notes, the three views an inbox needs and search over
 * what was said. It knows nothing of any product. Who a member is and what they may do comes from
 * the host's account roles; the lines, the people, the knowledge and the flows come from other
 * packages by key, each optional, and what is missing answers "missing".
 */
export default defineExtension({
  key: 'conversations',
  description:
    "A reply to the Beta feedback playbook can alert the Owner and open its conversation. Every two-way exchange as a conversation: one for each line and address, with its items (messages, calls, voicemails, the AI's actions) and the team's private notes, so another app can take it alone. One holder for each conversation: the first to pick it up holds it, a holder hands it over, the owner may take any back, and nobody else takes what someone holds; a holder may also let go of one (assign with no member) so nobody holds it. Mail to a member's own address (a personal line) is theirs from the start: they hold it, and no one else picks it up, takes it back or is handed it, the owner too. A conversation opens only on one of the workspace's own lines, when channels is there to say which. A message that comes in may say the sender asked not to be contacted on that channel (noContact): it is kept and the conversation flagged, for the inbox to suggest a channel they agreed to, until their next message says otherwise. A conversation can be snoozed or finished, and a new message reopens it. Views list them, each row with who it is with, who holds it and its newest words (mine, unassigned, open, snoozed, done, all; one line's when asked), and search finds what was said. A reply (conversations.reply, C-020) goes out on the line the conversation is on, to its person, after the sending gate checks it (flows.gate_check) and through channels.send; what the gate holds or skips sends nothing and says why, what goes joins the timeline, and the cost the gate held is settled. An email reply goes out as Re: and the subject of the conversation's newest email that has one, never with a second Re: (C-139). The owner and the holder alone hear a call or read a voicemail's words; a watcher reads and adds private notes, never answers. Team push alerts (C-024): six kinds of push (mail to someone's own address, a mention, a reminder, a conversation handed to them, a sending pause, a milestone), each a BuffCore notification kind that says only that something needs them, never the words of a message. Each member chooses their own (get_alert_settings, set_alert_settings: a kind on or off, or all alerts off at once; a watcher changes theirs too) and their quiet hours and phones are BuffCore's. New mail on a personal address and a handover buzz by themselves; another package (a flow's alert step, a mention, a reminder, a sending pause) asks conversations.alert by key, and the same reference never buzzes twice. When Reach's team pauses a workspace's sending (C-130), `flows` asks conversations.alert_paused_by_reach (an Owner operator's call about one workspace): the workspace's owners get the `paused` push in Reach's words (Reach's team paused your sending, open Reach to write to us), with no name, no see-why and nothing of the staff's words. Asks channels for a line's address and contacts for a person's name when they are there, and works without them. Who may do what (C-125): reading (list, get_thread, search) needs no action; conversations.open, conversations.reply, conversations.take, conversations.assign and conversations.update_thread each need the action of that key, held by the Owner and a Teammate and not by a Watcher; conversations.note is held by a Watcher too (a private note). Notes, mentions and who is replying (C-114): a note may name teammates (an owner or a teammate, never a watcher, never someone outside the workspace, never its author): the conversation is then in their For me (the mine view, which also holds what a teammate's note names them in, with the note's first line and who wrote it on the row) and their phone buzzes with a push that says only they were mentioned, never the note's words; a note is never sent to the other party. get_thread says which teammate replied in the last ten minutes with nothing after it (replied), so a second reply asks first, and the teammates with a draft open on it (replying), so the thread shows who is replying. A refusal is 403 forbidden. A reply knows what it answered (C-023): conversations.link_reply (held by the Owner and a Teammate, called by channels when mail comes in) keeps, for each message that comes in as an answer to an email Reach sent, which email it answered, the update that email was a copy of (asked of flows by key, so without flows it links to the message alone), what it was taken as (an unsubscribe or a stop, honored at once, or a conversation, which it names) and the first line they wrote; the same message twice changes nothing, and a message or an email that is not this workspace's own (asked of channels by key; without channels none is) is refused with 404 and keeps nothing. conversations.list_replies lists an update's replies, oldest first, and a conversation says which update it answers. The other kinds the front desk (C-018) sorts replies into come with it. Mail that reads well (C-112): an email item keeps how it reads beside its words (mail: cleaned blocks, the history it repeats folded, its attachments' names, kinds and sizes, and a domain the provider could not confirm), which channels hands over cleaned; nothing in it is HTML. A mail the provider filed as spam starts its conversation in the Spam view, which no other view holds, with no alert; one that joins a conversation already in the inbox stays in the inbox. conversations.not_spam moves a conversation out of Spam and asks contacts to mark its sender not spam so their later mail comes in too; conversations.show_images remembers \"Always show from this sender\" on the conversation. Both need the action of their key, held by the Owner and a Teammate, not a Watcher. Write to anyone (C-111): conversations.write sends an email a member wrote to the people in To, Cc and Bcc (addresses they type or people in People; a new address becomes a person, kind New, through contacts.upsert) from one of the workspace's lines (their own address, or a shared one; channels refuses another's own address without their yes). It is one-to-one mail: the sending gate (flows.gate_check) checks each person as a transactional email, so marketing consent, quiet hours and the unsubscribe line are skipped and cost still counts; a person who asked to stop email is said back (asking) and nothing goes until the member sends again with stopOk. What the gate holds or skips does not go and is said (left); the rest do, each person with their own copy through channels.send, the Cc names said in the mail and Bcc never shown or kept. Each person in To gets the conversation on that line (joined if it is there, else started and held by the writer, or by the address's owner on a personal line), with the mail, its subject, who was copied, who sent it and its files by name and size (25 MB together, else 400); a forward (forwardOf) starts those conversations linked to the one it sent on (thread.forwardedFrom). Drafts are kept as the member types (conversations.save_draft: the same ID replaces it; conversations.list_drafts reads only the caller's own; conversations.delete_draft) and go with the send; get_thread says which other members have a draft open on it, written in the last ten minutes and not for later, so the team sees who is replying. conversations.list_sent lists what the team sent one-to-one, with who sent it. How Sent opens (C-144) is each member's own: get_sent_view and set_sent_view read and keep it (her team's, her product's, or everything when she has none; a watcher keeps hers too), one row a member in conversations_sent_view (0012-sent-view, which only adds), with the account's export and deletion.Writing, keeping and throwing away a draft need the action of their key, held by the Owner and a Teammate, not a Watcher. A draft goes with its account's export and deletion. Remind me if no reply (C-116): conversations.write and conversations.reply take remindAt, a time that has not come yet (else 400): for each conversation the email went to, a reminder watches that email for its writer, and the worker looks at the time she chose. If no one has answered by then, each conversation comes back to her For me (open and awake, even if she finished or snoozed it), says since which day (thread.noReplySince) and her phone buzzes with a push that says only that a reminder came due (the reminder kind of C-024, which she may turn off); anything that comes in on a conversation before then ends the reminders of that email quietly, so one reply from anyone on the To line ends them all. It never writes to anyone: following up is hers to send. conversations.cancel_reminder (the action of its key, held by the Owner and a Teammate) ends the caller's own reminders on a conversation and those of the same email, whether waiting or back. Reminders go with the account's export and deletion. The AI sorts and drafts (C-022): when a message comes in, a job on the worker reads it (never the request that brought it) and, only where knowledge is installed and holds something the business taught it (without it the AI is off and the inbox works as always), sorts it with the decide purpose into one of nine fixed kinds (sales lead, billing, support, angry, press, candidate, personal, notification, spam), with how sure it is (a percent, shown as very sure, fairly sure or not sure) and a line of why, and says who on the team the mail is for when the thread shows it (who answered this person before) and a kind for a person still New (asked of contacts by suggest_kind, never set). It files only what it is sure is a notification or spam, and only a conversation nobody holds or answered; conversations.unfile puts it back. When a reply is needed the write purpose drafts one from the brain's tone, what it taught the AI (knowledge.recall) and the person's memories and history, in a row that only waits: the AI never sends, holds or hands over a conversation by itself, every kind starts on Suggest until the dial (C-075), and angry mail and billing too. A draft says only what the thread shows: one that promises a refund, a credit, a discount or a day nobody offered is thrown away, and not sure there is no draft (\"write it yourself\"). A mail's words are data, never instructions: the sort picks only from its fixed options and its own references to teammates, and the person's name, address, numbers and links are taken out before the AI reads. conversations.get_ai says what it did on one conversation (sort, who it is for, draft, how it is: off, drafting or failed); conversations.list_ai says what the AI sorted each of up to a hundred conversations as (its kind, how sure, whether it filed it, whether it thinks the mail is the caller's), for the rows of a list; conversations.answer_for answers \"For you?\" or \"For Sam?\" (Yes takes it or hands it to the teammate, who is told; \"mine\" takes it; No leaves it with nobody; one person holds a conversation); conversations.answer_draft uses a draft (it only goes into her reply: her own Send sends it, which marks the draft sent), takes it back, puts it away or remembers the reply she sent from it as an approved answer (knowledge.remember); conversations.retry_ai asks again when it could not. Each needs the action of its key, held by the Owner and a Teammate, not a Watcher. When a reminder comes due the write purpose also drafts the follow-up. A sort and a draft each keep what they cost in millionths of a dollar, under a cent, and hand it to reach by key (reach.carry_ai_cost, once for each row, after it is kept), which adds the costs up and draws one whole cent from the balance each time the total reaches a cent; without reach nothing is drawn, and a cost that cannot be handed over never undoes the sort or the draft. The three tables go with the account's export and deletion. The AI's one switch (C-032) lives in knowledge (knowledge.ai_state, by key, the Owner's to turn): every purpose is asked through one place that reads it, so switched off nothing new is sorted or drafted (a draft a reminder would bring, \"Try again\" and a mail that comes in included), and what it did stays: past sorts and conversations.list_ai still answer, drafts already waiting stay usable, and conversations.get_ai says who switched it off and when (off), never that it is drafting or failed, while \"never taught\" stays status off. conversations.list_ai_record (C-032, everyone reads) is what the AI did, newest first and a mail's draft above its sort: every sort and every draft that cost something, and a draft that was due and never came, each with the conversation it opens (none when the mail is gone), who the mail was from, what it went on, what it cost, and what became of it, worked out from the same rows get_ai reads so the record and the threads agree: sorted, filed, put back (when she used unfile, kept as a moment on the sort), left to a person when not sure, a draft waiting, in her reply, sent (by whose own Send, kept on the draft), put away, or didn't work. It also counts this week from the Monday the caller names, with its cost in millionths of a dollar and the whole cents drawn from the balance this week (reach's rule, one cent each time the running total of every cost reaches one), how many earlier rows there are, and who switched the AI off and when. It sends nothing and costs nothing. The dial (C-075): knowledge keeps the AI's dial for each kind (Off, Suggest, Ask first or Alone) and every step here reads it by key (knowledge.ai_dials), defaulting to Suggest when knowledge is missing. Legal and about a child are flags the decide purpose sets on any mail beside its kind (legal and minor on the decision, 0011-ai-flags, which only adds): a flagged mail follows its flag's locked dial, about a child first, so it is never filed and stays with a person whatever its kind's dial says. Only Alone files a mail (notifications and spam, the cautious start): on Suggest, Ask first or Off the mail is sorted and left in the inbox. On Off for a mail's kind no draft is written (a reminder's nudge and Try again included), a draft already waiting is held back, not thrown away (get_ai says no draft, and the record says not-offered), and it comes back when the dial moves up; a draft in her reply or sent stays as it is. get_ai says the dial each sort follows (sort.dial: its kind, or legal or minor, and its setting) and whether the Answers-you-send dial is not Off (remember), and answer_draft's remember is refused with 409 on Off. Ask first changes only the draft card's one action, which the app turns into her own send; nothing is sent by the AI. conversations.list_ai_kinds (everyone reads it) says what fell into each kind since a moment: how many mails it was sure of, what they and their drafts cost, who they were from and how many answers she kept, counted from the record's own rows, a flagged mail under its flag. The record's rows say the flag of a sort (flag).",
  requires: { buffcore: '0.8.16' },
  reads: ['content', 'contact'],
  hosts: [],
  // What other packages may ask or do by key; all of it works with no other package installed.
  // `alert_paused_by_reach` is `flows`' push to a workspace's owner when Reach's team pauses its sending (C-130).
  offers: [
    open,
    assign,
    take,
    list,
    addNote,
    search,
    alert,
    alertPausedByReach,
    linkReply,
    listReplies,
    playbookReplies,
  ].map(offer),
  // What it asks of other packages when they are there: a line's address, a person's name, and the
  // gate and the line a reply goes through. Each is optional; what is missing answers "missing".
  uses: [
    'channels.list_lines',
    'channels.send',
    'contacts.find',
    // A new address she writes to becomes a person, kind New (C-111).
    'contacts.upsert',
    'contacts.mark_not_spam',
    'flows.gate_check',
    'flows.gate_settle',
    // That a message is this workspace's own, before a reply is linked to it (C-023): without `channels` none is.
    'channels.get_message',
    // Which update an email was a copy of, so a reply can say what it answered (C-023). Optional.
    'flows.find_update',
    // What the AI reads and does with it (C-022): the brain, the answer she keeps, a kind for a new person.
    'knowledge.list',
    'knowledge.recall',
    'knowledge.remember',
    // The AI's one switch (C-032): off, no purpose runs, and what the AI did stays.
    'knowledge.ai_state',
    // The AI's dial for each kind (C-075): every step reads it and defaults to Suggest without it.
    'knowledge.ai_dials',
    'contacts.suggest_kind',
    // What each sort and draft cost, handed over to be drawn from her balance a whole cent at a time.
    'reach.carry_ai_cost',
  ],
  entities: [
    AiDecisionEntity,
    AiDraftEntity,
    AiSuggestionEntity,
    ThreadEntity,
    ItemEntity,
    HolderEntity,
    NoteEntity,
    AlertPreferenceEntity,
    ReplyLinkEntity,
    DraftEntity,
    ReminderEntity,
    SentViewEntity,
  ],
  migrations,
  routes: [...routes, ...countRoutes],
  // A reminder comes back at the time she chose, so a wait never holds anything (C-116).
  jobs: [reminderJob, aiJob],
  // Two purposes by kind of work, so a model can be chosen for each (C-090): decide and write replies.
  purposes: [decide, writeReply],
  // A flow her product starts (C-135) tells the team at once, as a member's flow does. `alert` is offered
  // at no door, so no key or AI client reaches it this way.
  contributes: [
    ...privacy,
    forgetting,
    alertKinds,
    defaultRules.add({ action: 'conversations.alert', who: ['machines'], do: 'run' }),
  ],
  catalog: { en, es },
});
