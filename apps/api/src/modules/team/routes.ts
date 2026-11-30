import { holdsRight, memberContacts } from '@buffcore/modules/identity';
import { callerAccountId, forbidden, handle } from '@buffcore/server';
import { listMemberEmails } from './contract.ts';

/** The one action behind the addresses: in no role's list, so only the Owner holds it (C-125). */
const READ_EMAILS = 'team.read_member_emails';

export const routes = [
  handle(listMemberEmails, async (_input, ctx) => {
    const accountId = callerAccountId(ctx);
    if (!accountId) throw forbidden();
    if (!(await holdsRight(ctx, READ_EMAILS, { type: 'account', id: accountId }))) {
      throw forbidden({ right: READ_EMAILS });
    }
    const people = await memberContacts(ctx.em, accountId);
    return { people: people.map(({ userId, email }) => ({ userId, email })) };
  }),
];
