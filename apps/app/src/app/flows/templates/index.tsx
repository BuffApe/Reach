import { router } from 'expo-router';
import { TemplatesView } from '../../../screens/TemplatesView.tsx';
import { useTemplates } from '../../../screens/templates-list.ts';

/** Templates (C-069): one for every purpose, with what each last sent. */
export default function Templates() {
  const props = useTemplates();
  return (
    <TemplatesView
      {...props}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/reaches'))}
      onOpen={(id) => router.push(`/flows/templates/${id}`)}
      onNew={() => router.push('/flows/templates/new')}
    />
  );
}
