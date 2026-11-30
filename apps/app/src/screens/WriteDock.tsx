import { useT } from '@buffcore/i18n/react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Composer } from '../../../../design/components/Composer.tsx';
import type { CheckStatus } from '../../../../design/components/GateRow.tsx';
import { AskCard } from './AskCard.tsx';
import { useComposerWords } from './composer-words.ts';
import type { WriteViewProps } from './write-types.ts';

/**
 * What the checks found, in her words, and how it looks: a stop, a file, or all clear. With nobody
 * on it yet there is nothing to pass, so its words have no glyph.
 */
function useChecks(p: WriteViewProps): { words: string; status: CheckStatus; plain?: boolean } {
  const t = useT();
  if (p.held === 'too-big') return { words: t('app.write.checks.tooBig'), status: 'blocked' };
  if (p.held === 'uploading') return { words: t('app.write.checks.uploading'), status: 'warning' };
  const stop = p.stopped[0];
  if (stop) return { words: t('app.write.checks.stopped', { name: stop.name }), status: 'warning' };
  if (p.to.length === 0)
    return { words: t('app.write.checks.nobody'), status: 'pass', plain: true };
  return { words: t('app.thread.checks.pass'), status: 'pass' };
}

/** A file's state in words: going up, or over the limit. */
function useFiles(p: WriteViewProps) {
  const t = useT();
  return p.files.map((f) => ({
    ...f,
    note:
      f.state === 'uploading'
        ? t('app.write.file.uploading')
        : f.state === 'too-big'
          ? t('app.write.file.tooBig', { size: f.size ?? '', limit: p.limit })
          : undefined,
  }));
}

/** Someone on it asked us to stop: she is asked, in the composer's place, and decides. */
function StopAsk(p: {
  stop: { name: string; on?: string };
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const t = useT();
  return (
    <AskCard
      icon="hand"
      title={t('app.write.ask', { name: p.stop.name })}
      body={t('app.write.ask.body', { name: p.stop.name, on: p.stop.on ?? '' })}
      cancel={t('app.thread.notNow')}
      confirm={t('app.thread.sendAnyway')}
      onCancel={p.onCancel}
      onConfirm={p.onConfirm}
    />
  );
}

/**
 * The new email's composer (C-111, C-116), inside its sheet under the lines: the subject as a
 * line, the words filling the rest, the signature, the files, then the checks and the cost with
 * add a file, send later, remind me and Send at the foot, as the reply's composer has them.
 * Someone on it asked us to stop: the question takes the foot's place until she decides, and what
 * she wrote stays in view.
 */
export function WriteDock(p: WriteViewProps) {
  const t = useT();
  const words = useComposerWords();
  const checks = useChecks(p);
  const files = useFiles(p);
  const stop = p.stopped[0];
  return (
    <View style={styles.dock}>
      <Composer
        shape="open"
        mode="reply"
        subject={p.subject}
        subjectHint={t('app.write.subject')}
        onSubject={p.onSubject}
        body={p.body}
        bodyHint={t('app.write.bodyHint')}
        signature={
          p.signature
            ? t('app.write.signed', { signature: p.signature.replace(/\s*\n+\s*/g, ' · ') })
            : undefined
        }
        ask={
          p.asking && stop ? (
            <StopAsk stop={stop} onCancel={p.onAskCancel} onConfirm={p.onSendAnyway} />
          ) : undefined
        }
        onBody={p.onBody}
        attachments={files}
        onAttach={() => p.onSheet('attach')}
        onRemove={p.onUnattach}
        // Send later and the reminder are offered when there are times to pick: until they work, none.
        onLater={p.laterChoices.length > 0 ? () => p.onSheet('later') : undefined}
        scheduledNote={p.sendAt ? t('app.later.note', { when: p.sendAt }) : undefined}
        onRemind={p.remindChoices.length > 0 ? () => p.onSheet('remind') : undefined}
        remindNote={p.remindOn ? t('app.remind.note', { day: p.remindOn }) : undefined}
        checks={checks.words}
        checksStatus={checks.status}
        checksPlain={checks.plain}
        cost={t('app.thread.cost', { amount: p.cost })}
        held={!p.ready}
        open={p.sheet === 'from' ? undefined : (p.sheet ?? undefined)}
        status={p.offline ? 'offline' : p.status === 'failed' ? 'failed' : 'editing'}
        onSend={p.onSend}
        words={{
          ...words,
          send: p.sendAt ? t('app.later.schedule') : words.send,
          failed: t('app.write.failed'),
          offline: t('app.write.offline'),
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create(() => ({
  /** It takes the rest of the sheet, so the body can fill it. */
  dock: { flex: 1 },
}));
