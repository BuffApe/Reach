import { useT } from '@buffcore/i18n/react';
import { focusRing, Icon, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Face } from '../../../../design/components/Face.tsx';
import { SearchField } from '../../../../design/components/SearchField.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { useSize } from './size.tsx';

/** Someone in her list, as the search finds them. */
export interface FoundPerson {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  hue?: number;
}

export interface PrivacyFindViewProps {
  query: string;
  /** Who matches, by name or address; nothing until she types. */
  people: readonly FoundPerson[];
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onQuery: (query: string) => void;
  onPick: (id: string) => void;
}

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/** One person found: their face, their name and the address that matched. */
function Row(p: FoundPerson & { first: boolean; onPick: (id: string) => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={p.name}
      onPress={() => p.onPick(p.id)}
      style={(s: PressState) => [
        styles.row(s.pressed, Boolean(s.hovered)),
        styles.focus(s.focused),
      ]}
    >
      <View style={styles.face}>
        <Face size={40} name={p.name} hue={p.hue} />
      </View>
      <View style={styles.words(p.first)}>
        <View style={styles.grow}>
          <Text weight="semibold" color="text-strong">
            {p.name}
          </Text>
          <Text variant="body-sm" color="text-muted" numberOfLines={1}>
            {p.email ?? p.phone ?? ''}
          </Text>
        </View>
        <Icon name="chevron-right" size="sm" color="text-muted" />
      </View>
    </Pressable>
  );
}

/**
 * Who asked (C-042): she finds the person by name or address, and opens them to give them their
 * copy or forget them. Nobody shows until she types; someone already forgotten is never found.
 */
export function PrivacyFindView(p: PrivacyFindViewProps) {
  const t = useT();
  const size = useSize();
  const typed = p.query.trim() !== '';
  return (
    <PageFrame
      title={t('app.privacy.find.title')}
      intro={t('app.privacy.find.body')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
    >
      <SearchField
        label={t('app.privacy.find.search')}
        value={p.query}
        onChange={p.onQuery}
        shape={size === 'phone' ? 'pill' : 'box'}
        autoFocus
      />
      {typed && p.people.length > 0 ? (
        <Card>
          <View style={styles.rows}>
            {p.people.map((x, i) => (
              <Row key={x.id} {...x} first={i === 0} onPick={p.onPick} />
            ))}
          </View>
        </Card>
      ) : null}
      {typed && p.people.length === 0 ? (
        <Text color="text-muted">{t('app.privacy.find.none')}</Text>
      ) : null}
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  rows: { marginVertical: -theme.space['space-2'] },
  row: (pressed: boolean, hovered: boolean) => ({
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: theme.space['space-3'],
    minHeight: theme.size.target,
    borderRadius: theme.radius['radius-control'],
    backgroundColor: pressed
      ? theme.color['surface-pressed']
      : hovered
        ? theme.color['surface-hover']
        : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
  face: { justifyContent: 'center' },
  words: (first: boolean) => ({
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    paddingVertical: theme.space['space-3'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  grow: { flex: 1, minWidth: 0 },
}));
