import { defineExtension } from '@buffcore/server';
import { aiDials, aiState, forget, list, recall, remember, update } from './contract.ts';
import {
  AiActionEntity,
  AnswerEntity,
  DialEntity,
  DocumentEntity,
  MemoryEntity,
} from './entity.ts';
import { forgetting } from './forget.ts';
import en from './locales/en.ts';
import es from './locales/es.json' with { type: 'json' };
import migrations from './migrations/index.ts';
import { privacy } from './privacy.ts';
import { routes } from './routes.ts';

/** The key an offer is asked for by: `<this extension>.<route name>`. */
const offer = (route: { name: string }) => `knowledge.${route.name}`;

/**
 * What a business knows (its website, prices, policies, tone and the answers a person approved) and
 * what it knows about a person, behind one small interface. It knows nothing of any product: the
 * search is plain Postgres full-text, with no host to call and nothing to download. A heavier
 * memory (a graph, a learning store) would sit behind the same five actions, in a later change.
 */
export default defineExtension({
  key: 'knowledge',
  description:
    "What a business knows and what it knows about a person, behind five actions: remember (a document such as its website, a price, a policy, its tone, a file or a fact; a memory about one person; a reply a person approved), recall (the best matches for a question, each with its source, and a named person's memories), list, update (the words of one document) and forget. Forgetting erases for good, with nothing left behind, and a memory holding a card or ID number, a password or a health detail is refused. It works alone; with contacts it shows a person's name beside their memories. Who may do what (C-125): reading (recall, list) needs no action; knowledge.remember, knowledge.update and knowledge.forget each need the action of that key, which the Owner and a Teammate hold and a Watcher does not (403 forbidden naming the action). The AI's one switch (C-032): knowledge.ai_state says whether the AI is on for the workspace, and who last changed it and when (it is on until the Owner turns it off), and knowledge.set_ai_switch turns it off or on, for the Owner alone (403 forbidden naming the action, for a Teammate or a Watcher). Every AI purpose asks knowledge.ai_state by key before it runs: off, nothing new is sorted or drafted, while what the AI already did stays and drafts already waiting stay usable. Each change is an event kept with who made it and when (knowledge_ai_action), going with the account's export and deletion; asking for the state it is already in keeps nothing new. The AI's dial for each kind of decision (C-075): knowledge.ai_dials (offered by key; everyone in the workspace reads it) says, for each of twelve kinds (spam, automated notifications, sales leads, support questions, candidates, personal mail, money and refunds, angry messages, press, legal, about a child, and keeping an answer), its setting (Off, Suggest, Ask first or Alone), whether the kind is locked, how sure it must be for Alone (a percent, read by C-076), and who moved it last and when. A workspace starts on the cautious start (spam and notifications Alone, everything else Suggest) and keeps a row only for a dial someone moved. knowledge.set_ai_dial moves one, for the Owner alone (403 forbidden naming the action, for a Teammate or a Watcher): filing mail may go to Alone, a reply or keeping an answer stops at Ask first, and the locked kinds (money, angry messages, press, legal, about a child) stop at Suggest, a draft at most; any other setting is refused with 400 and nothing changes, and moving a dial to where it already is keeps nothing new. Legal and about a child are flags the AI's sort sets on any mail beside its kind, not kinds of their own: a flagged mail follows its flag's locked dial. The dials (knowledge_dial) go with the account's export and deletion. The AI's steps in conversations read them by key and default to Suggest when this package is missing.",
  requires: { buffcore: '0.8.16' },
  // `content`: people's own words in memories and answers. `contact`: a name `contacts` gives.
  reads: ['content', 'contact'],
  hosts: [],
  // What other packages may ask for or do by key; all of it works with no other package installed.
  offers: [remember, recall, list, update, forget, aiState, aiDials].map(offer),
  // What it asks of other packages, by key: a person's name. A package that isn't there answers "missing".
  uses: ['contacts.find'],
  entities: [DocumentEntity, MemoryEntity, AnswerEntity, AiActionEntity, DialEntity],
  migrations,
  routes,
  contributes: [...privacy, forgetting],
  catalog: { en, es },
});
