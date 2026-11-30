import { router } from 'expo-router';
import { PlaybooksView } from '../../../screens/PlaybooksView.tsx';
import { usePlaybooksList } from '../../../screens/playbooks-list-data.ts';

/**
 * Playbooks (C-033, in Reaches): what is running, what is ready to turn on and what comes after the first
 * release. A row opens the playbook, which shows its recipe before anything is turned on.
 */
export default function Playbooks() {
  const back = () => (router.canGoBack() ? router.back() : router.replace('/reaches'));
  const view = usePlaybooksList({
    onBack: back,
    onOpen: (key) => router.push(`/flows/playbooks/${key}`),
    onSentence: () => router.push('/flows/new'),
    onFlow: (id) => router.push(`/flows/${id}`),
    onTopics: () => router.push('/people/topics'),
    onAi: () => router.push('/more/ai'),
    onEvents: () => router.push('/people/sources'),
    onAddMoney: () => router.push('/balance/add'),
    onReply: (thread) => router.push(`/inbox/${thread}`),
    onLimits: () => router.push('/people/topics/limits'),
  });
  return <PlaybooksView {...view} onBack={back} />;
}
