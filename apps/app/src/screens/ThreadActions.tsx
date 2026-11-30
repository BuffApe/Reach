import { useT } from '@buffcore/i18n/react';
import { Button, focusRing, Icon, IconButton, Sheet, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Figure } from '../../../../design/components/Figure.tsx';
import { reachRadius } from '../../../../design/reach-tokens.ts';
import type { FileView } from './inbox-types.ts';
import { QuietLine } from './ThreadLines.tsx';

/** Reply all when others were on the newest email, and Forward (C-111). */
export interface MailToolsProps {
  others?: string;
  replyAll?: boolean;
  onReplyAll: () => void;
  onForward: () => void;
}

/**
 * On a computer, at the end of the newest mail block's head (look C's ↶): Reply all, when others
 * were on it, and Forward, as quiet glyphs. A phone has them in its "…" menu.
 */
export function MailTools(p: MailToolsProps) {
  const t = useT();
  return (
    <>
      {p.others ? (
        <IconButton
          icon={p.replyAll ? 'user' : 'users'}
          label={p.replyAll ? t('app.thread.replyOne') : t('app.thread.replyAll')}
          size="sm"
          onPress={p.onReplyAll}
        />
      ) : null}
      <IconButton
        icon="arrow-right"
        label={t('app.thread.forward')}
        size="sm"
        onPress={p.onForward}
      />
    </>
  );
}

/** It is in Spam (C-112): said first, with "Not spam", which moves it back. */
export function SpamLine({ onNotSpam }: { onNotSpam: () => void }) {
  const t = useT();
  return (
    <QuietLine
      icon="circle-alert"
      action={
        <Button size="sm" variant="secondary" onPress={onNotSpam}>
          {t('app.mail.notSpam')}
        </Button>
      }
    >
      <Text variant="label" weight="semibold" color="text-strong">
        {t('app.mail.inSpam')}
      </Text>
      <Text variant="caption" color="text-muted">
        {t('app.mail.inSpam.body')}
      </Text>
    </QuietLine>
  );
}

/** It began as a forward: "Forwarded from: Contractor agreement, final", which opens the first. */
export function ForwardedFrom({ subject, onPress }: { subject: string; onPress: () => void }) {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={(s: { pressed: boolean; focused?: boolean }) => [styles.link, styles.focus(s.focused)]}
    >
      <Icon name="arrow-right" size="sm" color="text-muted" />
      <Text variant="caption" color="text-muted">
        {t('app.thread.forwardedFrom')}
        <Text variant="caption" weight="semibold" color="text-body">{` ${subject}`}</Text>
      </Text>
    </Pressable>
  );
}

/** The app's viewer (C-112): an image or a PDF's first page, its name and size, and Close. */
export function FileViewer(p: { file?: FileView; onClose: () => void }) {
  const t = useT();
  const f = p.file;
  return (
    <Sheet
      open={Boolean(f)}
      title={f?.name}
      onClose={p.onClose}
      closeLabel={t('app.close')}
      // A bottom sheet on a phone: BuffCore's Sheet has no full-screen placement yet.
      placement="auto"
      width={640}
    >
      {f ? (
        <View style={styles.viewer}>
          <View role="img" aria-label={f.name} style={styles.page(f.kind)}>
            <Icon name={f.kind === 'pdf' ? 'file-text' : 'image'} size="lg" color="text-muted" />
            {f.kind === 'pdf' ? (
              <Text variant="caption" color="text-muted">
                {t('app.mail.viewer.page')}
              </Text>
            ) : null}
          </View>
          <Figure tone="muted" size="sm">
            {f.size}
          </Figure>
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create((theme) => ({
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: theme.space['space-2'],
    minHeight: theme.size.target,
    borderRadius: theme.radius['radius-control'],
  },
  viewer: { gap: theme.space['space-2'] },
  /** A PDF's page stands tall like paper; a picture lies wide. */
  page: (kind: 'pdf' | 'image') => ({
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space['space-2'],
    aspectRatio: kind === 'pdf' ? 0.77 : 1.5,
    maxHeight: 420,
    borderRadius: reachRadius(theme, 'radius-card'),
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-hairline'],
    backgroundColor: kind === 'pdf' ? theme.color['surface-panel'] : theme.tokens['face-6'],
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
}));
