import { useT } from '@buffcore/i18n/react';
import { AppFrame, Button, Page, Text, TextField, TopBar } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Face } from '../../../../design/components/Face.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import { ColumnActionBar } from './ColumnActionBar.tsx';
import { NetBanner } from './NetBanner.tsx';
import type { TeamRole } from './TeamRoles.tsx';

/** Where the invitation stands, from Sam's side (C-124). */
export type JoinState = 'invite' | 'code' | 'joined' | 'expired' | 'cancelled' | 'other' | 'used';

export interface JoinViewProps {
  state: JoinState;
  /**
   * Who invited him: her name, first name and face. BuffCore tells the page none of it (not even
   * why an invitation can't be used), so the live page leaves these four out and says it in words
   * that need none of them (`app.join.generic.*`). The scenes pass them all.
   */
  inviter?: { name: string; first: string; hue: number };
  /** The business he is invited to. */
  business?: string;
  /** What he is invited as: an invitation is never for an Owner. */
  role?: Exclude<TeamRole, 'owner'>;
  /** The address the invitation is for. */
  email?: string;
  /** The address he is signed in with, when it is another one. */
  signedInAs?: string;
  code: string;
  wrongCode?: boolean;
  /** His own Reach workspace, kept as it was: its name. */
  ownWorkspace?: string;
  /** He asked her for a new invitation. */
  asked?: boolean;
  /** How long an invitation lasts, in days, formatted with `Intl`. */
  days: string;
  offline?: boolean;
  /** Sends a code to the invited address: signs him in, or makes his account. */
  onJoin: () => void;
  onProvider: (provider: 'google' | 'apple') => void;
  onCode: (code: string) => void;
  onConfirm: () => void;
  /** Joined: opens the shared Home. */
  onOpen: () => void;
  /** Asks her for a new invitation. */
  onAsk: () => void;
  /** Signs in with the invited address instead. */
  onSignIn: () => void;
}

type Named = JoinViewProps &
  Required<Pick<JoinViewProps, 'inviter' | 'business' | 'role' | 'email'>>;

/** States whose words are the way forward: ask for a new invitation. No button: nothing here asks. */
const QUIET: readonly JoinState[] = ['expired', 'cancelled'];

/** Whether the page knows who invited him, to what and as what (the scenes do, the live page doesn't). */
const named = (p: JoinViewProps): p is Named =>
  Boolean(p.inviter && p.business && p.role && p.email);

/** Who invited him, to what, as what, and for which address. */
function Invitation(p: Named) {
  const t = useT();
  return (
    <Card>
      <Face name={p.inviter.name} hue={p.inviter.hue} team size={56} />
      <Text variant="body-lg" weight="semibold" color="text-strong">
        {t('app.join.invited', { name: p.inviter.name, business: p.business })}
      </Text>
      <Text variant="body-sm" color="text-muted">
        {t('app.join.as', { role: t(`app.team.role.${p.role}`), may: t(`app.join.may.${p.role}`) })}
      </Text>
      <Figure tone="strong">{t('app.join.for', { email: p.email })}</Figure>
    </Card>
  );
}

/** One quiet line naming who it is from, on every page but the invitation itself. */
function From(p: Named) {
  const t = useT();
  return (
    <View style={styles.from}>
      <Face name={p.inviter.name} hue={p.inviter.hue} team size={24} />
      <Text variant="body-sm" color="text-muted">
        {t('app.join.from', { name: p.inviter.name, business: p.business })}
      </Text>
    </View>
  );
}

/** The words of each state, with the names and addresses in them. */
function words(p: JoinViewProps) {
  return {
    first: p.inviter?.first ?? '',
    business: p.business ?? '',
    email: p.email ?? '',
    other: p.signedInAs ?? '',
    days: p.days,
    role: p.role ?? 'teammate',
    workspace: p.ownWorkspace ?? '',
  };
}

/**
 * The address on a button: its name and the @, the rest is in the card and the words above
 * ("Email a code to sam.okafor@…"), so the one action keeps one line on a phone.
 */
export function shortAddress(email: string): string {
  const at = email.indexOf('@');
  return at > 0 && at < email.length - 1 ? `${email.slice(0, at + 1)}…` : email;
}

/**
 * The live page's one action, when it knows no names: back into Reach, or (for another address)
 * out, to sign in with the one the invitation was sent to. There is no one to ask from here.
 */
function GenericAction(p: JoinViewProps) {
  const t = useT();
  const other = p.state === 'other';
  return (
    <Button size="lg" disabled={p.offline} onPress={other ? p.onSignIn : p.onOpen}>
      {other ? t('app.join.signIn') : t('app.join.generic.open')}
    </Button>
  );
}

/**
 * The one action at the bottom, saying what it does (PEOPLE-19): "Email a code to sam@…", "Sign in
 * as sam@…". An expired or cancelled invitation has none: its words say to ask for a new one.
 */
