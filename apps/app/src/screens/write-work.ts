/**
 * An email being written (C-111), as the app holds it: who it goes to (To, Cc and Bcc), the address
 * it goes from, the subject, the words, the files and a later time. Pure: the hooks keep it, save it
 * as a draft as she types, and send it. A recipient is a person in People (a name and an ID) or an
 * address she typed.
 */
import type { RouteOutput } from '@buffcore/contracts';
import type { listDrafts } from '../../../../packages/conversations/src/contract.ts';
import { stillAhead } from './inbox-remind.ts';

/** One draft as `conversations` keeps it. */
export type Kept = RouteOutput<typeof listDrafts>['items'][number];

/** Where it was started: a phone's draft says so on a computer. */
export type Device = Kept['startedOn'];

/** The most one email carries, its files together (C-098). */
export const FILE_LIMIT = 25 * 1024 * 1024;

/** Someone it goes to. `stopped`: they asked us to stop emailing them. */
export interface Who {
  address: string;
  name: string | null;
  personId: string | null;
  stopped?: boolean;
}

export interface WorkFile {
  id: string;
  name: string;
  bytes: number;
}

export type Field = 'to' | 'cc' | 'bcc';

export interface Work {
  id: string;
  /** The conversation it answers (a reply all), none for a new email. */
  threadId: string | null;
  /** The conversation whose mail it sends on. */
  forwardOf: string | null;
  lineId: string | null;
  to: Who[];
  cc: Who[];
  bcc: Who[];
  subject: string;
  body: string;
  files: WorkFile[];
  sendAt: string | null;
  remindAt: string | null;
  startedOn: Device;
}

/** Something typed that is an address, not a name. */
export const isAddress = (text: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(text.trim());

/** A fresh ID for a draft: the draft is kept under it, so it can be saved as she types. */
export function newId(): string {
  const hex = (n: number) =>
    Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${(8 + Math.floor(Math.random() * 4)).toString(16)}${hex(3)}-${hex(12)}`;
}

export const blank = (startedOn: Device, lineId: string | null): Work => ({
  id: newId(),
  threadId: null,
  forwardOf: null,
  lineId,
  to: [],
  cc: [],
  bcc: [],
  subject: '',
  body: '',
  files: [],
  sendAt: null,
  remindAt: null,
  startedOn,
});

const whoOf = (one: Kept['to'][number]): Who => ({
  address: one.address,
  name: one.name,
  personId: one.personId,
});

/** A draft kept on the server, opened to go on writing it. */
export const fromKept = (d: Kept): Work => ({
  id: d.id,
  threadId: d.threadId,
  forwardOf: d.forwardOf,
  lineId: d.lineId,
  to: d.to.map(whoOf),
  cc: d.cc.map(whoOf),
  bcc: d.bcc.map(whoOf),
  subject: d.subject,
  body: d.body,
  files: d.files,
  sendAt: d.sendAt,
  // A reminder whose time went by while it sat in Drafts is let go: the server refuses a past time.
  remindAt: stillAhead(d.remindAt, Date.now()),
  startedOn: d.startedOn,
});

const keptWho = (one: Who) => ({ address: one.address, personId: one.personId, name: one.name });

/** What the draft keeps of it (a stop, which only this screen knows, is not kept). */
export const keptBody = (w: Work, startedOn: Device) => ({
  threadId: w.threadId,
  forwardOf: w.forwardOf,
  lineId: w.lineId,
  to: w.to.map(keptWho),
  cc: w.cc.map(keptWho),
  bcc: w.bcc.map(keptWho),
  subject: w.subject,
  body: w.body,
  files: w.files,
  startedOn,
  sendAt: w.sendAt,
  remindAt: w.remindAt,
});

/** What a send asks `conversations` for; the line is the one she picked. */
export function sendBody(w: Work, lineId: string, stopOk: boolean) {
  const { startedOn: _device, sendAt: _later, ...words } = keptBody(w, 'phone');
  return { ...words, lineId, stopOk, draftId: w.id };
}

/** Everyone it goes to: To, Cc and Bcc. */
export const everyone = (w: Pick<Work, Field>): Who[] => [...w.to, ...w.cc, ...w.bcc];

export const totalBytes = (w: Pick<Work, 'files'>): number =>
  w.files.reduce((sum, file) => sum + file.bytes, 0);

/** Files that together are more than one email carries: Send waits, and the line says so. */
export const tooBig = (w: Pick<Work, 'files'>): boolean => totalBytes(w) > FILE_LIMIT;

/** Send waits: nobody to send to, nothing written, or files too big. */
export const ready = (w: Work): boolean => w.to.length > 0 && w.body.trim() !== '' && !tooBig(w);

/** Nothing in it: closing it keeps no draft. */
export const empty = (w: Work): boolean =>
  everyone(w).length === 0 && !w.subject.trim() && !w.body.trim() && w.files.length === 0;

/** The people on it who asked us to stop emailing them. */
export const stopsIn = (w: Work): Who[] => everyone(w).filter((one) => one.stopped);

/** Someone added to a line, once: the same address again changes nothing. */
export const added = (list: readonly Who[], one: Who): Who[] =>
  list.some((x) => x.address === one.address) ? [...list] : [...list, one];
