import { useLocale, useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { PublicFrame } from './PublicFrame.tsx';

export interface ConfirmedViewProps {
  business: string;
  /** The topics they said yes to, by name. */
  topics: readonly string[];
  /** Opens the page where they choose topics now. */
  onChoose: () => void;
}

/** "You're confirmed" (C-064, `/confirmed/[token]`): where a person lands after a double opt-in. */
export function ConfirmedView(p: ConfirmedViewProps) {
  const t = useT();
  const { locale } = useLocale();
  // Mid-sentence, a topic's name reads in lowercase: "about newsletter and product updates".
  const named = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(
    p.topics.map((x) => x.toLocaleLowerCase(locale)),
  );
  return (
    <PublicFrame
      business={p.business}
      primary={
        <Button size="lg" onPress={p.onChoose}>
          {t('app.public.confirmed.choose')}
        </Button>
      }
    >
      <Text variant="heading-1">{t('app.public.confirmed.title')}</Text>
      <Text color="text-muted">
        {t('app.public.confirmed.body', { business: p.business, topics: named })}
      </Text>
      <Text color="text-muted">{t('app.public.confirmed.later')}</Text>
    </PublicFrame>
  );
}
