// Milestone 2's scenes, from the three files that make them (people, import, domain), and the
// flows through them, in the order of the journeys.

import { csvReview } from './data/reviews.ts';
import type { Scene } from './scene-kit.ts';
import { aiDialFlows, aiDialScenes } from './scenes-ai-dial.ts';
import { aiRecordFlows, aiRecordScenes } from './scenes-ai-record.ts';
import { alertsFlows, alertsScenes, repliesScenes } from './scenes-alerts.ts';
import { balanceFlows, balanceScenes } from './scenes-balance.ts';
import { briefFlows, briefScenes } from './scenes-brief.ts';
import { domainScenes } from './scenes-domain.ts';
import { receiveFlows, receiveScenes } from './scenes-domain-receive.ts';
import { fieldsGrowFlows, fieldsGrowScenes } from './scenes-fields-that-grow.ts';
import { flowNewScenes } from './scenes-flow-new.ts';
import { flowsFlows, flowsScenes } from './scenes-flows.ts';
import { forwardFlows, forwardScenes } from './scenes-forward.ts';
import { gateFlows, gateScenes } from './scenes-gate.ts';
import { importScenes } from './scenes-import.ts';
import { joinFlows, joinScenes } from './scenes-join.ts';
import { kindsFlows, kindsScenes } from './scenes-kinds.ts';
import { knowsFlows, knowsScenes } from './scenes-knows.ts';
import { linesFlows, linesScenes } from './scenes-lines.ts';
import { listScenes } from './scenes-list.ts';
import { lookFlows, lookScenes } from './scenes-look.ts';
import { mailFromYouFlows, mailFromYouScenes } from './scenes-mail-that-comes-from-you.ts';
import { nudgeFlows, nudgeScenes } from './scenes-nudges.ts';
import { onceFlows, onceScenes } from './scenes-once.ts';
import { playbookFlows, playbookScenes } from './scenes-playbooks.ts';
import { privacyFlows, privacyScenes } from './scenes-privacy.ts';
import { productDataFlows, productDataScenes } from './scenes-product-data-in-emails.ts';
import { publicFlows, publicScenes } from './scenes-public.ts';
import { resultsFlows, resultsScenes } from './scenes-results.ts';
import { sendScenes } from './scenes-send.ts';
import { sendFlows } from './scenes-send-flows.ts';
import { sendOneFlows, sendOneScenes } from './scenes-send-one-email.ts';
import { sendAsFlows, sendAsScenes } from './scenes-sendas.ts';
import { splitFlows, splitScenes } from './scenes-split.ts';
import { starterFlows, starterScenes } from './scenes-starters.ts';
import { stripeFlows, stripeScenes } from './scenes-stripe.ts';
import { teamFlows, teamScenes } from './scenes-team.ts';
import { templateFlows, templateScenes } from './scenes-templates.ts';
import { timingFlows, timingScenes } from './scenes-timing-you-can-set.ts';
import { topicsFlows, topicsScenes } from './scenes-topics.ts';
import { waitlistFlows, waitlistPageScenes, waitlistScenes } from './scenes-waitlist.ts';
import { startFlowsFlows, startFlowsScenes } from './scenes-waitlist-and-payments-start-flows.ts';
import { welcomeFlows, welcomeScenes } from './scenes-welcome.ts';
import { workspacesFlows, workspacesScenes } from './scenes-workspaces.ts';

export const peopleScenes: Scene[] = [
  ...listScenes,
  ...importScenes,
  ...stripeScenes,
  ...kindsScenes,
  ...domainScenes,
  ...receiveScenes,
  ...splitScenes,
  ...linesScenes,
  ...forwardScenes,
  ...knowsScenes,
  ...aiDialScenes,
  ...aiRecordScenes,
  ...teamScenes,
  ...sendAsScenes,
  ...alertsScenes,
  ...privacyScenes,
  ...joinScenes,
  ...workspacesScenes,
  ...sendScenes,
  ...gateScenes,
  ...resultsScenes,
  ...repliesScenes,
  ...flowsScenes,
  ...flowNewScenes,
  ...playbookScenes,
  ...starterScenes,
  ...welcomeScenes,
  ...templateScenes,
  ...lookScenes,
  ...topicsScenes,
  ...publicScenes,
  ...balanceScenes,
  ...briefScenes,
  ...waitlistScenes,
  ...waitlistPageScenes,
  ...onceScenes,
  ...nudgeScenes,
  ...fieldsGrowScenes,
  ...mailFromYouScenes,
  ...productDataScenes,
  ...sendOneScenes,
  ...timingScenes,
  ...startFlowsScenes,
];

export const peopleFlows = [
  ...linesFlows,
  ...forwardFlows,
  ...receiveFlows,
  ...splitFlows,
  ...stripeFlows,
  ...kindsFlows,
  ...knowsFlows,
  ...aiDialFlows,
  ...aiRecordFlows,
  ...teamFlows,
  ...sendAsFlows,
  ...alertsFlows,
  ...privacyFlows,
  ...joinFlows,
  ...workspacesFlows,
  ...sendFlows,
  ...gateFlows,
  ...resultsFlows,
  ...flowsFlows,
  ...playbookFlows,
  ...starterFlows,
  ...welcomeFlows,
  ...templateFlows,
  ...lookFlows,
  ...topicsFlows,
  ...publicFlows,
  ...balanceFlows,
  ...briefFlows,
  ...waitlistFlows,
  ...onceFlows,
  ...nudgeFlows,
  ...fieldsGrowFlows,
  ...mailFromYouFlows,
  ...productDataFlows,
  ...sendOneFlows,
  ...timingFlows,
  ...startFlowsFlows,
  {
    key: 'bring-in-people',
    title: 'Bring in your people',
    steps: [
      { scene: 'home-update-next', caption: 'Home, after people and domain are in.' },
      { scene: 'import-source', caption: 'Where are your people now?' },
      { scene: 'spreadsheet-import', caption: 'We matched the columns; she fixes one.' },
      {
        scene: 'import-review',
        caption: 'Before anything changes: new, merged, unusable, consent.',
      },
      {
        scene: 'import-done',
        caption: `${csvReview.people} people are in; ${csvReview.blank} kept but not emailed.`,
      },
      { scene: 'contacts-and-merge', caption: 'Her people, with who agreed.' },
      { scene: 'person', caption: 'One person, with consent for each channel.' },
    ],
  },
  {
    key: 'odd-spreadsheet',
    title: 'A spreadsheet with odd columns',
    steps: [
      { scene: 'import-file-odd', caption: 'We say we could not find the emails.' },
      {
        scene: 'import-review',
        caption: `The ${csvReview.blank} who left it blank start as haven't answered; rows we cannot use are named.`,
      },
    ],
  },
  {
    key: 'connect-domain',
    title: 'Connect your own address',
    steps: [
      { scene: 'home-domain-next', caption: 'Home says what is next.' },
      { scene: 'sending-domain', caption: 'Three records, in plain words.' },
      { scene: 'domain-waiting', caption: 'Not seen yet: that is normal.' },
      { scene: 'domain-wrong', caption: 'An hour later, one record is wrong; we name it.' },
      { scene: 'domain-ready', caption: 'Ready: mail now goes from her own address.' },
    ],
  },
];
