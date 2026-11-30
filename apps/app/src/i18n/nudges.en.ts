/**
 * The words of the trial and onboarding nudges (C-037): what stops one turning on, the older flow
 * the trial one takes over from, what waits on sending or the balance, and a week on. Their names,
 * lines and steps are content.
 */
export default {
  'app.nudge.event.title': 'Your app doesn’t tell Reach when someone makes a first note yet',
  'app.nudge.event.body': 'Once it does, this knows who hasn’t started.',
  'app.nudge.event.action': 'Check again',
  'app.nudge.event.row': 'Needs an event',
  'app.nudge.offer.title': 'Nobody has said yes to offers',
  'app.nudge.offer.body': 'The second email with a month off needs their yes to offers.',
  'app.nudge.offer.action': 'Ask about offers',
  'app.nudge.openPlaybook': 'Open playbook',
  'app.nudge.empty.owner': 'Only the Owner adds money.',
  'app.nudge.event.how': 'How to send it',
  'app.nudge.event.sheet':
    'Ask whoever builds your app to send Reach this event each time someone makes their first note, the way it already sends sign-ups.',
  'app.nudge.event.name': 'The event',
  'app.nudge.event.copy': 'Copy the event’s name',
  'app.nudge.event.copied': 'Copied',
  'app.nudge.takeover':
    'Turning it on turns off “{flow}”, which does the same. The people in it finish there.',
  'app.nudge.tookOver': 'It took over from “{flow}”, which is off now.',
  'app.nudge.hint.trial-ending': 'Starts with the next trial that ends unpaid · nothing goes now',
  'app.nudge.hint.onboarding': 'Starts with the next sign-up · nothing goes now',
  'app.nudge.paused.title': 'Sending is paused',
  'app.nudge.paused.body': 'Its emails wait where they are, and go once sending is on again.',
  'app.nudge.paused.action': 'See why',
  'app.nudge.empty.title': 'Waiting for money',
  'app.nudge.empty.body': 'The next emails wait for money. Nobody is skipped.',
  'app.nudge.empty.action': 'Add money',
  'app.nudge.empty.only': 'Only {name} adds money.',
  'app.nudge.numbers.trial-ending':
    '{in} trials ended · {did} paid · {sent} emails · {replied} replied',
  'app.nudge.numbers.onboarding':
    '{in} signed up · {did} made a first note · {sent} nudges · {replied} replied',
  'app.nudge.told.trial-ending':
    '{n, plural, one {# person} other {# people}} didn’t pay after both emails',
  'app.nudge.told.onboarding':
    '{n, plural, one {# person hasn’t} other {# people haven’t}} started after both nudges',
  'app.nudge.told.see': 'See who',

  'prototype.state.nudgeTrial': 'Trial nudge · set up',
  'prototype.state.nudgeTrialMonth': 'Trial nudge · a month off picked',
  'prototype.state.nudgeTrialOn': 'Trial nudge · just on',
  'prototype.state.nudgeTrialWeek': 'Trial nudge · a week on',
  'prototype.state.nudgeTrialOff': 'Trial nudge · off',
  'prototype.state.nudgeTrialPaused': 'Trial nudge · sending paused',
  'prototype.state.nudgeTrialEmpty': 'Trial nudge · empty balance',
  'prototype.state.nudgeTrialTeammate': 'Trial nudge · Sam’s view',
  'prototype.state.nudgeOnboarding': 'Onboarding nudge · needs an event',
  'prototype.state.nudgeOnboardingReady': 'Onboarding nudge · ready',
  'prototype.state.nudgeOnboardingWeek': 'Onboarding nudge · a week on',

  'prototype.jNudges': 'Turn on the trial and onboarding nudges',
  'prototype.jNudges.trial':
    'The trial nudge: an email, a second if they don’t pay, then she is told who didn’t.',
  'prototype.jNudges.month':
    'She picks a month off for the second email: nobody has said yes to offers, so it can’t turn on.',
  'prototype.jNudges.on':
    'She keeps it without the offer and turns it on: her older trial flow goes off.',
  'prototype.jNudges.week': 'A week on: who paid, who replied, what it cost.',
  'prototype.jNudges.onboarding': 'Onboarding needs her app to say when a first note is made.',
  'prototype.jNudges.event': 'Her app sends it now: it can go on.',
  'prototype.jNudges.ready': 'She turns it on.',
  'prototype.jNudges.later': 'A week on: who made a first note after a nudge.',
};
