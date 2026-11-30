import type { Channel } from './vocabulary.ts';

/** An address as kept: what to show, and the form two addresses are compared in. */
export interface Normalized {
  channel: Channel;
  text: string;
  normal: string;
}

const GMAIL = new Set(['gmail.com', 'googlemail.com']);

/**
 * An email address: lower case, and for comparing, without a `+tag` and, at Gmail, without dots, so
 * `P.Nair+beta@gmail.com` and `pnair@gmail.com` are the same address.
 */
export function normalizeEmail(raw: string): Normalized {
  const text = raw.trim().toLowerCase();
  const at = text.lastIndexOf('@');
  const local = at < 0 ? text : text.slice(0, at);
  const domain = at < 0 ? '' : text.slice(at + 1);
  const untagged = local.split('+')[0] || local;
  const gmail = GMAIL.has(domain);
  const normal = `${gmail ? untagged.replaceAll('.', '') : untagged}@${gmail ? 'gmail.com' : domain}`;
  return { channel: 'email', text, normal };
}

/**
 * A phone number as `+` and digits: with a `+` it is taken as given (8 to 15 digits), without one it
 * is a US number (10 digits, or 11 with a leading 1). Anything else is not a number we can compare.
 */
export function normalizePhone(raw: string): Normalized | null {
  const text = raw.trim();
  const digits = text.replace(/\D/g, '');
  let normal: string | null = null;
  if (text.startsWith('+')) {
    if (digits.length >= 8 && digits.length <= 15) normal = `+${digits}`;
  } else if (digits.length === 10) {
    normal = `+1${digits}`;
  } else if (digits.length === 11 && digits.startsWith('1')) {
    normal = `+${digits}`;
  }
  return normal ? { channel: 'phone', text, normal } : null;
}

/** The US area code of a normalized phone number, or null for any other number. */
export const areaCodeOf = (normal: string): string | null =>
  /^\+1\d{10}$/.test(normal) ? normal.slice(2, 5) : null;
