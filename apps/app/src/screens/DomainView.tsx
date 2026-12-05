import { useT } from '@buffcore/i18n/react';
import { Button, Text, TextField } from '@buffcore/ui';
import { useState } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { DomainReceive, type ReceiveProps } from './DomainReceive.tsx';
import { DomainRecord, ReadyNote } from './DomainRecord.tsx';
import { DomainServer, type ServerSends } from './DomainServer.tsx';
import { Note, pendingOf, shareTextOf, stepOf, stepsOf } from './domain-steps.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import type { Copy } from './RecordLines.tsx';
import { ReadyFrom, type SenderRow } from './SenderNames.tsx';
import { splitActive, splitKeeping, splitLeads } from './SplitDelivery.tsx';
import { SendFolded, SplitKeep, SplitPrimary } from './SplitPage.tsx';

/** Where her domain stands: not named, records to add, checking, not seen yet, one is wrong, ready. */
export type DomainState = 'none' | 'records' | 'checking' | 'waiting' | 'wrong' | 'ready';

export interface RecordRow {
  id: string;
  /** What it does, in plain words ("Shows it's your domain"). */
  purpose: string;
  /** What to paste: its type, its name and its value, exactly. */
  type: string;
  name: string;
  /** Exactly what to paste; `hint` says what goes there when Reach can't give it. */
  value?: string;
  hint?: string;
  /** An MX record's priority, shown apart from its value and never copied with it. */
  priority?: number;
  /** The last check saw it as written. */
  found?: boolean;
}

export interface DomainViewProps {
  state: DomainState;
  name: string;
  records: readonly RecordRow[];
  /** The record that isn't right, when `state` is `wrong`. */
  wrongId?: string;
  /** The address her mail will come from once it is ready. */
  sender: string;
  /** Once ready, each address on it and the name its mail carries (C-139). */
  from?: readonly SenderRow[];
  /** The email service changed, so its records are asked again; mail goes from her Reach address. */
  again?: boolean;
  /**
   * The server's email service sends only from its own address (Resend, or a mail server): her
   * mail goes from it with her name, and no record is asked for (C-139).
   */
  server?: ServerSends;
  load?: Load;
  offline?: boolean;
  /** Close the task, back to More. */
  onClose: () => void;
  onRetry?: () => void;
  onName: (value: string) => void;
  onStart: () => void;
  onCheck: () => void;
  onSkip: () => void;
  onDone: () => void;
  /** The name or value she just copied: its copy button shows a check, never a toast. */
  copied?: string;
  onCopy?: Copy;
  /** "Send these to someone": the records as plain text, for whoever manages her domain. */
  onShare?: (text: string) => void;
  /** "Receive mail here" (C-101), once the domain is named: its record is checked with the rest. */
  receive?: ReceiveProps;
}

/**
 * Connect your own address (C-011): name it, add the records, check, and hear it is ready. Once
 * named on a server whose email service sends only from its own address, the page says that
 * instead (C-139).
 */
export function DomainView(p: DomainViewProps) {
  return p.server && p.state !== 'none' ? (
    <DomainServer {...p} server={p.server} />
  ) : (
    <DomainRecords {...p} />
  );
}

/**
 * One card holds it all: each record a numbered step with its status at the end and its well under
 * it, a line on where it stands, and the one action across the card.
 */
