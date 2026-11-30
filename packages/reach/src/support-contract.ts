import { route } from '@buffcore/contracts';
import { z } from 'zod';

/**
 * Where a workspace writes to Reach's team (C-130): the address the host sets as `settings.reach.supportEmail`
 * (decided 24 November 2026). The app has no support screen, so "Write to us" opens a mail to it.
 * It is a setting, never a string in a screen; other packages ask by key so Reach's team's words carry it.
 */
export const getSupport = route({
  method: 'GET',
  path: '/v1/ext/reach/support',
  response: z.object({ email: z.string() }),
  name: 'get_support',
  description:
    "Read the address where a workspace writes to Reach's team, which the host sets in the composition. The same for every workspace; only reads. Other packages ask for it to say where to write when Reach's team has paused a workspace's sending.",
  closedBecause:
    "A member's own screens say where to write; other packages ask through `reach.get_support`",
});
