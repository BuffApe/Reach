import { router } from 'expo-router';
import { SendView } from '../../../screens/SendView.tsx';
import { useSend } from '../../../screens/send.ts';

/**
 * What to tell people (C-013): one box to say it in, and the updates she has made. It is the top of Reaches
 * (`/reaches` shows the same screen), so the tab and the section's own address agree.
 */
export default function Send() {
  const props = useSend({
    onOpen: (id) => router.push(`/flows/send/${id}`),
    onFlows: () => router.push('/flows'),
    onTemplates: () => router.push('/flows/templates'),
    onPlaybooks: () => router.push('/flows/playbooks'),
    onPaused: (id) => router.push(`/flows/send/${id}/results`),
  });
  return <SendView {...props} />;
}
