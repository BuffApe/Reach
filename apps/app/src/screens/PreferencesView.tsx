import { useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { Card } from '../../../../design/components/Card.tsx';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { PreferenceTicks } from './PreferenceTicks.tsx';
import { PublicFrame } from './PublicFrame.tsx';

export interface PreferenceTopic {
  id: string;
  label: string;
  /** The one line she wrote about it (or the default), so a person knows what they'd get. */
  about: string;
  on: boolean;
}

/** Choosing topics, just saved, unsubscribed from everything, or a link that has expired. */
export type PreferencesStatus = 'choosing' | 'saved' | 'unsubscribed' | 'expired';

export interface PreferencesViewProps {
  business: string;
  /** The address these emails go to, as the person knows it. */
  email: string;
  topics: readonly PreferenceTopic[];
  status: PreferencesStatus;
  /** How long an unsubscribe link keeps working, formatted by the route ("90"). */
  days: string;
  onToggle: (id: string) => void;
  onSave: () => void;
  onAll: () => void;
  /** After "unsubscribe from everything": take it back. */
  onUndo: () => void;
}

/**
 * The page a business's own person opens from an email's footer (C-064, `/u/[token]`): choose which
 * topics to hear about, or stop everything. Every choice is honored at once.
 */
export function PreferencesView(p: PreferencesViewProps) {
  const t = useT();
  if (p.status === 'expired') {
    return (
      <PublicFrame
        business={p.business}
        primary={
          <Button size="lg" onPress={p.onAll}>
            {t('app.public.all')}
          </Button>
        }
      >
        <Text variant="heading-1">{t('app.public.expired.title')}</Text>
        <Text color="text-muted">
          {t('app.public.expired.body', { business: p.business, days: p.days })}
        </Text>
        {/* The same stop as "Unsubscribe from everything", said the same way: email and text. */}
        <Text color="text-muted">{t('app.public.allHelp')}</Text>
        <Text color="text-muted">{t('app.public.expired.choose', { business: p.business })}</Text>
      </PublicFrame>
    );
  }
  if (p.status === 'unsubscribed') {
    return (
      <PublicFrame business={p.business}>
        <Text variant="heading-1">{t('app.public.gone.title')}</Text>
        <Text color="text-muted">{t('app.public.gone.body', { business: p.business })}</Text>
        <Text color="text-muted">{t('app.public.gone.kept')}</Text>
        <Button variant="secondary" onPress={p.onUndo}>
          {t('app.public.undo')}
        </Button>
        <Text variant="caption" color="text-muted">
          {t('app.public.undoHelp')}
        </Text>
      </PublicFrame>
    );
  }
  return (
    <PublicFrame
      business={p.business}
      primary={
        // Once saved it waits, until a choice changes again.
        <Button size="lg" disabled={p.status === 'saved'} onPress={p.onSave}>
          {t('app.public.save')}
        </Button>
      }
    >
      {p.status === 'saved' ? <StateLine tone="done" title={t('app.public.saved.title')} /> : null}
      <Text variant="heading-1">{t('app.public.title', { business: p.business })}</Text>
      <Text color="text-muted">{t('app.public.body', { email: p.email })}</Text>
      <Card flush>
        <PreferenceTicks topics={p.topics} onToggle={p.onToggle} />
      </Card>
      <Button variant="secondary" onPress={p.onAll}>
        {t('app.public.all')}
      </Button>
      <Text variant="caption" color="text-muted">
        {t('app.public.allHelp')}
      </Text>
    </PublicFrame>
  );
}
