import { useT } from '@buffcore/i18n/react';
import { SectionEmptyView } from '../../screens/SectionEmptyView.tsx';

/** Bringing people in from Stripe and asking who hasn't answered, until their changes (C-010 and the sends): it says they come next. */
export default function PeopleNext() {
  const t = useT();
  return (
    <SectionEmptyView
      title={t('app.people.title')}
      icon="users"
      headline={t('app.people.next.title')}
      body={t('app.people.next.body')}
    />
  );
}
