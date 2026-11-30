import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { UpdatePeopleView } from '../../../../../screens/UpdatePeopleView.tsx';
import { kindOf, type ResultKind, useResultPeople } from '../../../../../screens/update-results.ts';

/** The people behind one count of an update's results (C-016), by name: who opened it, clicked, replied or bounced. */
export default function ResultPeople() {
  const { id = '', kind = '' } = useLocalSearchParams<{ id: string; kind: string }>();
  const known = kindOf(kind);
  if (!known) return <Redirect href={`/flows/send/${id}/results`} />;
  return <ResultPeopleList id={id} kind={known} />;
}

function ResultPeopleList({ id, kind }: { id: string; kind: ResultKind }) {
  const props = useResultPeople(id, kind, {
    onBack: () =>
      router.canGoBack() ? router.back() : router.replace(`/flows/send/${id}/results`),
    onPerson: (person) => router.push(`/people/${person}`),
  });
  return <UpdatePeopleView {...props} />;
}
