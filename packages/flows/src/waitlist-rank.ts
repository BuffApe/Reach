export const FRIEND_PLACES = 5;
export const WAITLIST_CAP = 250;
export const MILESTONES = [100, 250, 500, 1000] as const;
export const INVITE_DAYS = 7;
export const INVITE_MS = INVITE_DAYS * 86_400_000;
export const WAITLIST_REASONS = ['throwaway', 'device', 'burst'] as const;
export type WaitlistReason = (typeof WAITLIST_REASONS)[number];

const disposable = new Set([
  '10minutemail.com',
  'guerrillamail.com',
  'mailinator.com',
  'temp-mail.org',
  'tempmail.com',
  'throwawaymail.com',
  'yopmail.com',
]);

export function signupReason(email: string, deviceCount: number, recentCount: number) {
  if (disposable.has(email.split('@')[1] ?? '')) return 'throwaway';
  if (deviceCount >= 3) return 'device';
  if (recentCount >= 15) return 'burst';
  return null;
}

/** Insert a confirmation into its tier, then move its referrer within that tier. */
export function confirmInLine<
  T extends {
    id: string;
    reason?: WaitlistReason | null | undefined;
    friends: number;
    placesMoved: number;
  },
>(line: T[], entry: T, referrerId: string | null, move: boolean) {
  const firstFlagged = line.findIndex((row) => Boolean(row.reason));
  line.splice(entry.reason || firstFlagged < 0 ? line.length : firstFlagged, 0, entry);
  const from = line.findIndex((row) => row.id === referrerId);
  const referrer = line[from];
  if (!referrer) return;
  referrer.friends += 1;
  if (!move) return;
  const start = referrer.reason ? line.findIndex((row) => Boolean(row.reason)) : 0;
  line.splice(from, 1);
  const to = Math.max(start, from - FRIEND_PLACES);
  referrer.placesMoved += from - to;
  line.splice(to, 0, referrer);
}
