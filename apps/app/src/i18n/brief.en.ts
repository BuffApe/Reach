/** The morning brief on Home (C-031): its three numbers, Need you, the teammate and the AI. */
export default {
  'app.home.brief.need': 'Need you',
  'app.home.brief.handled': 'Handled by AI',
  'app.home.brief.risk': 'At risk',
  'app.home.brief.seeAll': 'See all',
  'app.home.brief.waiting': 'No answer since {day}.',
  'app.home.brief.need.none': 'Nothing needs you right now.',
  'app.home.brief.asOf': 'As of {time}',
  'app.home.brief.team':
    '{name} answered {answered, plural, =0 {none} other {#}} and holds {holds, plural, =0 {none} other {#}}.',
  'app.home.brief.ai.line': '{handled, plural, other {# handled since yesterday}}: {parts}',
  'app.home.brief.ai.sorted': '{count, plural, other {# sorted}}',
  'app.home.brief.ai.drafts': '{count, plural, one {# draft} other {# drafts}}',
  'app.home.brief.ai.sent': '{count, plural, other {# sent by your team}}',
  'app.home.brief.ai.cost': '{amount} from your balance since yesterday · our cost plus 20%',
  'app.home.brief.ai.nothing': 'Nothing for the AI yet today.',
  'app.home.brief.ai.off':
    '{name} switched the AI off at {time}. Nothing new is sorted or drafted; what it did stays.',
  'app.home.brief.loading': 'Your brief is on its way.',
  'app.home.brief.error.title': 'Your brief didn’t load',
  'app.home.brief.first.title': 'Nothing has come in yet',
  'app.home.brief.first.body':
    'When mail arrives, this is where you’ll see what needs you, what the AI sorted and what has waited too long.',
  'prototype.group.brief': 'The morning brief',
  'prototype.state.brief': 'The brief: a busy morning',
  'prototype.state.briefFirst': 'The brief: nothing has come in yet',
  'prototype.state.briefQuiet': 'The brief: nothing needs her',
  'prototype.state.briefOff': 'The brief: the AI switched off',
  'prototype.state.briefTeammate': 'The brief: as Sam sees it',
  'prototype.state.briefLoading': 'The brief: loading',
  'prototype.state.briefError': 'The brief: didn’t load',
  'prototype.state.briefOffline': 'The brief: offline',
  'prototype.jBrief': 'Work through the morning brief',
  'prototype.jBrief.home':
    'Home in the morning: what needs her, with the mails that have waited for days on top, and what the AI handled.',
  'prototype.jBrief.tomas':
    'She opens Tomas, waiting since Monday: the AI asks if it’s hers, with its draft.',
  'prototype.jBrief.tomasSent': 'For you? Yes. She uses the draft, and her own Send sends it.',
  'prototype.jBrief.after': 'Home again: one at risk now, Marcus.',
  'prototype.jBrief.marcus': 'Marcus has waited since Sunday and nobody has it: she answers him.',
  'prototype.jBrief.clear': 'Nothing is at risk now; what is hers is still listed.',
  'prototype.jBrief.forMe': 'See all opens For me, which also holds what waits on others.',
} satisfies Record<string, string>;
