import { useT } from '@buffcore/i18n/react';
import { Icon, SettingRow, Switch, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face } from '../../../../design/components/Face.tsx';
import { Mark } from '../../../../design/parts/Mark.tsx';
import { reachRadius } from '../../../../design/reach-tokens.ts';

/**
 * Where mail to some addresses lands: `maya@` to Maya with her face, `hello@, support@` to Shared
 * with the workspace's mark, as the sender list above draws those addresses (C-144).
 */
export interface ReceiveRoute {
  addresses: string;
  to: string;
  /** A member's face, before their name. */
  face?: { name: string; hue: number };
  /** The team's: the workspace's name, drawn as its 20 px mark before Shared. */
  mark?: string;
}

/** The destination column, arrow included: one width on every row, so the arrows line up. */
const TO = '46%';

/**
 * Each address and where it lands, as look C's routes are (body words, a quiet arrow, the
 * destination at the end, a hairline between rows), in a sunken well: the map C-117 draws too.
 * The arrow starts the destination's column, so every row's arrow sits at one place.
 */
export function RouteRows(p: { routes: readonly ReceiveRoute[] }) {
  return (
    <View style={styles.well}>
      {p.routes.map((r, i) => (
        <View key={r.addresses} style={styles.row(i === 0)}>
          <View style={styles.grow}>
            <Text variant="body-sm" color="text-body">
              {r.addresses}
            </Text>
          </View>
          <View style={styles.to}>
            <Icon name="arrow-right" size="sm" color="text-subtle" />
            <View style={styles.dest}>
              {r.mark ? (
                <Mark name={r.mark} size={20} />
              ) : r.face ? (
                <Face size={20} team name={r.face.name} hue={r.face.hue} />
              ) : null}
              <View style={styles.name}>
                <Text variant="body-sm" weight="semibold" color="text-strong">
                  {r.to}
                </Text>
              </View>
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * Once her domain receives (C-101): each address and where it lands, with the last row for an
 * address nobody made; under it, "Catch everything else".
 */
export function ReceiveRoutes(p: {
  routes: readonly ReceiveRoute[];
  catchAll: boolean;
  /** An address nobody made, on her domain (`jobs@lumennotes.example`). */
  unknown: string;
  offline?: boolean;
  onCatchAll: (on: boolean) => void;
}) {
  const t = useT();
  // Caught, an address nobody made lands in Shared too, with the same mark.
  const mark = p.catchAll ? p.routes.find((r) => r.mark)?.mark : undefined;
  const rows: ReceiveRoute[] = [
    ...p.routes,
    {
      addresses: t('app.domain.receive.anyOther'),
      to: t(p.catchAll ? 'app.domain.receive.to.shared' : 'app.domain.receive.to.back'),
      ...(mark ? { mark } : {}),
    },
  ];
  return (
    <View style={styles.all}>
      <RouteRows routes={rows} />
      <SettingRow
        first
        label={t('app.domain.receive.catchAll')}
        help={t(p.catchAll ? 'app.domain.receive.catchAll.on' : 'app.domain.receive.catchAll.off', {
          example: p.unknown,
        })}
      >
        <Switch
          on={p.catchAll}
          label={t('app.domain.receive.catchAll')}
          disabled={p.offline}
          onChange={p.onCatchAll}
        />
      </SettingRow>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  all: { gap: theme.space['space-3'] },
  /** The comp's `.routes`: a sunken well with a hairline ring, its rows edge to edge inside it. */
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
    gap: theme.space['space-2'],
    minHeight: theme.size['control-sm'],
    paddingVertical: theme.space['space-1'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  grow: { flex: 1, minWidth: 0 },
  /** The arrow at the column's start, the destination at its end, as the comp's `b`. */
  to: {
    width: TO,
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space['space-2'],
  },
  dest: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: theme.space['space-1'],
    flexShrink: 1,
    minWidth: 0,
  },
  /** A long destination ("Back to the sender") wraps inside the column, its lines kept to the end. */
  name: { flexShrink: 1, minWidth: 0, alignItems: 'flex-end' },
}));
