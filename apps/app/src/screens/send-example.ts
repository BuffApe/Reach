/**
 * Send one email from your product (C-137): the call to copy, in curl and as `fetch` for her app,
 * as Sources and a template show it, and the data a template's own example carries.
 */
import type { EventExample } from './EventsView.tsx';
import { type PropValue, postCode } from './events-example.ts';

/**
 * Where her key goes when it isn't in the example whole: Reach keeps only a hash of each key
 * (C-009), so the whole key is there only right after she makes it.
 */
export const YOUR_KEY = 'YOUR_KEY';

/** What the route answers at once, said in the card as it is written in code. */
export const SEND_ANSWER = '{ id, status: "queued" }';

/** Where her product asks how a send stands: sent, or held and why. */
export const SEND_STATUS = '/v1/ext/flows/send/status';

/** What it posts there. */
export const SEND_STATUS_BODY = '{ key, id }';

/** What her product posts, beside its key: the template, the person, the data, and its own key for retries. */
export interface SendBody {
  /** The template's name (or its id). */
  template: string;
  to: { email: string; name?: string };
  data: Readonly<Record<string, PropValue>>;
  /** The same one within 24 hours returns the first answer and sends nothing again. */
  idempotencyKey: string;
}

/** The call in both ways of sending: with her whole key right after she made it, else `YOUR_KEY`. */
export function sendExamples(address: string, body: SendBody, newKey?: string): EventExample[] {
  const key = newKey ?? YOUR_KEY;
  return (['curl', 'fetch'] as const).map((id) => {
    const code = postCode(id, address, { key, ...body });
    return { id, shown: code, copied: code };
  });
}

/** What Reach fills itself, from `to` and her business (C-135's order): never in `data`. */
const FILLED = new Set(['first name', 'last name', 'full name', 'email', 'product']);

/**
 * A template's own data, from its variables: each one Reach doesn't fill itself, named as her
 * product sends it (`{order total}` reads `order_total`), with its example value.
 */
export const dataOf = (
  variables: readonly { name: string; value: string }[],
): Record<string, string> =>
  Object.fromEntries(
    variables.filter((v) => !FILLED.has(v.name)).map((v) => [v.name.replaceAll(' ', '_'), v.value]),
  );
