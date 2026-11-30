/** Sam joining from the invitation (C-124): the store's page mapped onto the view, on his phone. */

import { JoinView } from '../apps/app/src/screens/JoinView.tsx';
import { INVITE_DAYS } from '../apps/app/src/screens/team-data.ts';
import { otherEmail, ownWorkspace } from './data/join.ts';
import { maya, workspace } from './data/maya.ts';
import { sam } from './data/team.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';

type Props = { page: Page; dispatch: Dispatch; c: Common };

export function JoinScreen({ page, dispatch, c }: Props) {
  const j = page.join;
  const invite = page.team.invites.find((i) => i.email === sam.email);
  const member = page.team.members.find((m) => m.email === sam.email);
  return (
    <JoinView
      state={j.state}
      inviter={{ name: maya.name, first: maya.firstName, hue: maya.hue }}
      business={workspace.name}
      role={(invite ?? member)?.role === 'watcher' ? 'watcher' : 'teammate'}
      email={sam.email}
      signedInAs={j.state === 'other' ? otherEmail : undefined}
      code={j.code}
      wrongCode={j.wrong}
      ownWorkspace={j.own ? ownWorkspace.name : undefined}
      asked={j.asked}
      days={c.fmt(INVITE_DAYS)}
      offline={c.offline}
      onJoin={() => dispatch({ type: 'join-start' })}
      onProvider={() => dispatch({ type: 'join-provider' })}
      onCode={(code) => dispatch({ type: 'join-code', code })}
      onConfirm={() => dispatch({ type: 'join-confirm' })}
      onOpen={() => dispatch({ type: 'join-home' })}
      onAsk={() => dispatch({ type: 'join-ask' })}
      onSignIn={() => dispatch({ type: 'join-start' })}
    />
  );
}
