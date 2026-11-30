/**
 * How one email reads in a thread (C-112), from what `conversations` kept of it: its clean blocks (the
 * link's real address shown, never what it tracks), its pictures (they wait for a tap unless the team
 * has written to the sender or chose "Always show"), the history it repeats folded, a mail too long
 * to show whole, its files with their sizes in her language, and a sender who could not be confirmed.
 */
import type { RouteOutput } from '@buffcore/contracts';
import type { MailBlock } from '../../../../design/components/MailBody.tsx';
import type { getThread } from '../../../../packages/conversations/src/contract.ts';
import type { ThreadMail } from './inbox-types.ts';

type Item = RouteOutput<typeof getThread>['items'][number];

/** A mail with more blocks than this shows this many first, until "Show the whole message". */
export const CLIP = 40;

const KB = 1024;
const MB = KB * KB;

/** A file's size in her language: "248 kB", "1.4 MB". */
export function sizeOf(locale: string, bytes: number): string {
  const big = bytes >= MB;
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: big ? 'megabyte' : 'kilobyte',
    maximumFractionDigits: big ? 1 : 0,
  }).format(bytes / (big ? MB : KB));
}

/** What she has done to this thread's mail since it opened: pictures shown, all of it, history, a file. */
export interface MailState {
  /** The team wrote to this sender, or chose "Always show": every picture shows. */
  trusted: boolean;
  images: ReadonlySet<string>;
  whole: ReadonlySet<string>;
  quoted: ReadonlySet<string>;
  /** The file open in the viewer: its mail and its ID there. */
  file?: { message: string; file: string };
}

/** The blocks a view draws: a link keeps its words and the address it shows, never where a tap goes. */
const blocksOf = (blocks: NonNullable<Item['mail']>['blocks']): MailBlock[] =>
  blocks.map((b) =>
    b.kind === 'link' ? { kind: 'link', id: b.id, text: b.text, address: b.address } : b,
  );

/** One email as the view draws it, or none when it is only words. */
export function mailOf(
  item: Item,
  sender: string,
  state: MailState,
  locale: string,
): ThreadMail | undefined {
  const m = item.mail;
  if (!m) return undefined;
  const blocks = blocksOf(m.blocks);
  const pictures = blocks.some((b) => b.kind === 'image');
  return {
    blocks,
    images: pictures
      ? state.trusted || state.images.has(item.id)
        ? 'shown'
        : 'waiting'
      : undefined,
    clipAt: blocks.length > CLIP && !state.whole.has(item.id) ? CLIP : undefined,
    quoted: m.quoted,
    quotedOpen: state.quoted.has(item.id),
    forwarded: m.forwarded,
    files: m.files?.map((f) => ({
      id: f.id,
      name: f.name,
      kind: f.kind,
      size: sizeOf(locale, f.bytes),
      open: state.file?.message === item.id && state.file.file === f.id,
    })),
    unconfirmed: m.unconfirmed,
    sender,
  };
}

/** Where a tap on a link goes: the address that mail's block holds, and only a web address. */
export function hrefOf(item: Item | undefined, link: string): string | undefined {
  const block = item?.mail?.blocks.find((b) => b.kind === 'link' && b.id === link);
  return block?.kind === 'link' && /^https?:\/\//i.test(block.href) ? block.href : undefined;
}
