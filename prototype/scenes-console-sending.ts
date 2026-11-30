// Sending health in the console (C-130): `/sending`, where Reach's staff see which workspace is
// hurting Reach's sending before Amazon SES reviews the whole account, and a workspace's Sending
// tab, where an Owner pauses or resumes it. New York's days; counts and rates only, never an
// address or a message's words.
import {
  BLUEBIRD_REASON,
  bluebirdResumed,
  FERNWOOD_REASON,
  fernwoodPaused,
  type SendingRec,
  SUPPORT_EMAIL,
  sending,
  sendingOf,
  sendingResumed,
  WEEK,
  ZONE,
} from './data/console-sending.ts';
import { type Scene, tap } from './scene-kit.ts';

const scene = (key: string, title: string, view: string, props: Record<string, unknown>) =>
  ({ key, title: `Console · ${title}`, surface: 'admin', view, props }) as Scene;

/** `/sending` over these workspaces. */
const page = (rows: readonly SendingRec[]) => ({ rows, range: WEEK, timeZone: ZONE, onOpen: tap });

/** The pause or resume dialog as staff fill it in: whose, what it holds, and who is told. */
const dialog = (
  mode: 'pause' | 'resume',
  row: SendingRec,
  reason: string,
  over: { tried?: boolean; failed?: boolean } = {},
) => ({
  mode,
  workspace: row.workspace,
  owner: row.owner,
  supportEmail: SUPPORT_EMAIL,
  ...(row.due ? { due: row.due } : {}),
  ...(mode === 'pause' && row.pause?.by === 'rule' ? { rulePaused: row.pause.on } : {}),
  reason,
  ...over,
  onReason: tap,
  onOk: tap,
  onMissing: tap,
  onCancel: tap,
});

/** A workspace's Sending tab on its page (C-128's frame), for an Owner unless told otherwise. */
const tab = (key: string, title: string, row: SendingRec, extra: Record<string, unknown> = {}) =>
  scene(key, `${row.workspace} · ${title}`, 'WorkspacePage', {
    name: row.workspace,
    tab: 'sending',
    sending: {
      row,
      range: WEEK,
      timeZone: ZONE,
      canPause: true,
      onPause: tap,
      onResume: tap,
      onDone: tap,
      ...extra,
    },
  });

const fernwood = sendingOf('Fernwood Yoga');
const bluebird = sendingOf('Bluebird Supply');
const granite = sendingOf('Granite Studio');
/** Why Rosa would hold Bluebird's pause as Reach's: its team could lift the rule's from Results. */
const BLUEBIRD_HOLD = 'Asked Elif to remove the old list first; holding sends until she has.';
/** The same week with nobody paused yet: Fernwood is the one near a level. */
const nonePaused = sending.filter((r) => !r.pause);

export const sendingScenes: Scene[] = [
  scene(
    'console-sending',
    'Sending, two paused and one near a level',
    'SendingView',
    page(sending),
  ),
  scene('console-sending-near', 'Sending, one near a level', 'SendingView', page(nonePaused)),
  scene(
    'console-sending-healthy',
    'Sending, all healthy',
    'SendingView',
    page(nonePaused.filter((r) => r !== fernwood)),
  ),
  scene('console-sending-empty', 'Sending, nothing sent yet', 'SendingView', page([])),
  scene(
    'console-sending-resumed',
    'Sending, resumed and still over a level',
    'SendingView',
    page(sendingResumed),
  ),
  tab('console-workspace-sending', 'Sending', sendingOf('Kettle & Crumb')),
  tab('console-workspace-sending-near', 'Sending, near a level', fernwood),
  tab('console-workspace-sending-held', 'Sending, a send held for cost', sendingOf('Harbor Bikes')),
  tab('console-workspace-sending-paused-staff', 'Sending, paused by Reach', granite),
  tab('console-workspace-sending-paused-rule', 'Sending, paused by the bounce rule', bluebird),
  tab('console-workspace-sending-not-owner', 'Sending, for staff who aren’t Owners', granite, {
    canPause: false,
  }),
  tab('console-sending-pause-no-reason', 'Pause, before saying why', fernwood, {
    dialog: dialog('pause', fernwood, '', { tried: true }),
  }),
  tab('console-sending-pause', 'Pause, with a reason', fernwood, {
    dialog: dialog('pause', fernwood, FERNWOOD_REASON),
  }),
  tab('console-sending-pause-failed', 'Pause, when saving it failed', fernwood, {
    dialog: dialog('pause', fernwood, FERNWOOD_REASON, { failed: true }),
  }),
  tab('console-sending-pause-rule', 'Pause as Reach’s, over the bounce rule’s', bluebird, {
    dialog: dialog('pause', bluebird, BLUEBIRD_HOLD),
  }),
  tab('console-workspace-sending-paused-now', 'Sending, just paused', fernwoodPaused, {
    done: 'paused',
  }),
  tab('console-sending-resume', 'Resume, after the bounce rule', bluebird, {
    dialog: dialog('resume', bluebird, BLUEBIRD_REASON),
  }),
  tab('console-workspace-sending-resumed', 'Sending, resumed', bluebirdResumed, {
    done: 'resumed',
  }),
];

