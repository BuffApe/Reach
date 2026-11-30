import { useShell } from '@buffcore/app-shell';
import { useAction } from '@buffcore/sdk/react';
import { router, useLocalSearchParams } from 'expo-router';
import { getSite, saveAnswers } from 'reach-extension/contract';
import { useState } from 'react';
import { QuestionsView } from '../../screens/QuestionsView.tsx';

/**
 * /setup/questions (C-002, C-108): its name, then three short questions, for no website or one that
 * couldn't be read (`?unreadable=1` says so). Her answers are the profile, with no AI and no charge.
 */
export default function Questions() {
  const { api } = useShell();
  const { unreadable } = useLocalSearchParams<{ unreadable?: string }>();
  const [answers, setAnswers] = useState({ name: '', what: '', who: '', voice: '' });
  const save = useAction(api, saveAnswers, [getSite.path]);
  const set = (field: keyof typeof answers) => (value: string) =>
    setAnswers((now) => ({ ...now, [field]: value }));
  return (
    <QuestionsView
      {...answers}
      unreadable={unreadable === '1'}
      onName={set('name')}
      onWhat={set('what')}
      onWho={set('who')}
      onVoice={set('voice')}
      onBack={() => router.replace('/setup/website')}
      onDone={() => {
        if (save.isPending) return;
        save.mutate({ body: answers }, { onSuccess: () => router.replace('/setup/understood') });
      }}
    />
  );
}
