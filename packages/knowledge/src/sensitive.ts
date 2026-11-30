import type { SensitiveReason } from './vocabulary.ts';

/** A card number's digits pass this check (Luhn), so a long number that isn't one is let through. */
function isCardNumber(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let at = digits.length - 1; at >= 0; at--) {
    let digit = Number(digits[at]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

const CARD_RUN = /\b\d(?:[ -]?\d){12,18}\b/g;
const ID_NUMBER = /\b\d{3}-\d{2}-\d{4}\b/;
const SECRET = [
  /\b(?:password|passcode|passphrase|pin|contrase[ñn]a|clave)\b\s*(?:is|was|es|:|=)/i,
  /\b(?:sk|pk|rk)_(?:live|test)_[a-z0-9]{8,}/i,
  /\b(?:api[ _-]?key|secret|token)\b\s*(?:is|:|=)\s*\S{8,}/i,
];
const HEALTH =
  /\b(?:diagnos\w*|medical condition|medication|prescri\w+|pregnan\w+|cancer|diabet\w+|hiv|depress\w+|therapy|embaraz\w+|enfermedad|diagn[oó]stic\w+|medicaci[oó]n|tratamiento m[eé]dico)\b/i;

/**
 * What a memory holds that no memory may hold, or null when it is fine: a card number, an ID number,
 * a password or key, or a health detail. A person's memory is what helps the next reply; these are
 * what must never sit in one.
 */
export function sensitiveReason(text: string): SensitiveReason | null {
  const runs = text.match(CARD_RUN) ?? [];
  if (runs.some((run) => isCardNumber(run.replace(/\D/g, '')))) return 'card';
  if (ID_NUMBER.test(text)) return 'id_number';
  if (SECRET.some((pattern) => pattern.test(text))) return 'secret';
  if (HEALTH.test(text)) return 'health';
  return null;
}
