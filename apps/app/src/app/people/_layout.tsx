import { router, Slot, usePathname } from 'expo-router';
import { PeopleSection } from '../../screens/PeopleSection.tsx';
import { PeopleView } from '../../screens/PeopleView.tsx';
import { usePeopleList } from '../../screens/people.ts';
import { useOwner, useWorkspace } from '../../screens/use-workspace.ts';

/**
 * People (C-006): the list, and a person chosen from it. On a phone the person is pushed over the
 * list and has Back; on a tablet and a computer they sit beside it. The list and what was typed in
 * its search live here, so choosing someone doesn't empty the search. A Watcher reads (C-125): no
 * way to bring people in, and who does, with the Owner's face.
 */
export default function PeopleLayout() {
  const pathname = usePathname();
  const list = usePeopleList();
  const readOnly = useWorkspace().role === 'watcher';
  const owner = useOwner();
  const path = pathname.replace(/\/$/, '');
  const chosen = path !== '/people';
  return (
    <PeopleSection
      list={
        <PeopleView
          {...list}
          readOnly={readOnly}
          {...(readOnly && owner ? { owner } : {})}
          // The person open beside the list is the chosen row (a tablet or computer).
          chosen={path.split('/')[2]}
          onOpen={(id) => router.push(`/people/${id}`)}
          // Bringing people in: a spreadsheet (C-008), events (C-009) and Stripe (C-010).
          onImport={() => router.push('/people/import')}
          onConsent={() => router.push('/people/consent')}
          // Topics (C-059): what each person agreed to hear about.
          onTopics={() => router.push('/people/topics')}
        />
      }
      detail={chosen ? <Slot /> : undefined}
    />
  );
}
