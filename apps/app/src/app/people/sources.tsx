import { router } from 'expo-router';
import { EventsView } from '../../screens/EventsView.tsx';
import { useEvents } from '../../screens/events.ts';

/**
 * Your product's events (C-009): the key it sends with, a test event, and the last events we
 * received. Back goes to where her people are now, and once events have arrived, "See your people"
 * goes to the list. With C-135, an event to copy, what each event carried, the flows each starts
 * (a row opens its flow) and an email that waits (it opens the template).
 */
export default function Sources() {
  const view = useEvents();
  return (
    <EventsView
      {...view}
      onBack={() => router.replace('/people/import')}
      onClose={() => router.replace('/people')}
      onPeople={() => router.replace('/people')}
      onFlow={(id) => router.push(`/flows/${id}`)}
      onTemplate={(id) => router.push(`/flows/templates/${id}`)}
    />
  );
}
