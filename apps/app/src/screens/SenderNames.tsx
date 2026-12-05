import { useT } from '@buffcore/i18n/react';
import { Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face } from '../../../../design/components/Face.tsx';
import { Mark } from '../../../../design/parts/Mark.tsx';
import { reachRadius } from '../../../../design/reach-tokens.ts';
import { ReadyNote } from './DomainRecord.tsx';
import { useSize } from './size.tsx';

/**
 * One address on her domain and the name its mail carries (C-139): a person's address goes with
 * their own name ("Maya Torres"), a shared one with the business's ("Lumen Notes").
 */
export interface SenderRow {
  address: string;
  name: string;
  /** A person's address wears their solid face; a shared one, with none, the workspace's mark. */
  hue?: number;
  shared?: boolean;
}

/**
 * Each address as an inbox shows it: the face or the workspace's mark, then the name semibold over
 * the address (SEND-19, never "Name <address>"), in a sunken well like the routes under it. A list
 * of people: 40 px faces and body words on a phone, 32 px on a wider screen (DESIGN, the Mark).
 */
export function SenderNames(p: { rows: readonly SenderRow[] }) {
  const phone = useSize() === 'phone';
  const size = phone ? 40 : 32;
  return (
    <View style={styles.well}>
      {p.rows.map((r, i) => (
        <View key={`${r.name} ${r.address}`} style={styles.row(i === 0)}>
          {r.shared ? (
            <Mark name={r.name} size={size} />
          ) : (
            <Face size={size} team name={r.name} {...(r.hue === undefined ? {} : { hue: r.hue })} />
          )}
          <View style={styles.grow}>
            <Text variant={phone ? 'body' : 'body-sm'} weight="semibold" color="text-strong">
              {r.name}
            </Text>
            <Text variant={phone ? 'body-sm' : 'caption'} color="text-muted">
              {r.address}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * Ready, with nothing else out there: "Mail now goes from hello@…", and, once the route gives
 * them, the name each address carries.
 */
export function ReadyFrom(p: { sender: string; from?: readonly SenderRow[] }) {
  const t = useT();
  const named = p.from && p.from.length > 0;
  return (
    <>
      <ReadyNote
        title={t('app.domain.ready.from', { sender: p.sender })}
        body={named ? t('app.domain.ready.names') : undefined}
      />
      {named ? <SenderNames rows={p.from ?? []} /> : null}
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** As the receiving routes' well: sunken, a hairline ring, radius 10, rows edge to edge. */
  well: {
    paddingHorizontal: theme.space['space-3'],
    borderRadius: reachRadius(theme, 'radius-card'),
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-hairline'],
    backgroundColor: theme.color['surface-sunken'],
  },
  row: (first: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: theme.size.target + theme.space['space-3'],
    paddingVertical: theme.space['space-2'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  grow: { flex: 1, minWidth: 0 },
}));
