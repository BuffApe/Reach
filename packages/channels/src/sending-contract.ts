import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';

const count = z.number().int().nonnegative();

/** A time zone's IANA name, which the database also knows: the days are counted in one named zone. */
const zoneName = z
  .string()
  .max(64)
  .refine((zone) => {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: zone });
      return true;
    } catch {
      return false;
    }
  });

/**
 * One workspace's emails sent on one day (C-130): how many went, and how many of those bounced or were marked as
 * spam, from the message status. Counts only, so it holds nothing sensitive and `reach` may ask for it.
 */
export const sendingDay = z.object({
  accountId: zId,
  /** `YYYY-MM-DD`, in the question's zone. */
  day: z.string(),
  sent: count,
  bounced: count,
  complained: count,
});

export const listSendingCounts = route({
  method: 'GET',
  path: '/v1/ext/channels/admin/sending',
  query: z.object({
    /** The first moment counted: the start of the first day, in `zone`. */
    from: z.iso.datetime(),
    zone: zoneName,
  }),
  response: z.object({ items: z.array(sendingDay) }),
  roles: ['owner', 'support'],
  name: 'list_sending_counts',
  description:
    "List, for every workspace that sent email since a time, how many emails went each day (in a named time zone) and how many of them bounced or were marked as spam. Counts only, never an address or a message's words. For Reach's operators (the Owner and Support roles) and offered to reach, to see which workspace is hurting its sending before Amazon SES reviews the account.",
  closedBecause: "Reach's operators' console only; other packages ask through `useAction`",
});
