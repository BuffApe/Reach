/**
 * The reader the unsubscribe journey (apps/e2e/journeys/unsubscribe.spec.ts) opens the update as: the
 * first of the rest of her beta file. The journey runs at any hour, and the gate holds marketing in
 * quiet hours (9 pm to 8 am where the person is), so the seed puts this one reader, and only this one,
 * where it is early afternoon when the seed runs. The gate is not changed: the reader is.
 * Plain data, no imports, so the journey can read it too.
 */
export const READER_EMAIL = 'alex.abbott@example.com';

/** A real zone for each hour from UTC−11 to UTC+14, so one of them is always at early afternoon. */
const ZONES = [
  'Pacific/Pago_Pago',
  'Pacific/Honolulu',
  'America/Anchorage',
  'America/Los_Angeles',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'America/Halifax',
  'America/Sao_Paulo',
  'Atlantic/South_Georgia',
  'Atlantic/Cape_Verde',
  'Europe/London',
  'Europe/Paris',
  'Europe/Athens',
  'Europe/Moscow',
  'Asia/Dubai',
  'Asia/Karachi',
  'Asia/Dhaka',
  'Asia/Bangkok',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Brisbane',
  'Pacific/Noumea',
  'Pacific/Fiji',
  'Pacific/Tongatapu',
  'Pacific/Kiritimati',
];

/** The hour of the day a zone's clock reads at a moment. */
const hourIn = (zone: string, at: Date) =>
  Number(
    new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', hourCycle: 'h23' }).format(
      at,
    ),
  );

/** The zone whose clock is nearest 1 pm at `at`: hours from quiet hours on either side. */
export function afternoonZone(at: Date): string {
  const away = (zone: string) => Math.abs(hourIn(zone, at) - 13);
  return ZONES.reduce((best, zone) => (away(zone) < away(best) ? zone : best));
}
