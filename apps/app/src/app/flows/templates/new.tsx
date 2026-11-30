import { router } from 'expo-router';
import { TemplateView } from '../../../screens/TemplateView.tsx';
import { useTemplate } from '../../../screens/templates.ts';

/** A template of her own (C-069): its first save makes it, and then it opens. */
export default function NewTemplate() {
  const props = useTemplate(undefined, (id) => router.replace(`/flows/templates/${id}`));
  return (
    <TemplateView
      {...props}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/flows/templates'))}
    />
  );
}
