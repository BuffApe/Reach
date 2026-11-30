import { useShell } from '@buffcore/app-shell';
import { useAction } from '@buffcore/sdk/react';
import { router } from 'expo-router';
import { list as listItems, remember } from 'knowledge-extension/contract';
import { sourceFor, titleOfFact } from 'reach-extension/knows-page';
import { useState } from 'react';
import { KnowsFactView } from '../../../screens/KnowsFactView.tsx';

/**
 * Add a fact in a sentence (C-030): one thing about the business in her own words, kept as a
 * document that says she told Reach. She lands on it, to change or erase.
 */
export default function BrainFact() {
  const { api } = useShell();
  const [fact, setFact] = useState('');
  const add = useAction(api, remember, [listItems.path]);

  const onSave = () => {
    const text = fact.trim();
    if (text === '' || add.isPending) return;
    add.mutate(
      {
        body: {
          type: 'document',
          kind: 'fact',
          title: titleOfFact(text),
          text,
          source: sourceFor('sentence'),
        },
      },
      {
        onSuccess: (answer) => {
          if (answer.item) router.replace(`/more/brain/${answer.item.id}`);
        },
      },
    );
  };

  return (
    <KnowsFactView
      fact={fact}
      load={add.isError ? 'error' : 'ready'}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/more/brain'))}
      onRetry={() => add.reset()}
      onFact={setFact}
      onSave={onSave}
    />
  );
}
