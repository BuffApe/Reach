import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';

export const cancelReminder = route({
  method: 'DELETE',
  path: '/v1/ext/conversations/threads/:id/reminder',
  params: z.object({ id: zId }),
  response: z.object({
    /** False when the caller had no reminder on it. */
    cancelled: z.boolean(),
  }),
  name: 'cancel_reminder',
  action: { risk: 'low' },
  description:
    'End the "remind me if no reply" the caller set on a conversation, whether it is still waiting or already came back, with the others set on the same email; nobody else\'s reminder is touched, and nothing is sent to anyone. Answers cancelled false when there was none. Use it for "Cancel reminder".',
  closedBecause: 'People and other packages use it; machines and the AI cannot call it',
});
