import { useT } from '@buffcore/i18n/react';
import { Button, focusRing, Icon, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face, type FacePerson } from '../../../../design/components/Face.tsx';
import { Section, useDesk } from './PeopleSection.tsx';

/** One of their conversations, or an email her product sent them, as the person's page lists it. */
export interface RecentRow {
  id: string;
  /** Its newest words, as the inbox's row shows them. */
  words: string;
  /** When, formatted by the route on the inbox's rule: today's is the hour ("4:19 AM"). */
  when: string;
  /** Who on the team holds it; nobody, no face. */
  holder?: FacePerson;
  /**
   * An email her product sent with one call (C-137): the template's name, said beside "From your
   * product", and, while it waits, why ("Held until you add money"), with the way to Balance when
   * money is what it waits for. It opens where sent mail is read, and is not a conversation.
   */
  product?: { template: string; held?: string; addMoney?: boolean };
  /** Beside a thread (C-145): the conversation open now, which the person panel marks, not a button. */
  open?: boolean;
}

export interface PersonRecentProps {
  rows: readonly RecentRow[];
  /** How many conversations they have in all ("1 conversation"), quiet at the card's end. */
  count?: string;
  /** Opens one: a conversation in the inbox, an email from her product in Sent. */
  onOpen?: (id: string) => void;
  /** To Balance, where she adds money, from a send held for it (C-137). */
  onAddMoney?: () => void;
}

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/**
 * What happened with them lately (PEOPLE-06, J10): their newest conversations, up to three, each its
 * newest words, when, and the face of who on the team holds it, as the inbox's row ends. An email
 * her product sent says so under its words, with the template's name and, while it waits, why
 * (C-137). A card on a phone, plain in the desk's pane; nothing at all before they have written.
 */
export function PersonRecent(p: PersonRecentProps) {
  const t = useT();
  const desk = useDesk();
  if (p.rows.length === 0) return null;
  return (
    <Section title={t('app.person.recent')} meta={p.count}>
      <View>
        {p.rows.map((r, i) => (
          <View key={r.id} style={styles.rule(i > 0)}>
            <Pressable
              accessibilityRole="button"
              disabled={!p.onOpen}
              onPress={() => p.onOpen?.(r.id)}
              style={(s: PressState) => [
                styles.row(s.pressed, Boolean(s.hovered)),
                r.product ? styles.top : undefined,
                styles.focus(s.focused),
              ]}
            >
              <View style={styles.words}>
                <Text variant={desk ? 'label' : 'body-sm'} color="text-body" numberOfLines={1}>
                  {r.words}
                </Text>
                {r.product ? <FromProduct template={r.product.template} /> : null}
              </View>
              <Text variant="caption" color="text-muted" tabular>
                {r.when}
              </Text>
              {r.holder ? <Face {...r.holder} size={20} /> : null}
            </Pressable>
            {r.product?.held ? (
              <Held
                words={r.product.held}
                onAddMoney={r.product.addMoney ? p.onAddMoney : undefined}
              />
            ) : null}
          </View>
        ))}
      </View>
    </Section>
  );
}

/** What her product sent (C-137), under its words as a lead: Sources' `sprout` glyph and words. */
function FromProduct(p: { template: string }) {
  const t = useT();
  return (
    <View style={styles.lead}>
      <Icon name="sprout" size="sm" color="text-muted" />
      <View style={styles.words}>
        <Text variant="caption" color="text-muted">
          {t('app.person.recent.product', { template: p.template })}
        </Text>
      </View>
    </View>
  );
}

/**
 * A send that waits, under its row: the pause glyph in the held ink beside why, never a tinted box,
 * and, when money is what it waits for, "Add money" under the words on their start edge.
 */
function Held(p: { words: string; onAddMoney?: () => void }) {
  const t = useT();
  return (
    <View style={styles.held}>
      <View style={styles.lead}>
        <Icon name="pause" size="sm" color="attention-ink" />
        <View style={styles.words}>
          <Text variant="caption" color="text-body">
            {p.words}
          </Text>
        </View>
      </View>
      {p.onAddMoney ? (
        <View style={styles.action}>
          <Button variant="ghost" size="sm" onPress={p.onAddMoney}>
            {t('app.balance.add')}
          </Button>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** A glyph and its words on one line, the words wrapping beside it rather than under it. */
  lead: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
  /** A row of more than one line keeps its time and face on its first line, as the inbox's rows. */
  top: { alignItems: 'flex-start' },
  /** Hairlines between the rows, as a card's list. */
  rule: (rule: boolean) => ({
    borderTopWidth: rule ? theme.border['border-width-hairline'] : 0,
    borderTopColor: theme.color['border-hairline'],
  }),
  /** 44 px rows. */
  row: (pressed: boolean, hovered: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: theme.size.target,
    // A row with a line under its words (from her product, C-137) keeps air at its hairlines.
    paddingVertical: theme.space['space-2'],
    backgroundColor: pressed
      ? theme.color['surface-pressed']
      : hovered
        ? theme.color['surface-hover']
        : 'transparent',
  }),
  /** Why it waits, under the row's words, and its next step. */
  held: { gap: theme.space['space-1'], paddingBottom: theme.space['space-2'] },
  /** A ghost button's word keeps the text's start edge; its 44 px tap reaches past it. */
  action: { alignItems: 'flex-start', marginStart: -theme.space['space-3'] },
  focus: (focused?: boolean) => focusRing(theme, focused),
  words: { flex: 1, minWidth: 0 },
}));
