import { zId } from '@buffcore/contracts';
import { z } from 'zod';
import {
  CAPABILITIES,
  FORWARD_PROVIDERS,
  LINE_KINDS,
  LINE_STATUSES,
  PURPOSES,
  SIGN_AS,
} from './vocabulary.ts';

/** When a line is open: a time zone and, for each weekday (0 is Sunday), its opening and closing. */
export const hours = z.object({
  timezone: z.string().min(1),
  days: z.array(
    z.object({
      day: z.number().int().min(0).max(6),
      open: z.string().regex(/^\d{2}:\d{2}$/),
      close: z.string().regex(/^\d{2}:\d{2}$/),
    }),
  ),
});

export const line = z.object({
  id: zId,
  kind: z.enum(LINE_KINDS),
  address: z.string(),
  capabilities: z.enum(CAPABILITIES),
  purpose: z.enum(PURPOSES),
  ownerId: zId.nullable(),
  hours: hours.nullable(),
  privateCodes: z.boolean(),
  status: z.enum(LINE_STATUSES),
  /** Someone's own address: its owner sends from it, and whoever the owner allows (C-113). */
  personal: z.boolean(),
  /** A shared address's sender name: the writer's own name, or the address's. */
  signAs: z.enum(SIGN_AS),
  /** The mailbox forwarded into this address (C-099), and whose it is; both null when none is. */
  forwardedFrom: z.string().nullable(),
  forwardedVia: z.enum(FORWARD_PROVIDERS).nullable(),
});

/**
 * A line as the list shows it: with whether it can reach anyone now. An email line can once its domain is
 * ready (until then Q7 lets it write only to its owner); a line of another kind always can.
 */
export const listedLine = line.extend({ ready: z.boolean() });
