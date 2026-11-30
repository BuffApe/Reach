import { useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { router, useLocalSearchParams } from 'expo-router';
import { forget, list as listItems, update } from 'knowledge-extension/contract';
import { useEffect, useRef, useState } from 'react';
import { KnowsItemView } from '../../../screens/KnowsItemView.tsx';
import { setErased } from '../../../screens/knows-erased.ts';
import { rowOf } from '../../../screens/knows-words.ts';

/**
 * One thing Reach knows (C-030): where it came from, her words for it, a way to change them and a
 * way to erase it. Erasing is for good and at once; the list she lands on offers Undo for a few
 * seconds, which puts the same words back.
 */
export default function BrainItem() {
  const { api } = useShell();
  const t = useT();
  const { locale } = useLocale();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const items = useRoute(api, listItems, { query: { type: 'document', limit: 100 } });
  const change = useAction(api, update, [listItems.path]);
  const erase = useAction(api, forget, [listItems.path]);
  const [draft, setDraft] = useState<string | undefined>();
  const leaving = useRef(false);

  const found = items.data?.items.find((doc) => doc.id === id);
  const row = found ? rowOf(t, locale, found) : undefined;
  // Not there (erased elsewhere, or never was): the list is the way on.
  const missing = Boolean(items.data) && !found;
  useEffect(() => {
    if (missing && !leaving.current) router.replace('/more/brain');
  }, [missing]);
  if (missing) return null;

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/more/brain');
  };
  const failed = items.isError || change.isError || erase.isError;
  const onRetry = () => {
    if (change.isError) change.reset();
    else if (erase.isError) erase.reset();
    else void items.refetch();
  };
  const onSave = () => {
    const text = (draft ?? '').trim();
    if (!found || text === '' || change.isPending) return;
    change.mutate({ params: { id }, body: { text } }, { onSuccess: () => setDraft(undefined) });
  };
  const onErase = () => {
    if (!found || !row || erase.isPending) return;
    erase.mutate(
      { body: { id } },
      {
        onSuccess: () => {
          setErased({
            label: row.label,
            again: {
              type: 'document',
              kind: found.kind ?? 'fact',
              title: found.title ?? '',
              text: found.text,
              source: found.source,
            },
          });
          leaving.current = true;
          back();
        },
      },
    );
  };

  return (
    <KnowsItemView
      label={row?.label ?? ''}
      text={row?.text ?? ''}
      source={row?.source ?? ''}
      from={row?.from ?? 'sentence'}
      draft={draft}
      load={items.isPending ? 'loading' : failed ? 'error' : 'ready'}
      onBack={back}
      onRetry={onRetry}
      onEdit={() => setDraft(found?.text ?? '')}
      onDraft={setDraft}
      onSave={onSave}
      onCancel={() => setDraft(undefined)}
      onErase={onErase}
    />
  );
}
