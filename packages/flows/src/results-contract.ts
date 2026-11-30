import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { RESULT_NAMES } from './update-vocabulary.ts';

/** Who may read results and resume sending: the signed-in member in the app; never a machine or the AI. */
const CLOSED =
  "Results and the pause are the owner's own, read and lifted in the app; machines and the AI do not";

const count = z.number().int().nonnegative();

/**
 * Sending is paused for bounces or spam marks (C-016): since when, which update's numbers did it, the numbers, the
 * threshold they crossed, how many addresses Reach has stopped emailing and which of her marketing flows wait.
 */
const pausedByRule = z.object({
  by: z.literal('rule'),
  since: z.iso.datetime(),
  updateId: zId,
  sent: count,
  bounced: count,
  complained: count,
  rule: z.object({
    bouncedN: count,
    bouncedPer: count,
    complaintsN: count,
    complaintsPer: count,
  }),
  stopped: count,
  flows: z.array(z.string()),
  /**
   * What Resume lets go first (SEND-02): the updates she approved whose copies wait, the soonest by subject, the
   * people they reach (never an address Reach has stopped) and the most they take. None when no update waits.
   */
  waiting: z
    .object({ subject: z.string(), updates: count, people: count, atMostCents: count })
    .nullable(),
});

/**
 * Reach's team paused it (C-130): since when, which of her marketing flows wait, and where to write to them. Never
 * why: their words are for Reach's staff only, and nothing here says the workspace did anything.
 */
const pausedByReach = z.object({
  by: z.literal('reach'),
  since: z.iso.datetime(),
  flows: z.array(z.string()),
  support: z.string(),
});

export const pausedView = z.discriminatedUnion('by', [pausedByRule, pausedByReach]);

const ID = z.object({ id: zId });

export const getUpdateResults = route({
  method: 'GET',
  path: '/v1/ext/flows/updates/:id/results',
  params: ID,
  response: z.object({
    subject: z.string(),
    /** The people it went to, and when the first copy went; none for an update that has sent nothing yet. */
    sent: count,
    sentAt: z.iso.datetime().nullable(),
    delivered: count,
    opened: count,
    clicked: count,
    bounced: count,
    complained: count,
    /** People who wrote back to the line since it went: a count only until the inbox reads them. */
    replied: count,
    /** What it took from her balance once settled, in cents. */
    spentCents: count,
    /** When the numbers were last read from `channels`; none before anything went. */
    updatedAt: z.iso.datetime().nullable(),
    /** Sending is paused: why, and what to do. */
    paused: pausedView.nullable(),
  }),
  name: 'get_update_results',
  description:
    "How a sent update did: how many it went to, were delivered, opened, clicked, bounced and marked it as spam, and how many people wrote back to the line (a count only), rolled up from `channels`' message status for the update's own emails and read again when the numbers are a few minutes old. Opens and clicks are counted when a provider reports them. When bounces or spam marks cross the workspace's threshold, sending is paused for the whole workspace, and this says why with the numbers and what to do. Answers 404 for an update that is not this workspace's.",
  closedBecause: CLOSED,
});

/** What each list names its people for: the same words as the counts. */
export const RESULT_KINDS = ['opened', 'clicked', 'replied', 'bounced', 'complained'] as const;

export const getUpdateResultPeople = route({
  method: 'GET',
  path: '/v1/ext/flows/updates/:id/results/people',
  params: ID,
  query: z.object({ kind: z.enum(RESULT_KINDS) }),
  response: z.object({
    /** How many are behind the count in all. */
    total: count,
    /** The first of them by name (a hundred at most), the rest only counted. */
    people: z.array(z.object({ id: zId, name: z.string() })),
  }),
  name: 'get_update_result_people',
  description: `The people behind one count of a sent update's results (opened, clicked, replied, bounced, marked it as spam), by name: the first ${RESULT_NAMES} and how many there are in all. Names are asked of contacts, each an audited read. Answers 404 for an update that is not this workspace's.`,
  closedBecause: CLOSED,
});

export const resumeSending = route({
  method: 'POST',
  path: '/v1/ext/flows/sending/resume',
  body: z.object({}),
  response: z.object({ paused: pausedView.nullable() }),
  name: 'resume_sending',
  action: { risk: 'low' },
  description:
    "Lift the pause on sending after bounces or spam marks: updates and marketing flows that waited go on (what waits, to how many people and the most it takes, is the results' `paused.waiting`). It never sends to the addresses that bounced or marked an email as spam. The update whose numbers caused the pause is not judged again. Nothing happens when sending is not paused. A pause Reach's team holds is not the team's to lift: it answers 409 and says where to write to Reach's team; only an Owner in Reach's console resumes it.",
  closedBecause: CLOSED,
});

/**
 * What Home may say about sending, asked by key (`flows.home_tile`): that sending is paused, or that an update could not
 * go out because the email provider stayed down for a day. Nothing when there is nothing to say.
 */
export const homeTile = route({
  method: 'GET',
  path: '/v1/ext/flows/home-tile',
  response: z.object({
    tile: z
      .discriminatedUnion('kind', [
        z.object({ kind: z.literal('paused'), updateId: zId }),
        z.object({ kind: z.literal('gaveUp'), updateId: zId }),
        // Reach's team holds the pause (C-130): no update to open, since only they lift it. `reach` adds where to write.
        z.object({ kind: z.literal('paused-by-reach') }),
      ])
      .nullable(),
  }),
  name: 'home_tile',
  description:
    "What Home says about sending: sending is paused for bounces or spam marks (with the update whose numbers did it), or Reach's team paused it (no update to open: only they lift it), or an update could not go out because the email provider stayed down for a day. It reads the numbers of updates sent in the last week again when they are a few minutes old, so the pause rule has looked at them. Nothing when there is nothing to say.",
  closedBecause: "Home is the member's own; other packages ask through `flows.home_tile`",
});
