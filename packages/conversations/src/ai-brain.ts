import {
  // BuffCore's call to another package's action by key. Not a React hook, whatever its name says.
  useAction as askPackage,
  type Ctx,
} from '@buffcore/server';
import { z } from 'zod';
import { scrub } from './ai-guard.ts';
import { KNOWN_CHARS, KNOWN_ITEMS } from './ai-vocabulary.ts';

const stored = z.object({
  type: z.enum(['document', 'memory', 'answer']),
  kind: z.string().nullable().optional(),
  title: z.string().nullable(),
  text: z.string(),
  source: z.string(),
});
const listed = z.object({ items: z.array(stored) });

/** What the business taught the AI, as far as a sort and a draft need it: is it on, and how it sounds. */
export interface Brain {
  /** Off until `knowledge` is there and the business has taught it something. */
  on: boolean;
  tone: string;
}

/**
 * The AI is on only when `knowledge` is installed and has something taught (C-029): without it the
 * inbox works as always and nothing is sorted or drafted. Asked by key, so `conversations` runs alone.
 */
export async function brainOf(ctx: Ctx): Promise<Brain> {
  const asked = await askPackage(ctx, 'knowledge.list', { query: { type: 'document', limit: 50 } });
  if (!('done' in asked)) return { on: false, tone: '' };
  const documents = listed.parse(asked.done).items;
  const tone = documents.find((document) => document.kind === 'tone')?.text ?? '';
  return { on: documents.length > 0, tone: scrub(tone, 400) };
}

/** What matched a question: the taught things (best first) and what is remembered about the person. */
export interface Recalled {
  known: { title: string; text: string }[];
  memories: string[];
}

/**
 * What the brain says about a question, for one person: the business's documents and approved answers,
 * and that person's memories, nobody else's. Nothing taught that matches gives nothing, and the draft
 * then writes from the thread alone or says it isn't sure.
 */
export async function recallFor(
  ctx: Ctx,
  question: string,
  personId: string | null,
): Promise<Recalled> {
  const text = scrub(question, 500);
  if (!text) return { known: [], memories: [] };
  const asked = await askPackage(ctx, 'knowledge.recall', {
    query: { question: text, limit: KNOWN_ITEMS + 3, ...(personId ? { subjectId: personId } : {}) },
  });
  if (!('done' in asked)) return { known: [], memories: [] };
  const items = listed.parse(asked.done).items;
  return {
    known: items
      .filter((item) => item.type !== 'memory')
      .slice(0, KNOWN_ITEMS)
      .map((item) => ({
        title: scrub(item.title ?? item.source, 120),
        text: scrub(item.text, KNOWN_CHARS),
      })),
    memories: items.filter((item) => item.type === 'memory').map((item) => scrub(item.text, 300)),
  };
}
