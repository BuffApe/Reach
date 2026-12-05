/** Bringing people in: the chooser, the spreadsheet, Stripe, events and the review. */
import { EventsView } from '../apps/app/src/screens/EventsView.tsx';
import { propertyRows } from '../apps/app/src/screens/events-example.ts';
import { ImportFileView } from '../apps/app/src/screens/ImportFileView.tsx';
import { ImportReviewView } from '../apps/app/src/screens/ImportReviewView.tsx';
import { ImportSourceView } from '../apps/app/src/screens/ImportSourceView.tsx';
import { whenShort } from '../apps/app/src/screens/inbox-words.ts';
import { StripeView } from '../apps/app/src/screens/StripeView.tsx';
import { NOW } from './data/ledger.ts';
import { workspace } from './data/maya.ts';
import { events, type Field, sheet, tags } from './data/people.ts';
import { lastEvents } from './data/product-data.ts';
import { stripeReview } from './data/reviews.ts';
import { stripeAccount } from './data/stripe.ts';
import { flowsNow } from './flow-now.ts';
import { emailFound, reviewFor } from './people-store.ts';
import { exampleOf, startingOf, startsOf } from './product-data-props.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { sourcesCallNow } from './send-one-now.ts';
import { costOf } from './send-one-props.ts';
import type { Page } from './store.ts';
import { paymentsShown } from './stripe-payments-props.ts';
import { keptFromStripe, stripeStatus } from './stripe-props.ts';

const FIELDS: readonly Field[] = ['email', 'name', 'phone', 'signedUp', 'consent', 'none'];
type Props = { page: Page; dispatch: Dispatch; c: Common };

export function ImportSourceScreen({ page, dispatch, c }: Props) {
  return (
    <ImportSourceView
      stripe={page.stripe.status === 'connected' ? stripeAccount.name : undefined}
      load={c.load}
      offline={c.offline}
      onClose={c.go('people')}
      onRetry={c.onRetry}
      onSource={(source) => dispatch({ type: 'people-source', source })}
    />
  );
}

export function ImportFileScreen({ page, dispatch, c }: Props) {
  const { t, fmt } = c;
  const p = page.people;
  return (
    <ImportFileView
      file={p.file ?? undefined}
      rows={p.file ? t('app.file.rows', { n: fmt(reviewFor(p).rows) }) : undefined}
      columns={p.columns.map((col) => ({
        header: col.header,
        sample: col.sample,
        field: col.field,
        fieldLabel: t(`app.field.${col.field}`),
        matched: col.field !== 'none',
      }))}
      fields={FIELDS.map((f) => ({ id: f, label: t(`app.field.${f}`) }))}
      editing={p.editing ?? undefined}
      emailMissing={Boolean(p.file) && !emailFound(p.columns)}
      load={c.load}
      offline={c.offline}
      onBack={c.go('import')}
      onClose={c.go('people')}
      onRetry={c.onRetry}
      onPick={() => dispatch({ type: 'people-file', file: sheet.file })}
      onEdit={(header) => dispatch({ type: 'people-edit', header })}
      onCloseEdit={() => dispatch({ type: 'people-edit', header: null })}
      onMatch={(header, field) => dispatch({ type: 'people-match', header, field: field as Field })}
      onReview={() => dispatch({ type: 'people-review' })}
    />
  );
}

export function ImportReviewScreen({ page, dispatch, c }: Props) {
  const { t, fmt } = c;
  const p = page.people;
  const r = reviewFor(p);
  return (
    <ImportReviewView
      source={p.source === 'stripe' ? 'stripe' : 'spreadsheet'}
      rows={fmt(r.rows)}
      people={fmt(r.people)}
      merged={fmt(r.merged)}
      unusable={r.unusable.map((u) => ({
        // A Stripe customer by name; a spreadsheet row by its number.
        row: u.name ?? t('app.review.row', { n: fmt(u.row) }),
        reason: t(`app.reason.${u.reason}`),
      }))}
      unusableCount={fmt(r.unusable.length)}
      tag={p.source === 'stripe' ? tags[1] : tags[0]}
      said={r.said > 0 ? fmt(r.said) : undefined}
      blank={fmt(r.blank)}
      noQuestion={r.blank === 0}
      answer={p.answer}
      where={p.where}
      done={p.done !== null}
      agreedAfter={fmt(p.consent.email.agreed)}
      waitingAfter={fmt(p.consent.email.unknown)}
      load={c.load}
      offline={c.offline}
      onBack={c.go(p.source === 'stripe' ? 'stripe' : 'import-file')}
      onClose={c.go('people')}
      onRetry={c.onRetry}
      onAnswer={(answer) => dispatch({ type: 'people-answer', answer })}
      onWhere={(where) => dispatch({ type: 'people-where', where })}
      onImport={() => dispatch({ type: 'people-import' })}
      onPeople={c.go('people')}
      onMore={() => dispatch({ type: 'people-again' })}
    />
  );
}

