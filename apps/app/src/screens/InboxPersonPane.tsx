import { useT } from '@buffcore/i18n/react';
import { ScrollView, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { ProfileHeader } from '../../../../design/components/ProfileHeader.tsx';
import { PanelAgreedPart, PanelRecentPart } from './InboxPersonMore.tsx';
import type { ThreadPerson } from './inbox-types.ts';

/**
 * The person beside the thread on a wide computer (look C): their face and name, what they are and
 * where, how to reach them (Email turns the composer to a reply, INBOX-17), a note for the team,
 * what we know (what they said about email, how long we have talked, how many conversations), then
 * their newest conversations and what they agreed to, as their page says them (C-145).
 */
export function InboxPersonPane({
  person,
  onNote,
  onEmail,
}: {
  person: ThreadPerson;
  onNote: () => void;
  onEmail?: () => void;
}) {
  const t = useT();
  const facts = [
    person.consent ? { label: t('app.thread.person.email'), value: person.consent } : null,
    person.since ? { label: t('app.thread.person.since'), value: person.since } : null,
    person.conversations
      ? { label: t('app.thread.person.conversations'), value: person.conversations }
      : null,
  ].filter((f): f is { label: string; value: string } => f !== null);
  const more = Boolean(person.recent?.rows.length || person.agreed?.length);
  return (
    <ScrollView style={styles.fill}>
      <ProfileHeader
        name={person.name}
        hue={person.hue}
        initials={person.initials}
        kind={person.kind}
        org={person.org}
        email={person.email}
        actions={[
          ...(onEmail && person.email
            ? [{ id: 'email', label: t('app.thread.person.email'), icon: 'mail' as const }]
            : []),
          { id: 'note', label: t('app.thread.note'), icon: 'pencil' },
        ]}
        onAction={(id) => (id === 'email' ? onEmail?.() : onNote())}
        factsHead={t('app.thread.person.about')}
        facts={facts}
      />
      {more ? (
        <View style={styles.more}>
          {person.recent ? <PanelRecentPart recent={person.recent} /> : null}
          {person.agreed ? <PanelAgreedPart agreed={person.agreed} /> : null}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create((theme) => ({
  fill: { flex: 1 },
  /** Under the head's own 24 px padding: the same inset, and the same room between parts. */
  more: {
    gap: theme.space['space-6'],
    paddingHorizontal: theme.space['space-6'],
    paddingBottom: theme.space['space-6'],
  },
}));
