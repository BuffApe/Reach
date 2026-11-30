// Writing mail (C-111, C-113, C-116): on a phone the new email fills the screen over the Inbox,
// with each way it goes (an address new to People, Cc and Bcc, From, a file uploading or too big,
// someone who asked us to stop, later, sent with Undo, failed, offline) and its reminder; reply all
// and forward on a thread; a reply with Cc, a file and Send later, and Sam answering as Maya;
// Drafts and Sent. On a tablet and a computer it sits beside the list.
// Every scene is one of the inbox's states (`write-scripts.ts`).
import type { Scene } from './scene-kit.ts';
import { inboxScene as at } from './scenes-inbox-kit.ts';

const phone: Scene[] = [
  at('inbox-write-empty', 'Inbox · a new email, empty', 'inbox-write-empty'),
  at('inbox-write-suggest', 'Inbox · To suggests her people as she types', 'inbox-write-suggest'),
  at('inbox-write-typing', 'Inbox · writing to an investor new to People', 'inbox-write-typing'),
  at('inbox-write-copies', 'Inbox · Cc and Bcc open', 'inbox-write-copies'),
  at('inbox-write-from', 'Inbox · which address it goes from', 'inbox-write-from'),
  at('inbox-write-as', 'Inbox · Sam writes as Maya, with her yes', 'inbox-write-as'),
  at('inbox-write-uploading', 'Inbox · a file uploading, Send waits', 'inbox-write-uploading'),
  at('inbox-write-too-big', 'Inbox · a file too big, said before Send', 'inbox-write-too-big'),
  at('inbox-write-stop', 'Inbox · she asked us to stop, so Send asks', 'inbox-write-stop'),
  at('inbox-write-later', 'Inbox · send later, when', 'inbox-write-later'),
  at('inbox-write-scheduled', 'Inbox · scheduled, waiting in Drafts', 'inbox-write-scheduled'),
  at('inbox-write-sent', 'Inbox · sent with Undo, Jordan now in People', 'inbox-write-sent'),
  at('inbox-write-failed', 'Inbox · it didn’t go, nothing charged', 'inbox-write-failed'),
  at('inbox-write-offline', 'Inbox · offline, kept as a draft', 'inbox-write-offline'),
  at('inbox-write-remind', 'Inbox · remind me if no reply', 'inbox-write-remind'),
  at('inbox-write-reminded', 'Inbox · a reminder on Monday, only for her', 'inbox-write-reminded'),
  at('inbox-reply-all', 'Inbox · reply all, Nadia on Cc', 'inbox-reply-all'),
  at('inbox-reply-remind', 'Inbox · a reply with a reminder', 'inbox-reply-remind'),
  at('inbox-reply-files', 'Inbox · a reply with Sam in Cc and the new deck', 'inbox-reply-files'),
  at('inbox-reply-copies', 'Inbox · whom to copy on a reply', 'inbox-reply-copies'),
  at('inbox-reply-sent-files', 'Inbox · the reply sent, its Cc and file', 'inbox-reply-sent-files'),
  at('inbox-reply-as', 'Inbox · Sam answers Marcus as Maya, with her yes', 'inbox-reply-as'),
  at('inbox-forward', 'Inbox · forwarding Wen’s contract, its files kept', 'inbox-forward'),
  at('inbox-forwarded', 'Inbox · the forward, linked to the first', 'inbox-forwarded'),
  at('inbox-drafts', 'Inbox · Drafts, where each was started', 'inbox-drafts'),
  at('inbox-sent-view', 'Inbox · Sent, Sam as Maya', 'inbox-sent-view'),
  at('inbox-reminder-due', 'Inbox · Monday, no reply from Jordan', 'inbox-reminder-due'),
];

const wider: Scene[] = [
  at(
    'inbox-tablet-write',
    'Inbox · tablet, the new email beside the list',
    'inbox-write-typing',
    'tablet',
  ),
  at('inbox-tablet-drafts', 'Inbox · tablet, Drafts', 'inbox-drafts', 'tablet'),
  at('inbox-desktop-write', 'Inbox · computer, a new email', 'inbox-write-copies', 'desktop'),
  at(
    'inbox-desktop-reply-files',
    'Inbox · computer, a reply with Cc and a file',
    'inbox-reply-files',
    'desktop',
  ),
  at('inbox-desktop-forward', 'Inbox · computer, forwarding', 'inbox-forward', 'desktop'),
  // Look C's desk-send-as: Sam on Maya's own address, her yes said in the thread's head (INBOX-25).
  at(
    'inbox-desktop-reply-as',
    'Inbox · computer, Sam answers Marcus as Maya, with her yes',
    'inbox-reply-as',
    'desktop',
  ),
  at('inbox-desktop-sent', 'Inbox · computer, Sent', 'inbox-sent-view', 'desktop'),
  at('inbox-desktop-stop', 'Inbox · computer, Send asks first', 'inbox-write-stop', 'desktop'),
];

export const writeScenes: Scene[] = [...phone, ...wider];

/** Writing to an investor she met, forwarding a contract, and a reminder coming due (J10). */
export const writeFlows = [
  {
    key: 'inbox-investor',
    title: 'Write to an investor she met',
    steps: [
      { scene: 'inbox-write-empty', caption: 'The pen opens a new email over the Inbox.' },
      {
        scene: 'inbox-write-typing',
        caption: 'His address is new to People; she writes a few lines.',
      },
      { scene: 'inbox-write-remind', caption: 'Remind me if no reply: it only reminds her.' },
      { scene: 'inbox-write-reminded', caption: 'Monday at 8 AM, if Jordan says nothing.' },
      { scene: 'inbox-write-sent', caption: 'Sent with Undo; Jordan is in People now, as New.' },
      { scene: 'inbox-reminder-due', caption: 'Monday: no reply, so it is back in For me.' },
    ],
  },
  {
    key: 'inbox-forward-flow',
    title: 'Forward a contract',
    steps: [
      { scene: 'inbox-files', caption: 'Wen’s contract, with its three files.' },
      { scene: 'inbox-forward', caption: 'Forward keeps the files and goes from maya@.' },
      { scene: 'inbox-forwarded', caption: 'Its own conversation, linked to the first.' },
    ],
  },
  {
    key: 'inbox-write-wrong',
    title: 'When a new email can’t go yet',
    steps: [
      { scene: 'inbox-write-uploading', caption: 'A file still uploading: Send waits for it.' },
      { scene: 'inbox-write-too-big', caption: 'A video too big: said before she taps Send.' },
      { scene: 'inbox-write-stop', caption: 'Hana asked us to stop: Send asks, she decides.' },
      { scene: 'inbox-write-failed', caption: 'It didn’t go: nothing was charged, and it stays.' },
      { scene: 'inbox-write-offline', caption: 'Offline: it is kept in Drafts.' },
      { scene: 'inbox-drafts', caption: 'Drafts, each with where she started it.' },
    ],
  },
];
