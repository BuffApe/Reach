import { useT } from '@buffcore/i18n/react';
import { ActionBar, AppFrame, Page, Text, TopBar } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';

export interface PublicFrameProps {
  /** The business's name: the page is theirs, not the app's. */
  business: string;
  /** The one action at the bottom, when there is one. */
  primary?: ReactNode;
  /**
   * The business's own page (the waitlist's, C-035): no app bar; everything in one card on the
   * canvas, at most 480 px wide and centered, with the business's mark inside it. The preference
   * pages keep the bar.
   */
  card?: boolean;
  /** Under the card, before "Made with BuffApe Reach": a quiet way out (leaving the list). */
  aside?: ReactNode;
  children: ReactNode;
}

/**
 * The frame for what a business's own people see (C-064): the business's name on top, its words,
 * and "Made with BuffApe Reach" at the bottom. Never the app's tabs, side rail or settings. As a
 * `card` it is the business's own page: one card on the canvas, its primary the action bar's whole
 * width on a phone.
 */
export function PublicFrame(p: PublicFrameProps) {
  const t = useT();
  if (p.card) {
    return (
      <AppFrame actionBar={p.primary ? <ActionBar primary={p.primary} fullWidth /> : undefined}>
        <Page width="narrow" align="center">
          <View style={styles.column}>
            <Card>
              <View style={styles.inner}>{p.children}</View>
            </Card>
            <View style={styles.foot}>
              {p.aside}
              <Text variant="caption" color="text-muted" align="center">
                {t('app.public.footer')}
              </Text>
            </View>
          </View>
        </Page>
      </AppFrame>
    );
  }
  return (
    <AppFrame
      topBar={<TopBar width="narrow" title={p.business} />}
      actionBar={p.primary ? <ActionBar primary={p.primary} /> : undefined}
    >
      <Page width="narrow">
        {p.children}
        <Text variant="caption" color="text-muted">
          {t('app.public.footer')}
        </Text>
      </Page>
    </AppFrame>
  );
}

/** The card's widest: a page people read in one glance, never a stretched form. */
const CARD_WIDTH = 480;

const styles = StyleSheet.create((theme) => ({
  column: { width: '100%', maxWidth: CARD_WIDTH, alignSelf: 'center', gap: theme.space['space-3'] },
  /** Inside the card's own 16 px: 8 more, so the page breathes as a page, not a form. */
  inner: {
    gap: theme.space['space-6'],
    paddingHorizontal: theme.space['space-2'],
    paddingVertical: theme.space['space-2'],
  },
  foot: { alignItems: 'center', gap: theme.space['space-1'] },
}));
