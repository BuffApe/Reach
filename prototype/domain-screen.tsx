/** Connect her own sending domain: the store's page mapped onto the view. */
import { type DomainState, DomainView } from '../apps/app/src/screens/DomainView.tsx';
import {
  recordsFor,
  type ServiceRecord,
  smtpProvider,
  WRONG_RECORD,
} from './data/domain-records.ts';
import { FROM_LOCAL, resendProvider, serverAddress } from './data/mail-from-you.ts';
import { workspace } from './data/maya.ts';
import { domain as sample } from './data/people.ts';
import { fromServer, seen } from './domain-store.ts';
import { receiveProps, sendersOf } from './receive-screen.ts';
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
  // What the email service gives (C-097): SES's records; Resend and a mail server give none, and
  // send only from their own address (C-139).
  const records = recordsFor(d.service);
  const service = d.service === 'resend' ? resendProvider : smtpProvider;
  // Signing's records share one step and one well (START-14), so each says only what it does.
  const purpose = (r: ServiceRecord) => t(`app.domain.purpose.${r.purpose}`);
  // Closing the server's page means she has seen where her mail goes from: Home moves on (C-144).
  const leave =
    fromServer(d) && state !== 'none' ? () => dispatch({ type: 'domain-seen' }) : c.go('more');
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
        found: seen(state, r.id, d.service),
      }))}
      wrongId={state === 'wrong' ? WRONG_RECORD : undefined}
      server={d.service === 'ses' ? undefined : { service, address: serverAddress }}
      // Mail goes from her shared hello@, each line with its name: the lines the routes have (C-139).
      sender={`${FROM_LOCAL}@${name || sample.name}`}
      from={sendersOf(page, name || sample.name, workspace.name)}
      load={c.load}
      offline={c.offline}
      onClose={leave}
      onRetry={c.onRetry}
      onName={(value) => dispatch({ type: 'domain-name', name: value })}
      onStart={() => dispatch({ type: 'domain-start' })}
      onCheck={() => dispatch({ type: 'domain-check' })}
      onSkip={() => dispatch({ type: 'domain-skip' })}
      onDone={leave}
      onCopy={(text) => {
        void navigator.clipboard?.writeText(text).catch(() => {});
      }}
      onShare={(text) => share(text, t('app.domain.title'))}
      receive={receiveProps(page, t, dispatch, c.locale)}
    />
  );
}
