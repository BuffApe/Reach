import { useAccountSwitch, useMe, useShell } from '@buffcore/app-shell';
import { acceptInvite, getMe } from '@buffcore/contracts/identity';
import { useT } from '@buffcore/i18n/react';
import { useAction } from '@buffcore/sdk/react';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { type JoinState, JoinView } from '../screens/JoinView.tsx';
import { forgetToken, readToken } from '../screens/join-token.ts';
import { PageFrame } from '../screens/PageFrame.tsx';
import { INVITE_DAYS } from '../screens/team-data.ts';
import { writeOpen } from '../screens/workspace-choice.ts';

/** What BuffCore's refusal says about the invitation: another address, already on the team, or no longer good. */
function refusal(error: unknown): JoinState {
  const { status, code } = (error ?? {}) as { status?: number; code?: string };
  if (status === 403) return 'other';
  if (code === 'already_member') return 'used';
  // Expired, cancelled and already used are one answer in BuffCore (`invite_invalid`), as is a
  // token that isn't one. The page says so, rather than guess which.
  return 'expired';
}

/**
 * Join (C-124): the page Maya's invitation email opens. BuffCore's sign-in comes first (the shell
 * shows it until someone is in, so Sam signs in or makes his account there); then the token from the
 * address is accepted once, and the page says he is on the team, or why the invitation can't be
 * used. It names no one: BuffCore tells the page neither who invited him nor why it failed.
 */
export default function Join() {
  const { api, signOut } = useShell();
  const me = useMe();
  const t = useT();
  const { setAccountId } = useAccountSwitch();
  // Who he is asked for is made again once he is on the team, so the new workspace is in his list.
  const accept = useAction(api, acceptInvite, [getMe.path]);
  const [state, setState] = useState<JoinState | 'joining'>('joining');
  const tried = useRef(false);
  const held = me.accounts.filter((a) => a.role).map((a) => a.id);
  /** What he had on arrival: the workspace that is not among them is the team he joined. */
  const arrived = useRef(held);
  const opened = useRef(false);
  const heldNow = held.join(',');

  // He joined: Maya's workspace opens, not his own, and this device keeps it open (C-126). It is
  // opened once his list has it, which BuffCore reads again after accepting.
  useEffect(() => {
    if (state !== 'joined' || opened.current) return;
    const joined = heldNow.split(',').find((id) => id && !arrived.current.includes(id));
    if (!joined || !setAccountId(joined)) return;
    opened.current = true;
    void writeOpen(me.user.id, { id: joined, name: '' });
  }, [state, heldNow, setAccountId, me.user.id]);

  // Once, on arrival: a second render, or a second tap, never accepts twice.
  useEffect(() => {
    if (tried.current) return;
    tried.current = true;
    const token = readToken();
    if (!token) return setState('expired');
    accept.mutate(
      { body: { token } },
      {
        onSuccess: () => {
          forgetToken();
          setState('joined');
        },
        onError: (error: unknown) => {
          const why = refusal(error);
          // For another address the token is kept: signing in with the right one tries it again.
          if (why !== 'other') forgetToken();
          setState(why);
        },
      },
    );
  }, [accept.mutate]);

  if (state === 'joining') {
    return (
      <PageFrame title={t('app.join.generic.joining')} load="loading">
        {null}
      </PageFrame>
    );
  }
  const home = () => router.replace('/');
  return (
    <JoinView
      state={state}
      signedInAs={state === 'other' ? me.user.email : undefined}
      code=""
      days={new Intl.NumberFormat().format(INVITE_DAYS)}
      onJoin={home}
      onProvider={home}
      onCode={() => {}}
      onConfirm={home}
      onOpen={home}
      onAsk={home}
      // Out, so the invited address can come in: the token is kept and tried again on its sign-in.
      onSignIn={() => void signOut()}
    />
  );
}
