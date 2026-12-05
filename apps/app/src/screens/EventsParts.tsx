import { useT } from '@buffcore/i18n/react';
import { focusRing, Icon, Text } from '@buffcore/ui';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Face } from '../../../../design/components/Face.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import { Properties } from './EventsData.tsx';
import type { EventRow, EventsViewProps } from './EventsView.tsx';
import { CopyWell } from './ForwardStep.tsx';
import { NewKeySheet } from './NewKeySheet.tsx';

/**
 * Her product's key (START-18): its end and the day it was made, or, right after it is made, the
 * whole key once in a well to copy. "Make a new key" asks first, since the old one stops at once.
 */
export function KeyCard(p: EventsViewProps) {
  const t = useT();
  const [asking, setAsking] = useState(false);
  return (
    <Card
      title={t('app.events.key')}
      meta={p.newKey ? undefined : t('app.events.newKey')}
      onMeta={p.offline ? undefined : () => setAsking(true)}
    >
      {p.newKey ? (
        <>
          <CopyWell text={p.newKey} label={t('app.events.copyKey')} small onCopy={p.onCopy} />
          <Text variant="body-sm" color="text-muted">
            {t('app.events.made.body')}
          </Text>
        </>
      ) : (
        <Text color="text-body">{p.keyText}</Text>
      )}
      <NewKeySheet open={asking} onClose={() => setAsking(false)} onNewKey={p.onNewKey} />
    </Card>
  );
}

/** Where her product sends its events, to hand to whoever builds it, and what a sign-up must say. */
export function WhereCard(p: EventsViewProps) {
  const t = useT();
  return (
    <Card title={t('app.events.where')}>
      <Text variant="body-sm" color="text-muted">
        {t('app.events.whereBody')}
      </Text>
      <CopyWell text={p.ingest} label={t('app.events.copyWhere')} small onCopy={p.onCopy} />
      <Text variant="body-sm" color="text-muted">
        {t('app.events.consent')}
      </Text>
    </Card>
  );
}

interface Press {
  pressed: boolean;
  focused?: boolean;
}

/**
 * An email the event started that waits (C-135), in the held ink: "Thanks for upgrading waits: no
 * plan". It opens the template, where a fallback lets it go.
 */
function Waits({ text, onPress }: { text: string; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={text}
      disabled={!onPress}
      onPress={onPress}
      style={(s: Press) => [styles.waits(s.pressed), styles.focus(s.focused)]}
    >
      <Icon name="clock" size="sm" color="attention-ink" />
      <View style={styles.grow}>
        <Text variant="body-sm" weight="medium" color="attention-ink">
          {text}
        </Text>
      </View>
      {onPress ? <Icon name="chevron-right" size="sm" color="text-subtle" /> : null}
    </Pressable>
  );
}

/** One event: what happened, whom it was about (a face, as every list of people), what it carried. */
function Row({
  e,
  first,
  onTemplate,
}: {
  e: EventRow;
  first: boolean;
  onTemplate?: (id: string) => void;
}) {
  const waits = e.waits;
  return (
    <View style={styles.row(first)}>
      <View style={styles.grow}>
        <Text weight="semibold" color="text-strong">
          {e.name}
        </Text>
        <View style={styles.who}>
          {e.face ? <Face {...e.face} size={20} /> : null}
          <View style={styles.grow}>
            <Text variant="body-sm" color="text-muted">
              {e.detail}
            </Text>
          </View>
        </View>
        {e.properties && e.properties.length > 0 ? <Properties properties={e.properties} /> : null}
        {waits ? (
          <Waits
            text={waits.text}
            onPress={onTemplate ? () => onTemplate(waits.template) : undefined}
          />
        ) : null}
      </View>
      <Figure tone="muted" size="sm">
        {e.time}
      </Figure>
    </View>
  );
}

/**
 * The last events, as rows in one card: what happened in words, whom it was about with their face,
 * what they said, when, what each carried (C-135), and an email it started that waits.
 */
export function EventRows(p: { events: readonly EventRow[]; onTemplate?: (id: string) => void }) {
  const t = useT();
  return (
    <Card title={t('app.events.last')}>
      {p.events.length === 0 ? (
        <Text color="text-muted">{t('app.events.waiting')}</Text>
      ) : (
        p.events.map((e, i) => <Row key={e.id} e={e} first={i === 0} onTemplate={p.onTemplate} />)
      )}
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** Hairlines between the rows, as the comp's lists have. */
  row: (first: boolean) => ({
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.space['space-3'],
    paddingTop: first ? 0 : theme.space['space-3'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  grow: { flex: 1, minWidth: 0 },
  /** The face before whom it was about, on the line's first row when the words wrap. */
  who: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-2'] },
  waits: (pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    minHeight: theme.size.target,
    borderRadius: theme.radius['radius-control'],
    backgroundColor: pressed ? theme.color['surface-pressed'] : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
}));
