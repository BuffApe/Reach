import { type Ctx, settingsOf } from '@buffcore/server';
import { areaCodeOf } from './address.ts';
import { AREA_ZONES } from './areas.ts';
import { FALLBACK_ZONE, type ZoneFrom } from './vocabulary.ts';

/** A zone and where we got it (Q8). */
export interface Zone {
  zone: string;
  from: ZoneFrom;
}

/** The zone's own name as `Intl` spells it (`america/new_york` is `America/New_York`), or null when it is none. */
export function validZone(name: string): string | null {
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: name }).resolvedOptions().timeZone;
  } catch {
    return null;
  }
}

/** How much a source is worth: a file or an event knows, an area code guesses, the business's own is a stand-in. */
const WORTH: Record<ZoneFrom, number> = { business: 0, 'area-code': 1, file: 2 };

/** The better of two: what was there stays unless the new one is worth more. */
export const betterZone = (current: Zone, found: Zone): Zone =>
  WORTH[found.from] > WORTH[current.from] ? found : current;

/**
 * A person's time zone: the one their spreadsheet column or product event gave, else a guess from
 * the area code of their US phone number, else the business's own. A given zone that is not one is
 * ignored, as if none were given.
 */
export function zoneFor(found: { given?: string; phone?: string | null; business: string }): Zone {
  const given = found.given ? validZone(found.given) : null;
  if (given) return { zone: given, from: 'file' };
  const code = found.phone ? areaCodeOf(found.phone) : null;
  const guess = code ? AREA_ZONES.get(code) : undefined;
  if (guess) return { zone: guess, from: 'area-code' };
  return { zone: found.business, from: 'business' };
}

/**
 * The business's own zone: the host's setting. A workspace has no zone of its own yet; when it does,
 * this is the one place that reads it.
 */
export const businessZone = (ctx: Ctx): string =>
  validZone(settingsOf<{ zone: string }>(ctx.app, 'contacts').zone) ?? FALLBACK_ZONE;
