import { router } from 'expo-router';
import { FlowNewView } from '../../screens/FlowNewView.tsx';
import { useNewFlow } from '../../screens/flows-new.ts';

/**
 * A new flow (C-068): from a starting point or from her sentence, shown back as a recipe to check.
 * Nothing is made until she confirms, and a flow that is made is off until she turns it on.
 */
export default function FlowNew() {
  const view = useNewFlow((id) => router.replace(`/flows/${id}`));
  return (
    <FlowNewView
      {...view}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/flows'))}
    />
  );
}
