/**
 * The ready-made playbooks (C-033): the words of each recipe (its steps, who it reaches, where its words
 * come from) and the refusals of turning one on. `{business}` is the business's name as Reach understood it;
 * an email's `'{first name}'` and `'{product}'` are written in quotes so they stay variables, which the send fills.
 * Keys: `<key>.name`, `.line`, `.words`; `.reach.who` and `.reach.short` (and `.<choice>` of each);
 * `.step.<id>` with `.detail`, `.body` and `.option.<choice>`.
 */
const generic =
  'Written for {business}, and yours to change. The names in braces fill in when it sends, in your email layout, signed by you.';
const fromNow = 'From now on: nobody already on it gets this';
const tell = 'Tell me if they reply';
const push = 'A push on your phone';

export default {
  'flows.errors.playbookNotOn':
    'That playbook cannot be turned on: it is always on, or it comes after the first release.',
  'flows.errors.playbookNeedsYes':
    'Nobody has said yes to {topic} yet, so this playbook has nobody it may reach. Ask first.',
  'flows.errors.playbookSteps': 'Those steps are not the recipe of this playbook.',
  'flows.errors.playbookEmpty': 'Keep at least one step that does something, such as an email.',
  'flows.errors.playbookIsOn': 'It is on. Turn it off to change its steps.',
  'flows.playbook.added.detail': 'A push on your phone',
  'flows.playbook.yourBusiness': 'your business',

  'flows.playbook.triage.name': 'Inbox triage',
  'flows.playbook.triage.line': 'Sorts what comes in and drafts replies you send yourself.',
  'flows.playbook.triage.reach.who': 'Nobody: it never sends by itself.',
  'flows.playbook.triage.reach.short': 'Never sends by itself',
  'flows.playbook.triage.words':
    'From what Reach knows about {business}, and your history with each person.',
  'flows.playbook.triage.step.when': 'A message arrives',
  'flows.playbook.triage.step.when.detail': 'At any of your addresses',
  'flows.playbook.triage.step.sort': 'Sort it: a lead, support, money, angry, spam',
  'flows.playbook.triage.step.sort.detail': 'Each kind follows its dial in More › The AI',
  'flows.playbook.triage.step.file': 'File spam and machines’ mail quietly',
  'flows.playbook.triage.step.draft': 'Draft a reply for you to send',

  'flows.playbook.check.name': 'Check before send',
  'flows.playbook.check.line':
    'Checks every email for consent, quiet hours and promises before it goes.',
  'flows.playbook.check.reach.who': 'Everyone you send to.',
  'flows.playbook.check.reach.short': 'Everything you send',
  'flows.playbook.check.words': 'Your consent records, and what you have offered.',
  'flows.playbook.check.step.when': 'Anything is about to send',
  'flows.playbook.check.step.check': 'Check consent, quiet hours, how many this week',
  'flows.playbook.check.step.hold': 'Hold it and say why, if one fails',

  'flows.playbook.beta-feedback.name': 'Beta feedback',
  'flows.playbook.beta-feedback.line':
    'One question to your beta users: everyone now, or each one as they join.',
  'flows.playbook.beta-feedback.reach.who':
    'Anyone who joins your beta from now on and agreed to product updates. Nobody who asked you to stop.',
  'flows.playbook.beta-feedback.reach.short': 'Beta users from now on',
  'flows.playbook.beta-feedback.words': generic,
  'flows.playbook.beta-feedback.step.when': 'Someone joins your beta',
  'flows.playbook.beta-feedback.step.when.detail': fromNow,
  'flows.playbook.beta-feedback.step.wait': 'Then, 2 weeks later',
  'flows.playbook.beta-feedback.step.mail': 'Send "One question about {business}"',
  'flows.playbook.beta-feedback.step.mail.body':
    "Hi '{first name}', you have used '{product}' for two weeks. What is the one thing you wish it did? One line back is plenty.",
  'flows.playbook.beta-feedback.step.tell': tell,
  'flows.playbook.beta-feedback.step.tell.detail': push,

  'flows.playbook.review.name': 'Ask for a review',
  'flows.playbook.review.line':
    'Three days after someone pays, asks whether they would tell a friend.',
  'flows.playbook.review.reach.who': 'Paying customers who agreed to product updates.',
  'flows.playbook.review.reach.short': 'Who pays from now on',
  'flows.playbook.review.words': generic,
  'flows.playbook.review.step.when': 'A payment arrives',
  'flows.playbook.review.step.wait': 'Then, 3 days later',
  'flows.playbook.review.step.mail': 'Send "Would you tell a friend about {business}?"',

  'flows.playbook.winback.name': 'Win back who stopped paying',
  'flows.playbook.winback.line': 'Offers a month free to anyone who cancels.',
  'flows.playbook.winback.reach.who': 'People who cancel and agreed to offers.',
  'flows.playbook.winback.reach.short': 'Who cancels from now on',
  'flows.playbook.winback.words': generic,
  'flows.playbook.winback.step.when': 'Someone cancels',
  'flows.playbook.winback.step.mail': 'Send "A month of {business} on us"',

  'flows.playbook.missed.name': 'Missed-call text back',
  'flows.playbook.missed.line': 'Texts back anyone whose call you miss.',
  'flows.playbook.missed.reach.who':
    'Anyone who calls your business number, unless they texted STOP.',
  'flows.playbook.missed.reach.short': 'Anyone whose call you miss',
  'flows.playbook.missed.words':
    'From your business hours and what Reach knows, with the STOP line every text ends with.',
  'flows.playbook.missed.step.when': 'A call to your number is missed',
  'flows.playbook.missed.step.text': 'Text them back within a minute',
};
