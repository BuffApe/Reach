/**
 * The AI's screens in More as named states. Its page (C-075 and C-032's switch): the cautious
 * start on a busy week and before any mail; a kind open; sales leads moved to Ask first; a locked
 * kind; spam, filed alone; the AI switched off, and the switch that didn't save; a move that didn't
 * save; as Sam sees it; offline; Tomas's thread under Ask first and under Off. Its record (C-032):
 * a busy week, its first morning and nothing yet; a mail it filed, put back; switched off, with
 * Tomas's thread and the list as they are then; as Sam sees it; offline. Each starts from the AI's
 * morning in the inbox and plays real store actions.
 */
import { type AiPage, noAiPage, weekAiPage } from './ai-page.ts';
import { C } from './inbox-ids.ts';
import { seedInbox } from './seeds-inbox.ts';
import { seedSend } from './seeds-send.ts';
import { type Action, type Page, reduce } from './store.ts';

export type AiMoreState =
  | 'ai-dial'
  | 'ai-dial-first-day'
  | 'ai-dial-open'
  | 'ai-dial-ask'
  | 'ai-dial-moved'
  | 'ai-dial-locked'
  | 'ai-dial-spam'
  | 'ai-dial-off'
  | 'ai-dial-switch-failed'
  | 'ai-dial-failed'
  | 'ai-dial-teammate'
  | 'ai-dial-offline'
  | 'ai-dial-thread-ask'
  | 'ai-dial-thread-off'
  | 'ai-record'
  | 'ai-record-first-day'
  | 'ai-record-empty'
  | 'ai-record-back'
  | 'ai-record-off'
  | 'ai-record-off-thread'
  | 'ai-record-off-list'
  | 'ai-record-teammate'
  | 'ai-record-offline';

const D = 'prototype.group.aiDial';
const R = 'prototype.group.aiRecord';

/** The panel's words for each state. */
export const aiMoreStates = [
  { key: 'ai-dial', label: 'prototype.state.aiDial', group: D },
  { key: 'ai-dial-first-day', label: 'prototype.state.aiDialFirstDay', group: D },
  { key: 'ai-dial-open', label: 'prototype.state.aiDialOpen', group: D },
  { key: 'ai-dial-ask', label: 'prototype.state.aiDialAsk', group: D },
  { key: 'ai-dial-moved', label: 'prototype.state.aiDialMoved', group: D },
  { key: 'ai-dial-locked', label: 'prototype.state.aiDialLocked', group: D },
  { key: 'ai-dial-spam', label: 'prototype.state.aiDialSpam', group: D },
  { key: 'ai-dial-off', label: 'prototype.state.aiDialOff', group: D },
  { key: 'ai-dial-switch-failed', label: 'prototype.state.aiDialSwitchFailed', group: D },
  { key: 'ai-dial-failed', label: 'prototype.state.aiDialFailed', group: D },
  { key: 'ai-dial-teammate', label: 'prototype.state.aiDialTeammate', group: D },
  { key: 'ai-dial-offline', label: 'prototype.state.aiDialOffline', group: D },
  { key: 'ai-dial-thread-ask', label: 'prototype.state.aiDialThreadAsk', group: D },
  { key: 'ai-dial-thread-off', label: 'prototype.state.aiDialThreadOff', group: D },
  { key: 'ai-record', label: 'prototype.state.aiRecord', group: R },
  { key: 'ai-record-first-day', label: 'prototype.state.aiRecordFirstDay', group: R },
  { key: 'ai-record-empty', label: 'prototype.state.aiRecordEmpty', group: R },
  { key: 'ai-record-back', label: 'prototype.state.aiRecordBack', group: R },
  { key: 'ai-record-off', label: 'prototype.state.aiRecordOff', group: R },
  { key: 'ai-record-off-thread', label: 'prototype.state.aiRecordOffThread', group: R },
  { key: 'ai-record-off-list', label: 'prototype.state.aiRecordOffList', group: R },
  { key: 'ai-record-teammate', label: 'prototype.state.aiRecordTeammate', group: R },
  { key: 'ai-record-offline', label: 'prototype.state.aiRecordOffline', group: R },
] as const;

