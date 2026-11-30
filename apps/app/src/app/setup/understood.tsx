import { useShell } from '@buffcore/app-shell';
import { formatMoney } from '@buffcore/i18n';
import { useLocale } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { Redirect, router } from 'expo-router';
import { editSite, getFirstEmail, getSite } from 'reach-extension/contract';
import { useState } from 'react';
import { UnderstoodView } from '../../screens/UnderstoodView.tsx';

type Field = 'businessName' | 'line' | 'tone';

/**
 * The understanding card (C-002, journey 1 step 3): what was understood, every value changeable in
 * place. What she changed is saved once, when she says it looks right, and she goes on to the
 * first email (C-004).
 */
export default function Understood() {
  const { api } = useShell();
  const { locale } = useLocale();
  const site = useRoute(api, getSite, {});
  // A changed word throws away the welcome draft written from the old ones, so it is read again.
  const save = useAction(api, editSite, [getSite.path, getFirstEmail.path]);
  const [edits, setEdits] = useState<Partial<Record<Field, string>>>({});
  if (site.isPending) return null;
  const profile = site.data?.profile;
  // Nothing was read or answered yet: back to the first step.
  if (!profile) return <Redirect href="/setup/website" />;

  const value = (field: Field) => edits[field] ?? profile[field];
  const set = (field: Field) => (text: string) => setEdits((now) => ({ ...now, [field]: text }));
  const done = () => router.replace('/setup/first-email');
  // Only a value she really changed is sent; a cleared field keeps what was understood.
  const changed = Object.fromEntries(
    (Object.entries(edits) as [Field, string][]).filter(
      ([field, text]) => text.trim() !== '' && text.trim() !== profile[field],
    ),
  );
  return (
    <UnderstoodView
      name={value('businessName')}
      line={value('line')}
      tone={value('tone')}
      questions={profile.questions}
      source={profile.source}
      readCost={formatMoney(locale, profile.readCostCents, 'USD')}
      onName={set('businessName')}
      onLine={set('line')}
      onTone={set('tone')}
      onBack={() => router.replace('/setup/website')}
      onConfirm={() => {
        if (save.isPending) return;
        if (Object.keys(changed).length === 0) return done();
        save.mutate({ body: changed }, { onSuccess: done });
      }}
    />
  );
}