export function StripeScreen({ page, dispatch, c }: Props) {
  const s = page.stripe;
  const review = () => {
    dispatch({ type: 'people-source', source: 'stripe' });
    dispatch({ type: 'people-review' });
  };
  return (
    <StripeView
      status={stripeStatus(s)}
      account={stripeAccount.name}
      customers={c.fmt(stripeReview.rows)}
      readAt={
        s.readAt ? whenShort(c.locale, s.readAt, Date.parse(NOW), workspace.timeZone) : undefined
      }
      kept={keptFromStripe(page)}
      load={c.load}
      offline={c.offline}
      onBack={c.go('import')}
      onClose={c.go('people')}
      onRetry={c.onRetry}
      onConnect={() => dispatch({ type: 'stripe-connect' })}
      onReview={() => {
        dispatch({ type: 'stripe-seen' });
        review();
      }}
      // Each read is a new import with its review (C-010): nobody is added before she says so.
      onRead={() => {
        dispatch({ type: 'stripe-read' });
        review();
      }}
      onDisconnect={() => dispatch({ type: 'stripe-disconnect' })}
      payments={paymentsShown(page, c, dispatch)}
    />
  );
}

/**
 * The last events as rows: a test she sent, then what her product sent, each with what it carried
 * (C-135).
 */
function eventRows(page: Page, c: Common) {
  const { t, locale } = c;
  const p = page.people;
  const shown = [...(p.testSent ? [events.test] : []), ...(p.live ? lastEvents : [])];
  return shown.map((e) => ({
    id: e.id,
    name: e.name.replaceAll('_', ' '),
    detail:
      'consent' in e && e.consent
        ? t('app.events.detail', {
            who: e.id === events.test.id ? t('app.events.testWho') : e.who,
            // What the event said about email, as the person's record keeps it.
            state: t(
              e.consent === 'email: agreed'
                ? 'app.consent.agreed'
                : e.consent === 'email: stopped'
                  ? 'app.consent.stopped'
                  : 'app.consent.unknown',
            ).toLocaleLowerCase(locale),
          })
        : e.who,
    // Whom it was about, as a face (C-135); a test is about nobody.
    ...(e.id === events.test.id ? {} : { face: { name: e.who } }),
    time: whenShort(locale, e.at, Date.parse(NOW), workspace.timeZone),
    test: e.id === events.test.id,
    properties: 'properties' in e ? propertyRows(t, locale, e.properties) : undefined,
  }));
}

export function EventsScreen({ page, dispatch, c }: Props) {
  const { t, locale } = c;
  const p = page.people;
  return (
    <EventsView
      hasSource={p.eventSource}
      source={events.source}
      keyText={t('app.events.keyLine', {
        hint: events.hint,
        date: new Intl.DateTimeFormat(locale, {
          month: 'short',
          day: 'numeric',
          timeZone: workspace.timeZone,
        }).format(Date.parse(events.madeAt)),
      })}
      ingest={events.ingest}
      events={eventRows(page, c)}
      example={exampleOf()}
      send={sourcesCallNow(page, c)}
      sendCost={costOf(c.locale)}
      starts={p.live ? startsOf(lastEvents, startingOf(flowsNow(page))) : undefined}
      onFlow={(id) => dispatch({ type: 'flows-open', id })}
      onTemplate={(id) => dispatch({ type: 'tpl-open', id })}
      load={c.load}
      offline={c.offline}
      onBack={c.go('import')}
      onClose={c.go('people')}
      onRetry={c.onRetry}
      onCreate={() => dispatch({ type: 'people-key' })}
      onNewKey={() => dispatch({ type: 'people-key' })}
      onCopy={(text) => void navigator.clipboard?.writeText(text).catch(() => {})}
      onTest={() => dispatch({ type: 'people-test' })}
      onPeople={c.go('people')}
    />
  );
}
