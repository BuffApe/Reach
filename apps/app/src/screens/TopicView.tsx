import { useT } from '@buffcore/i18n/react';
import { Banner, Button, Text, TextField } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { WritingField } from '../../../../design/components/WritingField.tsx';
import { EmailPreview, type EmailPreviewProps } from './EmailPreview.tsx';
import { Audience, type FlowAudience } from './FlowAudience.tsx';
import { FailedToast } from './failed.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { PeopleCard } from './PeopleCard.tsx';

export interface TopicPerson {
  id: string;
  name: string;
  /** Where their yes came from, and when, in a row's few words ("Your import · Nov 15"). */
  source: string;
  /** Their face's hue, the same as on every other screen; left out, one is drawn from the name. */
  hue?: number;
}

export interface TopicViewProps {
  /** The topic's name now, as her people read it. */
  title: string;
  /** "287 of 300 agreed to email", or that nobody has answered yet. */
  count: string;
  /** Where the count comes from, in one line ("From your import on Nov 15, and signups since."). */
  from: string;
  /** Some of the people who agreed, by name; the rest are counted. */
  people: readonly TopicPerson[];
  /** "and 279 more": a tap shows `rest` here, the same people and no one else. */
  more?: string;
  rest?: readonly TopicPerson[];
  editName: string;
  editAbout: string;
  /** What she typed differs from what is saved. */
  changed: boolean;
  /** Anything is blank where the name must not be. */
  canSave: boolean;
  /** She added it, so she can remove it. */
  removable: boolean;
  /** People who agreed to email and have not been asked about this topic, and the email they get. */
  ask?: {
    who: string;
    when: string;
    cost: string;
    asked: boolean;
    /** The topic's name as it reads mid-sentence ("product updates"). */
    topic?: string;
    email?: EmailPreviewProps;
    /** Whom it skips and why, a tap away. */
    audience?: FlowAudience;
  };
  load?: Load;
  offline?: boolean;
  /** A Watcher reads (C-125): its words as text, with no field, Save, Remove or ask. */
  readOnly?: boolean;
  /** A save or a removal that didn't go through, in one toast over the topic as it was. */
  failed?: string;
  onFailedDismiss?: () => void;
  onBack: () => void;
  onRetry?: () => void;
  onName: (name: string) => void;
  onAbout: (about: string) => void;
  onSave: () => void;
  onPerson: (id: string) => void;
  /** Asking them, once an ask can really go: until then it is left out, and the ask isn't drawn. */
  onAsk?: () => void;
  onAskUndo?: () => void;
  onRemove: () => void;
}

/**
 * One topic (C-059): how many agreed, with one line of where (PEOPLE-17); who agreed, by name, in one
 * card of faces, each with where their yes came from; its words; the ask. A topic she added leads
 * with its name, description and Remove. Save shows once she changes a word. The ask is drawn only
 * once it can go (`onAsk`), so no button promises a send that never happens (PEOPLE-02); nobody who
 * agreed yet is said once, by the count. A Watcher reads the words.
 */
export function TopicView(p: TopicViewProps) {
  const t = useT();
  const ask = p.onAsk && !p.readOnly ? p.ask : undefined;
  const askFirst = ask !== undefined && !ask.asked;
  const save = (size: 'lg' | 'md', variant: 'primary' | 'secondary') => (
    <Button size={size} variant={variant} disabled={p.offline || !p.canSave} onPress={p.onSave}>
      {t('app.topic.save')}
    </Button>
  );
  const primary = askFirst ? (
    <Button size="lg" disabled={p.offline} onPress={p.onAsk}>
      {t('app.topic.ask.button', { who: ask?.who ?? '' })}
    </Button>
  ) : p.changed && !p.readOnly ? (
    save('lg', 'primary')
  ) : undefined;
  const words = p.readOnly ? (
    p.editAbout ? (
      <Text color="text-muted">{p.editAbout}</Text>
    ) : null
  ) : (
    <Card title={t('app.topic.words')}>
      <TextField label={t('app.topics.name')} value={p.editName} onChange={p.onName} />
      <WritingField
        label={t('app.topics.about')}
        value={p.editAbout}
        onChange={p.onAbout}
        placeholder={t('app.topics.aboutPlaceholder')}
        help={t('app.topics.aboutHelp')}
      />
      {(askFirst && p.changed) || p.removable ? (
        <View style={styles.start}>
          {askFirst && p.changed ? save('md', 'secondary') : null}
          {p.removable ? (
            <Button variant="secondary" disabled={p.offline} onPress={p.onRemove}>
              {t('app.topic.remove')}
            </Button>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
  return (
    <PageFrame
      // Its words stay above the keyboard while she changes them (C-134).
      writing={!p.readOnly}
      title={p.title}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={primary}
      overlay={<FailedToast message={p.failed} onDismiss={p.onFailedDismiss} />}
    >
      <View style={styles.lead}>
        <Text variant="body-lg" weight="semibold" color="text-strong">
          {p.count}
        </Text>
        <Text variant="body-sm" color="text-muted">
          {p.from}
        </Text>
      </View>
      {/* A topic she added is hers to name, describe or remove: that comes first. */}
      {p.removable ? words : null}
      {ask ? (
        ask.asked ? (
          <Banner
            tone="info"
            icon="clock"
            title={t('app.topic.asked.title', { when: ask.when })}
            action={
              <Button size="sm" variant="secondary" onPress={p.onAskUndo}>
                {t('app.topic.asked.undo')}
              </Button>
            }
          >
            {t('app.topic.asked.body', { who: ask.who, cost: ask.cost })}
          </Banner>
        ) : (
          <>
            <Text variant="title">{t('app.topic.ask.title')}</Text>
            <Text color="text-muted">
              {t('app.topic.ask.body', {
                who: ask.who,
                topic: ask.topic ?? p.title,
                when: ask.when,
                cost: ask.cost,
              })}
            </Text>
            {ask.audience ? <Audience a={ask.audience} first /> : null}
            {ask.email ? (
              <>
                <Text variant="label">{t('app.topic.ask.email')}</Text>
                <EmailPreview {...ask.email} />
              </>
            ) : null}
          </>
        )
      ) : null}
      {/* Who agreed, by face and name; nobody yet is said once, by the count above. */}
      {p.people.length > 0 ? (
        <PeopleCard
          title={t('app.topic.people')}
          rows={p.people.map(row)}
          more={p.more}
          rest={p.rest?.map(row)}
          onPerson={p.onPerson}
        />
      ) : null}
      {p.removable ? null : words}
    </PageFrame>
  );
}

/** A person who agreed, as a row of the card: their face, their name, and where their yes came from. */
const row = (x: TopicPerson) => ({ id: x.id, name: x.name, note: x.source, hue: x.hue });

const styles = StyleSheet.create((theme) => ({
  /** The count and its one line of where, read as one block. */
  lead: { gap: theme.space['space-1'] },
  /** The card's quiet actions, at its start. */
  start: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space['space-2'],
    alignItems: 'flex-start',
  },
}));
