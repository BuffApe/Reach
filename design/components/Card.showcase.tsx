import { useLocale, useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from './Card.tsx';
import { ConversationRow } from './ConversationRow.tsx';
import { Face } from './Face.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

/**
 * A card with a next step, a list with a band at its foot, a quiet word at the end of the head, a
 * dense figure tile, and a flush list with no head that starts at its first row.
 */
export function CardShowcase() {
  const t = useT();
  const { locale } = useLocale();
  const word = (key: string) => t(`design.card.${key}`);
  return (
    <Board title={word('name')}>
      <State caption={t('design.state.cardNext')}>
        <Card title={word('next')} icon="users">
          <Text color="text-body">{word('nextBody')}</Text>
          <View style={styles.start}>
            <Button size="md" onPress={noop}>
              {word('action')}
            </Button>
          </View>
        </Card>
      </State>
      <State caption={t('design.state.cardList')}>
        <Card
          title={word('needYou')}
          meta={word('seeAll')}
          onMeta={noop}
          flush
          foot={
            <View style={styles.foot}>
              <Face name={word('sam')} hue={205} team size={24} ring="surface-sunken" />
              <Text variant="body-sm" color="text-body">
                {word('foot')}
              </Text>
            </View>
          }
        >
          <ConversationRow
            name={word('priya')}
            hue={270}
            snippet={word('priyaLine')}
            time={word('priyaTime')}
            unread
            density="phone"
            onPress={noop}
          />
          <ConversationRow
            name={word('omar')}
            hue={10}
            snippet={word('omarLine')}
            time={word('omarTime')}
            divider
            density="phone"
            onPress={noop}
          />
        </Card>
      </State>
      <State caption={t('design.state.cardMeta')}>
        <Card title={word('update')} icon="volume-2" meta={word('topic')}>
          <Text color="text-body">{word('updateBody')}</Text>
        </Card>
      </State>
      <State caption={t('design.state.cardDense')}>
        <View style={styles.tile}>
          <Card dense>
            <Text variant="heading-2" tabular>
              {new Intl.NumberFormat(locale).format(3)}
            </Text>
            <Text variant="caption" weight="medium" color="text-muted">
              {word('needYou')}
            </Text>
          </Card>
        </View>
      </State>
      <State caption={t('design.state.cardFlush')}>
        <Card flush>
          <ConversationRow
            name={word('priya')}
            hue={270}
            snippet={word('priyaLine')}
            time={word('priyaTime')}
            density="phone"
            onPress={noop}
          />
          <ConversationRow
            name={word('omar')}
            hue={10}
            snippet={word('omarLine')}
            time={word('omarTime')}
            divider
            density="phone"
            onPress={noop}
          />
        </Card>
      </State>
    </Board>
  );
}

const styles = StyleSheet.create((theme) => ({
  start: { flexDirection: 'row' },
  tile: { maxWidth: 120 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
}));
