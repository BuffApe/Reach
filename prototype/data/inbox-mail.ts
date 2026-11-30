/**
 * What a mail is made of beyond its words (C-111, C-112): the clean parts its HTML became, the
 * files that came with it or that she adds, and the size limit for one email (C-098). Made up,
 * never real.
 */

/** One part of a mail that came as HTML, already cleaned: nothing in it can run or track. */
export type MailPart =
  | { kind: 'heading'; id: string; text: string }
  | { kind: 'para'; id: string; text: string }
  /** A picture on the sender's server: loading it tells them the mail was opened. */
  | { kind: 'image'; id: string; alt: string }
  /** A link: its words, and the address it really goes to. */
  | { kind: 'link'; id: string; text: string; href: string };

/** What a file is: images and PDFs open in the app's viewer; the others are saved. */
export type FileKind = 'pdf' | 'image' | 'sheet' | 'video';

export interface MailFile {
  id: string;
  name: string;
  kind: FileKind;
  bytes: number;
}

const MB = 1024 * 1024;

/** The most one email can carry, its files together (C-098's limit). */
export const FILE_LIMIT = 25 * MB;

/** Her November deck: it went with the November update, and she sends it again (J10). */
export const novemberDeck: MailFile = {
  id: 'file-deck',
  name: 'Lumen Notes, November deck.pdf',
  kind: 'pdf',
  bytes: 3.2 * MB,
};

/** Files on her phone or computer, as "Add a file" offers them in the prototype. */
export const herFiles: readonly MailFile[] = [
  novemberDeck,
  { id: 'file-demo', name: 'Demo day recording.mov', kind: 'video', bytes: 61 * MB },
  { id: 'file-metrics', name: 'Metrics, October.xlsx', kind: 'sheet', bytes: 46 * 1024 },
];

/** Files that are already up: small ones go at once; a big one is still going up until it ends. */
export const startsUploading = (f: MailFile) => f.bytes > MB && f.bytes <= FILE_LIMIT;
