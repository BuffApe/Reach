import { useShell } from '@buffcore/app-shell';
import { formatMoney } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { router } from 'expo-router';
import { draftFirstEmail, getFirstEmail, sendFirstEmail } from 'reach-extension/contract';
import { useEffect, useRef, useState } from 'react';
import { FirstEmailView } from '../../screens/FirstEmailView.tsx';
import { whenShort } from '../../screens/inbox-words.ts';

/**
 * The first email to herself (C-004, journey 1 step 4): the welcome Reach wrote, with its subject,
 * its footer and "Free", and one tap to send it to her own address. The draft is written the first
 * time she gets here (the AI, or the plain welcome); a send that doesn't go through says so and can
 * be tried again, with nothing charged either way.
 */
export default function FirstEmail() {
  const { api } = useShell();
  const t = useT();
  const { locale } = useLocale();
  const current = useRoute(api, getFirstEmail, {});
  const draft = useAction(api, draftFirstEmail, [getFirstEmail.path]);
  const send = useAction(api, sendFirstEmail, [getFirstEmail.path]);
  const [failed, setFailed] = useState(false);
  // What the send answered, until the refetched first email says it was sent too.
  const [justSent, setJustSent] = useState<NonNullable<typeof current.data>['firstEmail']>(null);
  const asked = useRef(false);

  // Nothing drafted yet: write it once. Without an understood business there is nothing to write from.
  const none = !current.isPending && current.data?.firstEmail === null;
  useEffect(() => {
    if (!none || asked.current) return;
    asked.current = true;
    draft.mutate({ body: {} }, { onError: () => router.replace('/setup/website') });
  }, [none, draft]);

  const email = current.data?.firstEmail;
  if (!email) return null;
  // "Sent" until the message's row says a provider reported delivery (C-107); never "Delivered" before.
  const shown = email.sentAt ? email : (justSent ?? email);
  const sentOn = shown.sentAt;
  const status = sentOn
    ? (shown.delivery ?? 'sent')
    : send.isPending
      ? 'sending'
      : failed
        ? 'failed'
        : 'draft';
  const onSend = () => {
    if (send.isPending) return;
    setFailed(false);
    send.mutate(
      { body: {} },
      {
        onSuccess: (answer) =>
          answer.status === 'sent' ? setJustSent(answer.firstEmail) : setFailed(true),
        onError: () => setFailed(true),
      },
    );
  };
  return (
    <FirstEmailView
      subject={email.subject}
      draft={`${email.draft}\n\n${email.footer}`}
      to={email.to}
      cost={email.costCents === 0 ? t('app.free') : formatMoney(locale, email.costCents, 'USD')}
      // Short, as the inbox says a time (START-23): today's is the hour.
      sentAt={sentOn ? whenShort(locale, sentOn, Date.now()) : undefined}
      status={status}
      onSend={onSend}
      onChange={() => router.push('/setup/understood')}
      onDone={() => router.replace('/')}
    />
  );
}
