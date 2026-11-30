import { router, useLocalSearchParams } from 'expo-router';
import { TemplateView } from '../../../screens/TemplateView.tsx';
import { useTemplate } from '../../../screens/templates.ts';
import { useTemplates } from '../../../screens/templates-list.ts';

/**
 * One template (C-069): its words, the email as it arrives, a test to herself and its versions. On
 * a tablet or a computer the templates stand beside it (SEND-13), and a row opens its own.
 */
export default function Template() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const props = useTemplate(id, () => undefined);
  const { groups } = useTemplates();
  return (
    <TemplateView
      {...props}
      list={{
        groups,
        open: id,
        onOpen: (next) => router.replace(`/flows/templates/${next}`),
        onNew: () => router.push('/flows/templates/new'),
      }}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/flows/templates'))}
    />
  );
}