const KEYS: ReadonlySet<string> = new Set(aiMoreStates.map((s) => s.key));
export const isAiMoreState = (s: string): s is AiMoreState => KEYS.has(s);

/** The payout notice it filed in Done this morning (`inbox-ai.ts`). */
export const PAYOUT_SORT = '01928c6e-7000-7000-8000-000000000406';

/** Its first morning: it sorted Ines, Dev and the calendar's digest, and drafted for the first two. */
const FIRST = new Set([
  'conversation-ines-invoice',
  'conversation-dev-tablet',
  'conversation-calendar-digest',
]);

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);

/** The AI's morning in the inbox, the day after her update went, on the record. */
export function aiMorningPage(ready: Page, ai: AiPage = weekAiPage): Page {
  const morning = seedInbox('ai-sort-and-draft-list', seedSend('update-sent', ready));
  return { ...morning, screen: 'ai-record', ai };
}

const leadsTo = (setting: 'off' | 'ask'): Action => ({
  type: 'ai-dial-set',
  kind: 'sales-lead',
  setting,
});
const tomas: Action = { type: 'inbox-open', id: C.tomas };

/** The dial's states: More › The AI, with its switch and the dial's own actions. */
function seedDial(state: AiMoreState, ready: Page): Page | undefined {
  const dial = { ...aiMorningPage(ready), screen: 'ai' as const };
  const leads = play(dial, { type: 'ai-dial-open', kind: 'sales-lead' });
  switch (state) {
    case 'ai-dial':
      return dial;
    case 'ai-dial-first-day':
      return { ...ready, screen: 'ai' };
    case 'ai-dial-open':
      return leads;
    case 'ai-dial-ask':
      return play(leads, leadsTo('ask'));
    case 'ai-dial-moved':
      return play(leads, leadsTo('ask'), { type: 'ai-dial-close' });
    case 'ai-dial-locked':
      return play(dial, { type: 'ai-dial-open', kind: 'angry' });
    case 'ai-dial-spam':
      return play(dial, { type: 'ai-dial-open', kind: 'spam' });
    case 'ai-dial-off':
      return play(dial, { type: 'ai-switch', on: false });
    case 'ai-dial-switch-failed':
      return play(dial, { type: 'ai-switch-failed' });
    case 'ai-dial-failed':
      return play(dial, { type: 'ai-dial-failed', kind: 'sales-lead', setting: 'ask' });
    case 'ai-dial-teammate':
      return play(dial, { type: 'sendas-viewer', viewer: 'teammate' });
    case 'ai-dial-offline':
      return { ...dial, net: 'offline' };
    case 'ai-dial-thread-ask':
      return play(dial, leadsTo('ask'), tomas);
    case 'ai-dial-thread-off':
      return play(dial, leadsTo('off'), tomas);
    default:
      return undefined;
  }
}

/** A page for one state; `ready` is the workspace with her address connected. */
export function seedAiMore(state: AiMoreState, ready: Page): Page {
  const dial = seedDial(state, ready);
  if (dial) return dial;
  const week = aiMorningPage(ready);
  const off = play(week, { type: 'ai-switch', on: false });
  switch (state) {
    case 'ai-record-first-day': {
      const p = aiMorningPage(ready, noAiPage);
      const ai = p.inbox.ai;
      const first = {
        ...ai,
        decisions: ai.decisions.filter((d) => FIRST.has(d.conv)),
        drafts: ai.drafts.filter((d) => FIRST.has(d.conv)),
        fors: [],
      };
      return { ...p, inbox: { ...p.inbox, ai: first } };
    }
    case 'ai-record-empty':
      return { ...ready, screen: 'ai-record' };
    case 'ai-record-back':
      return play(week, { type: 'ai-put-back', id: PAYOUT_SORT });
    case 'ai-record-off':
      return off;
    case 'ai-record-off-thread':
      return play(off, tomas);
    case 'ai-record-off-list':
      return play(off, { type: 'inbox-view', view: 'shared' }, tomas);
    case 'ai-record-teammate':
      return play(week, { type: 'sendas-viewer', viewer: 'teammate' });
    case 'ai-record-offline':
      return { ...week, net: 'offline' };
    default:
      return week;
  }
}
