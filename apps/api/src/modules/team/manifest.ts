import { inviteLink } from '@buffcore/modules/identity';
import { defineModule } from '@buffcore/server';
import { routes } from './routes.ts';

/**
 * Sam joining from Maya's invitation (C-124). BuffCore emails the invitation and, when asked, gives
 * its link to the person who sent it; this module tells it where the link goes: the app's own /join
 * page, to which BuffCore adds the token after a #, so the token never reaches a server log. It also
 * gives the Owner the addresses of the people on her team, which BuffCore's member list leaves out.
 */
export default defineModule({
  key: 'team',
  description:
    "Where a team invitation's link goes: the app's /join page, to which BuffCore adds the one-time token after a #. Also lists the email address of each person on the caller's workspace team, for the Owner (a Teammate and a Watcher are refused).",
  scope: 'app',
  routes,
  contributes: [
    inviteLink.add(async (ctx) => new URL('/join', ctx.app.env.APE_APP_URL).toString()),
  ],
});
