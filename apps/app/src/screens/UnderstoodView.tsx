import { useT } from '@buffcore/i18n/react';
import { AppFrame, Button, IconButton, Page, Text, TextField, TopBar } from '@buffcore/ui';
import { Back } from '../../../../design/parts/Back.tsx';
import { ColumnActionBar } from './ColumnActionBar.tsx';
import { NetBanner } from './NetBanner.tsx';

export interface UnderstoodViewProps {
  name: string;
  /** One line about the business; the person may change a word of it. */
  line: string;
  tone: string;
  questions: readonly string[];
  /** Where it came from: her website, or her three answers. */
  source: 'website' | 'questions';
  /** What reading the site cost, formatted with `Intl` by the route. */
  readCost: string;
  offline?: boolean;
  onName: (value: string) => void;
  onLine: (value: string) => void;
  onTone: (value: string) => void;
  onConfirm: () => void;
  /** Reading again from More › Your business: a way out, back to it. */
  onClose?: () => void;
  /** The first run: back to the website step, to fix a mistyped address. */
  onBack?: () => void;
}

/** What we understood (C-002, J1 step 3): the name, the line, the tone and the common questions. */
export function UnderstoodView(p: UnderstoodViewProps) {
  const t = useT();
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
            <Button size="lg" disabled={!p.name.trim()} onPress={p.onConfirm}>
              {t('app.understood.confirm')}
            </Button>
          }
          fullWidth
        />
      }
    >
      <Page width="narrow">
        {/* The step in muted words: the yellow path would be a second accent beside the primary. */}
        <Text variant="label" color="text-muted">
          {t('app.step.label', { n: 2, total: 4 })}
        </Text>
        <Text variant="heading-1">{t('app.understood.title')}</Text>
        <Text color="text-muted">{t(`app.understood.from.${p.source}`)}</Text>
        <TextField
          label={t('app.understood.name')}
          value={p.name}
          onChange={p.onName}
          help={p.name.trim() ? undefined : t('app.understood.nameNeeded')}
        />
        <TextField
          label={t('app.understood.line')}
          value={p.line}
          onChange={p.onLine}
          multiline
          rows={2}
          help={t('app.understood.lineHelp')}
        />
        <TextField label={t('app.understood.tone')} value={p.tone} onChange={p.onTone} />
        <Text variant="body-sm" color="text-muted">
          {p.source === 'website'
            ? t('app.understood.starter.website', { cost: p.readCost })
            : t('app.understood.starter.questions')}
        </Text>
        <Text variant="label">{t('app.understood.questions')}</Text>
        {p.questions.map((q) => (
          <Text key={q}>{q}</Text>
        ))}
      </Page>
    </AppFrame>
  );
}
