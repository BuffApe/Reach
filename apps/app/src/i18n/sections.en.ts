/** The words of the app's structure (plan/structure.md): sections, More, balance, your business. */
export default {
  'app.close': 'Close',
  'app.leave.title': 'Leave without finishing?',
  'app.leave.body': "What you picked or typed here won't be kept.",
  'app.leave.stay': 'Keep going',
  'app.leave.leave': 'Leave',
  'app.people.pick': 'Pick a person to see them here.',

  'app.inbox.title': 'Replies from your people will land here',
  'app.inbox.body': "When someone writes back, you'll answer from here. Nothing to do yet.",
  'app.reaches.title': 'What you tell people will live here',
  'app.reaches.body':
    'Updates for your beta users, and things that run by themselves, will be here with how they did. They come next.',

  'app.more.balance': 'Balance',
  'app.more.balanceHelp': 'What you can spend',
  'app.more.address': 'Your address',
  'app.more.addressHelp': 'So emails come from you',
  // Mail from the server's own address (C-144): where it goes from, not what it can't be.
  'app.more.addressHelp.server': 'With your name on it',
  'app.more.address.none': 'Not yet',
  'app.more.address.ready': 'Connected',
  'app.more.address.skipped': 'Skipped for now',
  'app.more.address.again': 'Needs new records',
  // A server that sends only from its own address (C-144): hers never connects, said as a fact.
  'app.more.address.server': 'The server’s',
  'app.more.business': 'Your business',
  'app.more.settings': 'Settings',
  'app.more.settingsHelp': 'Language and display',
  // More's three cards (PEOPLE-16): the workspace, the people on it, and Reach itself.
  'app.more.group.workspace': 'Your workspace',
  'app.more.group.workspaceTeam': 'This workspace',
  'app.more.group.team': 'You and your team',
  'app.more.group.reach': 'Reach',
  'design.menuRows.name': 'MenuRows',
  'design.state.menu.phone': 'On a phone: 56 px rows',
  'design.state.menu.desk': 'On a desk: 44 px rows',
  'design.state.menu.bare': 'With no head',

  'app.business.body':
    "This is what we understood from your website. If your site changed, we'll read it again.",
  'app.business.reread': 'Read my website again',
} satisfies Record<string, string>;
