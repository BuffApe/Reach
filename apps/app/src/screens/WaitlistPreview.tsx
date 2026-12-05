import { useT } from '@buffcore/i18n/react';
import { Button, Sheet, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Mark } from '../../../../design/parts/Mark.tsx';
import { JoinBody } from './JoinBody.tsx';
import type { WaitlistPageViewProps } from './WaitlistPageView.tsx';

/** Her page as her people will see it (PLAY-12): its words, and the sheet that shows it whole. */
export interface WaitlistPreviewProps {
  page: Pick<
    WaitlistPageViewProps,
    'business' | 'product' | 'pitch' | 'reward' | 'moves' | 'welcomes'
  >;
  /** The sheet is open. */
  open?: boolean;
  onOpen: () => void;
  onClose: () => void;
}

/**
 * A 160 px miniature of the join page: the card on the canvas with the mark, the product, the
 * reward, the field and its button, so she sees what "Open your page" puts in front of people.
 */
function Mini({ v }: { v: WaitlistPreviewProps }) {
  return (
    <View style={styles.mini} aria-hidden>
      <View style={styles.page}>
        <View style={styles.head}>
          <Mark name={v.page.business} size={20} />
          <Text variant="caption" weight="semibold" color="text-body" numberOfLines={1}>
            {v.page.business}
          </Text>
        </View>
        <Text variant="label" weight="bold" color="text-strong" numberOfLines={1}>
          {v.page.product}
        </Text>
        <Text variant="caption" color="text-muted" numberOfLines={1}>
          {v.page.reward}
        </Text>
        <View style={styles.field} />
        <View style={styles.button} />
      </View>
    </View>
  );
}

/** The page whole, as it opens for them: nothing can be typed or sent from here. */
function Whole({ v }: { v: WaitlistPreviewProps }) {
  const t = useT();
  const p: WaitlistPageViewProps = {
    ...v.page,
    state: 'open',
    // Their first name beside the email, as the page asks for it (C-136).
    firstName: '',
    onFirstName: () => {},
    email: '',
    onEmail: () => {},
    onJoin: () => {},
  };
  return (
    <Sheet
      open={Boolean(v.open)}
      title={t('app.waitlist.preview.title')}
      onClose={v.onClose}
      closeLabel={t('app.waitlist.close')}
      placement="auto"
      width={560}
    >
      <View style={styles.canvas}>
        <Card>
          <View style={styles.inner}>
            <JoinBody
              p={p}
              preview
              inline={
                <Button size="lg" fullWidth>
                  {t('app.wlpage.join')}
                </Button>
              }
            />
          </View>
        </Card>
      </View>
    </Sheet>
  );
}

/** Before the page is on: the miniature over one line, and "See your page", which opens it whole. */
export function WaitlistPreview({ v, live = false }: { v: WaitlistPreviewProps; live?: boolean }) {
  const t = useT();
  return (
    <>
      {live ? null : (
        <>
          <Mini v={v} />
          <Text variant="body-sm" color="text-muted">
            {t('app.waitlist.preview.before')}
          </Text>
        </>
      )}
      <View style={styles.start}>
        <Button size="sm" variant="secondary" onPress={v.onOpen}>
          {t('app.waitlist.preview.see')}
        </Button>
      </View>
      <Whole v={v} />
    </>
  );
}

/** The miniature's own sizes: the real page at about a third, in a well 160 px tall. */
const MINI = { height: 160, width: 200, bar: 16 } as const;

const styles = StyleSheet.create((theme) => ({
  start: { alignItems: 'flex-start' },
  mini: {
    height: MINI.height,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: theme.radius['radius-control'],
    backgroundColor: theme.color['surface-canvas'],
  },
  page: {
    width: MINI.width,
    gap: theme.space['space-1'],
    padding: theme.space['space-3'],
    borderRadius: theme.radius['radius-control'],
    backgroundColor: theme.color['surface-panel'],
    boxShadow: theme.shadow['shadow-panel'],
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
  field: {
    height: MINI.bar,
    marginTop: theme.space['space-1'],
    borderRadius: theme.radius['radius-sm'],
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-control'],
    backgroundColor: theme.color['surface-sunken'],
  },
  button: {
    height: MINI.bar,
    borderRadius: theme.radius['radius-sm'],
    backgroundColor: theme.color['brand-solid'],
  },
  /** The sheet is the panel: the page's canvas inside it, so its card lifts as it does for them. */
  canvas: {
    padding: theme.space['space-4'],
    borderRadius: theme.radius['radius-control'],
    backgroundColor: theme.color['surface-canvas'],
  },
  inner: { gap: theme.space['space-6'], padding: theme.space['space-1'] },
}));
