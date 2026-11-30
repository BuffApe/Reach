import { router } from 'expo-router';
import { PostalView } from '../../../screens/PostalView.tsx';
import { usePostal } from '../../../screens/postal.ts';

/** Your postal address (C-063): the law asks for it in every marketing email, so it is asked once, here. */
export default function PostalAddress() {
  const view = usePostal();
  return (
    <PostalView
      {...view}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/more'))}
    />
  );
}
