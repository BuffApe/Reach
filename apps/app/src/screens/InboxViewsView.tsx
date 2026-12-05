import { useT } from '@buffcore/i18n/react';
import { Button, focusRing, Icon, IconButton, Text } from '@buffcore/ui';
import { Fragment } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Face } from '../../../../design/components/Face.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import { PaneHead } from '../../../../design/components/ListDetail.tsx';
import { SearchField } from '../../../../design/components/SearchField.tsx';
import { usePlaceItem } from './inbox-rail.ts';
import type { InboxLoad, InboxPlace } from './inbox-types.ts';
import { PageFrame } from './PageFrame.tsx';
import { PaneBody, useDesk } from './PeopleSection.tsx';

export interface InboxViewsViewProps extends InboxLoad {
  places: readonly InboxPlace[];
  /** Nothing has come in yet: a calm line says what will be here. */
  empty?: boolean;
  onPlace: (key: string) => void;
  onSearch: () => void;
  onNew: () => void;
}

/**
 * The Inbox's top screen on a phone, like a mail app's mailboxes (Q18): search, then For me, Shared
 * and Everything; one per address with its owner's face; then the folders; each with its count.
 * "New email" is the one primary action. On a tablet the same list fills the list pane, with
 * search and the pen in its head.
 */
export function InboxViewsView(p: InboxViewsViewProps) {
  const t = useT();
  if (useDesk()) {
    const tools = (
      <>
        <IconButton icon="search" label={t('app.inbox.search')} size="sm" onPress={p.onSearch} />
        <IconButton icon="pencil" label={t('app.inbox.new')} size="sm" onPress={p.onNew} />
      </>
    );
    return (
      <PaneBody
        head={<PaneHead title={t('design.nav.inbox')} tools={tools} />}
        load={p.load}
        offline={p.offline}
        onRetry={p.onRetry}
      >
        <Places {...p} />
      </PaneBody>
    );
  }
  return (
    <PageFrame
      top
      title={t('design.nav.inbox')}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        <Button size="lg" disabled={p.offline} onPress={p.onNew}>
          {t('app.inbox.new')}
        </Button>
      }
    >
      {/* The way into search, drawn as search is everywhere: a pill (SYS-16). */}
      <SearchField
        label={t('app.inbox.search')}
        hint={t('app.inbox.searchHint')}
        onPress={p.onSearch}
      />
      <Places {...p} cards />
    </PageFrame>
  );
}

/** Nothing yet, then the three groups: in white cards on a phone, plain in the tablet's pane. */
function Places(p: InboxViewsViewProps & { cards?: boolean }) {
  const t = useT();
  // The same order as the computer's views column: the folders before the addresses (C-145).
  const groups = (['views', 'folders', 'addresses'] as const).map((group) => ({
    group,
    places: p.places.filter((x) => x.group === group),
  }));
  return (
    <>
      {p.empty ? (
        <View style={styles.empty(Boolean(p.cards))}>
          <Text variant="body-lg" weight="semibold" color="text-strong">
            {t('app.inbox.title')}
          </Text>
          <Text color="text-muted">{t('app.inbox.body')}</Text>
        </View>
      ) : null}
      {groups.map(({ group, places }) => {
        const rows = places.map((place, i) => (
          <Place
            key={place.key}
            place={place}
            first={i === 0}
            onPress={() => p.onPlace(place.key)}
          />
        ));
        const title = group === 'addresses' ? t('app.inbox.addresses') : undefined;
        if (p.cards) {
          return (
            <Card key={group} title={title} flush>
              {rows}
            </Card>
          );
        }
        return (
          <Fragment key={group}>
            {title ? (
              <View style={styles.head}>
                <Text variant="caption" weight="semibold" color="text-muted">
                  {title}
                </Text>
              </View>
            ) : null}
            <View style={styles.group}>{rows}</View>
          </Fragment>
        );
      })}
    </>
  );
}

/** One place: its glyph or its owner's face, its word, and how many it holds. */
function Place({
  place,
  first,
  onPress,
}: {
  place: InboxPlace;
  first: boolean;
  onPress: () => void;
}) {
  const item = usePlaceItem()(place);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.count ? `${item.label}, ${item.count}` : item.label}
      onPress={onPress}
      style={(s: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [
        styles.place(first, s.pressed || Boolean(s.hovered)),
        styles.focus(s.focused),
      ]}
    >
      {item.face ? (
        <Face {...item.face} size={24} />
      ) : (
        <View style={styles.glyph}>
          <Icon name={item.icon ?? 'mail'} size="md" color="text-body" />
        </View>
      )}
      <View style={styles.fill}>
        <Text color="text-strong" numberOfLines={1}>
          {item.label}
        </Text>
      </View>
      {item.count ? <Figure tone="muted">{item.count}</Figure> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  focus: (focused?: boolean) => focusRing(theme, focused),
  empty: (padded: boolean) => ({
    gap: theme.space['space-1'],
    paddingHorizontal: padded ? 0 : theme.space['space-5'],
    paddingVertical: theme.space['space-2'],
  }),
  head: {
    paddingTop: theme.space['space-3'],
    paddingHorizontal: theme.space['space-5'],
  },
  group: { paddingHorizontal: theme.space['space-1'] },
  place: (first: boolean, pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: theme.size.target + theme.space['space-2'],
    paddingHorizontal: theme.space['space-4'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
    backgroundColor: pressed ? theme.color['surface-hover'] : 'transparent',
  }),
  /** A glyph takes the room a face does, so the words line up. */
  glyph: { width: 24, alignItems: 'center' },
  fill: { flex: 1, minWidth: 0 },
}));
