import { useT } from '@buffcore/i18n/react';
import { Button, Icon, Sheet, Text, TextField } from '@buffcore/ui';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face } from '../../../../design/components/Face.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import { nameOfEmail } from './WaitlistLine.tsx';

/**
 * "Let the first 50 in" (C-035, J4 step 7): how many, who they are by place, the invite they get,
 * read whole, and one line of who, until when, the cost and the checks, all before anything goes.
 * When the balance can't cover it, adding money takes the button's place.
 */
export interface WaitlistLetSheet {
  value: string;
  onChange: (value: string) => void;
  /** The number she typed isn't one she can let in: how many she can. */
  error?: string;
  /** Who they are: the first few by email, then how many more. */
  who: readonly string[];
  more?: string;
  /** "50 people · invites work until Dec 2 · $0.01 · each checked", once the number is one she can use. */
  summary?: string;
  /** The invite each one gets: its subject, where it goes from, and its words, read whole. */
  invite: { subject: string; from: string; body: string };
  /** "Send 50 invites", or "Add money" when the balance can't cover it. */
  button: string;
  disabled?: boolean;
  onSend: () => void;
  /** The balance can't cover it, or sending is paused: what holds it. */
  short?: string;
  onClose: () => void;
}

/** The invite as a row: its subject and where it goes from, opening to its words whole. */
function Invite({ invite }: { invite: WaitlistLetSheet['invite'] }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.invite}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${t('app.waitlist.let.invite')}: ${invite.subject}`}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => styles.head(pressed)}
      >
        <Icon name="mail" size="md" color="text-muted" />
        <View style={styles.grow}>
          <Text variant="caption" color="text-muted">
            {t('app.waitlist.let.invite')}
          </Text>
          <Text weight="semibold" color="text-strong">
            {invite.subject}
          </Text>
          <Text variant="caption" color="text-muted" numberOfLines={1}>
            {invite.from}
          </Text>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="sm" color="text-muted" />
      </Pressable>
      {open ? (
        <View style={styles.body}>
          <Text variant="body-sm" color="text-body">
            {invite.body}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export function WaitlistLetIn({ s }: { s: WaitlistLetSheet }) {
  const t = useT();
  return (
    <Sheet
      open
      title={t('app.waitlist.let.title')}
      onClose={s.onClose}
      closeLabel={t('app.waitlist.close')}
      footer={
        <Button size="lg" disabled={s.disabled} onPress={s.onSend}>
          {s.button}
        </Button>
      }
    >
      <View style={styles.box}>
        <TextField
          label={t('app.waitlist.let.label')}
          value={s.value}
          onChange={s.onChange}
          error={s.error}
          help={s.error ? undefined : t('app.waitlist.let.help')}
        />
        {s.who.length > 0 ? (
          <View style={styles.text}>
            {s.who.map((email) => (
              <View key={email} style={styles.row}>
                <Face name={nameOfEmail(email)} size={24} />
                <View style={styles.grow}>
                  <Text variant="body-sm" color="text-body" numberOfLines={1}>
                    {email}
                  </Text>
                </View>
              </View>
            ))}
            {s.more ? (
              <Text variant="body-sm" color="text-muted" tabular>
                {s.more}
              </Text>
            ) : null}
          </View>
        ) : null}
        <Invite invite={s.invite} />
        {s.summary ? <Figure tone="strong">{s.summary}</Figure> : null}
        {s.short ? (
          <View style={styles.row}>
            <Icon name="pause" size="md" color="attention-ink" />
            <View style={styles.grow}>
              <Text variant="body-sm" weight="semibold" color="text-strong">
                {s.short}
              </Text>
            </View>
          </View>
        ) : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create((theme) => ({
  box: { gap: theme.space['space-3'] },
  text: { gap: theme.space['space-2'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  grow: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  /** The invite sits in a well: a row that opens to the email, never a box of words. */
  invite: {
    overflow: 'hidden',
    borderRadius: theme.radius['radius-control'],
    backgroundColor: theme.color['surface-sunken'],
  },
  head: (pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: theme.size.target,
    padding: theme.space['space-3'],
    backgroundColor: pressed ? theme.color['surface-pressed'] : 'transparent',
  }),
  body: {
    paddingHorizontal: theme.space['space-3'],
    paddingBottom: theme.space['space-3'],
    paddingStart: theme.space['space-3'] + theme.size['icon-md'] + theme.space['space-3'],
  },
}));
