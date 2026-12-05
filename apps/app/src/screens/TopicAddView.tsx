import { useT } from '@buffcore/i18n/react';
import { Button, TextField } from '@buffcore/ui';
import { WritingField } from '../../../../design/components/WritingField.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

export interface TopicAddViewProps {
  name: string;
  /** A sentence people read under the name on the preference page. */
  about: string;
  /** She already has a topic with this name. */
  taken?: boolean;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onName: (name: string) => void;
  onAbout: (about: string) => void;
  onSave: () => void;
}

/**
 * Add a topic (C-059): a name in her words and a sentence for her people, kept above the keyboard
 * while she writes it (C-134). Nobody has agreed to it yet.
 */
export function TopicAddView(p: TopicAddViewProps) {
  const t = useT();
  return (
    <PageFrame
      writing
      title={t('app.topics.add')}
      intro={t('app.topics.addBody')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        <Button
          size="lg"
          disabled={p.offline || p.taken || p.name.trim() === ''}
          onPress={p.onSave}
        >
          {t('app.topics.save')}
        </Button>
      }
    >
      <TextField
        label={t('app.topics.name')}
        value={p.name}
        onChange={p.onName}
        onSubmit={p.onSave}
        placeholder={t('app.topics.namePlaceholder')}
        help={p.taken ? t('app.topics.taken') : t('app.topics.nameHelp')}
      />
      <WritingField
        label={t('app.topics.about')}
        value={p.about}
        onChange={p.onAbout}
        placeholder={t('app.topics.aboutPlaceholder')}
        help={t('app.topics.aboutHelp')}
      />
    </PageFrame>
  );
}
