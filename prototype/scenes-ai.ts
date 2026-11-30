// The AI's sort and drafts (C-022, journeys 3 and 10) on /inbox/[id]: what it sorted each mail as
// with how sure, why and its cost; its draft, on Suggest for every kind until the dial (C-075),
// which "Use this draft" puts in her reply and only her own Send sends; billing and angry mail
// drafted the same way; not sure; Sam answering first; a mail that gives it orders; who a mail is
// for, in For me too; a kind
// for someone New; a follow-up when a reminder is due; what it filed and where; and the AI off,
// writing, offline and failed; on a phone, a tablet and a computer.
import type { Scene } from './scene-kit.ts';
import { inboxScene as at } from './scenes-inbox-kit.ts';

const K = 'ai-sort-and-draft';
const T = 'AI sort and draft';

const phone: Scene[] = [
  at(K, `${T} · a sales lead, its draft to use`, K),
  at(`${K}-list`, `${T} · Shared, each mail sorted`, `${K}-list`),
  at(`${K}-for-me`, `${T} · For me, with “For you?”`, `${K}-for-me`),
  at(`${K}-why`, `${T} · how sure, why and the cost`, `${K}-why`),
  at(`${K}-for-maya`, `${T} · for Maya, taken`, `${K}-for-maya`),
  at(`${K}-used`, `${T} · the draft in her reply`, `${K}-used`),
  at(`${K}-edit`, `${T} · edit first, the words hers`, `${K}-edit`),
  at(`${K}-sent`, `${T} · sent by her Send`, `${K}-sent`),
  at(`${K}-remembered`, `${T} · sent, and remembered`, `${K}-remembered`),
  at(`${K}-billing`, `${T} · billing, a draft to use`, `${K}-billing`),
  at(`${K}-unsure`, `${T} · not sure, hers to write`, `${K}-unsure`),
  at(`${K}-angry`, `${T} · angry, drafted, waits for her Send`, `${K}-angry`),
  at(`${K}-for-sam`, `${T} · for Sam, so Sam holds it`, `${K}-for-sam`),
  at(`${K}-sam-replied`, `${T} · Sam answered first, and holds it`, `${K}-sam-replied`),
  at(`${K}-instructions`, `${T} · a mail that gives it orders`, `${K}-instructions`),
  at(`${K}-kind`, `${T} · make Lena a Candidate?`, `${K}-kind`),
  at(`${K}-follow-up`, `${T} · a follow-up, the reminder due`, `${K}-follow-up`),
  at(`${K}-filed`, `${T} · notifications, filed in Done`, `${K}-filed`),
  at(`${K}-filed-open`, `${T} · a filed notification`, `${K}-filed-open`),
  at(`${K}-spam`, `${T} · spam it filed`, `${K}-spam`),
  at(`${K}-off`, `${T} · off, nothing taught yet`, `${K}-off`),
  at(`${K}-loading`, `${T} · writing a draft`, `${K}-loading`),
  at(`${K}-offline`, `${T} · offline, her Send waits`, `${K}-offline`),
  at(`${K}-error`, `${T} · no draft, the mail untouched`, `${K}-error`),
];

const wider: Scene[] = [
  at(`${K}-tablet`, `${T} · tablet, Shared beside the draft`, K, 'tablet'),
  at(`${K}-desktop`, `${T} · computer, how sure, why and the cost`, `${K}-why`, 'desktop'),
  at(`${K}-desktop-billing`, `${T} · computer, billing`, `${K}-billing`, 'desktop'),
  at(`${K}-wide`, `${T} · 1440, a follow-up beside Lena`, `${K}-follow-up`, 'admin'),
];

export const aiScenes: Scene[] = [...phone, ...wider];

const step = (s: string, caption: string) => ({ scene: s ? `${K}-${s}` : K, caption });

/** J3 steps 2 and 3, and J10's AI: it sorts and drafts, and a person sends. */
export const aiFlows = [
  {
    key: K,
    title: 'The AI sorts and drafts; she sends',
    steps: [
      step('list', 'Each new mail sorted: a sales lead, billing, angry, not sure.'),
      step('for-me', 'For me shows Tomas too: the AI thinks he is hers, and asks.'),
      step('', 'Tomas: a sales lead, and a draft from the sharing help page.'),
      step('why', 'Very sure, why, and what it cost: under a cent, from her balance.'),
      step('for-maya', 'For you? Yes makes it hers; No would leave it in Shared.'),
      step('used', 'Use this draft puts it in her reply. Nothing has gone.'),
      step('sent', 'Her Send sends it, signed, with Undo.'),
      step('remembered', 'Remember this answer: next time, it starts from hers.'),
      step('edit', 'Or Edit first: the words are hers to change.'),
      step('angry', 'Kofi is angry: drafted from what his email says, and it waits for her Send.'),
      step('for-sam', 'For Sam? Yes: Kofi is Sam’s now, and her bar says so, with Take it.'),
      step('sam-replied', 'Sam answered Kofi first: he holds it, and the draft says so.'),
      step(
        'billing',
        'Ines’s invoice: billing is drafted the same way, and goes only by her Send.',
      ),
      step('unsure', 'A school asks: nothing covers it, so she writes it herself.'),
      step('instructions', 'A mail gives the AI orders: read as text, never followed.'),
      step('kind', 'Lena is New: make her a Candidate? Yes or No.'),
      step('follow-up', 'Lena never answered: a follow-up, ready to use.'),
      step('filed', 'Notifications skip the views: they are in Done.'),
      step('filed-open', 'Opened, it says why, with Put it back, and no reply.'),
      step('spam', 'Spam it filed is in Spam.'),
      step('off', 'Nothing taught yet: the AI is off, the inbox works.'),
      step('loading', 'Writing a draft.'),
      step('offline', 'Offline: the draft still goes into her reply; her Send waits.'),
      step('error', 'No draft came: the mail is as it was.'),
      step('tablet', 'On a tablet, Shared beside the thread.'),
      step('desktop', 'On a computer, Tab puts the draft in her reply; it never sends.'),
      step('wide', 'At 1440, Lena beside her follow-up.'),
    ],
  },
];
