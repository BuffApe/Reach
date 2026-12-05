import { useT } from '@buffcore/i18n/react';
import { AppFrame, IconButton, Text, TopBar } from '@buffcore/ui';
import { ScrollView, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { KeyboardSafe } from '../../../../design/components/KeyboardSafe.tsx';
import { PaneHead, READING } from '../../../../design/components/ListDetail.tsx';
import { NetBanner } from './NetBanner.tsx';
import { useSize } from './size.tsx';
import { QuietLine } from './ThreadLines.tsx';
import { WriteDock } from './WriteDock.tsx';
import { WriteFields } from './WriteFields.tsx';
import { WriteSheets } from './WriteSheets.tsx';
import type { WriteViewProps } from './write-types.ts';

export type { WriteViewProps } from './write-types.ts';

/** What she should know before it goes: what it forwards, who asked us to stop. */
function Notes(p: WriteViewProps) {
  const t = useT();
  const stop = p.stopped[0];
  const stopNote = stop && !p.asking;
  if (!p.forwarding && !stopNote) return null;
  return (
    <View style={styles.notes}>
      {p.forwarding ? (
        <QuietLine icon="arrow-right">
          <Text variant="label" color="text-body">
            {t('app.write.forwarding', {
              name: p.forwarding.name,
              day: p.forwarding.day,
              count: p.forwarding.files,
            })}
          </Text>
        </QuietLine>
      ) : null}
      {stopNote ? (
        <QuietLine icon="hand">
          <Text variant="label" weight="semibold" color="text-strong">
            {t('app.write.stopped', { name: stop.name, on: stop.on ?? '' })}
          </Text>
          <Text variant="caption" color="text-muted">
            {t('app.write.stopped.yours')}
          </Text>
        </QuietLine>
      ) : null}
    </View>
  );
}

/** The one sheet: From, To, Cc and Bcc as lines, what she should know, then the subject and body. */
function SheetBody(p: WriteViewProps) {
  return (
    <>
      <WriteFields {...p} />
      <Notes {...p} />
      <WriteDock {...p} />
    </>
  );
}

/**
 * A new email or a forward (C-111), `/inbox/new`. On a phone it opens over the section, full screen
 * with no tab bar: "× New email" in its bar, then one sheet on the bottom edge. From, To (with Cc
 * and Bcc) and the subject are lines split by hairlines, the body fills the rest, and the checks
 * and Send sit at its foot. On a tablet or computer the same sheet is the pane beside the list, as
 * a thread is. Closing keeps the draft.
 */
export function WriteView(p: WriteViewProps) {
  const t = useT();
  const phone = useSize() === 'phone';
  const title = t(p.forwarding ? 'app.write.forwardTitle' : 'app.write.title');
  const close = <IconButton icon="x" label={t('app.write.close')} onPress={p.onClose} />;
  if (phone) {
    return (
      <>
        {/* The body's room ends at the keyboard, so what she types stays above it. */}
        <KeyboardSafe>
          <AppFrame
            topBar={<TopBar width="narrow" leading={close} title={title} />}
            banner={<NetBanner offline={p.offline} />}
          >
            <View style={styles.page}>
              <View style={styles.sheet}>
                <SheetBody {...p} />
              </View>
            </View>
          </AppFrame>
        </KeyboardSafe>
        <WriteSheets {...p} />
      </>
    );
  }
  return (
    <View style={styles.pane}>
      <View style={styles.reading}>
        <PaneHead title={title} tools={close} detail />
      </View>
      <NetBanner offline={p.offline} />
      <ScrollView style={styles.fill} contentContainerStyle={[styles.body, styles.reading]}>
        <SheetBody {...p} />
      </ScrollView>
      <WriteSheets {...p} />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  pane: { flex: 1, minWidth: 0 },
  fill: { flex: 1 },
  /** Its head and fields keep the reading width from the start edge, as every detail does (C-145). */
  reading: { width: '100%', maxWidth: READING + 2 * theme.space['space-6'] },
  /** Beside the list, the pane is the sheet: its lines, then the body down to the foot. */
  body: {
    flexGrow: 1,
    paddingHorizontal: theme.space['space-6'],
    paddingBottom: theme.space['space-4'],
  },
  /** On a phone the sheet takes the whole screen under the bar, a little below it. */
  page: { flex: 1, paddingTop: theme.space['space-2'] },
  sheet: {
    flex: 1,
    paddingTop: theme.space['space-1'],
    paddingBottom: theme.space['space-3'],
    paddingHorizontal: theme.space['space-4'],
    borderTopStartRadius: theme.radius['radius-overlay'],
    borderTopEndRadius: theme.radius['radius-overlay'],
    backgroundColor: theme.color['surface-panel'],
    boxShadow: theme.shadow['shadow-panel'],
  },
  notes: {
    gap: theme.space['space-2'],
    paddingVertical: theme.space['space-2'],
    borderTopWidth: theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  },
}));
