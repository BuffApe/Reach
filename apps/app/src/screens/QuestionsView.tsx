import { useT } from '@buffcore/i18n/react';
import { AppFrame, Button, IconButton, Page, Text, TextField, TopBar } from '@buffcore/ui';
import { KeyboardSafe } from '../../../../design/components/KeyboardSafe.tsx';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { WritingField } from '../../../../design/components/WritingField.tsx';
import { Back } from '../../../../design/parts/Back.tsx';
import { ColumnActionBar } from './ColumnActionBar.tsx';
import { NetBanner } from './NetBanner.tsx';

export interface QuestionsViewProps {
  /** What the business is called: asked first, and required, when `onName` is given (C-108). */
  name?: string;
  what: string;
  who: string;
  voice: string;
  /** The site was tried and couldn't be read: say so, nothing was charged. */
  unreadable?: boolean;
  offline?: boolean;
  onName?: (value: string) => void;
  onWhat: (value: string) => void;
  onWho: (value: string) => void;
  onVoice: (value: string) => void;
  onDone: () => void;
  /** Reading again from More › Your business: a way out, back to it. */
  onClose?: () => void;
  /** The first run: back to the website step, to try another address. */
  onBack?: () => void;
}

/**
 * A few short questions (C-002, C-108): its name first, then what it does, for whom and how. The
 * answer she is writing stays above the keyboard (C-134).
 */
export function QuestionsView(p: QuestionsViewProps) {
  return (
    <KeyboardSafe>
      <Questions {...p} />
    </KeyboardSafe>
  );
}

function Questions(p: QuestionsViewProps) {
  const t = useT();
  const needsName = p.onName !== undefined && !(p.name ?? '').trim();
  return (
    <AppFrame
      topBar={
        <TopBar
          width="narrow"
          title={t('app.name')}
          leading={
            p.onClose ? (
              <IconButton icon="x" label={t('app.close')} onPress={p.onClose} />
            ) : p.onBack ? (
              <Back label={t('app.back')} onPress={p.onBack} />
            ) : undefined
          }
        />
      }
      banner={<NetBanner offline={p.offline} />}
      actionBar={
        <ColumnActionBar
          primary={
            <Button size="lg" disabled={needsName || !p.what || !p.who} onPress={p.onDone}>
              {t('app.questions.done')}
            </Button>
          }
          fullWidth
        />
      }
    >
      <Page width="narrow">
        {/* The step in muted words: the yellow path would be a second accent beside the primary. */}
        <Text variant="label" color="text-muted">
          {t('app.step.label', { n: 1, total: 4 })}
        </Text>
        {p.unreadable ? (
          <StateLine
            tone="low"
            title={t('app.questions.unreadable.title')}
            body={t('app.questions.unreadable.body')}
            action={
              p.onBack ? { label: t('app.questions.tryAnother'), onPress: p.onBack } : undefined
            }
          />
        ) : null}
        <Text variant="heading-1">{t('app.questions.title')}</Text>
        {p.onName ? (
          <TextField
            label={t('app.questions.name')}
            value={p.name ?? ''}
            onChange={p.onName}
            help={needsName ? t('app.understood.nameNeeded') : undefined}
          />
        ) : null}
        {/* Sentences: each field grows with her words, never scrolling sideways (C-134). */}
        <WritingField label={t('app.questions.what')} value={p.what} onChange={p.onWhat} />
        <WritingField label={t('app.questions.who')} value={p.who} onChange={p.onWho} />
        <TextField
          label={t('app.questions.voice')}
          value={p.voice}
          onChange={p.onVoice}
          help={t('app.questions.voiceHelp')}
        />
      </Page>
    </AppFrame>
  );
}
