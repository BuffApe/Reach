import { useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { ProfileHeader } from '../../../../design/components/ProfileHeader.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { ForgetSheet, HoldCard } from './PrivacyForget.tsx';
import { HoldList } from './PrivacyHolds.tsx';
import type { Holds } from './privacy-types.ts';

export interface PrivacyPersonViewProps {
  person: {
    name: string;
    first: string;
    email?: string;
    phone?: string;
    hue?: number;
    /** What they are to the business ("Candidate", "New"). */
    kind?: string;
    tags?: readonly string[];
  };
  /** Everything Reach holds about them, part by part. */
  holds: Holds;
  /**
   * Forgetting them: not asked, being asked ("Forget Lena?" open), or asked and in BuffCore's hold
   * until `until`. Before it is asked, `until` is the day it would run. `copies` are the copies still
   * ready that hold them, which end when it runs; `signIn`, a sign-in too old to forget with.
   */
  forget: {
    state: 'none' | 'asking' | 'hold';
    until: string;
    copies: number;
    failed?: boolean;
    signIn?: boolean;
  };
  /** BuffCore's hold before a forget runs (`GET /v1/privacy/settings`), in days. */
  holdDays: number;
  /** How long BuffCore keeps a backup, in days: a forget can't reach one until it rolls over. */
  backupDays: number;
  /** The account Owner's first name: who forgets. */
  owner: string;
  /** Someone who isn't the Owner is looking: what Reach holds, and nothing to press. */
  onlyLooking?: boolean;
  timeZone?: string;
  now?: string;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  /** Sign in again, from the sheet: then they are forgotten. */
  onSignIn: () => void;
  onForget: () => void;
  onConfirm: () => void;
  onCancel: () => void;
  onKeep: () => void;
}

/** Their face beside their name, as a person's page leads; their kind and tags, then the address. */
function Head({ who }: { who: PrivacyPersonViewProps['person'] }) {
  const kind = [who.kind, ...(who.tags ?? [])].filter(Boolean).join(' · ');
  return (
    <ProfileHeader
      size="page"
      name={who.name}
      hue={who.hue}
      kind={kind || undefined}
      email={who.email}
      phone={who.phone}
    />
  );
}

/**
 * One person who asked (C-042): who they are, what Reach holds about them part by part, and
 * forgetting them. Asked, the forget holds for BuffCore's days: they are out of People at once,
 * updates and flows stop, and she can keep them until it runs. Their own copy isn't offered:
 * BuffCore can't make a copy of one person yet (`askExport` takes no subject), so the screen draws
 * none, as the build does (PEOPLE-21).
 */
export function PrivacyPersonView(p: PrivacyPersonViewProps) {
  const t = useT();
  const mine = !p.onlyLooking;
  const hold = p.forget.state === 'hold';
  const who = p.person;
  return (
    <PageFrame
      title={who.name}
      heading={null}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      overlay={
        <ForgetSheet
          open={p.forget.state === 'asking'}
          name={who.name}
          first={who.first}
          until={p.forget.until}
          copies={p.forget.copies}
          backupDays={p.backupDays}
          timeZone={p.timeZone}
          now={p.now}
          failed={p.forget.failed}
          signIn={p.forget.signIn}
          offline={p.offline}
          onConfirm={p.onConfirm}
          onCancel={p.onCancel}
          onSignIn={p.onSignIn}
        />
      }
    >
      <Head who={who} />
      {hold ? (
        <HoldCard
          first={who.first}
          until={p.forget.until}
          timeZone={p.timeZone}
          now={p.now}
          offline={p.offline}
          onKeep={mine ? p.onKeep : undefined}
        />
      ) : null}
      <Card title={t('app.privacy.holds', { first: who.first })}>
        <HoldList holds={p.holds} />
      </Card>
      {mine ? null : (
        <Text variant="body-sm" color="text-muted">
          {t('app.privacy.ownerOnly', { first: p.owner })}
        </Text>
      )}
      {mine && !hold ? (
        <Card title={t('app.privacy.person.forget')}>
          <Text variant="body-sm" color="text-body">
            {t('app.privacy.person.forget.body', { days: p.holdDays })}
          </Text>
          <View style={styles.start}>
            <Button variant="danger" disabled={p.offline} onPress={p.onForget}>
              {t('app.privacy.person.forget.action', { first: who.first })}
            </Button>
          </View>
        </Card>
      ) : null}
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  start: { alignItems: 'flex-start', paddingTop: theme.space['space-1'] },
}));
