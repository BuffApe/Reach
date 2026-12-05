import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { threadPath } from '../../screens/inbox-paths.ts';
import { productAt } from '../../screens/inbox-product.ts';
import { PersonView } from '../../screens/PersonView.tsx';
import { usePerson } from '../../screens/people.ts';
import { usePersonRecent } from '../../screens/person-recent.ts';
import { useSize } from '../../screens/size.tsx';
import { useWorkspace } from '../../screens/use-workspace.ts';

/**
 * One person (C-006), beside the list on a tablet and pushed over it on a phone, with Back. Someone
 * who was merged into another is opened as the person they became. A Watcher reads (C-125): no kind
 * picker, no suggestion to answer and no Merge them. The grid's Ask waits, as the topic's ask does,
 * until an ask can really go. Their newest conversations open in the inbox.
 */
export default function Person() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const size = useSize();
  const person = usePerson(id);
  const readOnly = useWorkspace().role === 'watcher';
  const { personId, ...view } = person;
  const { recent, since } = usePersonRecent(personId);
  useEffect(() => {
    if (personId && personId !== id) router.replace(`/people/${personId}`);
  }, [personId, id]);
  return (
    // Her face's hue is drawn from her name, the same on every screen: contacts keeps no color.
    // Email and Note write in her conversation, which the inbox brings; until then they don't show.
    <PersonView
      {...view}
      since={since}
      recent={
        recent
          ? {
              ...recent,
              // Her product's email opens where sent mail is read (C-137); a conversation in the inbox.
              onOpen: (open) =>
                router.push(productAt(open) ? threadPath(open, 'sent') : `/inbox/${open}`),
              onAddMoney: () => router.push('/balance/add'),
            }
          : undefined
      }
      readOnly={readOnly}
      onBack={
        size === 'phone'
          ? () => (router.canGoBack() ? router.back() : router.replace('/people'))
          : undefined
      }
    />
  );
}
