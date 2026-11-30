import type { InferEntity } from '@buffcore/db';
import {
  // BuffCore's call to another package's action by key. Not a React hook, whatever its name says:
  // it is called in a loop here, which Biome's hook rule reads as misuse.
  useAction as askPackage,
  type Ctx,
  flushOrConflict,
} from '@buffcore/server';
import type { SiteProfileEntity } from './entity.ts';
import { sourceFor } from './knows-page.ts';
import { profileOf } from './site.ts';

type Profile = InferEntity<typeof SiteProfileEntity>;

/** One document for `knowledge.remember`, as that action takes it. */
interface FirstDocument {
  type: 'document';
  kind: 'website' | 'tone';
  title: string;
  text: string;
  source: string;
}

/**
 * What the site read (C-002) gives `knowledge` as its first documents, in the order she sees them:
 * what the business is, how it sounds and, from a website, the questions people ask. Only what was
 * actually read is kept: the read gives the questions, not their answers, so each says so and waits
 * for her to add the answer. Three short answers give the first two.
 */
export function firstDocuments(ctx: Ctx, profile: Profile): FirstDocument[] {
  const source = sourceFor(profile.source === 'website' ? 'website' : 'answers');
  const about: FirstDocument = {
    type: 'document',
    kind: 'website',
    title: profile.businessName,
    text: profile.line,
    source,
  };
  const tone: FirstDocument = {
    type: 'document',
    kind: 'tone',
    title: ctx.t('reach.knows.toneTitle'),
    text: profile.tone,
    source,
  };
  if (profile.source !== 'website') return [about, tone];
  const questions = (profile.questions as string[]).map(
    (question): FirstDocument => ({
      type: 'document',
      kind: 'website',
      title: question,
      text: ctx.t('reach.knows.noAnswer'),
      source,
    }),
  );
  return [about, tone, ...questions];
}

/**
 * Move what the website read gave into `knowledge`, once: the workspace's first documents, asked by
 * key (`knowledge.remember`), then marked so what she erases or changes there never comes back. A
 * workspace that was set up before this change gets its documents the first time the brain opens.
 * Without `knowledge` (or with its answer waiting) nothing moves and nothing is marked, so it is
 * tried again. Answers whether the documents were moved just now.
 */
export async function moveSiteToKnowledge(ctx: Ctx, accountId: string): Promise<boolean> {
  const profile = await profileOf(ctx, accountId);
  if (!profile || profile.knowledgeMovedAt) return false;
  for (const body of firstDocuments(ctx, profile)) {
    const answer = await askPackage(ctx, 'knowledge.remember', { body });
    if (!('done' in answer)) return false;
  }
  profile.knowledgeMovedAt = new Date();
  await flushOrConflict(ctx.em);
  return true;
}
