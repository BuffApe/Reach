import { useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { Card } from '../../../../design/components/Card.tsx';
import { ToastHost } from '../../../../design/components/Toast.tsx';
import { KnowsCard } from './KnowsRows.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

/** Where an item came from, for its icon: the website, her three answers, a document, a sentence. */
export type KnowsSource = 'website' | 'answers' | 'document' | 'sentence';

export const SOURCE_ICON = {
  website: 'globe',
  answers: 'user',
  document: 'file-text',
  sentence: 'tag',
} as const;

export interface KnowsRow {
  id: string;
  /** What it is: the business's own words ("Pricing"), or its kind ("Tone") when it has none. */
  label: string;
  /** What Reach knows, in her words. */
  text: string;
  /** "From lumennotes.example, Nov 14": where it came from, formatted with `Intl` by the route. */
  source: string;
  from: KnowsSource;
}

export interface KnowsViewProps {
  rows: readonly KnowsRow[];
  /** The items a recent draft used, each with its source. */
  used: readonly KnowsRow[];
  /** Who that draft was a reply to. */
  usedFor?: string;
  /** Something was just erased: it says so for a few seconds, with Undo. */
  erased?: { id: string; label: string };
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onOpen: (id: string) => void;
  onAddFact: () => void;
  /** Without it the button is left out: where a file can't be picked (the phone apps) it would do nothing. */
  onAddDocument?: () => void;
  onUndo?: () => void;
  onDismiss?: () => void;
}

/**
 * What Reach knows (C-030, in More), as content: a card for each source ("From your website", "You
 * added": her answers, documents and sentences), each row its name over its words, then the answers
 * she approved and what the last draft used, with where each came from. Approved answers arrive
 * with replies.
 */
export function KnowsView(p: KnowsViewProps) {
  const t = useT();
  const lines = (rows: readonly KnowsRow[], words: (r: KnowsRow) => string) =>
    rows.map((r) => ({ id: r.id, title: r.label, words: words(r) }));
  const site = p.rows.filter((r) => r.from === 'website');
  const added = p.rows.filter((r) => r.from !== 'website');
  return (
    <PageFrame
      title={t('app.knows.title')}
      intro={t('app.knows.body')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        <Button size="lg" disabled={p.offline} onPress={p.onAddFact}>
          {t('app.knows.addFact')}
        </Button>
      }
      overlay={
        p.erased ? (
          <ToastHost
            toasts={[
              {
                id: p.erased.id,
                message: t('app.knows.erased', { name: p.erased.label }),
                actionLabel: t('app.knows.undo'),
                onAction: p.onUndo,
              },
            ]}
            onDismiss={() => p.onDismiss?.()}
            aboveTabs
          />
        ) : undefined
      }
    >
      {p.rows.length === 0 ? (
        <Card>
          <Text>{t('app.knows.none')}</Text>
        </Card>
      ) : null}
      {site.length > 0 ? (
        <KnowsCard
          title={t('app.knows.group.website')}
          lines={lines(site, (r) => r.text)}
          onOpen={p.onOpen}
        />
      ) : null}
      {added.length > 0 ? (
        <KnowsCard
          title={t('app.knows.group.added')}
          lines={lines(added, (r) => r.text)}
          onOpen={p.onOpen}
        />
      ) : null}
      {p.onAddDocument ? (
        <Button variant="secondary" disabled={p.offline} onPress={p.onAddDocument}>
          {t('app.knows.addDocument')}
        </Button>
      ) : null}
      <Card title={t('app.knows.approved')}>
        <Text variant="body-sm" color="text-muted">
          {t('app.knows.approvedNone')}
        </Text>
      </Card>
      {p.used.length === 0 ? null : (
        <KnowsCard
          title={t('app.knows.used')}
          note={p.usedFor ? t('app.knows.usedFor', { who: p.usedFor }) : undefined}
          lines={lines(p.used, (r) => r.source)}
          onOpen={p.onOpen}
        />
      )}
    </PageFrame>
  );
}
