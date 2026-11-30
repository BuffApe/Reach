import { z } from 'zod';
import { SPLIT_FAMILIES, SPLIT_STATES } from './vocabulary.ts';

/**
 * Keeping her provider for some inboxes (C-117), as a domain shows it: the provider's family, the one
 * host the route passes mail to, what she pastes there, the test mail's address, where the steps
 * stand and the addresses that stay at the provider (`maya@`). Null until the steps are asked for.
 */
export const splitting = z.object({
  family: z.enum(SPLIT_FAMILIES),
  /** C-101's receive host: where the provider passes on the addresses that come here. */
  host: z.string(),
  /** The pattern (Google, Microsoft) or the list (Zoho) to paste: only the addresses that come here, and the test address. */
  route: z.string(),
  /** An address nobody has that the route names, so only the route can bring a test mail here. */
  test: z.string(),
  /**
   * Where it stands: the steps shown; the test mail out; it did not arrive; it came, so the
   * addresses are freed up last; working.
   */
  state: z.enum(SPLIT_STATES),
  /** Why the last test mail did not arrive: the provider sent it back, or nothing came all hour. */
  why: z.enum(['returned', 'silent']).nullable(),
  /** When the last test mail went; null before the first. */
  sent: z.iso.datetime().nullable(),
  /** The addresses that stay at the provider, as `maya@`. */
  kept: z.array(z.string()),
  /** When the steps were asked for. */
  since: z.iso.datetime(),
});
