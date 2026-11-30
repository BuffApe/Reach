import type { Ctx } from '@buffcore/server';
import type { Item } from './entity.ts';
import type { DocumentKind, ItemType } from './vocabulary.ts';

/** Words that match everything and say nothing, in English and Spanish. */
const STOP = new Set(
  `the an and or of to in on at for with is are was were be do does did you your we our it this that
what how when where which who can could would will my me from by as if not no have has
el la los las un una unos unas de del al en con por para es son fue ser que como cuando donde cual
quien puedo puede su sus mi mis se lo le les si`.split(/\s+/),
);

/** The words of a question worth looking for: letters and digits, no stop words, each once. */
export function wordsOf(question: string): string[] {
  const words = question.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return [...new Set(words.filter((word) => word.length > 1 && !STOP.has(word)))].slice(0, 24);
}

/** A hit as the database gives it: snake_case columns, and how well it matched. */
interface Row {
  type: ItemType;
  id: string;
  kind: DocumentKind | null;
  title: string | null;
  text: string;
  source: string;
  subject_id: string | null;
  edited: boolean;
  created_at: Date | string;
  score: number | string;
}

/**
 * The best matches for a question, best first, by plain Postgres full-text search: any word of the
 * question may match, by its start (the 'simple' configuration, so it works in any language), and a
 * hit is ranked by how much of it matches. Documents and answers of the account always; memories only the named
 * person's. Nothing is stored for the search: the text is read as it is, so erasing a row erases it.
 */
export async function search(
  ctx: Ctx,
  accountId: string,
  question: string,
  subjectId: string | undefined,
  limit: number,
): Promise<(Item & { score: number })[]> {
  const words = wordsOf(question);
  if (words.length === 0) return [];
  // A word of three letters or more also matches what it starts ("refund" finds "refunds").
  const query = words.map((word) => (word.length > 2 ? `${word}:*` : word)).join(' | ');
  const match = (vector: string) => `to_tsvector('simple', ${vector}) @@ q`;
  const rank = (vector: string) => `ts_rank_cd(to_tsvector('simple', ${vector}), q)`;
  const parts = [
    `select 'document' as type, id, kind, title, text, source, null::uuid as subject_id,
       false as edited, created_at, ${rank("title || ' ' || text")} as score
     from knowledge_document, to_tsquery('simple', ?) as q
     where account_id = ? and ${match("title || ' ' || text")}`,
    `select 'answer' as type, id, null::text as kind, question as title, reply as text,
       source_thread as source, null::uuid as subject_id, false as edited, created_at,
       ${rank("question || ' ' || reply")} as score
     from knowledge_answer, to_tsquery('simple', ?) as q
     where account_id = ? and ${match("question || ' ' || reply")}`,
  ];
  const args: unknown[] = [query, accountId, query, accountId];
  if (subjectId) {
    parts.push(
      `select 'memory' as type, id, null::text as kind, null::text as title, text, source,
         subject_id, edited, created_at, ${rank('text')} as score
       from knowledge_memory, to_tsquery('simple', ?) as q
       where account_id = ? and subject_id = ? and ${match('text')}`,
    );
    args.push(query, accountId, subjectId);
  }
  const rows: Row[] = await ctx.em.execute(
    `select * from (${parts.join(' union all ')}) hits order by score desc, created_at desc limit ?`,
    [...args, limit],
  );
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    kind: row.kind,
    title: row.title,
    text: row.text,
    source: row.source,
    subject: row.subject_id ? { id: row.subject_id, name: null } : null,
    edited: row.edited,
    createdAt: new Date(row.created_at).toISOString(),
    score: Number(row.score),
  }));
}
