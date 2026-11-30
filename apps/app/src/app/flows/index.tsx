import { router } from 'expo-router';
import { FlowsView } from '../../screens/FlowsView.tsx';
import { useFlowsList } from '../../screens/flows-data.ts';

/**
 * Flows (C-068): what is running, what is waiting for her and what is off, each as a short recipe.
 * The Templates row opens the templates (C-069).
 */
export default function Flows() {
  const view = useFlowsList();
  return (
    <FlowsView
      {...view}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/reaches'))}
      onOpen={(id) => router.push(`/flows/${id}`)}
      onNew={() => router.push('/flows/new')}
      onTemplates={() => router.push('/flows/templates')}
    />
  );
}
