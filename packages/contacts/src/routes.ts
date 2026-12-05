import { handle } from '@buffcore/server';
import { answerFor, sendCheck, summaryOf } from './answers.ts';
import {
  addTag,
  audience,
  canSend,
  find,
  getConsent,
  getPerson,
  getSummary,
  isNotSpam,
  listDuplicates,
  markNotSpam,
  merge,
  recordConsent,
  removeTag,
  undoMerge,
  updatePerson,
  upsert,
} from './contract.ts';
import { duplicatesOf } from './duplicates.ts';
import {
  createEventSource,
  eventFacts,
  getEvents,
  hasSignUps,
  receiveEvent,
  revokeEventSource,
  sendTestEvent,
} from './event-contract.ts';
import { makeSource, stopSource } from './event-source.ts';
import { eventFactsOf, readEvents, receivedSignUps, sendTest, takeEvent } from './events.ts';
import {
  connectStripe,
  createImport,
  getImport,
  matchColumn,
  startImport,
} from './import-contract.ts';
import { matchOne, openImport, openStripe, readImport, startOne } from './imports.ts';
import { dismissKindSuggestion, getKinds, setKind, suggestKind } from './kind-contract.ts';
import { setKind as changeKind, dismissFor, kindsOf, suggestFor } from './kinds.ts';
import { mergePeople, undoMerge as undo } from './merge.ts';
import { markAddress, notSpamAnswer } from './not-spam.ts';
import { findPerson, pageOfPeople, personWithHints, summarize, upsertPerson } from './people.ts';
import { callerOf, writer } from './roles.ts';
import {
  beginStripe as begin,
  stopStripe as disconnect,
  readStripe,
  returnFromStripe,
} from './stripe-connect.ts';
import { beginStripe, getStripe, returnStripe, stopStripe } from './stripe-contract.ts';
import { stripeNumbersRoute } from './stripe-revenue-route.ts';
import { updatePerson as changePerson, tagPerson, untagPerson } from './tags.ts';
import {
  addTopic,
  changeTopic,
  getTopic,
  getTopics,
  removeTopic,
  restoreTopic,
} from './topic-contract.ts';
import { topicDetail, topicsSummary } from './topic-views.ts';
import { restoreTopic as bringBack, createTopic, dropTopic, editTopic } from './topics.ts';

