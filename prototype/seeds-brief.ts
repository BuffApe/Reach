/**
 * The morning brief on Home as named states (C-031): a busy morning (the AI's morning in the inbox,
 * the day after her update went), nothing come in yet, a quiet morning once she has worked through
 * it, the AI switched off, as Sam sees it on his phone, loading, didn't load and offline. Each plays
 * real store actions, so Home, the inbox and What the AI did stay one model.
 */
import { A, draftOn } from './ai-scripts.ts';
import { aiFors } from './data/inbox-ai.ts';
import { sam } from './data/team.ts';
import { C } from './inbox-ids.ts';
import type { InboxAction } from './inbox-store.ts';
import { aiMorningPage } from './seeds-ai.ts';
import { type Action, type Page, reduce } from './store.ts';

export type BriefState =
  | 'brief'
  | 'brief-first'
  | 'brief-quiet'
  | 'brief-off'
  | 'brief-teammate'
  | 'brief-loading'
  | 'brief-error'
  | 'brief-offline';

const G = 'prototype.group.brief';

/** The panel's words for each state. */
export const briefStates = [
  { key: 'brief', label: 'prototype.state.brief', group: G },
  { key: 'brief-first', label: 'prototype.state.briefFirst', group: G },
  { key: 'brief-quiet', label: 'prototype.state.briefQuiet', group: G },
  { key: 'brief-off', label: 'prototype.state.briefOff', group: G },
  { key: 'brief-teammate', label: 'prototype.state.briefTeammate', group: G },
  { key: 'brief-loading', label: 'prototype.state.briefLoading', group: G },
  { key: 'brief-error', label: 'prototype.state.briefError', group: G },
  { key: 'brief-offline', label: 'prototype.state.briefOffline', group: G },
] as const;

const KEYS: ReadonlySet<string> = new Set(briefStates.map((s) => s.key));
export const isBriefState = (s: string): s is BriefState => KEYS.has(s);

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);
const open = (id: string): InboxAction => ({ type: 'inbox-open', id });
const write = (text: string): InboxAction[] => [
  { type: 'inbox-draft', text },
  { type: 'inbox-send' },
];
/** The AI's draft in her reply, then her own Send: nothing goes by the AI. */
const fromDraft = (conv: string): InboxAction[] => [
  { type: 'inbox-ai-use', id: draftOn(conv) },
  { type: 'inbox-send' },
];

export const home: Action = { type: 'go', screen: 'home' };
export const MARCUS = 'conversation-marcus-quote';

/** Tomas, at risk since Monday: For you? Yes, then the AI's draft in her reply and her Send. */
export const answerTomas: InboxAction[] = [
  open(C.tomas),
  { type: 'inbox-ai-for', id: aiFors[0]?.id ?? '', yes: true },
  ...fromDraft(C.tomas),
];

/** Marcus, at risk since Sunday and nobody's: her own words, and her Send picks it up. */
export const answerMarcus: InboxAction[] = [
  open(MARCUS),
  ...write(
    'Hi Marcus, gladly, and sorry for the slow reply. Would Monday at 10 AM, New York time, work for a short call?',
  ),
];

/** The rest of hers: Priya and Wen in her words, Ines and Lena from the AI's drafts, Sam by a note. */
const answerRest: InboxAction[] = [
  open(C.priya),
  ...write(
    'Thanks Priya. Shared notebooks drove most of it, and the new export the rest. And yes: 2.1% is monthly, paying teams only.',
  ),
  open(A.ines),
  ...fromDraft(A.ines),
  open(C.omar),
  { type: 'inbox-mode', mode: 'note' },
  ...write('@Sam yes, I’ll join the call. Any time Tuesday works for me.'),
  open(C.wen),
  ...write('Signed and attached. Thank you, Wen, see you on December 1.'),
  open(C.lena),
  ...fromDraft(C.lena),
];

/** Sam on the team, and the phone his: his Home, his For me (C-124). */
const asSam: Action[] = [
  { type: 'team-invite' },
  { type: 'team-email', email: sam.email },
  { type: 'team-send' },
  { type: 'team-accept', id: 'invite-1' },
  { type: 'sendas-viewer', viewer: 'teammate' },
  { type: 'inbox-as', as: 'sam' },
];

/** A page for one state; `ready` is the workspace with her address connected, nothing come in. */
export function seedBrief(state: BriefState, ready: Page): Page {
  const morning = aiMorningPage(ready);
  // Home's day is the inbox's morning: Friday, 8:20 AM in her time zone, the day after the update.
  const busy = { ...morning, screen: 'home' as const, now: morning.inbox.now };
  switch (state) {
    case 'brief-first':
      return { ...ready, screen: 'home' };
    case 'brief-quiet':
      return play(busy, ...answerTomas, ...answerMarcus, ...answerRest, home);
    case 'brief-off':
      return play(busy, { type: 'ai-switch', on: false });
    case 'brief-teammate':
      return play(busy, ...asSam, home);
    case 'brief-loading':
      return { ...busy, net: 'slow' };
    case 'brief-error':
      return { ...busy, fault: true };
    case 'brief-offline':
      return { ...busy, net: 'offline' };
    default:
      return busy;
  }
}
