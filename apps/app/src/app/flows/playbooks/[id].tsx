import { router, useLocalSearchParams } from 'expo-router';
import { BetaFeedbackPlaybook } from '../../../screens/BetaFeedbackPlaybook.tsx';
import { InvestorPlaybook, MarketingPlaybook } from '../../../screens/OncePlaybook.tsx';
import { PlaybookView } from '../../../screens/PlaybookView.tsx';
import { usePlaybookPage } from '../../../screens/playbooks-data.ts';
import { WaitlistPlaybook } from '../../../screens/WaitlistPlaybook.tsx';

/** One playbook, with what she changed in it kept only while it is the one open. */
function Open({ playbook }: { playbook: string }) {
  const back = () => (router.canGoBack() ? router.back() : router.replace('/flows/playbooks'));
  const go = {
    onBack: back,
    onOpen: (key: string) => router.replace(`/flows/playbooks/${key}`),
    onSentence: () => router.push('/flows/new'),
    onFlow: (flow: string) => router.push(`/flows/${flow}`),
    onTopics: () => router.push('/people/topics'),
    onAi: () => router.push('/more/ai'),
    onEvents: () => router.push('/people/sources'),
    onAddMoney: () => router.push('/balance/add'),
    onReply: (thread: string) => router.push(`/inbox/${thread}`),
    onLimits: () => router.push('/people/topics/limits'),
    onUpdate: (id: string, page?: 'card' | 'results') =>
      router.push(
        page === 'card'
          ? `/flows/send/${id}/card`
          : page === 'results'
            ? `/flows/send/${id}/results`
            : `/flows/send/${id}`,
      ),
    onPostal: () => router.push('/more/settings/postal-address'),
    onPeople: () => router.push('/people'),
    onSendingReason: (id: string | null) =>
      router.push(id ? `/flows/send/${id}/results` : '/flows/send'),
    onSending: () => router.push('/flows/send'),
    onStripe: () => router.push('/people/import/stripe'),
  };
  if (playbook === 'launch') return <MarketingPlaybook playbook={playbook} go={go} />;
  if (playbook === 'investor') return <InvestorPlaybook go={go} />;
  if (playbook === 'beta-feedback') return <BetaFeedbackPlaybook go={go} />;
  return playbook === 'waitlist' ? (
    <WaitlistPlaybook go={go} />
  ) : (
    <DefaultPlaybook playbook={playbook} go={go} />
  );
}

function DefaultPlaybook({
  playbook,
  go,
}: {
  playbook: string;
  go: Parameters<typeof usePlaybookPage>[1];
}) {
  const view = usePlaybookPage(playbook, go);
  return <PlaybookView {...view} />;
}

/**
 * One playbook (C-033): its recipe, its numbers, on and off. `[id]` is the playbook's key. Turning it on
 * starts the recipe she sees as a flow, and nothing is sent while she looks.
 */
export default function Playbook() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  return <Open key={id} playbook={id} />;
}
