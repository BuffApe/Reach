import { router, useLocalSearchParams } from 'expo-router';
import { FlowPeopleView } from '../../../screens/FlowPeopleView.tsx';
import { useFlowPeople } from '../../../screens/flow-people.ts';

/** Who is in one flow, and who finished it (C-068). */
export default function FlowPeople() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const view = useFlowPeople(id);
  return (
    <FlowPeopleView
      {...view}
      onBack={() => (router.canGoBack() ? router.back() : router.replace(`/flows/${id}`))}
    />
  );
}
