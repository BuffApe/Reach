/**
 * The AI's own screens in More: its switch and its dial for each kind of mail (C-032, C-075, both on
 * More › The AI) and its record (C-032). The switch and the dials are the inbox's AI's
 * (`page.inbox.ai.off`, `.dials`), since every step it takes reads them: off, nothing new is sorted,
 * drafted or asked, and what it already did stays. This morning's rows are the inbox's
 * (`page.inbox.ai`), so the record and the threads say the same; the week before is in
 * `data/ai-record.ts`. Only the owner switches it and moves a dial (Q9), and only online. Pure.
 */
import { type AiActionRec, earlierActions, RECORD_PAGE } from './data/ai-record.ts';
import {
  type AiDial,
  type DialAction,
  dialsOf,
  isDial,
  moved,
  noDial,
  reduceDial,
} from './dial-store.ts';
import { reduceInboxPage } from './inbox-page.ts';
import type { Action, Page } from './store.ts';

/**
 * What just happened, said for a few seconds: a mail put back, the switch that didn't save, or the
 * AI turned back on from its off line (HOME-11), with Undo.
 */
export type AiToast =
  | { kind: 'back'; id: string; name: string; conv: string }
  | { kind: 'failed' }
  | { kind: 'on' };

export interface AiPage {
  /** The record before this morning (`knowledge_ai_action`). */
  earlier: readonly AiActionRec[];
  /** How many rows the record shows; Show more adds a page. */
  shown: number;
  toast: AiToast | null;
  /** The dial's sheet and a move that didn't save (C-075); the settings are the inbox's AI's. */
  dial: AiDial;
}

/** Nothing recorded before this morning. */
export const noAiPage: AiPage = { earlier: [], shown: RECORD_PAGE, toast: null, dial: noDial };

/** A week of it: Tuesday to Thursday before the AI's morning. */
export const weekAiPage: AiPage = { ...noAiPage, earlier: earlierActions };

export type AiPageAction =
  | { type: 'ai-switch'; on: boolean }
  /** The switch didn't save: it stays as it was, and says so. */
  | { type: 'ai-switch-failed' }
  /** Turns it back on from Home's or the record's off line, said with Undo (HOME-11). */
  | { type: 'ai-back-on' }
  /** Puts a mail it filed back in the inbox, by the record's row. */
  | { type: 'ai-put-back'; id: string }
  | { type: 'ai-earlier' }
  | { type: 'ai-toast-gone' }
  | DialAction;

export const isAiPage = (a: Action): a is AiPageAction => a.type.startsWith('ai-');

const withAi = (page: Page, ai: Partial<AiPage>): Page => ({ ...page, ai: { ...page.ai, ...ai } });

/** The inbox's AI with a change: the switch or the dials. */
const withInboxAi = (page: Page, ai: Partial<Page['inbox']['ai']>): Page => ({
  ...page,
  inbox: { ...page.inbox, ai: { ...page.inbox.ai, ...ai } },
});

/** Off, nothing new is sorted or drafted; on, it starts again. Nothing it did is undone. */
function switched(page: Page, on: boolean): Page {
  const { off: _was, ...rest } = page.inbox.ai;
  const ai = on ? rest : { ...rest, off: { by: 'maya' as const, at: page.inbox.now } };
  return withAi({ ...page, inbox: { ...page.inbox, ai } }, { toast: null });
}

/** A filed mail goes back to the inbox, through the inbox's own Put it back. */
function putBack(page: Page, id: string): Page {
  const d = page.inbox.ai.decisions.find((x) => x.id === id);
  if (!d) return page;
  const after = reduceInboxPage(page, { type: 'inbox-ai-unfile', conv: d.conv });
  const name = page.inbox.convs.find((c) => c.id === d.conv)?.with ?? '';
  return withAi(
    { ...after, screen: page.screen },
    { toast: { kind: 'back', id, name, conv: d.conv } },
  );
}

/** A dial's action: open, close, a move (saved at once, with who and when), one that didn't save. */
function dialed(page: Page, a: DialAction, may: boolean): Page {
  const dial = reduceDial(page.ai.dial, a, may);
  if (a.type !== 'ai-dial-set') return withAi(page, { dial });
  const dials = moved(dialsOf(page.inbox), a, { me: may ? 'maya' : null, now: page.inbox.now });
  return dials ? withAi(withInboxAi(page, { dials }), { dial }) : page;
}

export function reduceAiPage(page: Page, a: AiPageAction): Page {
  // Only the owner, and only online: anyone else's tap changes nothing.
  const may = page.sendAs.viewer === 'owner' && page.net !== 'offline';
  if (isDial(a)) return dialed(page, a, may);
  switch (a.type) {
    case 'ai-switch':
      return may ? switched(page, a.on) : page;
    case 'ai-switch-failed':
      return withAi(page, { toast: { kind: 'failed' } });
    case 'ai-back-on':
      return may ? withAi(switched(page, true), { toast: { kind: 'on' } }) : page;
    case 'ai-put-back':
      return page.net === 'offline' ? page : putBack(page, a.id);
    case 'ai-earlier':
      return withAi(page, { shown: page.ai.shown + RECORD_PAGE });
    case 'ai-toast-gone':
      return withAi(page, { toast: null });
  }
}
