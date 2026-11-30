import { router, useLocalSearchParams } from 'expo-router';
import { ImportReviewView } from '../../../screens/ImportReviewView.tsx';
import { useImportReview } from '../../../screens/import.ts';

/**
 * What bringing a file's or Stripe's people in will do, and then what it did (C-008, C-010). Back goes
 * to the columns, or to Stripe, and once they are in, "See your people" goes to the list.
 */
export default function ImportReview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const view = useImportReview(id);
  return (
    <ImportReviewView
      {...view}
      onBack={() =>
        router.replace(view.source === 'stripe' ? '/people/import/stripe' : '/people/import')
      }
      onClose={() => router.replace('/people')}
      onPeople={() => router.replace('/people')}
      onMore={() => router.replace('/people/import')}
    />
  );
}
