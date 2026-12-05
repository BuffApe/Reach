// The props behind C-135's scenes, "Your product's data in every email": her product's Sources
// page, her template for upgrades and the flow that sends it, built with the app's English words
// (`product-data-props.ts`) from the sample in `data/product-data.ts`. Sample text, in English.
import { createI18n } from '@buffcore/i18n';
import en from '../apps/app/src/i18n/en.ts';
import { perEmail } from './data/facts.ts';
import { LINES, sampleFlows } from './data/flows.ts';
import { workspace } from './data/maya.ts';
import { events as c009 } from './data/people.ts';
import { type ProductEvent, thanks } from './data/product-data.ts';
import {
  exampleFor,
  exampleOf,
  pickerOf,
  rowsOf,
  type SentTemplate,
  type StartingFlow,
  startingOf,
  startsOf,
  variablesFor,
  type Words,
} from './product-data-props.ts';
import { tap } from './scene-kit.ts';
import { audienceFor, costOf, offNote, sendLines, sendOpen, step } from './scenes-flow-parts.ts';
import { rows as flowRows } from './scenes-flows.ts';
import { groups } from './scenes-template-rows.ts';
import { template } from './scenes-templates.ts';

export const w: Words = {
  t: createI18n({ catalogs: [{ en }], locale: 'en' }).forLocale('en'),
  locale: 'en',
};
const { t } = w;

/** "4 minutes ago", as the live screens say when her product last told us something. */
export const ago = (minutes: number) =>
  new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(-minutes, 'minute');

/** Her flows as Sources reads them, with hers for upgrades on or off. */
const starting = (upgradeOn: boolean): StartingFlow[] => [
  ...startingOf(sampleFlows()),
  { id: thanks.flow, name: thanks.flowName, event: 'upgraded', on: upgradeOn },
];

const made = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  timeZone: workspace.timeZone,
}).format(Date.parse(c009.madeAt));

/** Her template for upgrades, as her flow sends it once it is on. */
const thanksSent: SentTemplate = {
  id: thanks.id,
  name: thanks.name,
  text: `${thanks.subject} ${thanks.body}`,
  fallbacks: thanks.fallbacks,
  event: 'upgraded',
  since: thanks.onAt,
};

/**
 * Sources (`/people/sources`): her key, the event to copy, the last events (an upgrade's email
 * that waits said on its row once her flow is on) and what each starts.
 */
export const sources = (list: readonly ProductEvent[], upgradeOn: boolean) => ({
  hasSource: true,
  source: c009.source,
  keyText: t('app.events.keyLine', { hint: c009.hint, date: made }),
  ingest: c009.ingest,
  events: rowsOf(w, list, upgradeOn ? [thanksSent] : []),
  example: exampleOf(),
  starts: startsOf(list, starting(upgradeOn)),
  onCreate: tap,
  onNewKey: tap,
  onCopy: tap,
  onTest: tap,
  onPeople: tap,
  onFlow: tap,
  onTemplate: tap,
});

/** Her words with each variable that has a value (or a fallback) filled, as the subject arrives. */
const filled = (text: string, vars: ReturnType<typeof variablesFor>) =>
  text.replace(/\{([^{}]+)\}/g, (all, name: string) => {
    const v = vars.find((x) => x.name === name.trim() && x.state === 'filled');
    return v?.value || all;
  });

/** Her template for upgrades (`/flows/templates/[id]`), filled from the newest upgrade in `list`. */
export function thanksTemplate(list: readonly ProductEvent[]) {
  const event = exampleFor(list, 'upgraded');
  const variables = variablesFor(
    w,
    `${thanks.subject} ${thanks.body}`,
    thanks.fallbacks,
    list,
    'upgraded',
  );
  return {
    ...template,
    name: thanks.name,
    subject: thanks.subject,
    body: thanks.body,
    variables,
    line: thanks.line,
    facts: {
      who: t('app.tpl.who.product'),
      link: t('app.tpl.link.on', { when: ago(2) }),
      connected: true,
      cost: t('app.tpl.cost.plain'),
    },
    usedBy: thanks.flowName,
    saveNote: t('app.tpl.saveNote.product', { flows: thanks.flowName }),
    versions: [{ n: 1, at: 'Nov 18, 2026', current: true }],
    previewSubject: filled(thanks.subject, variables),
    previewFrom: event
      ? t('app.tpl.previewFrom', {
          who: event.who,
          event: event.name,
          time: new Intl.DateTimeFormat('en', {
            timeStyle: 'short',
            timeZone: workspace.timeZone,
          }).format(Date.parse(event.at)),
        })
      : undefined,
    picker: pickerOf(w, list, 'upgraded'),
    onInsert: tap,
    onVariableFallback: tap,
    changed: false,
  };
}