function Actions(p: JoinViewProps) {
  const t = useT();
  const w = { ...words(p), email: shortAddress(p.email ?? '') };
  if (!named(p)) return <GenericAction {...p} />;
  const primary = (label: string, onPress: () => void, disabled = false) => (
    <Button size="lg" disabled={p.offline || disabled} onPress={onPress}>
      {label}
    </Button>
  );
  switch (p.state) {
    case 'invite':
      return primary(t('app.join.emailCode', w), p.onJoin);
    case 'code':
      return primary(t('app.join.join', w), p.onConfirm, p.code.trim().length < 6);
    case 'joined':
      return primary(t('app.join.open', w), p.onOpen);
    default:
      // Another address, or already used: sign in with the invited one.
      return primary(t('app.join.signInAs', w), p.onSignIn);
  }
}

/** Google and Apple, quiet under the words: the code to his address is the way first. */
function Providers(p: JoinViewProps) {
  const t = useT();
  return (
    <View style={styles.providers}>
      <Text variant="body-sm" color="text-muted">
        {t('app.join.orWith')}
      </Text>
      <Button
        variant="ghost"
        icon="google"
        disabled={p.offline}
        onPress={() => p.onProvider('google')}
      >
        {t('app.join.google')}
      </Button>
      <Button
        variant="ghost"
        icon="apple"
        disabled={p.offline}
        onPress={() => p.onProvider('apple')}
      >
        {t('app.join.apple')}
      </Button>
    </View>
  );
}

/** What each state says under its heading, and the way forward that isn't the button. */
function Body(p: JoinViewProps) {
  const t = useT();
  const w = words(p);
  if (!named(p)) {
    // No names: one set of words for every case, which says only what is known.
    const state = p.state === 'cancelled' ? 'expired' : p.state;
    return (
      <>
        <Text variant="heading-1">{t(`app.join.generic.${state}.title`, w)}</Text>
        <Text color="text-muted">{t(`app.join.generic.${state}.body`, w)}</Text>
      </>
    );
  }
  if (p.state === 'invite') {
    return (
      <>
        <Invitation {...p} />
        <Text color="text-muted">{t('app.join.invite.body', w)}</Text>
        <Providers {...p} />
      </>
    );
  }
  if (p.state === 'code') {
    return (
      <>
        <Text variant="heading-1">{t('app.getStarted.code.title')}</Text>
        <Text color="text-muted">{t('app.join.code.body', w)}</Text>
        {/* No label over the field (look C): the line above says what to type, and the hint in it
            ("Six-digit code") is read aloud. */}
        <TextField
          label=""
          type="code"
          placeholder={t('app.getStarted.codeLabel')}
          value={p.code}
          onChange={p.onCode}
          onSubmit={p.onConfirm}
          help={t('app.join.code.help')}
          error={p.wrongCode ? t('app.getStarted.wrongCode') : undefined}
        />
      </>
    );
  }
  return (
    <>
      <From {...p} />
      <Text variant="heading-1">{t(`app.join.${p.state}.title`, w)}</Text>
      <Text color="text-muted">{t(`app.join.${p.state}.body`, w)}</Text>
      {p.state === 'joined' && p.ownWorkspace ? (
        <Card>
          <Text variant="body-sm">{t('app.join.ownWorkspace', w)}</Text>
        </Card>
      ) : null}
      {p.asked ? <Text color="text-muted">{t('app.join.askedBody', w)}</Text> : null}
      {(p.state === 'other' || p.state === 'used') && !p.asked ? (
        <View style={styles.ask}>
          <Button variant="ghost" size="sm" disabled={p.offline} onPress={p.onAsk}>
            {t(`app.join.${p.state}.ask`, w)}
          </Button>
        </View>
      ) : null}
    </>
  );
}

/**
 * Join (C-124, `/join`): the page Maya's invitation email opens, with no tabs and no rail. Who
 * invited him, to which business and as what; a code to the invited address (signing in, or making
 * his account); joined, then the shared Home. Expired, cancelled, for another address and already
 * used each say so plainly, with a way forward. A workspace of his own is kept, and it says where
 * to switch.
 */
export function JoinView(p: JoinViewProps) {
  const t = useT();
  return (
    <AppFrame
      topBar={<TopBar width="narrow" title={t('app.name')} />}
      banner={<NetBanner offline={p.offline} />}
      actionBar={
        named(p) && QUIET.includes(p.state) ? undefined : (
          <ColumnActionBar primary={<Actions {...p} />} fullWidth />
        )
      }
    >
      <Page width="narrow">
        <Body {...p} />
      </Page>
    </AppFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  from: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  /** "Or continue with", then Google and Apple: one quiet row that wraps in a longer language. */
  providers: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: theme.space['space-1'],
  },
  /** The quiet ask's word keeps the words' start edge; its 44 px tap reaches past it. */
  ask: { alignItems: 'flex-start', marginStart: -theme.space['space-3'] },
}));
