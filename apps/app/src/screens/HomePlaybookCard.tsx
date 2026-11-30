import { useT } from '@buffcore/i18n/react';
import { type IconName, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Face } from '../../../../design/components/Face.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';

export interface HomePlaybook {
  name: string;
  numbers: string;
  note: string;
  replied?: string;
  icon?: IconName;
}

export function HomePlaybookCard({
  playbook,
  onOpen,
}: {
  playbook: HomePlaybook;
  onOpen?: () => void;
}) {
  const t = useT();
  return (
    <Card
      icon={playbook.icon ?? 'sprout'}
      title={playbook.name}
      meta={t('app.home.playbook.see')}
      onMeta={onOpen}
    >
      <Figure tone="strong">{playbook.numbers}</Figure>
      {playbook.replied ? (
        <View style={styles.who}>
          <Face name={playbook.replied} size={24} />
          <Text variant="body-sm" color="text-body">
            {t('app.home.playbook.replied', { name: playbook.replied.split(' ')[0] ?? '' })}
          </Text>
        </View>
      ) : null}
      <Text variant="body-sm" color="text-muted">
        {playbook.note}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  who: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
}));
