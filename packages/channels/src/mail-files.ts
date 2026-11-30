import { safeText } from './mail-text.ts';

/** What a file is, for the glyph and the words: images and PDFs open in the app's viewer. */
export const FILE_KINDS = ['pdf', 'image', 'sheet', 'video', 'file'] as const;
export type FileKind = (typeof FILE_KINDS)[number];

/** What a provider says about one attachment. Its content stays with the provider until a person opens it. */
export interface Attachment {
  name: string;
  /** The media type the sender gave, if any. It is only a hint: the name's ending counts too. */
  type?: string | undefined;
  bytes: number;
}

/** One attachment as the mail keeps it. */
export interface MailFile {
  id: string;
  name: string;
  kind: FileKind;
  bytes: number;
}

/** The most attachments one mail lists. */
export const MAX_FILES = 50;

const ENDINGS: Record<string, FileKind> = {
  pdf: 'pdf',
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
  gif: 'image',
  webp: 'image',
  heic: 'image',
  xls: 'sheet',
  xlsx: 'sheet',
  csv: 'sheet',
  ods: 'sheet',
  numbers: 'sheet',
  mov: 'video',
  mp4: 'video',
  m4v: 'video',
  webm: 'video',
};

/** What a file is, by its media type and the ending of its name. */
export function kindOf(name: string, type = ''): FileKind {
  const media = type.toLowerCase();
  if (media === 'application/pdf') return 'pdf';
  if (media.startsWith('image/')) return 'image';
  if (media.startsWith('video/')) return 'video';
  if (media.includes('spreadsheet') || media === 'text/csv') return 'sheet';
  const dot = name.lastIndexOf('.');
  return (dot < 0 ? undefined : ENDINGS[name.slice(dot + 1).toLowerCase()]) ?? 'file';
}

/** A name without the folders in front of it, written with either slash. */
const baseName = (name: string) =>
  name.slice(Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\')) + 1);

/** The attachments as a mail lists them: a name that is only a name (never a path), and a kind. */
export function filesOf(files: readonly Attachment[] | undefined): MailFile[] {
  return (files ?? []).slice(0, MAX_FILES).map((file, i) => ({
    id: `f${i}`,
    name: safeText(baseName(file.name), 200).trim() || `file-${i + 1}`,
    kind: kindOf(file.name, file.type),
    bytes: file.bytes,
  }));
}
