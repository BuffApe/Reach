import { useT } from '@buffcore/i18n/react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { DESK, type DeskSample } from './DeskData.showcase.ts';
import { Pane, PersonSample } from './DeskKit.showcase.tsx';
import {
  ProfileHeader,
  type ProfileHeaderProps,
  type Stage,
  StageBadge,
} from './ProfileHeader.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

const STAGES: readonly Stage[] = ['lead', 'trial', 'customer', 'atRisk', 'gone'];

/** Every stage and state of the person, in the person panel and on a card, light and dark. */
export function ProfileHeaderShowcase({ sample = DESK }: { sample?: DeskSample }) {
  const t = useT();
  const word = (key: string) => t(`design.profile.${key}`);
  const base: ProfileHeaderProps = {
    card: true,
    name: word('name'),
    hue: 150,
    stage: 'customer',
    stageLabel: word('stage.customer'),
    org: word('org'),
    email: word('email'),
    phone: word('phone'),
    tags: [word('tagBeta'), word('tagPaying')],
    conversation: word('conversation'),
    actions: [
      { id: 'message', label: word('message'), icon: 'mail' },
      { id: 'note', label: word('note'), icon: 'pencil' },
    ],
    moreLabel: t('design.desk.person.more'),
    onAction: noop,
  };
  return (
    <Board title={word('title')}>
      <State caption={t('design.state.profile.badges')}>
        <View style={styles.stages}>
          {STAGES.map((stage) => (
            <StageBadge key={stage} stage={stage} label={word(`stage.${stage}`)} />
          ))}
        </View>
      </State>
      <State caption={t('design.state.profile.panel')}>
        <Pane width={280}>
          <PersonSample sample={sample} />
        </Pane>
      </State>
      <State caption={t('design.state.profile.normal')}>
        <ProfileHeader {...base} />
      </State>
      <State caption={t('design.state.profile.long')}>
        <ProfileHeader
          {...base}
          name={word('longName')}
          stage="trial"
          stageLabel={word('stage.trial')}
        />
      </State>
      <State caption={t('design.state.profile.noEmail')}>
        <ProfileHeader
          {...base}
          stage="lead"
          stageLabel={word('stage.lead')}
          email={undefined}
          noEmailLabel={word('noEmail')}
          conversation={undefined}
        />
      </State>
      <State caption={t('design.state.profile.optedOut')}>
        <ProfileHeader
          {...base}
          stage="gone"
          stageLabel={word('stage.gone')}
          optedOut={word('optedOut')}
        />
      </State>
      <State caption={t('design.state.profile.merge')}>
        <ProfileHeader
          {...base}
          stage="atRisk"
          stageLabel={word('stage.atRisk')}
          merge={word('merge')}
          mergeLabel={word('mergeAction')}
          onMerge={noop}
        />
      </State>
      <State caption={t('design.state.profile.page')}>
        <ProfileHeader
          {...base}
          size="page"
          stage={undefined}
          kind={word('tagBeta')}
          conversation={undefined}
          moreLabel={undefined}
        />
      </State>
    </Board>
  );
}

const styles = StyleSheet.create((theme) => ({
  stages: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space['space-4'] },
}));
