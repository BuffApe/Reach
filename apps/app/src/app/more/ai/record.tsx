import { router } from 'expo-router';
import { AiRecordView } from '../../../screens/AiRecordView.tsx';
import { useAiRecord } from '../../../screens/use-ai-record.ts';

/**
 * More › The AI › What it did (C-032): this week's cost and what left the balance, then every sort and
 * draft by day with what it went on, its cost and what became of it. A row opens its mail; a mail it
 * filed today can be put back from its row. Anyone in the workspace reads it; the AI's switch is on
 * More › The AI, the Owner's.
 */
export default function AiRecord() {
  const props = useAiRecord({
    back: () => (router.canGoBack() ? router.back() : router.replace('/more/ai')),
    open: (id) => router.push(`/inbox/${id}`),
  });
  return <AiRecordView {...props} />;
}
