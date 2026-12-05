import { router, useLocalSearchParams } from 'expo-router';
import { FlowView } from '../../screens/FlowView.tsx';
import { useFlowPage, useFlowsList } from '../../screens/flows-data.ts';

/**
 * One flow (C-068): the recipe she can read and edit, its switch, its numbers, and where its people
 * come from. Where they come from opens her product's events. On a tablet or a computer the flows
 * stand beside it (SEND-13), and a row opens its own.
 */
export default function Flow() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const view = useFlowPage(id);
  const { rows } = useFlowsList();
  return (
    <FlowView
      {...view}
      list={{
        rows,
        open: id,
        onOpen: (next) => router.replace(`/flows/${next}`),
        onNew: () => router.push('/flows/new'),
        onTemplates: () => router.push('/flows/templates'),
      }}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/flows'))}
      onSource={() => router.push(view.sourcePath ?? '/people/sources')}
      onPlaybook={() => router.push(`/flows/playbooks/${view.managed ?? 'welcome'}`)}
      onPeople={() => router.push(`/flows/${id}/people`)}
    />
  );
}
