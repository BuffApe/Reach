import { useT } from '@buffcore/i18n/react';
import { Button, Icon, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import type { FacePerson } from '../../../../design/components/Face.tsx';
import { OwnerLine } from '../../../../design/components/OwnerLine.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { PrivacyCopy } from './PrivacyCopy.tsx';
import { ProofSheet } from './PrivacyHolds.tsx';
import { PrivacyLog } from './PrivacyLog.tsx';
import type { CopyState, Proof, RequestRow } from './privacy-types.ts';

export interface PrivacyViewProps {
  /**
   * The workspace's copy: how many people and conversations the workspace holds today, and where
   * its copy stands. (Not `workspace`: the shell around the screen takes that name for the rail's
   * head.)
   */
  everything: { people: number; conversations: number; copy: CopyState };
  /** Her own address: where we write when a copy is ready. */
  email: string;
  /** Every request, newest first. */
  requests: readonly RequestRow[];
  /** A forget's proof, open over the page. */
  proof?: Proof;
  /** The account Owner's first name: who asks for copies and forgets, and downloads a copy. */
  owner: string;
  /** The Owner's face, for the line that says who does it; left out, drawn from `owner`. */
  ownerFace?: FacePerson;
  /** Someone who isn't the Owner is looking: they see where things stand, and who does them. */
  onlyLooking?: boolean;
  /** The workspace's time zone, for each day said, and now, to leave this year's year out. */
  timeZone?: string;
  now?: string;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onCopy: () => void;
  onDownload: () => void;
  onSignIn: () => void;
  /** Find the person who asked (their copy, or forgetting them). */
  onFind: () => void;
  /** A request that opens: the person being forgotten, or a forget's proof. */
  onOpen: (id: string) => void;
  onCloseProof: () => void;
}

/** One quiet line with its glyph: who does this, or what a forget keeps. */
function Line({ icon, children }: { icon: 'lock' | 'user'; children: string }) {
  return (
    <View style={styles.line}>
      <Icon name={icon} size="sm" color="text-muted" />
      <View style={styles.grow}>
        <Text variant="body-sm" color="text-muted">
          {children}
        </Text>
      </View>
    </View>
  );
}

/**
 * Privacy (C-042, More › Settings): a copy of the whole workspace whenever she wants one, finding
 * the person who asked for theirs or to be forgotten, and every request with who on the team asked
 * and where it stands. What a forget keeps is one line. Only the Owner asks for any of it; anyone
 * else sees where things stand and who does them. Offline, the banner says it once and every
 * button waits.
 */
export function PrivacyView(p: PrivacyViewProps) {
  const t = useT();
  const mine = !p.onlyLooking;
  const w = p.everything;
  return (
    <PageFrame
      title={t('app.privacy.title')}
      intro={t('app.privacy.body')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        mine ? (
          <Button size="lg" icon="search" disabled={p.offline} onPress={p.onFind}>
            {t('app.privacy.asks.find')}
          </Button>
        ) : undefined
      }
      overlay={
        <ProofSheet proof={p.proof} timeZone={p.timeZone} now={p.now} onClose={p.onCloseProof} />
      }
    >
      {mine ? null : (
        <OwnerLine owner={p.ownerFace ?? { name: p.owner }}>
          {t('app.privacy.ownerOnly', { first: p.owner })}
        </OwnerLine>
      )}
      <Card title={t('app.privacy.workspace')}>
        <Text variant="body-sm" color="text-body">
          {t('app.privacy.workspace.what', { people: w.people, conversations: w.conversations })}
        </Text>
        <PrivacyCopy
          copy={w.copy}
          email={p.email}
          owner={p.owner}
          timeZone={p.timeZone}
          now={p.now}
          offline={p.offline}
          onCopy={mine ? p.onCopy : undefined}
          onDownload={mine ? p.onDownload : undefined}
          onSignIn={mine ? p.onSignIn : undefined}
        />
      </Card>
      <Card title={t('app.privacy.asks')}>
        <Text variant="body-sm" color="text-body">
          {t('app.privacy.asks.body')}
        </Text>
        <Line icon="lock">{t('app.privacy.kept')}</Line>
      </Card>
      {/* A person's page is the Owner's to read (C-042): anyone else's rows don't press (PEOPLE-10). */}
      <PrivacyLog
        requests={p.requests}
        timeZone={p.timeZone}
        now={p.now}
        onOpen={mine ? p.onOpen : undefined}
      />
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-3'] },
  grow: { flex: 1, minWidth: 0 },
}));
