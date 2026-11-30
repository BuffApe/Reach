import { useT } from '@buffcore/i18n/react';
import { ScrollView } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { ProfileHeader } from '../../../../design/components/ProfileHeader.tsx';
import type { ThreadPerson } from './inbox-types.ts';

/**
 * The person beside the thread on a wide computer (look C): their face and name, what they are and
 * where, how to reach them (Email turns the composer to a reply, INBOX-17), a note for the team,
 * and what we know: what they said about email, how long we have talked, and how many
 * conversations.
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
    </ScrollView>
  );
}

const styles = StyleSheet.create(() => ({
  fill: { flex: 1 },
}));
