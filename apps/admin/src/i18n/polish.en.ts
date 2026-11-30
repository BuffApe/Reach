/**
 * The console's polish (PC-23): "Just now", empty states with a next step, money that left outside
 * Reach in its own words, held money on the Sending tab, the quiet days, and what Status heard.
 */
export default {
  'admin.reach.justNow': 'Just now',
  'admin.reach.workspaces.none.body': 'Try the owner’s email, or clear the search.',
  'admin.reach.money.empty.title': 'No top-ups in this period',
  'admin.reach.money.state.takenBack': 'Taken back',
  'admin.reach.money.reachPaid': 'Reach paid {amount} in fees and refunds beyond a balance',
  'admin.reach.workspace.money.balance': 'Balance {amount}',
  'admin.reach.workspace.balance.what.refundStripe': 'Money given back in Stripe · {given}',
  'admin.reach.workspace.balance.what.refundStripePaid':
    'Money given back in Stripe · {given}, Reach paid {paid}',
  'admin.reach.sending.empty.title': 'No workspace sent in the last 7 days',
  'admin.reach.workspace.sending.onHeldCost':
    'Its sending is on, but nothing goes until money is added: {held} held.',
  'admin.reach.workspace.sending.quietDays':
    '{n, plural, one {No sends on the other day.} other {No sends on the other # days.}}',
  'admin.reach.workspace.sending.quietWeek': 'No sends in these 7 days.',
  'admin.reach.providers.heard':
    '{what, select, refused {{failed, number} of {total, number} refused} calls {{failed, number} of {total, number} AI calls failed} other {{failed, number} of {total, number} failed}} in {minutes, number} minutes',
  'admin.reach.providers.lastHeard': 'last heard {ago}',
} satisfies Record<string, string>;
