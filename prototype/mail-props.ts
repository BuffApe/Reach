/**
 * How one email reads, from the store (C-112): its clean parts (or its paragraphs, for plain mail),
 * links with the address they really go to, pictures shown for someone the team has written to and
 * waiting for anyone else, the history it repeats folded, its files with their sizes, a sender who
 * couldn't be confirmed, and a mail too big to show whole. Sizes go through `Intl`.
 */

import type { FileView, ThreadMail } from '../apps/app/src/screens/inbox-types.ts';
import type { MailBlock } from '../design/components/MailBody.tsx';
import type { Conversation, InboxMessage } from './data/inbox.ts';
import type { MailFile, MailPart } from './data/inbox-mail.ts';
import type { Inbox } from './inbox-store.ts';
import { senderOf } from './read-store.ts';
import type { Common } from './screen-common.ts';

const KB = 1024;
const MB = KB * KB;

/** A file's size in her language: "248 kB", "1.4 MB". */
export function sizeOf(c: Common, bytes: number): string {
  const big = bytes >= MB;
  return new Intl.NumberFormat(c.locale, {
    style: 'unit',
    unit: big ? 'megabyte' : 'kilobyte',
    maximumFractionDigits: big ? 1 : 0,
  }).format(bytes / (big ? MB : KB));
}

/** The address a link really goes to, without what it tracks: "smallteams.example/issues/48". */
export function addressOf(href: string): string {
  try {
    const u = new URL(href);
    return `${u.host}${u.pathname === '/' ? '' : u.pathname}`;
  } catch {
    return href;
  }
}

/** A mail's parts as the view draws them; a plain mail is its paragraphs. */
function blocksOf(m: InboxMessage): MailBlock[] {
  const parts: readonly MailPart[] =
    m.parts ??
    m.body.split(/\n\s*\n/u).map((text, i) => ({ kind: 'para', id: `${m.id}-p${i}`, text }));
  return parts.map((p) => (p.kind === 'link' ? { ...p, address: addressOf(p.href) } : p));
}

/** Someone on the team has written to this sender, in any conversation: their pictures show. */
const known = (b: Inbox, sender: string) =>
  b.convs.some((y) => senderOf(y) === sender && y.messages.some((m) => m.from !== 'them'));

/** Its pictures: none, shown, waiting for her tap, or waiting for the network. */
function imagesOf(m: InboxMessage, sender: string, b: Inbox, c: Common): ThreadMail['images'] {
  if (!m.parts?.some((p) => p.kind === 'image')) return undefined;
  if (c.offline) return 'offline';
  const shown =
    m.from !== 'them' ||
    known(b, sender) ||
    b.read.images.includes(m.id) ||
    b.read.trusted.includes(sender);
  return shown ? 'shown' : 'waiting';
}

/** A file with its size in words, and whether it is the one open in the viewer. */
const fileOf = (c: Common, f: MailFile, open: boolean) => ({
  ...f,
  size: sizeOf(c, f.bytes),
  open,
});

/** How one email reads, when there is more to it than its words; else none. */
export function mailOf(
  m: InboxMessage,
  x: Conversation,
  b: Inbox,
  c: Common,
): ThreadMail | undefined {
  if (!m.parts && !m.quoted && !m.files && !m.unconfirmed) return undefined;
  const sender = senderOf(x);
  return {
    blocks: blocksOf(m),
    images: imagesOf(m, sender, b, c),
    clipAt: b.read.whole.includes(m.id) ? undefined : m.clipAt,
    quoted: m.quoted,
    quotedOpen: b.read.quoted.includes(m.id),
    forwarded: m.forwarded,
    files: m.files?.map((f) =>
      fileOf(c, f, b.read.file?.message === m.id && b.read.file.file === f.id),
    ),
    unconfirmed: m.unconfirmed,
    sender,
  };
}

/** The file open in the viewer, with its kind and size in words. */
export function fileViewOf(b: Inbox, x: Conversation, c: Common): FileView | undefined {
  const open = b.read.file;
  const m = open ? x.messages.find((y) => y.id === open.message) : undefined;
  const f = m?.files?.find((y) => y.id === open?.file);
  if (!f || (f.kind !== 'pdf' && f.kind !== 'image')) return undefined;
  const kind = c.t(`app.mail.kind.${f.kind}`);
  return {
    name: f.name,
    kind: f.kind,
    size: c.t('app.mail.fileMeta', { kind, size: sizeOf(c, f.bytes) }),
  };
}
