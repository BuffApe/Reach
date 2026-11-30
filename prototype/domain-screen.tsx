/** Connect her own sending domain: the store's page mapped onto the view. */
import { type DomainState, DomainView } from '../apps/app/src/screens/DomainView.tsx';
import { recordsFor, type ServiceRecord, smtpProvider, wrongFor } from './data/domain-records.ts';
import { maya } from './data/maya.ts';
import { domain as sample } from './data/people.ts';
import { seen } from './domain-store.ts';
import { receiveProps } from './receive-screen.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';

/** Share the records as plain text: the share sheet on a phone, else an email she can address. */
function share(text: string, subject: string) {
  if (typeof navigator !== 'undefined' && 'share' in navigator) {
    void navigator.share({ title: subject, text }).catch(() => {});
    return;
  }
  window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
}

export function DomainScreen({ page, dispatch, c }: { page: Page; dispatch: Dispatch; c: Common }) {
  const { t } = c;
  const d = page.domain;
  const state: DomainState = d.status === 'skipped' ? 'none' : d.status;
  const name = d.name.trim();
  // What the email service gives (C-097): SES's records, or plain SMTP's two checks.
  const records = recordsFor(d.service);
  // Signing's records share one step and one well (START-14), so each says only what it does.
  const purpose = (r: ServiceRecord) => t(`app.domain.purpose.${r.purpose}`);
  return (
    <DomainView
      state={state}
      name={d.name}
      records={records.map((r) => ({
        id: r.id,
        purpose: purpose(r),
        type: r.type,
        name: r.name.replace(sample.name, name || sample.name),
        value: r.value,
        priority: r.priority,
        hint: r.value ? undefined : t('app.domain.spfHint'),
        found: seen(state, r.id, d.service),
      }))}
      wrongId={state === 'wrong' ? wrongFor(d.service) : undefined}
      provider={d.service === 'smtp' ? smtpProvider : undefined}
      sender={`${maya.firstName.toLowerCase()}@${name || sample.name}`}
      load={c.load}
      offline={c.offline}
      onClose={c.go('more')}
      onRetry={c.onRetry}
      onName={(value) => dispatch({ type: 'domain-name', name: value })}
      onStart={() => dispatch({ type: 'domain-start' })}
      onCheck={() => dispatch({ type: 'domain-check' })}
      onSkip={() => dispatch({ type: 'domain-skip' })}
      onDone={c.go('more')}
      onCopy={(text) => {
        void navigator.clipboard?.writeText(text).catch(() => {});
      }}
      onShare={(text) => share(text, t('app.domain.title'))}
      receive={receiveProps(page, t, dispatch, c.locale)}
    />
  );
}
