/**
 * What More › What Reach knows (C-030) shares between the server that moves the website read into
 * `knowledge` and the app that shows it: how a document says where it came from, and what the ones
 * she adds are called. `knowledge` keeps a `source` as plain words and knows nothing of these;
 * Reach writes them (`website`, `answers`, `file:pricing.txt`, `sentence`) and reads them back
 * here. Pure: no server, no React.
 */

/** Where a thing Reach knows came from: her website, her three answers, a file, or a sentence. */
export type KnowsFrom = 'website' | 'answers' | 'file' | 'sentence';

const FROMS: readonly KnowsFrom[] = ['website', 'answers', 'file', 'sentence'];

/** The `source` to keep: where it came from, and its name when it has one (a file's). */
export const sourceFor = (from: KnowsFrom, detail = '') => (detail ? `${from}:${detail}` : from);

/** Where a kept `source` says it came from; one Reach did not write is read as from the website. */
export function fromSource(source: string): { from: KnowsFrom; detail: string } {
  const at = source.indexOf(':');
  const head = at === -1 ? source : source.slice(0, at);
  const from = FROMS.find((known) => known === head);
  if (!from) return { from: 'website', detail: source };
  return { from, detail: at === -1 ? '' : source.slice(at + 1) };
}

/** The most a file she adds may hold, in characters: what `knowledge` keeps as one document. */
export const FILE_LIMIT = 200_000;

/** A file's name without its extension: what the document is called. */
export const titleOfFile = (name: string) => name.replace(/\.[^./\\]+$/, '').trim() || name;

/** A sentence's name for `knowledge` (which asks every document for one): its first words. */
export const titleOfFact = (sentence: string) =>
  sentence.length <= 60 ? sentence : `${sentence.slice(0, 59).trimEnd()}…`;
