import { type FetchDeps, normalizeUrl, readPage } from './guarded-fetch.ts';
import { liveDeps } from './live-deps.ts';

/** A website's text, or `null` when it can't be read (the person is asked three questions instead). */
export type Reader = (url: string) => Promise<string | null>;

/** Which reader the app uses: `live` reaches the internet, `fake` never does (development and tests). */
export type ReaderKind = 'live' | 'fake';

/**
 * The sites the fake reader serves, by host (the prototype's: Maya's product, and one that can't be
 * read, which has no entry). Nothing else is served: the fake never reaches the internet.
 */
export const SEEDED_SITES: Readonly<Record<string, string>> = {
  'lumennotes.example': [
    'Lumen Notes',
    'Notes that sort themselves, so you find things by asking.',
    'Write anything: a thought, a list, a link. Lumen files it for you, and you ask for it later in your own words.',
    'Works offline and syncs when you are back. Export every note any time as plain text or Markdown.',
    'Free for your first 200 notes, then $4 a month. Friendly, plain and quick.',
  ].join('\n'),
};

/** The reader that serves the seeded sites. */
export const fakeReader: Reader = async (url) => {
  const address = normalizeUrl(url);
  if (address?.protocol !== 'http:' && address?.protocol !== 'https:') return null;
  return SEEDED_SITES[address.hostname.replace(/^www\./, '')] ?? null;
};

/** The reader that fetches a real page, through the guard; its outside world is a parameter. */
export const liveReader =
  (deps: FetchDeps = liveDeps): Reader =>
  async (url) => {
    const page = await readPage(url, deps);
    return page.ok ? page.text : null;
  };

export const readerFor = (kind: ReaderKind): Reader =>
  kind === 'fake' ? fakeReader : liveReader();