function DomainRecords(p: DomainViewProps) {
  const t = useT();
  const named = p.state !== 'none';
  const ready = p.state === 'ready';
  const pending = pendingOf(p.receive);
  // Keeping her provider for some inboxes (C-117): its step is the page's action, and sending, once
  // ready, folds to one line until she opens it, so that work is the first screen.
  const split = p.receive?.state === 'off' ? p.receive.split : undefined;
  const splitting = splitActive(split);
  const [records, setRecords] = useState(false);
  const folded = ready && splitKeeping(split) && !records;
  const fresh = ready ? p.receive?.state === 'records' : p.state === 'records';
  const steps = stepsOf(p.records);
  const wrongAt = steps.findIndex((s) => [s.r, ...s.also].some((r) => r.id === p.wrongId));
  const wrong = p.records.find((r) => r.id === p.wrongId);
  // Some providers add the domain for you: say what to type then, when the name has a first part.
  const suffix = `.${p.name}`;
  const firstPart = wrong?.name.endsWith(suffix) ? wrong.name.slice(0, -suffix.length) : '';
  // The records as plain words, for someone who manages the domain for her: the receiving one too.
  const shared = pending && p.receive ? [...p.records, p.receive.record] : p.records;
  // One not right leads the card with what to do now, and how many were found (C-139).
  const lead =
    p.state === 'wrong' && wrong ? (
      <Note
        title={t('app.domain.wrong.title')}
        body={t('app.domain.wrong.lead', {
          n: wrongAt + 1,
          name: p.name,
          found: p.records.filter((r) => r.found).length,
        })}
      />
    ) : (
      <Text color="text-muted">
        {t('app.domain.records', { name: p.name, count: p.records.length })}
      </Text>
    );
  const note =
    p.state === 'waiting' ? (
      <Note title={t('app.domain.waiting.title')} body={t('app.domain.waiting.body')} />
    ) : ready && (pending || splitting) ? (
      // While receiving is still out there, sending alone is ready: it says only that.
      <ReadyNote
        title={t('app.domain.sendReady')}
        body={t('app.domain.sender', { sender: p.sender })}
      />
    ) : ready ? (
      <ReadyFrom sender={p.sender} from={p.from} />
    ) : null;
  // While the warning before mail leaves her provider is open, the decision is in the card.
  const deciding = p.receive?.state === 'elsewhere';
  const action = deciding ? undefined : ready && split && splitLeads(split) ? (
    <SplitPrimary split={split} offline={p.offline} />
  ) : ready && !pending ? (
    <Button size="lg" fullWidth onPress={p.onDone}>
      {t('app.domain.done')}
    </Button>
  ) : (
    <Button
      size="lg"
      fullWidth
      loading={p.state === 'checking'}
      disabled={p.offline || (!named && !p.name.trim())}
      onPress={named ? p.onCheck : p.onStart}
    >
      {t(named ? (fresh ? 'app.domain.check' : 'app.domain.again') : 'app.domain.start')}
    </Button>
  );
  return (
    <PageFrame
      title={t('app.domain.bar')}
      // The bar names it; what sending's records do is said only while they wait to be found.
      intro={ready ? undefined : t('app.domain.why')}
      onClose={p.onClose}
      dirty={p.name.trim() !== '' && !ready}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={action}
      secondary={
        ready && split?.undo && splitLeads(split) ? (
          <SplitKeep split={split} offline={p.offline} />
        ) : undefined
      }
      wide
    >
      {folded ? (
        <SendFolded sender={p.sender} onOpen={() => setRecords(true)} />
      ) : (
        <Card title={t('app.domain.title')}>
          {p.again && named && !ready ? (
            <StateLine
              tone="waiting"
              title={t('app.domain.again.title')}
              body={t('app.domain.again.body')}
            />
          ) : null}
          {named ? (
            ready ? null : (
              lead
            )
          ) : (
            <TextField
              label={t('app.domain.name')}
              value={p.name}
              onChange={p.onName}
              onSubmit={p.onStart}
              placeholder={t('app.domain.placeholder')}
              help={t('app.domain.nameHelp')}
            />
          )}
          {named
            ? steps.map(({ r, also }, i) => (
                <DomainRecord
                  key={r.id}
                  n={i + 1}
                  {...stepOf(p, r, also, t)}
                  tip={
                    i === wrongAt && firstPart
                      ? t('app.domain.wrong.tip', { first: firstPart })
                      : undefined
                  }
                  copied={p.copied}
                  onCopy={p.onCopy}
                />
              ))
            : null}
          {note}
        </Card>
      )}
      {named && p.receive ? (
        <DomainReceive
          {...p.receive}
          checking={p.state === 'checking'}
          sendHere={!ready}
          offline={p.offline}
          onCopy={p.onCopy}
        />
      ) : null}
      {ready && !pending ? null : (
        <View style={styles.quiet}>
          {named ? (
            <Button
              variant="ghost"
              icon="share"
              disabled={!p.onShare}
              onPress={() => p.onShare?.(shareTextOf(t, p.name, shared))}
            >
              {t('app.domain.share')}
            </Button>
          ) : null}
          {ready ? null : (
            <Button variant="ghost" onPress={p.onSkip}>
              {t('app.domain.skip')}
            </Button>
          )}
        </View>
      )}
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  quiet: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: theme.space['space-2'],
  },
}));
