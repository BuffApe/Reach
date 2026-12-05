/** reach's app strings: the English source. Spanish is in `es.json`. */
import ai from './ai.en.ts';
import aiDial from './ai-dial.en.ts';
import aiRecord from './ai-record.en.ts';
import balance from './balance.en.ts';
import brief from './brief.en.ts';
import card from './card.en.ts';
import design from './design.en.ts';
import desk from './desk.en.ts';
import domain from './domain.en.ts';
import flows from './flows.en.ts';
import flows2 from './flows2.en.ts';
import flows3 from './flows3.en.ts';
import forward from './forward.en.ts';
import inbox from './inbox.en.ts';
import kinds from './kinds.en.ts';
import knows from './knows.en.ts';
import lines from './lines.en.ts';
import mail from './mail.en.ts';
import nudges from './nudges.en.ts';
import once from './once.en.ts';
import parts from './parts.en.ts';
import parts2 from './parts2.en.ts';
import people from './people.en.ts';
import playbooks from './playbooks.en.ts';
import privacy from './privacy.en.ts';
import productData from './product-data.en.ts';
import prototype from './prototype.en.ts';
import reach from './reach.en.ts';
import receive from './receive.en.ts';
import resume from './resume.en.ts';
import roles from './roles.en.ts';
import sections from './sections.en.ts';
import send from './send.en.ts';
import sendOne from './send-one.en.ts';
import sendas from './sendas.en.ts';
import split from './split.en.ts';
import start from './start.en.ts';
import startFlows from './start-flows.en.ts';
import starters from './starters.en.ts';
import states from './states.en.ts';
import team from './team.en.ts';
import thread from './thread.en.ts';
import timing from './timing.en.ts';
import topics from './topics.en.ts';
import tpl2 from './tpl2.en.ts';
import tpllook from './tpllook.en.ts';
import waitlist from './waitlist.en.ts';
import workspaces from './workspaces.en.ts';
import write from './write.en.ts';
import writing from './writing.en.ts';

export default {
  ...design,
  ...desk,
  ...thread,
  ...ai,
  ...aiDial,
  ...aiRecord,
  ...balance,
  ...brief,
  ...card,
  ...parts,
  ...parts2,
  ...reach,
  ...start,
  ...people,
  ...domain,
  ...receive,
  ...split,
  ...lines,
  ...forward,
  ...inbox,
  ...write,
  ...mail,
  ...kinds,
  ...knows,
  ...team,
  ...send,
  ...resume,
  ...sendas,
  ...flows,
  ...flows2,
  ...flows3,
  ...playbooks,
  ...starters,
  ...waitlist,
  ...once,
  ...nudges,
  ...tpllook,
  ...tpl2,
  ...topics,
  ...sections,
  ...workspaces,
  ...privacy,
  ...roles,
  ...states,
  ...prototype,
  ...writing,
  ...productData,
  ...sendOne,
  ...timing,
  ...startFlows,
  'app.home.title': 'Home',
  'app.home.settings': 'Settings',
} satisfies Record<string, string>;