export const sendingFlows = [
  {
    key: 'staff-pause-a-workspace',
    title: 'Staff pause a workspace’s sending',
    steps: [
      {
        scene: 'console-sending-near',
        caption: 'Fernwood Yoga is near the spam level: marked, and first.',
      },
      {
        scene: 'console-workspace-sending-near',
        caption: 'Its tab says which level and how near, then the week by day beside SES’s levels.',
      },
      {
        scene: 'console-sending-pause-no-reason',
        caption: 'Rosa presses Pause before saying why: the audit keeps a reason, so it asks.',
      },
      {
        scene: 'console-sending-pause',
        caption:
          'It names Thursday’s update and its people, what still goes, who is told, and that only an Owner here resumes it.',
      },
      {
        scene: 'console-sending-pause-failed',
        caption: 'If saving it fails, nothing changed, and the dialog says so.',
      },
      {
        scene: 'console-workspace-sending-paused-now',
        caption: 'Paused, as a held line: who, when, why and what waits; an Owner resumes it here.',
      },
      {
        scene: 'home-fernwood-paused-by-reach',
        caption:
          'Daniel’s Home at Fernwood Yoga: Reach’s team paused your sending, and Write to us opens a mail to Reach’s support.',
      },
    ],
  },
  {
    key: 'bounce-rule-paused-a-workspace',
    title: 'The bounce rule paused a workspace',
    steps: [
      {
        scene: 'console-sending',
        caption: 'Paused first: Granite Studio by Rosa, Bluebird Supply by the bounce rule.',
      },
      {
        scene: 'console-workspace-sending-paused-rule',
        caption:
          'An old list: the rule paused it on that send’s own numbers, and its update waits.',
      },
      {
        scene: 'console-sending-pause-rule',
        caption:
          'Its team could lift the rule’s pause from Results; Rosa can make it Reach’s instead.',
      },
      {
        scene: 'console-sending-resume',
        caption:
          'Elif cleaned the list. Resuming sends the update that waited since Saturday; the bounced addresses stay stopped.',
      },
      {
        scene: 'console-workspace-sending-resumed',
        caption: 'Resumed. The week’s numbers stay as they were: they still count.',
      },
      {
        scene: 'console-sending-resumed',
        caption:
          'Back on the list, over the bounce level and sending: the one red chip, since the rule won’t judge that send again.',
      },
    ],
  },
  {
    key: 'staff-read-sending',
    title: 'Staff read a workspace’s sending',
    steps: [
      { scene: 'console-sending-healthy', caption: 'A quiet week: nothing paused, nothing near.' },
      {
        scene: 'console-workspace-sending',
        caption: 'Kettle & Crumb by day: what went, and who the gate held and why.',
      },
      {
        scene: 'console-workspace-sending-held',
        caption: 'Harbor Bikes’ next newsletter is held whole until money is added.',
      },
      {
        scene: 'console-workspace-sending-not-owner',
        caption: 'Support staff see it all, and why there’s no Resume.',
      },
      { scene: 'console-sending-empty', caption: 'Before anyone sends, the page says so.' },
    ],
  },
];
