import { route } from '@buffcore/contracts';
import { z } from 'zod';

/**
 * The addresses of the people on her team (C-124). BuffCore's member list names a person and their
 * role but not their address; this gives the Owner the addresses so the Team screen can show them.
 */
export const listMemberEmails = route({
  method: 'GET',
  path: '/v1/team/emails',
  response: z.object({ people: z.array(z.object({ userId: z.string(), email: z.string() })) }),
  name: 'list_member_emails',
  description:
    "List the email address of each person on the caller's workspace team, by member ID, for the Owner. Takes nothing; answers the people and their addresses. Use it to show who is on the team.",
  carries: ['contact'],
  closedBecause: "The Owner's own view of her team, behind More > Team",
});