/**
 * The same template while she writes it (`/flows/templates/new`): no flow uses it yet, and, not
 * saved yet, it has no versions and nothing to test.
 */
export const writing = (list: readonly ProductEvent[]) => ({
  ...thanksTemplate(list),
  onName: tap,
  purposes: ['sales', 'newsletter', 'transactional', 'support', 'updates'].map((id) => ({
    id,
    label: t(`app.tpl.purpose.${id}`),
  })),
  purpose: 'transactional',
  onPurpose: tap,
  lines: LINES.map((l) => ({ id: l, label: l })),
  onLine: tap,
  firstSave: true,
  writing: true,
  changed: true,
  usedBy: t('app.tpl.usedBy.none'),
  saveNote: t('app.tpl.saveNote.new'),
  versions: [],
});

/** The templates beside it on a computer: hers for upgrades among the receipts, codes and resets. */
export const templateDesk = {
  groups: groups.map((g) =>
    g.purpose === 'transactional'
      ? {
          ...g,
          rows: [
            {
              id: thanks.id,
              name: thanks.name,
              last: `Your product starts it · Not sent yet · used by ${thanks.flowName}`,
            },
            ...g.rows,
          ],
        }
      : g,
  ),
  onOpen: tap,
  onNew: tap,
  open: thanks.id,
};

/** The Send step's sheet: one choice, hers for upgrades first, then the emails Reach wrote; the line. */
export const sendSheet = (line = thanks.line) =>
  sendOpen(thanks.id, line, [{ id: thanks.id, name: thanks.name }]);

const opening =
  'Thanks for upgrading to {plan}, {first name}. Your receipt for {order total} is below.';
/** Her flow's two steps: her product says someone upgraded, then her template goes. */
export const upgradeSteps = (line = thanks.line) => [
  step('when', 'when', 'Your product says someone upgraded', { detail: 'Your product tells us' }),
  step('mail', 'do', `Send ${thanks.name}`, sendLines(thanks.subject, opening, line), {
    canPreview: true,
  }),
];

const callbacks = {
  onToggle: tap,
  onSource: tap,
  onPeople: tap,
  onStep: tap,
  onCloseStep: tap,
  onPreview: tap,
  onMove: tap,
  onRemove: tap,
  onUndo: tap,
  onDismissRemoved: tap,
  onAdd: tap,
};

/** Her flow for upgrades (`/flows/[id]`), off and new: nobody has been in it. */
export const upgradeFlow = {
  ...callbacks,
  name: thanks.flowName,
  state: 'off',
  summary: `Anyone your product says upgraded · about ${perEmail('en-US')} an email · every send checked`,
  source: `From your product: when someone upgrades, last one ${ago(4)}`,
  connected: true,
  exit: 'Stops after the thank-you',
  counts: 'In it now 0 · Finished 0 · Replied 0',
  cost: costOf(0),
  audience: audienceFor(thanks.flow, true),
  offNote: offNote(0),
  steps: upgradeSteps(),
};

/** The flows beside it on a computer, hers for upgrades last and off. */
export const flowDesk = {
  rows: [
    ...flowRows,
    {
      id: thanks.flow,
      name: thanks.flowName,
      recipe: `Your product says someone upgraded · Send ${thanks.name}`,
      state: 'off',
    },
  ],
  onOpen: tap,
  onNew: tap,
  onTemplates: tap,
  open: thanks.flow,
};
