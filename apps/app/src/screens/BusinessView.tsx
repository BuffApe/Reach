import { useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { type Load, PageFrame } from './PageFrame.tsx';

export interface BusinessViewProps {
  name: string;
  /** One line about the business, as we understood it. */
  line: string;
  tone: string;
  questions: readonly string[];
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  /** Read the website again; she fixes what changed. */
  onReread: () => void;
}

/** Your business (pushed from More): what we understood from your site, and a way to read it again. */
export function BusinessView(p: BusinessViewProps) {
  const t = useT();
  return (
    <PageFrame
      title={t('app.more.business')}
      heading={p.name}
      intro={t('app.business.body')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        <Button size="lg" disabled={p.offline} onPress={p.onReread}>
          {t('app.business.reread')}
        </Button>
      }
    >
      <Text variant="label">{t('app.understood.line')}</Text>
      <Text>{p.line}</Text>
      <Text variant="label">{t('app.understood.tone')}</Text>
      <Text>{p.tone}</Text>
      <Text variant="label">{t('app.understood.questions')}</Text>
      {p.questions.map((q) => (
        <Text key={q}>{q}</Text>
      ))}
    </PageFrame>
  );
}
