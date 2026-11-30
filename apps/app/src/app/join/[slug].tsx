import { useLocalSearchParams } from 'expo-router';
import { PublicStateView } from '../../screens/PublicStateView.tsx';
import { useWaitlistVisitor } from '../../screens/use-waitlist-visitor.ts';
import { WaitlistPageView } from '../../screens/WaitlistPageView.tsx';

function PublicWaitlist({ slug }: { slug: string }) {
  const page = useWaitlistVisitor(slug);
  if (page.kind !== 'page')
    return <PublicStateView state={page.kind} onRetry={page.onRetry} offline={page.offline} />;
  return <WaitlistPageView {...page.view} />;
}

export default function WaitlistJoin() {
  const { slug = '' } = useLocalSearchParams<{ slug: string }>();
  return <PublicWaitlist key={slug} slug={slug} />;
}
