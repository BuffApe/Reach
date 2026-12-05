import { useT } from '@buffcore/i18n/react';
import { Button, Sheet, Text } from '@buffcore/ui';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { JoinBody } from './JoinBody.tsx';
import { PublicFrame } from './PublicFrame.tsx';
import { useSize } from './size.tsx';

/**
 * Where a visitor is on the page: the form (or a friend's link), check your email, their place, an
 * email already on it, the page full or closed, or off the list.
 */
export type WaitlistPageState =
  | 'open'
  | 'friend'
  | 'sent'
  | 'confirmed'
  | 'already'
  | 'full'
  | 'closed'
  | 'left'
  | 'confirm'
  | 'leave'
  | 'invite'
  | 'expired'
  | 'accepted';

export interface WaitlistPageViewProps {
  /** The business whose page it is, and what it is launching. */
  business: string;
  product: string;
  pitch: string;
  /** The reward in the business's words, and how the line moves, in a sentence. */
  reward: string;
  moves: string;
  state: WaitlistPageState;
  /**
   * Their first name, which they may leave empty (C-136): the field shows only with `onFirstName`,
   * and their place greets them by it.
   */
  firstName?: string;
  onFirstName?: (value: string) => void;
  /** Her welcome goes to everyone who joins (C-136): what they agree to says so. */
  welcomes?: boolean;
  email: string;
  onEmail: (value: string) => void;
  onJoin: () => void;
  /** An empty or bad address, said under the field once they pressed Join. */
  error?: string;
  /** Once confirmed: their place, formatted by the route, and what moved them. */
  place?: string;
  placeLine?: string;
  /** Their own link to share, and whether it was just copied (or shared, on a phone). */
  link?: string;
  copied?: boolean;
  onCopy?: () => void;
  onLeave?: () => void;
  /** Back to the form: from "check your email" for another address, or after leaving. */
  onAgain?: () => void;
  /** "Check your email": the link sent again, once. */
  onResend?: () => void;
  resent?: boolean;
  failed?: boolean;
  onRetry?: () => void;
  offline?: boolean;
  busy?: boolean;
  queuedWording?: boolean;
  operationError?: string;
  onDecision?: () => void;
  onPlace?: () => void;
  honeypot?: { value: string; onChange: (value: string) => void };
}

/** Leaving costs their place and can't be undone: it asks first, naming the place. */
function LeaveAsk({
  place,
  open,
  onStay,
  onLeave,
}: {
  place: string;
  open: boolean;
  onStay: () => void;
  onLeave: () => void;
}) {
  const t = useT();
  return (
    <Sheet
      open={open}
      title={t('app.wlpage.leaveAsk.title')}
      onClose={onStay}
      closeLabel={t('app.wlpage.leaveAsk.stay')}
      placement="dialog"
      footer={
        <>
          <Button variant="ghost" size="lg" onPress={onLeave}>
            {t('app.wlpage.leaveAsk.leave')}
          </Button>
          <Button variant="secondary" size="lg" onPress={onStay}>
            {t('app.wlpage.leaveAsk.stay')}
          </Button>
        </>
      }
    >
      <Text color="text-muted">{t('app.wlpage.leaveAsk.body', { place })}</Text>
    </Sheet>
  );
}

/**
 * The public waitlist page (C-035, `/join/[slug]`), on Reach's address in the business's name: one
 * card on the canvas with the business's mark and name, what it launches, the reward, one field
 * (their email) and its button, and what they agree to. Then check your email (only a confirmed
 * sign-up counts), then their place and the link that moves them up, which is the one primary.
 * Leaving is a quiet link that asks first. Never the app's bar or tabs, and never another person's
 * place: an email already on it is only sent its link again. The button sits under the field it
 * submits, at the card's whole width, on a phone as on a computer: the founder's own page, never an
 * app screen with a bar pinned to its foot.
 */
export function WaitlistPageView(p: WaitlistPageViewProps) {
  const t = useT();
  const phone = useSize() === 'phone';
  const [asking, setAsking] = useState(false);
  const joining = (p.state === 'open' || p.state === 'friend') && !p.failed;
  const confirmed = p.state === 'confirmed';
  const button = joining ? (
    <Button size="lg" fullWidth disabled={p.offline || p.busy} onPress={p.onJoin}>
      {t('app.wlpage.join')}
    </Button>
  ) : confirmed && p.link ? (
    <Button size="lg" fullWidth onPress={() => p.onCopy?.()}>
      {t(phone ? 'app.wlpage.share' : 'app.wlpage.copy')}
    </Button>
  ) : undefined;
  return (
    <>
      <PublicFrame
        business={p.business}
        card
        aside={
          confirmed && p.onLeave ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setAsking(true)}
              style={styles.leave}
            >
              <Text variant="caption" color="text-muted">
                {t('app.wlpage.leave')}
              </Text>
            </Pressable>
          ) : undefined
        }
      >
        <JoinBody p={p} inline={button} />
      </PublicFrame>
      {confirmed ? (
        <LeaveAsk
          place={p.place ?? ''}
          open={asking}
          onStay={() => setAsking(false)}
          onLeave={() => {
            setAsking(false);
            p.onLeave?.();
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** A caption's quiet link, in a 44 px tap. */
  leave: {
    minHeight: theme.size.target,
    justifyContent: 'center',
    paddingHorizontal: theme.space['space-2'],
  },
}));
