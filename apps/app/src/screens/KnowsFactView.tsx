import { useT } from '@buffcore/i18n/react';
import { Button, TextField } from '@buffcore/ui';
import { type Load, PageFrame } from './PageFrame.tsx';

export interface KnowsFactViewProps {
  fact: string;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onFact: (text: string) => void;
  onSave: () => void;
}

/** Add a fact in a sentence (C-030): one thing about the business, said the way she'd say it. */
export function KnowsFactView(p: KnowsFactViewProps) {
  const t = useT();
  return (
    <PageFrame
      title={t('app.knows.addFact')}
      intro={t('app.knows.factBody')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        <Button size="lg" disabled={p.offline || p.fact.trim() === ''} onPress={p.onSave}>
          {t('app.knows.factSave')}
        </Button>
      }
    >
      {/* Three rows that grow: a sentence is never cut; Return is a new line, Add it saves. */}
      <TextField
        label={t('app.knows.factLabel')}
        value={p.fact}
        onChange={p.onFact}
        multiline
        rows={3}
        placeholder={t('app.knows.factPlaceholder')}
        help={t('app.knows.factHelp')}
      />
    </PageFrame>
  );
}
