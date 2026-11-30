/** The getting-started flow, full screen with no tabs: sign in, website, questions, what we understood, first email. */
import { formatMoney } from '@buffcore/i18n';
import { FirstEmailView } from '../apps/app/src/screens/FirstEmailView.tsx';
import { GetStartedView } from '../apps/app/src/screens/GetStartedView.tsx';
import { whenShort } from '../apps/app/src/screens/inbox-words.ts';
import { QuestionsView } from '../apps/app/src/screens/QuestionsView.tsx';
import { UnderstoodView } from '../apps/app/src/screens/UnderstoodView.tsx';
import { WebsiteView } from '../apps/app/src/screens/WebsiteView.tsx';
import { NOW } from './data/ledger.ts';
import { firstEmail, maya, siteReadCostCents, workspace } from './data/maya.ts';
import { JoinScreen } from './join-screen.tsx';
import { PublicScreen } from './public-screens.tsx';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';
import { WaitlistPageScreen } from './waitlist-page-screen.tsx';

export function StartScreen({ page, dispatch, c }: { page: Page; dispatch: Dispatch; c: Common }) {
  const { t, locale } = c;
  const offline = c.offline;
  const profile = page.profile;
  // Reading the website again from More › Your business: Close goes back there.
  const onClose = page.rereading ? c.go('business') : undefined;
  switch (page.screen) {
    case 'get-started':
      return (
        <GetStartedView
          step={page.getStarted.step}
          email={page.getStarted.email}
          code={page.getStarted.code}
          wrongCode={page.getStarted.wrongCode}
          resent={page.getStarted.resent}
          offline={offline}
          onResend={() => dispatch({ type: 'resend-code' })}
          onProvider={() => dispatch({ type: 'provider' })}
          onChooseEmail={() => dispatch({ type: 'choose-email' })}
          onEmail={(email) => dispatch({ type: 'email', email })}
          onSendCode={() => dispatch({ type: 'send-code' })}
          onCode={(code) => dispatch({ type: 'code', code })}
          onConfirm={() => dispatch({ type: 'confirm-code' })}
          onBack={() => dispatch({ type: 'signed-out' })}
        />
      );
    case 'website':
      return (
        <WebsiteView
          url={page.url}
          reading={page.reading || page.net === 'slow'}
          offline={offline}
          onClose={onClose}
          onUrl={(url) => dispatch({ type: 'url', url })}
          onRead={() => dispatch({ type: 'read-site' })}
          onNoWebsite={() => dispatch({ type: 'no-website' })}
        />
      );
    case 'questions':
      return (
        <QuestionsView
          {...page.answers}
          unreadable={page.unreadable}
          offline={offline}
          onClose={onClose}
          onBack={onClose ? undefined : c.go('website')}
          onName={(value) => dispatch({ type: 'answer', field: 'name', value })}
          onWhat={(value) => dispatch({ type: 'answer', field: 'what', value })}
          onWho={(value) => dispatch({ type: 'answer', field: 'who', value })}
          onVoice={(value) => dispatch({ type: 'answer', field: 'voice', value })}
          onDone={() => dispatch({ type: 'finish-questions' })}
        />
      );
    case 'understood':
      return profile ? (
        <UnderstoodView
          name={profile.businessName}
          line={profile.line}
          tone={profile.tone}
          questions={profile.questions}
          source={profile.source}
          readCost={formatMoney(locale, siteReadCostCents, 'USD')}
          offline={offline}
          onClose={onClose}
          onBack={onClose ? undefined : c.go('website')}
          onName={(value) => dispatch({ type: 'fix-profile', field: 'businessName', value })}
          onLine={(line) => dispatch({ type: 'fix-line', line })}
          onTone={(value) => dispatch({ type: 'fix-profile', field: 'tone', value })}
          onConfirm={() => dispatch({ type: 'confirm-profile' })}
        />
      ) : null;
    case 'first-email':
      return (
        <FirstEmailView
          subject={t('app.firstEmail.subject', {
            business: profile?.businessName ?? workspace.name,
          })}
          draft={`${t('app.firstEmail.draft', {
            business: profile?.businessName ?? workspace.name,
            line: profile?.line ?? '',
          })}\n\n${t('app.firstEmail.footer')}`}
          to={maya.email}
          cost={
            firstEmail.costCents === 0
              ? t('app.free')
              : formatMoney(locale, firstEmail.costCents, 'USD')
          }
          sentAt={
            page.firstEmail.sentAt
              ? whenShort(locale, page.firstEmail.sentAt, Date.parse(NOW), workspace.timeZone)
              : undefined
          }
          status={page.firstEmail.status}
          offline={offline}
          onSend={() => dispatch({ type: 'send-first-email' })}
          onChange={c.go('understood')}
          onDone={c.go('home')}
        />
      );
    case 'public-preferences':
    case 'public-confirmed':
      return <PublicScreen page={page} dispatch={dispatch} c={c} />;
    case 'join':
      return <JoinScreen page={page} dispatch={dispatch} c={c} />;
    case 'waitlist-page':
      return <WaitlistPageScreen page={page} dispatch={dispatch} c={c} />;
    default:
      return null;
  }
}
