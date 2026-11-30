/** The update card (C-014, C-015): the decision first, the email after. */
export default {
  'app.card.seeEmail': 'Read the whole email',
  'app.card.hideEmail': 'Show less',
  'app.card.money.balance': 'From your balance of {balance}.',
  /** When there is no balance to count the cost against: said, and nothing is taken. */
  'app.card.cost.unmetered': 'Not metered',
  'app.card.money.unmetered':
    'There is no balance here to count this against, so nothing is taken.',
  /** Who is held back when `contacts` says how many agreed but not why the rest did not. */
  'app.card.skipped.unagreed': '{skipped} held back: they haven’t agreed',
  'app.gate.spam.links': 'The words include a link through a shortener, like bit.ly.',
  'app.gate.unsubscribe.blocked':
    "Reach couldn't make the unsubscribe link for your people, and the law asks for one in every marketing email. Nothing goes until it can.",
  'app.gate.unsubscribe.fix': 'Check again',
  'app.update.span.now':
    'It goes out right now. Where it is night ({from} to {to} their time), people get it at {to}.',
} satisfies Record<string, string>;
