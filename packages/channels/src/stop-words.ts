/**
 * The small fixed check for a reply that is only a stop (C-074): the first line of what they wrote, or
 * the subject when they wrote nothing, is "stop", "unsubscribe" or the like, and nothing else. A longer
 * message that merely contains the word is a conversation for a person to read. The front desk (C-018)
 * sorts the rest later.
 */
const STOP =
  /^(?:please\s+|por\s+favor\s+)?(?:stop|unsubscribe|opt[\s-]?out|remove\s+me|baja|darme\s+de\s+baja|dar\s+de\s+baja)(?:\s+(?:me|us|all|now|please|emails?|emailing|messages?|messaging|mail|correos?|ya))*$/;

/** What a line says once the case, the punctuation at its ends and the spacing are set aside. */
const plain = (line: string) =>
  line
    .toLowerCase()
    .replace(/^(?:re|fwd?)\s*:\s*/, '')
    .replace(/[\s.!¡?¿]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** The first line of a reply that is the sender's own: not blank and not a quoted earlier message. */
const firstLine = (body: string) =>
  body.split(/\r?\n/).find((line) => line.trim() !== '' && !line.trimStart().startsWith('>')) ?? '';

/** Their words in a line, for a list to show: the first line they wrote, or the subject when they wrote nothing. */
export const wordsOf = (subject: string, body: string) =>
  (firstLine(body).trim() || subject.trim()).slice(0, 500);

/** What a reply that only asks to stop is called: "stop" itself, or an unsubscribe (opt out, remove me, baja). */
export const stopKind = (subject: string, body: string): 'stop' | 'unsubscribe' => {
  const said = firstLine(body);
  return /^(?:(?:please|por\s+favor)\s+)?stop\b/.test(plain(said === '' ? subject : said))
    ? 'stop'
    : 'unsubscribe';
};

/** Whether a message asks to stop: by its first line, or by its subject when it has no words. */
export function asksToStop(subject: string, body: string): boolean {
  const said = firstLine(body);
  return STOP.test(plain(said === '' ? subject : said));
}
