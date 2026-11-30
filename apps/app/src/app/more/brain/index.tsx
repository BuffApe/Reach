import { useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { router } from 'expo-router';
import { list as listItems, remember } from 'knowledge-extension/contract';
import { moveSite } from 'reach-extension/contract';
import { sourceFor, titleOfFile } from 'reach-extension/knows-page';
import { useEffect, useRef, useState } from 'react';
import { KnowsView } from '../../../screens/KnowsView.tsx';
import { setErased, useErased } from '../../../screens/knows-erased.ts';
import { rowOf } from '../../../screens/knows-words.ts';
import { canPickTextFile, pickTextFile } from '../../../screens/pick-text.ts';

/**
 * More › What Reach knows (C-030): what it learned from her website and what she told it, oldest
 * first, each with where it came from. The first time it opens, what the website read gave moves
 * in (a workspace set up before this change has its documents then), so the list waits for that.
 * "Add a document" is on the web only (the phone apps have no file chooser yet), so on a phone
 * "Add a fact in a sentence" is the one action. An erase she just made offers Undo here. What the last draft used, and the answers she approved,
 * arrive with the AI's drafts (C-022): nothing records them yet, so those parts are empty.
 */
export default function Brain() {
  const { api } = useShell();
  const t = useT();
  const { locale } = useLocale();
  const erased = useErased();
  const items = useRoute(api, listItems, { query: { type: 'document', limit: 100 } });
  const move = useAction(api, moveSite, []);
  const add = useAction(api, remember, [listItems.path]);
  const [moved, setMoved] = useState(false);
  const asked = useRef(false);

  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    // Whatever the move answers, the list shows: it is tried again the next time this opens.
    move.mutate(
      { body: {} },
      {
        onSuccess: (answer) => {
          if (answer.moved) void items.refetch();
        },
        onSettled: () => setMoved(true),
      },
    );
  }, [move, items]);
  // Leaving the list ends the chance to take an erase back.
  useEffect(() => () => setErased(null), []);

  // `knowledge` lists the newest first; she reads what Reach learned first, then what she added.
  const rows = [...(items.data?.items ?? [])].reverse().map((doc) => rowOf(t, locale, doc));
  const failed = items.isError || add.isError;
  const onRetry = () => {
    if (add.isError) add.reset();
    else void items.refetch();
  };
  const onAddDocument = async () => {
    const file = await pickTextFile();
    if (!file || add.isPending) return;
    add.mutate({
      body: {
        type: 'document',
        kind: 'file',
        title: titleOfFile(file.name),
        text: file.text,
        source: sourceFor('file', file.name),
      },
    });
  };
  const onUndo = () => {
    if (!erased || add.isPending) return;
    add.mutate(
      { body: erased.again },
      {
        onSuccess: (answer) => {
          if (answer.item) router.push(`/more/brain/${answer.item.id}`);
        },
      },
    );
  };

  return (
    <KnowsView
      rows={rows}
      used={[]}
      erased={erased ? { id: erased.id, label: erased.label } : undefined}
      load={items.isPending || !moved ? 'loading' : failed ? 'error' : 'ready'}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/more'))}
      onRetry={onRetry}
      onOpen={(id) => router.push(`/more/brain/${id}`)}
      onAddFact={() => router.push('/more/brain/fact')}
      onAddDocument={canPickTextFile() ? () => void onAddDocument() : undefined}
      onUndo={onUndo}
      onDismiss={() => setErased(null)}
    />
  );
}
