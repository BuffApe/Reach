import { useT } from '@buffcore/i18n/react';
import { Text } from '@buffcore/ui';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Words } from '../../../../design/recipe/Words.tsx';
import type { CardEmail } from './UpdateCardView.tsx';

export interface CardMailProps {
  subject: string;
  draft: string;
  /** Who it is from, the signature and the footer; without it, the subject and the words. */
  email?: CardEmail;
  /** Every line at first (a tablet or computer); a phone shows the first few, the rest a tap away. */
  open: boolean;
}

/** The lines of the words a phone shows before "Read the whole email". */
const LINES = 4;

/**
 * Who it is from, as the comp splits it (SEND-19): the name ("Maya · Lumen Notes") and the address
 * from its header form ("… <hello@lumennotes.example>"); a bare line is the name alone.
 */
export const sender = (from: string): { name: string; address?: string } => {
  const m = /^(.*?)\s*<([^>]+)>\s*$/.exec(from);
  return m?.[1] && m[2] ? { name: m[1], address: m[2] } : { name: from };
};

/** The words in paragraphs, with no empty ones. */
const paragraphs = (text: string): string[] =>
  text
    .split(/\n/)
    .map((para) => para.trim())
    .filter((para) => para !== '');

/**
 * The email as it will arrive, first on the update's card (look C, as ApprovalCard's preview): the
 * business's mark, the sender's name semibold over the address, the subject, the words (each
 * paragraph its own, each `{variable}` the comp's chip; SEND-19), then the footer with the postal
 * address, the unsubscribe link and "Sent with BuffApe Reach". The layout's band and logo tile stay
 * on the layout's own screens.
 */
export function CardMail(p: CardMailProps) {
  const t = useT();
  const [open, setOpen] = useState(p.open);
  const e = p.email;
  return (
    <Card>
      {e ? (
        <View style={styles.from}>
          {e.logo ? (
            <View style={styles.mark}>
              <Text variant="caption" weight="bold" color="text-inverse">
                {Array.from(e.layout)[0] ?? ''}
              </Text>
            </View>
          ) : null}
          <View style={styles.grow}>
            <Text variant="label" weight="semibold" color="text-strong" numberOfLines={1}>
              {sender(e.from).name}
            </Text>
            {sender(e.from).address ? (
              <Text variant="caption" color="text-muted" numberOfLines={1}>
                {sender(e.from).address}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}
      <Text variant="title">{p.subject}</Text>
      {open ? (
        // Each paragraph its own, 8 px apart: a blank line never spends one of the preview's lines.
        <View style={styles.paras}>
          {paragraphs(p.draft).map((para, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the paragraphs never move.
            <Words key={i} text={para} variant="body" />
          ))}
        </View>
      ) : (
        <Words text={paragraphs(p.draft).join(' ')} variant="body" numberOfLines={LINES} />
      )}
      {open && e ? <Text color="text-muted">{e.signature}</Text> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={styles.more}
      >
        <Text variant="body-sm" weight="medium" color="text-muted">
          {t(open ? 'app.card.hideEmail' : 'app.card.seeEmail')}
        </Text>
      </Pressable>
      {e ? (
        <View style={styles.fine}>
          <Text variant="caption" color="text-muted" align="center">
            {e.address || t('app.look.addressMissing')}
          </Text>
          <Text variant="caption" color="text-muted" align="center">
            {t('app.look.unsubscribe')}
          </Text>
          <Text variant="caption" color="text-muted" align="center">
            {t('app.look.host')}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  from: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  mark: {
    width: theme.size['icon-md'],
    height: theme.size['icon-md'],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius['radius-sm'],
    backgroundColor: theme.color['surface-inverse'],
  },
  grow: { flex: 1, minWidth: 0 },
  paras: { gap: theme.space['space-2'] },
  /** A quiet link: 44 px to tap, drawn at its words' height. */
  more: {
    alignSelf: 'flex-start',
    paddingVertical: theme.space['space-3'],
    marginVertical: -theme.space['space-3'],
  },
  fine: {
    gap: theme.space['space-1'],
    paddingTop: theme.space['space-3'],
    borderTopWidth: theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  },
}));
