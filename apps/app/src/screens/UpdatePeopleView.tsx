import { useT } from '@buffcore/i18n/react';
import { Button, Icon, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { ChoiceChips } from '../../../../design/components/ChoiceRows.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { PeopleCard } from './PeopleCard.tsx';

export interface UpdatePerson {
  id: string;
  name: string;
  /** Why they are on this list, in words ("Signup form, Oct 3, 2026"). */
  note: string;
  /** Their face's hue, the same on every screen; left out, one is drawn from the name. */
  hue?: number;
}

export interface UpdatePeopleViewProps {
  /** "Who gets it", "Skipped: haven't agreed", "Bounced"... */
  title: string;
  /** What the list is and where it comes from, in one short line. */
  intro: string;
  /** Some of the people, by name; the rest are counted in `more`. */
  people: readonly UpdatePerson[];
  /** "and 282 more": a tap shows `rest` here, the same people and no one else. */
  more?: string;
  /** The rest of the people behind the count, by name, shown when she taps `more`. */
  rest?: readonly UpdatePerson[];
  /** What Reach does about them ("Reach has stopped emailing them."). */
  action?: string;
  /** A button that acts on the list (ask them, change the limit). */
  cta?: { label: string; onPress: () => void };
  /** The topic choice, on the list of who gets it. */
  topics?: {
    options: readonly { id: string; label: string }[];
    selected: string;
    onSelect: (id: string) => void;
  };
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onPerson: (id: string) => void;
}

/**
 * The people behind a count in an update (C-013 to C-016), in look C: one white card of rows, each
 * led by the person's face, with why they are on the list; 72 px rows on a phone, 58 on a computer.
 * The rest behind "and N more" open in place, then what Reach does about them. What she can do
 * about the list (ask them, change the limit) is the bottom bar's one button.
 */
export function UpdatePeopleView(p: UpdatePeopleViewProps) {
  const t = useT();
  return (
    <PageFrame
      title={p.title}
      intro={p.intro}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        // The one thing to do about the list sits at the bottom, quiet, never mid-screen (SEND-25).
        p.cta ? (
          <Button size="lg" variant="secondary" disabled={p.offline} onPress={p.cta.onPress}>
            {p.cta.label}
          </Button>
        ) : undefined
      }
    >
      {p.topics ? (
        <ChoiceChips
          label={t('app.people.topic')}
          options={p.topics.options}
          selected={p.topics.selected}
          onSelect={p.topics.onSelect}
        />
      ) : null}
      {p.action ? (
        <View style={styles.action}>
          <Icon name="shield-check" size="md" color="text-muted" />
          <View style={styles.grow}>
            <Text variant="body-sm">{p.action}</Text>
          </View>
        </View>
      ) : null}
      {p.people.length === 0 ? (
        <Text color="text-muted">{t('app.people.nobody')}</Text>
      ) : (
        <PeopleCard rows={p.people} more={p.more} rest={p.rest} onPerson={p.onPerson} />
      )}
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  action: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  grow: { flex: 1, minWidth: 0 },
}));
