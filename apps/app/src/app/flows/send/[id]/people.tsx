import { router, useLocalSearchParams } from 'expo-router';
import { UpdatePeopleView } from '../../../../screens/UpdatePeopleView.tsx';
import { useUpdatePeople } from '../../../../screens/update-people.ts';

/** The people behind the count on an update's draft (C-013), by name, and the topic they agreed to. */
export default function UpdatePeople() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const props = useUpdatePeople(id, {
    onBack: () => (router.canGoBack() ? router.back() : router.replace(`/flows/send/${id}`)),
    onPerson: (person) => router.push(`/people/${person}`),
    onAsk: () => router.push('/people/consent'),
  });
  return <UpdatePeopleView {...props} />;
}
