import { router, useLocalSearchParams } from 'expo-router';
import { AiDialView } from '../../../screens/AiDialView.tsx';
import { useAiDial } from '../../../screens/use-ai-dial.ts';

/**
 * More › The AI (C-075's screen, with C-032's switch at its top): whether the AI is on, what it did this
 * week with the way to its record, and the dial for each kind of mail. Only the Owner switches it and
 * moves a dial. A thread's "See the dial" comes here with that kind's dial open (`?open=sales-lead`).
 */
export default function TheAi() {
  const { open } = useLocalSearchParams<{ open?: string }>();
  const props = useAiDial({
    back: () => (router.canGoBack() ? router.back() : router.replace('/more')),
    record: () => router.push('/more/ai/record'),
    open,
  });
  return <AiDialView {...props} />;
}
