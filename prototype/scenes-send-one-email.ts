// Send one email from your product (C-137): Maya's app sends a password reset the moment someone
// asks for one, which no flow could know. Sources shows the call beside the event to copy; her
// Password reset has its own, with its variables as data, her key whole only right after she makes
// one; Tomas asks, her product sends his reset, Reach fills it and sends it from her line; it shows
// in his Recent at its hour, from your product (held until she adds money, with the way to Balance)
// and opens in Sent; Password reset counts it under Last sent. Her Receipt, which a flow already
// sends, says to call it only for what the flow doesn't cover; Monthly notes, a newsletter, has no
// call. Sample text, in English; the props are in `send-one-scene-props.ts`.
import { events as c009 } from './data/people.ts';
import { productSends, productWeek, tomasHeld, tomasReset } from './data/product-sends.ts';
import { byName } from './data/roster.ts';
import { one, type Scene } from './scene-kit.ts';
import {
  monthly,
  receipt,
  reset,
  resetApp,
  resetCounted,
  resetSent,
  sourcesSend,
  tomasBeside,
  tomasHeldPage,
  tomasPage,
} from './send-one-scene-props.ts';
import { sentScene } from './send-one-sent-scene.ts';
import type { SentKind } from './sent-by.ts';

const K = 'send-one-email';
const T = 'Send one email';
type Frame = 'tablet' | 'desktop';
const framed = (scene: Scene, frame: Frame): Scene => ({ ...scene, frame }) as Scene;
const by = (who: SentKind | null) => ({ type: 'inbox-sent-by', by: who }) as const;

export const sendOneScenes: Scene[] = [
  one(K, `${T} · the call on Sources, beside the event to copy`, 'EventsView', sourcesSend()),
  framed(
    one(`${K}-key`, `${T} · a key just made, whole in both examples`, 'EventsView', {
      ...sourcesSend(c009.madeKey),
      sendShown: 'fetch',
    }),
    'desktop',
  ),
  one(`${K}-template`, `${T} · Password reset’s own call`, 'ShellTemplateView', reset),
  framed(
    one(`${K}-app`, `${T} · a new key in the call, for her server`, 'ShellTemplateView', resetApp),
    'desktop',
  ),
  one(`${K}-sent`, `${T} · Tomas’s reset, filled in and counted`, 'ShellTemplateView', resetSent),
  one(`${K}-person`, `${T} · in Tomas’s Recent, from your product`, 'ShellPersonView', {
    ...tomasPage(tomasReset),
  }),
  framed(
    one(`${K}-person-desk`, `${T} · Tomas beside her people`, 'ShellPeopleView', {
      ...tomasBeside(tomasReset),
    }),
    'desktop',
  ),
  sentScene(
    `${K}-in-sent`,
    `${T} · Tomas’s reset open in Sent`,
    productWeek,
    byName('Tomas Rivera')?.id ?? '',
  ),
  // Sent keeps all of it (C-144): by who sent it, and opening Sent that way each time.
  sentScene(`${K}-sent-all`, `${T} · Sent keeps all of it, Sent by: Anyone`, productWeek),
  sentScene(`${K}-sent-team`, `${T} · Sent by: Your team`, productWeek, undefined, [by('team')]),
  sentScene(`${K}-sent-product`, `${T} · Sent by: Your product`, productWeek, undefined, [
    by('product'),
  ]),
  sentScene(`${K}-sent-default`, `${T} · Sent opens on Your product`, productWeek, undefined, [
    by('product'),
    { type: 'inbox-kind-menu', open: true },
    { type: 'inbox-sent-default' },
  ]),
  one(`${K}-held`, `${T} · held until she adds money`, 'ShellPersonView', {
    ...tomasHeldPage(tomasHeld),
  }),
  framed(
    one(
      `${K}-counted`,
      `${T} · Last sent, beside the templates`,
      'ShellTemplateView',
      resetCounted,
    ),
    'desktop',
  ),
  one(`${K}-receipt`, `${T} · Receipt, which its flow already sends`, 'ShellTemplateView', receipt),
  one(`${K}-marketing`, `${T} · a newsletter has no call`, 'ShellTemplateView', monthly),
];

const s = (scene: string, caption: string) => ({ scene: `${K}${scene}`, caption });

/** The story, from someone asking her app for a reset to the template counting it. */
export const sendOneFlows = [
  {
    key: K,
    title: 'Send one email from your product',
    steps: [
      s(
        '',
        'Maya’s app sends a password reset the moment someone asks, which no flow could know. Sources shows the call: the template, the person, the reset link, and what each email costs.',
      ),
      s(
        '-template',
        'She opens her Password reset. Send from your product has its own call, its variables as data.',
      ),
      s(
        '-app',
        'Her server needs the call with its key. She lost it, so she makes a new one, asked first, and the call carries it whole.',
      ),
      s(
        '-sent',
        'Tomas asks her app for a reset. Her product makes the call, and Reach fills in his name and link and sends it from support@lumennotes.example.',
      ),
      s(
        '-person',
        'It shows in Tomas’s Recent from your product, at the time Sent gives it. He still has one conversation.',
      ),
      s(
        '-in-sent',
        'The row opens it in Sent, From your product · Password reset, sent by her business: its mark, not a face.',
      ),
      s(
        '-sent-all',
        'Sent keeps everything sent, her team’s and her product’s. Sent by, at the top, shows only one of them.',
      ),
      s('-sent-team', 'Sent by: Your team shows only what Maya and Sam wrote.'),
      s(
        '-sent-product',
        'Sent by: Your product shows only her product’s emails, right under the bar.',
      ),
      s(
        '-sent-default',
        'At the bottom of the Sent by menu she checks Open Sent like this each time. Sent opens on her product’s emails until she unchecks it.',
      ),
      s(
        '-counted',
        `Password reset counts them under Last sent: ${productSends.length} from your product since Nov 14.`,
      ),
      s(
        '-held',
        'With her balance empty, it waits until she adds money, and Add money is right there.',
      ),
      s(
        '-receipt',
        'Her Receipt already goes out with its flow when someone pays, so the call is only for what that flow doesn’t cover.',
      ),
      s(
        '-marketing',
        'Monthly notes is a newsletter, so it has no call: one line says it goes out where consent is checked.',
      ),
    ],
  },
];
