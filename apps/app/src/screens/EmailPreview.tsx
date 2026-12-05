import { useT } from '@buffcore/i18n/react';
import { Icon, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { type HeldWord, Words } from '../../../../design/recipe/Words.tsx';

export interface EmailPreviewProps {
  /** The layout's name, shown beside its logo. */
  name: string;
  /** How bold the frame is: a strong bar, a soft one, or a plain line. */
  style: 'bold' | 'soft' | 'plain';
  logo: boolean;
  /** What the logo's place says: the file she picked, or a placeholder named as one. */
  logoLabel?: string;
  /** What the sample email says, and how it signs. A `{value}` is drawn as the comp's chip (SEND-15). */
  body: string;
  signature: string;
  /** The footer: her postal address, or what is missing, the unsubscribe link and the host's line. */
  address: string;
  unsubscribe: string;
  host: string;
  /** Who it is from and its subject, as the inbox shows them (the email as it arrives). */
  from?: string;
  subject?: string;
  /** Variables with no value, by name: their chips carry the glyph, as the Variables card's (C-135). */
  held?: Readonly<Record<string, HeldWord>>;
}

/**
 * A sample email in a layout: the frame (logo and bar), a line of body, the signature, and the
 * footer with the postal address, the unsubscribe link and "Sent with BuffApe Reach".
 */
export function EmailPreview(p: EmailPreviewProps) {
  const t = useT();
  return (
    <View style={styles.box}>
      {p.from || p.subject ? (
        <View style={styles.inbox}>
          {/* A variable with no value keeps its chip, never raw braces (C-135). */}
          {p.subject?.includes('{') ? (
            <Words text={p.subject} variant="body" held={p.held} />
          ) : p.subject ? (
            <Text weight="medium" color="text-strong">
              {p.subject}
            </Text>
          ) : null}
          {p.from ? (
            <Text variant="caption" color="text-muted">
              {p.from}
            </Text>
          ) : null}
        </View>
      ) : null}
      <View style={[styles.bar, styles[p.style]]} />
      <View style={styles.head}>
        {p.logo ? (
          // The logo itself, as it arrives: the sample mark from her site profile, or the file she
          // picked. Where it comes from is said beside the logo switch, not in the email.
          <View
            accessibilityRole="image"
            accessibilityLabel={p.logoLabel ?? t('app.look.logoBox.site')}
            style={[styles.mark, p.logoLabel ? styles.markFile : styles.markSite]}
          >
            {/* Two different sample logos: the site's notes mark, or the round mark in her file. */}
            <Icon
              name={p.logoLabel ? 'sparkles' : 'file-text'}
              size="md"
              color={p.logoLabel ? 'text-body' : 'text-inverse'}
            />
          </View>
        ) : null}
        <Text weight="medium" color="text-strong">
          {p.name}
        </Text>
      </View>
      <View style={styles.copy}>
        <Words text={p.body} variant="body" held={p.held} />
        <Text color="text-muted">{p.signature}</Text>
      </View>
      <View style={styles.foot}>
        <Text variant="caption" color="text-muted">
          {p.address}
        </Text>
        <Text variant="caption" color="text-muted">
          {p.unsubscribe}
        </Text>
        <Text variant="caption" color="text-muted">
          {p.host}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  box: {
    gap: theme.space['space-3'],
    paddingBottom: theme.space['space-3'],
    borderRadius: theme.radius['radius-control'],
    borderWidth: theme.border['border-width-panel'],
    borderColor: theme.color['border-hairline'],
    backgroundColor: theme.color['surface-panel'],
    overflow: 'hidden',
  },
  inbox: {
    gap: theme.space['space-1'],
    padding: theme.space['space-3'],
    borderBottomWidth: theme.border['border-width-hairline'],
    borderBottomColor: theme.color['border-hairline'],
  },
  // Her brand color isn't data yet, so the frame draws in ink, never Reach's accent (SEND-06): a
  // strong bar, a light one, or a thin line.
  bar: { height: theme.space['space-2'] },
  bold: { backgroundColor: theme.color['text-strong'] },
  soft: { backgroundColor: theme.color['surface-selected'] },
  plain: {
    height: theme.border['border-width-panel'],
    backgroundColor: theme.color['border-default'],
  },
  mark: {
    width: theme.size.target,
    height: theme.size.target,
    alignItems: 'center',
    justifyContent: 'center',
  },
  /** The sample logo from her site profile: a notes mark, in ink until her color is data. */
  markSite: {
    borderRadius: theme.radius['radius-control'],
    backgroundColor: theme.color['surface-inverse'],
  },
  /** The sample image in the file she picked: a round mark. */
  markFile: {
    borderRadius: theme.radius['radius-pill'],
    borderWidth: theme.border['border-width-panel'],
    borderColor: theme.color['border-hairline'],
    backgroundColor: theme.color['surface-sunken'],
  },
  copy: { gap: theme.space['space-3'], paddingHorizontal: theme.space['space-3'] },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    paddingHorizontal: theme.space['space-3'],
  },
  foot: {
    gap: theme.space['space-1'],
    marginHorizontal: theme.space['space-3'],
    paddingTop: theme.space['space-3'],
    borderTopWidth: theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  },
}));
