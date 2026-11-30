import { router, useLocalSearchParams } from 'expo-router';
import { LookItemView } from '../../../screens/LookItemView.tsx';
import { useLookItem } from '../../../screens/look.ts';

/** One layout or signature (C-088): change it and see it in a sample email, with the footer every email carries. */
export default function LookItem() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const props = useLookItem(id);
  return (
    <LookItemView
      {...props}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/more/look'))}
      onAddress={() => router.push('/more/settings/postal-address')}
    />
  );
}
