import { router } from 'expo-router';
import { EventsView } from '../../screens/EventsView.tsx';
import { useEvents } from '../../screens/events.ts';

/**
 * Your product's events (C-009): the key it sends with, a test event, and the last events we
 * received. Back goes to where her people are now, and once events have arrived, "See your people"
 * goes to the list.
 */
export default function Sources() {
  const view = useEvents();
  return (
    <EventsView
      {...view}
      onBack={() => router.replace('/people/import')}
      onClose={() => router.replace('/people')}
      onPeople={() => router.replace('/people')}
    />
  );
}
