import { useT } from '@buffcore/i18n/react';
import { Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face, type FaceGround, type FaceSize, LiveDots } from './Face.tsx';
import { Board, State } from './ShowcaseKit.showcase.tsx';

const SIZES: readonly FaceSize[] = [20, 24, 32, 40, 56];
/** One hue in the middle of each of the eight sets. */
const HUES = [10, 32, 50, 140, 180, 210, 270, 330];
const GROUNDS: readonly FaceGround[] = ['surface-panel', 'surface-canvas'];

/** Every size, set and mark of a face, light and dark. */
export function FaceShowcase() {
  const t = useT();
  const maya = { name: t('design.desk.maya'), hue: 32, team: true };
  const sam = { name: t('design.desk.sam'), hue: 205, team: true };
  const priya = { name: t('design.desk.priya.name'), hue: 280 };
  return (
    <Board title={t('design.face.name')}>
      <State caption={t('design.state.face.tint')}>
        <View style={styles.row}>
          {SIZES.map((size) => (
            <Face key={size} {...priya} size={size} />
          ))}
        </View>
      </State>
      <State caption={t('design.state.face.team')}>
        <View style={styles.row}>
          {SIZES.map((size) => (
            <Face key={size} {...maya} size={size} />
          ))}
        </View>
      </State>
      <State caption={t('design.state.face.hues')} wide>
        <View style={styles.row}>
          {HUES.map((hue) => (
            <Face key={hue} name={priya.name} hue={hue} size={40} />
          ))}
        </View>
        <View style={styles.row}>
          {HUES.map((hue) => (
            <Face key={hue} name={sam.name} hue={hue} team size={40} />
          ))}
        </View>
      </State>
      <State caption={t('design.state.face.noHue')}>
        <View style={styles.row}>
          {['dana', 'omar', 'wen', 'lena'].map((who) => (
            <Face key={who} name={t(`design.desk.${who}.name`)} size={32} />
          ))}
        </View>
      </State>
      <State caption={t('design.state.face.presence')}>
        <View style={styles.row}>
          {GROUNDS.map((ground) => (
            <View key={ground} style={styles.ground(ground)}>
              <Face {...maya} size={24} presence ring={ground} />
              <Face {...sam} size={32} presence ring={ground} />
              <Face {...priya} size={40} presence ring={ground} />
            </View>
          ))}
        </View>
      </State>
      <State caption={t('design.state.face.badge')}>
        <View style={styles.row}>
          <Face {...priya} size={32} badge={sam} />
          <Face {...priya} size={40} badge={sam} />
          <Face {...priya} size={56} badge={maya} />
        </View>
      </State>
      <State caption={t('design.state.face.mark')}>
        <View style={styles.row}>
          {SIZES.map((size) => (
            <Face key={size} name={t('design.workspace.team')} mark size={size} />
          ))}
        </View>
      </State>
      <State caption={t('design.state.face.replying')}>
        <View style={styles.row}>
          <LiveDots />
          <Text variant="caption" weight="semibold" color="success-ink">
            {t('design.desk.replying', { name: t('design.desk.samFirst') })}
          </Text>
        </View>
      </State>
    </Board>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.space['space-3'],
  },
  ground: (ground: FaceGround) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    padding: theme.space['space-3'],
    borderRadius: theme.radius['radius-panel'],
    backgroundColor: theme.color[ground],
  }),
}));
