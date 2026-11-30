import { useT } from '@buffcore/i18n/react';
import { Button, Icon, type Option, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Sep } from '../../../../design/parts/Sep.tsx';
import { LineFacts } from './LineFacts.tsx';
import { type LineMessage, LineMessages } from './LineMessages.tsx';
import { type LineOwner, OwnerFace, ownerWord } from './LineOwner.tsx';
import type { LineStatus } from './LinesView.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { hasSendAsAction, SendAsAction, SendAsCard } from './SendAsCard.tsx';
import { SendAsRecordCard } from './SendAsSeen.tsx';
import { SenderName, type SenderNameProps } from './SenderName.tsx';
import type { SendAsProps } from './send-as.ts';
import { useSize } from './size.tsx';

export type { LineMessage } from './LineMessages.tsx';

export interface LineViewProps {
  address: string;
  status: LineStatus;
  /** Whose it is (C-113): hers, a teammate's own, or the team's. Left out, it says it is hers. */
  owner?: LineOwner;
  /** The purpose chosen now, and the choices (sales, support, social sign-ups, my own line). */
  purpose: string;
  purposes: readonly Option[];
  /** "Any time", or the hours in words, formatted with `Intl` by the route. */
  hours: string;
  /** What it can do, in plain words ("Sends and receives email"). */
  can: string;
  /** Used for login codes: it says so, and its codes are for its owner only. */
  loginCodes?: boolean;
  /** On a phone that isn't the codes' owner's: whose they are ("Only Dalia sees…", C-087). */
  codesBy?: string;
  /** A Watcher's phone (C-087): it reads, so what it is for is said, not chosen. */
  readOnly?: boolean;
  /**
   * Its domain was ready and a record on it changed (C-087): which domain, and the fix for whoever
   * may make it. The page says sending waits and mail still arrives.
   */
  held?: { domain: string; mailStillArrives?: boolean; onFix?: () => void };
  messages: readonly LineMessage[];
  /** Someone's own address, ready: who may send as them, and until when (C-113). */
  sendAs?: SendAsProps;
  /** A shared address, ready: the name its replies go with (C-113). */
  sign?: SenderNameProps;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onPurpose: (id: string) => void;
}

/**
 * The address on up to two lines (cut with an ellipsis if it must be), then one quiet line: whose it is,
 * with the owner's face, and whether it works yet, as a glyph and a word.
 */
function Head(p: LineViewProps & { fix?: ReactNode }) {
  const t = useT();
  const ready = p.status === 'ready';
  const color = ready ? 'success-ink' : p.status === 'held' ? 'attention-ink' : 'text-muted';
  return (
    <View style={styles.head}>
      {/* A long address (C-092 names run to 40) wraps to a second line before it is cut (PEOPLE-12). */}
      <Text variant="heading-3" numberOfLines={2}>
        {p.address}
      </Text>
      <View style={styles.sub}>
        {p.owner ? (
          <>
            <OwnerFace owner={p.owner} size={24} />
            <Text variant="body-sm" color="text-muted">
              {ownerWord(t, p.owner)}
            </Text>
            <Sep />
          </>
        ) : null}
        <View style={styles.status}>
          <Icon name={HEAD_GLYPH[p.status]} size="sm" color={color} />
          <Text variant="body-sm" weight="medium" color={color}>
            {t(`app.lines.status.${p.status}`)}
          </Text>
        </View>
      </View>
      {p.held ? (
        <Text color="text-muted">
          {t(p.held.mailStillArrives === false ? 'app.line.heldSend' : 'app.line.held', {
            domain: p.held.domain,
          })}
        </Text>
      ) : null}
      {p.fix ? <View style={styles.fix}>{p.fix}</View> : null}
    </View>
  );
}

const HEAD_GLYPH = { ready: 'check', waiting: 'clock', held: 'pause' } as const;

/** The held line's fix, for whoever may make it: at the bottom on a phone, under the head on a desk. */
function FixAction({
  onFix,
  offline,
  desk,
}: {
  onFix: () => void;
  offline?: boolean;
  desk: boolean;
}) {
  const t = useT();
  return (
    <Button size={desk ? 'md' : 'lg'} disabled={offline} onPress={onFix}>
      {t('app.lines.fix')}
    </Button>
  );
}

/**
 * One line (C-060, C-113), in look C: its address and whose it is; on someone's own, who may send
 * as them in one card, and the record; on a shared one, the name its replies go with; then its
 * facts in one card and its recent messages in another. On a phone the one action is at the
 * bottom; on a tablet or a computer it sits in the card it acts on.
 */
export function LineView(p: LineViewProps) {
  const desk = useSize() !== 'phone';
  const sendAs = p.status === 'ready' ? p.sendAs : undefined;
  const onFix = p.held?.onFix;
  const fix = onFix ? <FixAction onFix={onFix} offline={p.offline} desk={desk} /> : null;
  const action =
    sendAs && hasSendAsAction(sendAs) ? <SendAsAction p={sendAs} offline={p.offline} /> : null;
  return (
    <PageFrame
      title={p.address}
      heading={null}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={desk ? undefined : (fix ?? action ?? undefined)}
    >
      <Head {...p} fix={desk ? fix : null} />
      {sendAs ? (
        <>
          <SendAsCard p={sendAs} action={desk ? action : null} />
          <SendAsRecordCard p={sendAs} />
        </>
      ) : null}
      {p.sign && p.status === 'ready' ? <SenderName {...p.sign} /> : null}
      <LineFacts {...p} />
      <LineMessages
        messages={p.messages}
        status={p.status}
        mailStillArrives={p.held?.mailStillArrives}
      />
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  head: { gap: theme.space['space-2'] },
  sub: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.space['space-2'],
  },
  status: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
  fix: { alignItems: 'flex-start' },
}));