// A watcher reads (`callerOf`); everything that changes a person asks `writer` for its own action (C-125).
export const routes = [
  stripeNumbersRoute,
  handle(audience, async ({ query }, ctx) => pageOfPeople(ctx, await callerOf(ctx), query)),

  handle(getSummary, async (_request, ctx) => summarize(ctx, await callerOf(ctx))),

  handle(getPerson, async ({ params }, ctx) =>
    personWithHints(ctx, await callerOf(ctx), params.id),
  ),

  handle(find, async ({ query }, ctx) => findPerson(ctx, await callerOf(ctx), query)),

  handle(isNotSpam, async ({ query }, ctx) => notSpamAnswer(ctx, await callerOf(ctx), query)),

  handle(markNotSpam, async ({ body }, ctx) =>
    markAddress(ctx, await writer(ctx, 'contacts.mark_not_spam'), body),
  ),

  handle(upsert, async ({ body }, ctx) =>
    upsertPerson(ctx, await writer(ctx, 'contacts.upsert'), body),
  ),

  handle(addTag, async ({ params, body }, ctx) =>
    tagPerson(ctx, await writer(ctx, 'contacts.add_tag'), params.id, body.tag),
  ),

  handle(updatePerson, async ({ params, body }, ctx) =>
    changePerson(ctx, await writer(ctx, 'contacts.update_person'), params.id, body),
  ),

  handle(removeTag, async ({ params }, ctx) =>
    untagPerson(ctx, await writer(ctx, 'contacts.remove_tag'), params.id, params.tag),
  ),

  // What a person is to the business (C-115): a member says it; Reach only suggests.
  handle(setKind, async ({ params, body }, ctx) =>
    changeKind(ctx, await writer(ctx, 'contacts.set_kind'), params.id, body.kind),
  ),

  handle(suggestKind, async ({ params, body }, ctx) =>
    suggestFor(ctx, await writer(ctx, 'contacts.suggest_kind'), params.id, body),
  ),

  handle(dismissKindSuggestion, async ({ params }, ctx) =>
    dismissFor(ctx, await writer(ctx, 'contacts.dismiss_kind_suggestion'), params.id),
  ),

  handle(getKinds, async ({ query }, ctx) => kindsOf(ctx, await callerOf(ctx), query)),

  handle(getConsent, async (_request, ctx) => summaryOf(ctx, await callerOf(ctx))),

  handle(canSend, async ({ query }, ctx) => sendCheck(ctx, await callerOf(ctx), query)),

  handle(recordConsent, async ({ params, body }, ctx) =>
    answerFor(ctx, await writer(ctx, 'contacts.record_consent'), params.id, body),
  ),

  // Her topics (C-059): who agreed to each, and the words she gives them.
  handle(getTopics, async (_request, ctx) => topicsSummary(ctx, await callerOf(ctx))),

  handle(getTopic, async ({ params }, ctx) => topicDetail(ctx, await callerOf(ctx), params.key)),

  handle(addTopic, async ({ body }, ctx) =>
    createTopic(ctx, await writer(ctx, 'contacts.add_topic'), body),
  ),

  handle(changeTopic, async ({ params, body }, ctx) =>
    editTopic(ctx, await writer(ctx, 'contacts.change_topic'), params.key, body),
  ),

  handle(removeTopic, async ({ params }, ctx) =>
    dropTopic(ctx, await writer(ctx, 'contacts.remove_topic'), params.key),
  ),

  handle(restoreTopic, async ({ params }, ctx) =>
    bringBack(ctx, await writer(ctx, 'contacts.restore_topic'), params.key),
  ),

  handle(createImport, async ({ body }, ctx) =>
    openImport(ctx, await writer(ctx, 'contacts.create_import'), body),
  ),

  handle(connectStripe, async (_request, ctx) =>
    openStripe(ctx, await writer(ctx, 'contacts.connect_stripe')),
  ),

  // Her own Stripe account (C-110): connect on Stripe's page, come back, read, disconnect.
  handle(getStripe, async (_request, ctx) => readStripe(ctx, await callerOf(ctx))),

  handle(beginStripe, async (_request, ctx) =>
    begin(ctx, await writer(ctx, 'contacts.begin_stripe')),
  ),

  handle(returnStripe, async ({ body }, ctx) =>
    returnFromStripe(ctx, await writer(ctx, 'contacts.return_stripe'), body),
  ),

  handle(stopStripe, async (_request, ctx) =>
    disconnect(ctx, await writer(ctx, 'contacts.stop_stripe')),
  ),

  handle(getImport, async ({ params }, ctx) =>
    readImport(ctx, await writer(ctx, 'contacts.get_import'), params.id),
  ),

  handle(matchColumn, async ({ params, body }, ctx) =>
    matchOne(ctx, await writer(ctx, 'contacts.match_column'), params.id, body),
  ),

  handle(startImport, async ({ params, body }, ctx) =>
    startOne(ctx, await writer(ctx, 'contacts.start_import'), params.id, body),
  ),

  // Her product's events (C-009): she makes the key and reads what arrived; the product sends with it.
  handle(eventFacts, async ({ query }, ctx) =>
    eventFactsOf(
      ctx,
      (await callerOf(ctx)).accountId,
      query.name,
      query.ids?.split(','),
      query.since,
    ),
  ),
  handle(hasSignUps, async (_request, ctx) => ({
    connected: await receivedSignUps(ctx, (await callerOf(ctx)).accountId),
  })),

  handle(getEvents, async ({ query }, ctx) => readEvents(ctx, await callerOf(ctx), query.limit)),

  handle(createEventSource, async ({ body }, ctx) =>
    makeSource(ctx, await writer(ctx, 'contacts.create_event_source'), body),
  ),

  handle(revokeEventSource, async (_request, ctx) =>
    stopSource(ctx, await writer(ctx, 'contacts.revoke_event_source')),
  ),

  handle(sendTestEvent, async (_request, ctx) =>
    sendTest(ctx, await writer(ctx, 'contacts.send_test_event')),
  ),

  handle(receiveEvent, async ({ body }, ctx) => takeEvent(ctx, body)),

  handle(listDuplicates, async (_request, ctx) => ({
    items: await duplicatesOf(ctx, (await callerOf(ctx)).accountId),
  })),

  handle(merge, async ({ params, body }, ctx) =>
    mergePeople(ctx, await writer(ctx, 'contacts.merge'), params.id, body.otherId),
  ),

  handle(undoMerge, async ({ params }, ctx) =>
    undo(ctx, await writer(ctx, 'contacts.undo_merge'), params.id),
  ),
];
