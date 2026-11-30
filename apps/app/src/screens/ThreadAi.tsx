import { useT } from '@buffcore/i18n/react';
import { Button, type IconName, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { DraftCard } from '../../../../design/components/DraftCard.tsx';
import { useSize } from './size.tsx';
import { DialLine, SwitchedOff } from './ThreadAiRules.tsx';
import { QuietLine } from './ThreadLines.tsx';
import type { ThreadAiProps } from './thread-ai-types.ts';

type T = ReturnType<typeof useT>;
type Props = { ai: ThreadAiProps };

/**
 * What it sorted the mail as, with why and its cost a tap away. How sure only while no card says
 * its own, so a thread has one "how sure"; not sure offers Teach it, the way it learns.
 */
function SortLine({ ai, t }: Props & { t: T }) {
  const s = ai.sort;
  if (!s) return null;
  const unsure = s.sure === 'low';
  const quiet = unsure || ai.draft?.state === 'ready';
  return (
    <View style={styles.stack}>
      <QuietLine
        icon={unsure ? 'circle-help' : 'tag'}
        action={
          <View style={styles.row}>
            {unsure ? (
              <Button size="sm" variant="ghost" onPress={ai.onTeach}>
                {t('app.ai.teach')}
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" onPress={ai.onWhy}>
              {t(s.open ? 'app.ai.whyHide' : 'app.ai.why')}
            </Button>
          </View>
        }
      >
        <Text variant="label" color="text-muted">
          <Text variant="label" weight="semibold" color="text-strong">
            {unsure ? t('app.ai.unsure') : t(`app.ai.sort.${s.kind}`)}
          </Text>
          {quiet ? null : ` · ${t(`app.ai.sure.${s.sure}`)}`}
        </Text>
      </QuietLine>
      {s.open ? (
        <View style={styles.indent}>
          <Text variant="caption" color="text-muted">
            {`${s.why} ${t(s.drafted ? 'app.ai.cost.both' : 'app.ai.cost.sort', { amount: s.cost })}`}
          </Text>
        </View>
      ) : null}
      <DialLine ai={ai} />
    </View>
  );
}

/** A question she answers: the words say what Yes and No each do. */
function Ask(p: { icon: IconName; ask: string; why: string; t: T; on: (yes: boolean) => void }) {
  return (
    <QuietLine
      icon={p.icon}
      action={
        <View style={styles.row}>
          <Button size="sm" variant="secondary" onPress={() => p.on(true)}>
            {p.t('app.ai.yes')}
          </Button>
          <Button size="sm" variant="ghost" onPress={() => p.on(false)}>
            {p.t('app.ai.no')}
          </Button>
        </View>
      }
    >
      <Text variant="label" weight="semibold" color="text-strong">
        {p.ask}
      </Text>
      <Text variant="caption" color="text-muted">
        {p.why}
      </Text>
    </QuietLine>
  );
}

/** The AI off, or what it filed, with Put it back. */
function Quiet({ ai, t }: Props & { t: T }) {
  if (ai.status === 'off') {
    return (
      <QuietLine
        icon="sprout"
        action={
          <Button size="sm" variant="ghost" onPress={ai.onTeach}>
            {t('app.ai.teach')}
          </Button>
        }
      >
        <Text variant="label" color="text-body">
          {t('app.ai.off')}
        </Text>
      </QuietLine>
    );
  }
  return (
    <QuietLine
      icon="inbox"
      action={
        <Button size="sm" variant="ghost" onPress={ai.onUnfile}>
          {t('app.ai.unfile')}
        </Button>
      }
    >
      <Text variant="label" weight="semibold" color="text-strong">
        {t(`app.ai.filed.${ai.sort?.kind ?? 'notification'}`)}
      </Text>
      <Text variant="caption" color="text-muted">
        {`${ai.sort?.why ?? ''} ${t('app.ai.filed.back')}`}
      </Text>
    </QuietLine>
  );
}

/**
 * At the top of a thread (C-022): the AI off, or what it filed, or what it sorted the mail as,
 * then who it is for (on a phone, in the holder bar's place: `AiForBar`) and a kind for a new
 * person, asked. Quiet lines, never a tinted box.
 */
export function AiLines({ ai }: Props) {
  const t = useT();
  const phone = useSize() === 'phone';
  if (ai.status === 'off') return <Quiet ai={ai} t={t} />;
  if (ai.sort?.filed) {
    return (
      <>
        <SwitchedOff ai={ai} />
        <Quiet ai={ai} t={t} />
      </>
    );
  }
  const f = phone ? undefined : ai.forMate;
  const k = ai.kind;
  return (
    <>
      <SwitchedOff ai={ai} />
      <SortLine ai={ai} t={t} />
      {f ? (
        <Ask
          icon="user"
          ask={f.me ? t('app.ai.for.me') : t('app.ai.for.mate', { name: f.name })}
          why={`${f.why} ${f.me ? t('app.ai.for.whatMe') : t('app.ai.for.whatMate', { name: f.name })}`}
          t={t}
          on={ai.onFor}
        />
      ) : null}
      {k ? (
        <Ask
          icon="user-plus"
          ask={t('app.ai.kind.ask', { name: k.name, kind: k.kind })}
          why={t('app.ai.kind.why', { sure: t(`app.ai.sure.${k.sure}`), why: k.why, name: k.name })}
          t={t}
          on={ai.onKind}
        />
      ) : null}
    </>
  );
}

/** Under the emails: her reply went from the AI's draft, and she can keep it for next time. */
export function AiSentLine({ ai }: Props) {
  const t = useT();
  if (!ai.sent) return null;
  return (
    <QuietLine
      icon="circle-check"
      action={
        ai.sent.remembered || ai.sent.offered === false ? undefined : (
          <Button size="sm" variant="ghost" onPress={ai.onRemember}>
            {t('app.ai.remember')}
          </Button>
        )
      }
    >
      {/* A quiet note under her reply: small and muted, never louder than the mail itself. */}
      <Text variant="body-sm" color="text-muted">
        {t(ai.sent.remembered ? 'app.ai.sent.remembered' : 'app.ai.sent')}
      </Text>
    </QuietLine>
  );
}

type Draft = NonNullable<ThreadAiProps['draft']>;

/** The card's words for each state, through `t()`. */
const wordsOf = (t: T, d: Draft) => ({
  title: t(d.followUp ? 'app.ai.draft.followUp' : 'app.ai.draft.title'),
  drafting: t('app.ai.draft.drafting'),
  unsure: t('app.ai.draft.unsure'),
  edited: t('app.ai.draft.edited'),
  used: t('app.ai.draft.used'),
  sent: t('app.ai.draft.sent'),
  undone: t('app.ai.draft.undone'),
  undo: t('app.ai.draft.undo'),
  answered: d.holder
    ? t('app.ai.draft.held', { name: d.holder })
    : d.answered
      ? t('app.ai.draft.answered', { name: d.answered.name, to: d.to, when: d.answered.when })
      : undefined,
  dismiss: t('app.ai.draft.dismiss'),
});

/** A caption only where it says something of its own: angry and money mail wait for her Send. */
const noteOf = (t: T, d: Draft): string | undefined =>
  d.state === 'ready' && d.kind ? t(`app.ai.note.${d.kind}`, { name: d.to }) : undefined;

/** The second action: put it away once answered or held, else edit first. */
function secondOf(t: T, ai: ThreadAiProps, d: Draft) {
  if (d.state === 'answered' || d.state === 'held') {
    return { label: t('app.ai.draft.putAway'), on: ai.onDismiss };
  }
  return { label: t('app.ai.draft.editFirst'), on: ai.onEdit };
}

/**
 * Above the composer: the AI's draft (DraftCard), on Suggest as every kind is until the dial
 * (C-075). "Use this draft" puts it in her reply ("Tab" on a computer) and her own Send sends it;
 * "Edit first" makes the words hers. "Remember this answer" waits for the sent line. When a
 * teammate answered first, or holds the mail, it says so quietly, with Put it away: never her
 * accent on mail she handed away. A draft that failed leaves the mail as it was.
 */
export function AiDock({ ai }: Props) {
  const t = useT();
  const computer = useSize() === 'desktop';
  const d = ai.draft;
  if (ai.status === 'off') return null;
  if (ai.status === 'failed') {
    return (
      <QuietLine
        icon="circle-alert"
        action={
          <Button size="sm" variant="ghost" onPress={ai.onRetry}>
            {t('app.ai.retry')}
          </Button>
        }
      >
        <Text variant="label" color="text-body">
          {t('app.ai.failed')}
        </Text>
      </QuietLine>
    );
  }
  if (!d) return null;
  // Not sure: the sort line says so already. No card: one quiet line, hers to write (INBOX-23).
  if (d.state === 'unsure') {
    return (
      <QuietLine
        icon="pen-line"
        action={
          <Button size="sm" variant="ghost" onPress={ai.onWrite}>
            {t('app.ai.draft.write')}
          </Button>
        }
      >
        <Text variant="label" color="text-body">
          {t('app.ai.draft.unsure')}
        </Text>
      </QuietLine>
    );
  }
  const second = secondOf(t, ai, d);
  // A mail a teammate holds reads as one they answered: who has it, and Put it away.
  const state = d.state === 'held' ? 'answered' : d.state;
  return (
    <DraftCard
      state={state}
      draft={d.body}
      confidence={d.sure}
      confidenceLabel={t(`app.ai.sure.${d.sure}`)}
      why={d.why}
      primaryLabel={d.ask ? t('app.ai.draft.send', { name: d.to }) : t('app.ai.draft.use')}
      onPrimary={d.ask ? ai.onSend : ai.onUse}
      primaryKey={computer && !d.ask ? t('app.ai.draft.key') : undefined}
      secondaryLabel={second.label}
      onSecondary={second.on}
      note={noteOf(t, d)}
      onUndo={d.state === 'used' ? ai.onUnuse : undefined}
      onDismiss={state === 'answered' ? undefined : ai.onDismiss}
      aligned={computer}
      words={wordsOf(t, d)}
    />
  );
}

const styles = StyleSheet.create((theme) => ({
  stack: { gap: theme.space['space-1'] },
  row: { flexDirection: 'row', gap: theme.space['space-1'] },
  indent: { paddingStart: theme.space['space-6'] },
}));
