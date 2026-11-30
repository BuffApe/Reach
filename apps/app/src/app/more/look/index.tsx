import { router } from 'expo-router';
import { LookView } from '../../../screens/LookView.tsx';
import { useLook } from '../../../screens/look.ts';

/** More › Layouts and signatures (C-088): how her emails look, one layout per domain, and who signs them. */
export default function Look() {
  const props = useLook();
  return (
    <LookView
      {...props}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/more'))}
      onOpen={(id) => router.push(`/more/look/${id}`)}
    />
  );
}
