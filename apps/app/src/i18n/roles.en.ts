/**
 * Each role sees only what it can do (C-125, polish PC-11): who does what a role can't, said once
 * with the Owner's face; a write the server refused, said where it happened; a mail a teammate holds;
 * a dial that sends in one tap; and the words a Teammate reads in the Owner's workspace.
 */
export default {
  'design.ownerLine.name': 'OwnerLine',
  'design.ownerLine.owner': 'Maya Torres',
  'design.ownerLine.short': 'Maya, the Owner, adds money to this workspace.',
  'design.ownerLine.long':
    'Copies and forgetting are Maya’s to do, as the owner. To pass a request on, mention Maya in a note on their conversation.',
  'design.state.ownerShort': 'One line',
  'design.state.ownerLong': 'When it wraps',
  // A Watcher on People: who brings people in, and what is theirs to do.
  'app.people.watcher':
    '{first} and the team bring people in and sort them. You read and add notes.',
  // A write that didn't go through: the screen stays as it was, and says so in one toast.
  'app.people.refused': 'Your role can’t change that, so nothing changed.',
  'app.people.notSaved': 'That didn’t go through, so nothing changed.',
  'app.people.dismiss': 'Close',
  // A mail a teammate holds (INBOX-03): who has it, in quiet words, and no draft to use.
  'app.ai.draft.held': '{name} has it now.',
  // Its kind's dial sends in one tap (HOME-13): said before the button that does it.
  'app.ai.dial.ask': 'Its dial: {setting}. One tap sends it.',
  // A held line has no messages yet, but mail to it still arrives (PEOPLE-13).
  'app.line.noneHeld': 'Nothing yet. Mail to it still arrives here.',
  // The balance as a Teammate reads it in the Owner's workspace (PEOPLE-09).
  'app.balance.title.team': '{workspace}’s balance',
  'app.balance.what.starter.team': 'Starter credit',
  'app.balance.what.site.team': 'Reading the website',
  'app.balance.what.firstEmail.team': 'First email, to {first}',
  // More as a Teammate reads it: the address and the business are the workspace's, not his.
  'app.more.address.team': '{workspace}’s address',
  'app.more.addressHelp.team': 'So emails come from the team',
  'app.more.business.team': 'The business',
} satisfies Record<string, string>;
