import { htmlMail } from './mail-clean.ts';
import { type Attachment, filesOf, type MailFile } from './mail-files.ts';
import { plainMail } from './mail-plain.ts';
import { type CleanMail, MAX_BLOCKS, type MailBlock, safeText, tidy } from './mail-text.ts';

/** What the provider checked about a mail it handed over (C-098). */
export interface Checks {
  /** It looks like spam: it goes to Spam. */
  spam?: boolean | undefined;
  /** It carries a virus: it never reaches the inbox. */
  virus?: boolean | undefined;
  /** Whether the sender's domain could be confirmed (SPF, DKIM, DMARC); unsaid when the provider did not check. */
  sender?: 'confirmed' | 'unconfirmed' | undefined;
}

/** An email as it reads once it is clean: what a conversation keeps beside the words. */
export interface MailView extends CleanMail {
  files?: MailFile[];
  /** The domain the provider could not confirm the mail came from. */
  unconfirmed?: string;
}

/** What arrived: its words and, when it came as HTML, the HTML; its attachments and the provider's checks. */
export interface Arrived {
  from: string;
  subject?: string | undefined;
  body: string;
  html?: string | undefined;
  files?: readonly Attachment[] | undefined;
  checks?: Checks | undefined;
}

const textOf = (clean: CleanMail) =>
  [...clean.blocks.map((block) => (block.kind === 'image' ? block.alt : block.text)), clean.quoted]
    .filter(Boolean)
    .join('\n\n');

/**
 * One arrived mail as the inbox keeps it (C-112): its words as plain text (the sender's, or made from
 * its HTML, for search and previews) and how it reads, when there is more to it than words: HTML that
 * was cleaned, a history that folds, attachments, a sender that could not be confirmed.
 */
export function readMail(got: Arrived): { body: string; mail: MailView | null } {
  const clean = got.html ? htmlMail(got.html) : plainMail(got.body);
  const files = filesOf(got.files);
  const domain = got.from.slice(got.from.lastIndexOf('@') + 1);
  const unconfirmed = got.checks?.sender === 'unconfirmed' && domain ? domain : undefined;
  const more = Boolean(got.html) || clean.quoted || files.length > 0 || unconfirmed;
  return {
    body: got.body.trim() ? got.body : textOf(clean),
    mail: more
      ? {
          ...clean,
          blocks: withSubject(clean.blocks, got.subject),
          ...(files.length ? { files } : {}),
          ...(unconfirmed ? { unconfirmed } : {}),
        }
      : null,
  };
}

/**
 * A plain conversation shows a mail's subject above its words, so a mail that reads as blocks leads
 * with it too, unless its first block already says it (a newsletter repeats its subject as its title).
 */
function withSubject(blocks: MailBlock[], raw: string | undefined): MailBlock[] {
  const subject = tidy(safeText(raw ?? '', 200));
  const first = blocks[0];
  const same =
    first && first.kind !== 'image' && first.text.toLowerCase() === subject.toLowerCase();
  if (!subject || same) return blocks;
  const heading: MailBlock = { kind: 'heading', id: '', text: subject };
  return [heading, ...blocks].slice(0, MAX_BLOCKS).map((block, i) => ({ ...block, id: `b${i}` }));
}
