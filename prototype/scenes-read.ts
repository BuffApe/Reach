// Reading mail (C-112): a long newsletter in clean blocks at reading width, its pictures waiting
// until she shows them and its end a tap away; a plain reply with its history folded; files that
// open in the viewer or save; a sender we couldn't confirm; Spam and Not spam; and a mail read
// offline or still loading. Every scene is one of the inbox's states (`read-scripts.ts`).
import type { Scene } from './scene-kit.ts';
import { inboxScene as at } from './scenes-inbox-kit.ts';

const phone: Scene[] = [
  at('inbox-letter', 'Inbox · a newsletter, pictures waiting', 'inbox-letter'),
  at('inbox-letter-images', 'Inbox · a newsletter, pictures shown', 'inbox-letter-images'),
  at('inbox-letter-whole', 'Inbox · the whole newsletter, always from it', 'inbox-letter-whole'),
  at('inbox-quoted', 'Inbox · a plain reply, its history folded', 'inbox-quoted'),
  at('inbox-quoted-open', 'Inbox · a plain reply, its history open', 'inbox-quoted-open'),
  at('inbox-files', 'Inbox · an email with three files', 'inbox-files'),
  at('inbox-viewer', 'Inbox · the contract in the viewer', 'inbox-viewer'),
  at('inbox-saved', 'Inbox · a spreadsheet saved', 'inbox-saved'),
  at('inbox-spam', 'Inbox · Spam', 'inbox-spam'),
  at('inbox-unconfirmed', 'Inbox · we couldn’t confirm it came from PayPal', 'inbox-unconfirmed'),
  at('inbox-not-spam', 'Inbox · not spam, moved back', 'inbox-not-spam'),
  at('inbox-letter-offline', 'Inbox · a newsletter offline, pictures wait', 'inbox-letter-offline'),
  at('inbox-thread-slow', 'Inbox · a thread loading', 'inbox-thread-slow'),
];

const wider: Scene[] = [
  at('inbox-tablet-letter', 'Inbox · tablet, a newsletter beside Shared', 'inbox-letter', 'tablet'),
  at('inbox-desktop-letter', 'Inbox · computer, a newsletter', 'inbox-letter-images', 'desktop'),
  at('inbox-desktop-files', 'Inbox · computer, files', 'inbox-files', 'desktop'),
  at('inbox-desktop-spam', 'Inbox · computer, Spam', 'inbox-unconfirmed', 'desktop'),
  at(
    'inbox-wide-letter',
    'Inbox · 1440, a newsletter at reading width',
    'inbox-letter-whole',
    'admin',
  ),
];

export const readScenes: Scene[] = [...phone, ...wider];

/** Reading the morning's mail: a newsletter, a reply, files, and Spam (C-112). */
export const readFlows = [
  {
    key: 'inbox-read',
    title: 'Read the morning’s mail',
    steps: [
      {
        scene: 'inbox-letter',
        caption: 'The newsletter reads cleanly; its pictures wait for her.',
      },
      { scene: 'inbox-letter-images', caption: 'Show images: this once.' },
      { scene: 'inbox-letter-whole', caption: 'Always from this sender, and the whole message.' },
      { scene: 'inbox-quoted', caption: 'Jamal’s reply, the history it repeats folded.' },
      { scene: 'inbox-files', caption: 'Wen’s files, each with its kind and size.' },
      { scene: 'inbox-viewer', caption: 'The PDF opens in the app.' },
    ],
  },
  {
    key: 'inbox-spam-flow',
    title: 'Spam, and what isn’t',
    steps: [
      { scene: 'inbox-spam', caption: 'Spam: what looked wrong waits here.' },
      {
        scene: 'inbox-unconfirmed',
        caption: 'We couldn’t confirm it came from PayPal: said first.',
      },
      { scene: 'inbox-not-spam', caption: 'Leo’s order is real: Not spam lets his mail in.' },
    ],
  },
];
