import { useShell } from '@buffcore/app-shell';
import { useAction } from '@buffcore/sdk/react';
import { router } from 'expo-router';
import { getBalance, getSite } from 'reach-extension/contract';
import { useState } from 'react';
import { readWebsite } from '../../../../api/src/modules/site_read/contract.ts';
import { WebsiteView } from '../../screens/WebsiteView.tsx';

/**
 * /setup/website (C-002, journey 1 step 2): paste the address. A read makes the understanding card;
 * a site that can't be read (or a request that failed) goes to the three questions with nothing
 * charged; "I don't have one" goes there too.
 */
export default function Website() {
  const { api } = useShell();
  const [url, setUrl] = useState('');
  const read = useAction(api, readWebsite, [getSite.path, getBalance.path]);
  const unreadable = () =>
    router.replace({ pathname: '/setup/questions', params: { unreadable: '1' } });
  const onRead = () => {
    if (!url.trim() || read.isPending) return;
    read.mutate(
      { body: { url } },
      {
        onSuccess: (answer) =>
          answer.status === 'read' ? router.replace('/setup/understood') : unreadable(),
        onError: unreadable,
      },
    );
  };
  return (
    <WebsiteView
      url={url}
      reading={read.isPending}
      onUrl={setUrl}
      onRead={onRead}
      onNoWebsite={() => router.replace('/setup/questions')}
    />
  );
}
