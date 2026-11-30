import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { ImportFileView } from '../../screens/ImportFileView.tsx';
import { ImportSourceView } from '../../screens/ImportSourceView.tsx';
import { useImportFile } from '../../screens/import.ts';
import { useStripeAccount } from '../../screens/stripe-import.ts';
import { useWorkspace } from '../../screens/use-workspace.ts';

/**
 * Bringing people in (C-008, C-009, C-010): where they are now, then, for a spreadsheet, the file and
 * what its columns mean, for Stripe, its own screen, and for the product's events, its key. "See what
 * will happen" goes to the review. A Watcher brings nobody in (C-125): the address goes back to People.
 */
export default function Import() {
  return useWorkspace().role === 'watcher' ? <Redirect href="/people" /> : <ImportFor />;
}

function ImportFor() {
  const [step, setStep] = useState<'source' | 'file'>('source');
  const { importId, ...file } = useImportFile();
  const stripe = useStripeAccount();
  const close = () => router.replace('/people');
  return step === 'source' ? (
    <ImportSourceView
      stripe={stripe}
      onClose={close}
      onSource={(source) =>
        source === 'spreadsheet'
          ? setStep('file')
          : router.push(source === 'events' ? '/people/sources' : '/people/import/stripe')
      }
    />
  ) : (
    <ImportFileView
      {...file}
      onBack={() => setStep('source')}
      onClose={close}
      onReview={() => router.push(`/people/import/${importId}`)}
    />
  );
}
