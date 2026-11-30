import { formatDate, type T } from '@buffcore/i18n';
import { fromSource } from 'reach-extension/knows-page';
import type { KnowsRow, KnowsSource } from './KnowsView.tsx';

/** A document as `knowledge` lists it: the part What Reach knows (C-030) reads. */
export interface Doc {
  id: string;
  kind: string | null;
  title: string | null;
  text: string;
  source: string;
  createdAt: string;
}

/** The icon's source for where it came from: a file is a "document" on the screen. */
const SHOWN = {
  website: 'website',
  answers: 'answers',
  file: 'document',
  sentence: 'sentence',
} as const satisfies Record<string, KnowsSource>;

/** What a document is called: its own words, or what it is for the two with none of their own. */
export const labelOf = (t: T, doc: Doc) =>
  doc.kind === 'tone' || doc.kind === 'fact' ? t(`app.knows.kind.${doc.kind}`) : (doc.title ?? '');

/**
 * Where it came from, in her words, with the day through `Intl`: "From your website, Nov 14, 2026".
 * The website's own address is not kept with what was read, so it says "your website".
 */
export function sourceWords(t: T, locale: string, doc: Doc) {
  const { from, detail } = fromSource(doc.source);
  const date = formatDate(locale, Date.parse(doc.createdAt), {
    dateStyle: 'medium',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  const what = detail || t('app.knows.yourWebsite');
  return t(`app.knows.from.${SHOWN[from]}`, { what, date });
}

/** The row a document is on the list, and the page of one: its name, words and where they came from. */
export const rowOf = (t: T, locale: string, doc: Doc): KnowsRow => ({
  id: doc.id,
  label: labelOf(t, doc),
  text: doc.text,
  source: sourceWords(t, locale, doc),
  from: SHOWN[fromSource(doc.source).from],
});
