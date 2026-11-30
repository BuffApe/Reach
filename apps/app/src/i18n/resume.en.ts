/**
 * Resume sending asks first (SEND-02): what goes, to how many people and the most it takes, what carries on after,
 * and who Reach still skips. The primary says what happens.
 */
export default {
  'app.results.resume.title': 'Resume sending?',
  'app.results.resume.goes':
    '{more, plural, =0 {“{subject}” goes} one {“{subject}” and # more update go} other {“{subject}” and # more updates go}} to {people, plural, one {# person} other {# people}}, at most {cost}.',
  'app.results.resume.then':
    '{flows, plural, one {Then # flow carries on.} other {Then # flows carry on.}}',
  'app.results.resume.flows':
    '{flows, plural, =0 {Nothing is waiting to go.} one {No update is waiting; # flow carries on.} other {No update is waiting; # flows carry on.}}',
  'app.results.resume.skips':
    '{n, plural, one {Reach still skips the address that bounced or marked an email as spam.} other {Reach still skips the # addresses that bounced or marked an email as spam.}}',
  'app.results.resume.send': 'Resume and send to {people, plural, one {# person} other {# people}}',
  'app.results.resume.carryOn':
    '{flows, plural, =0 {Resume sending} one {Resume # flow} other {Resume # flows}}',
  'app.results.resume.keep': 'Keep it paused',
} satisfies Record<string, string>;
