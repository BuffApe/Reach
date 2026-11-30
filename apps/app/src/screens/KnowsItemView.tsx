import { useT } from '@buffcore/i18n/react';
import { Button, Chip, SettingRow, Text, TextField } from '@buffcore/ui';
import { type KnowsSource, SOURCE_ICON } from './KnowsView.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

export interface KnowsItemViewProps {
  /** Its name: the business's own words, or its kind ("Tone"). */
  label: string;
  text: string;
  /** "From lumennotes.example, Nov 14": where it came from, with the date through `Intl`. */
  source: string;
  from: KnowsSource;
  /** The last draft used it. */
  used?: boolean;
  /** The words she is typing over it; leave out when she isn't editing. */
  draft?: string;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onEdit: () => void;
  onDraft: (text: string) => void;
  onSave: () => void;
  onCancel: () => void;
  /** Erases it for good: no question first; the list offers Undo for a few seconds. */
  onErase: () => void;
}

/** One thing Reach knows (C-030): where it came from, her words for it, and a way to erase it. */
export function KnowsItemView(p: KnowsItemViewProps) {
  const t = useT();
  const editing = p.draft !== undefined;
  const empty = (p.draft ?? '').trim() === '';
  return (
    <PageFrame
      title={p.label}
      onBack={editing ? p.onCancel : p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        editing ? (
          <Button size="lg" disabled={p.offline || empty} onPress={p.onSave}>
            {t('app.knows.save')}
          </Button>
        ) : (
          <Button size="lg" disabled={p.offline} onPress={p.onEdit}>
            {t('app.knows.edit')}
          </Button>
        )
      }
      secondary={
        editing ? (
          <Button variant="secondary" size="lg" onPress={p.onCancel}>
            {t('app.knows.cancel')}
          </Button>
        ) : (
          <Button variant="secondary" size="lg" disabled={p.offline} onPress={p.onErase}>
            {t('app.knows.erase')}
          </Button>
        )
      }
    >
      {p.used ? (
        <Chip tone="info" icon="circle-check" size="sm">
          {t('app.knows.usedChip')}
        </Chip>
      ) : null}
      {editing ? (
        // Four rows that grow, so she reads every word she is changing; Return is a new line, Save saves.
        <TextField
          label={t('app.knows.words')}
          value={p.draft ?? ''}
          onChange={p.onDraft}
          multiline
          rows={4}
          help={t('app.knows.wordsHelp')}
        />
      ) : (
        <Text>{p.text}</Text>
      )}
      <SettingRow first icon={SOURCE_ICON[p.from]} label={t('app.knows.came')} help={p.source} />
      <Text color="text-muted">{t('app.knows.eraseNote')}</Text>
    </PageFrame>
  );
}
