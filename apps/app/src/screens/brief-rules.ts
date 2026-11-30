/** A mail is at risk after a full day without an answer. */
export const RISK_AFTER = 86_400_000;

export function waitsTooLong(now: number, incomingAt: string | undefined, machine: boolean) {
  return !machine && incomingAt !== undefined && now - Date.parse(incomingAt) > RISK_AFTER;
}

export function needsMe(move: {
  asked: boolean;
  reminded: boolean;
  mentioned: boolean;
  mine: boolean;
  incoming: boolean;
}) {
  return move.asked || move.reminded || move.mentioned || (move.mine && move.incoming);
}

/** Keep For me's order and count each conversation just once, under risk if it qualifies. */
export function briefLists<Row extends { id: string }>(
  open: readonly Row[],
  mine: readonly Row[],
  waitingSince: (row: Row) => string | undefined,
  isMyMove: (row: Row) => boolean,
) {
  const waiting = open.flatMap((row) => {
    const at = waitingSince(row);
    return at ? [{ row, at: Date.parse(at) }] : [];
  });
  const risk = waiting.sort((a, b) => a.at - b.at).map(({ row }) => row);
  const atRisk = new Set(risk.map(({ id }) => id));
  return { risk, need: mine.filter((row) => !atRisk.has(row.id) && isMyMove(row)) };
}

/** Midnight yesterday on the device's calendar, including across a change of clocks. */
export function yesterdayStart(now: number): Date {
  const day = new Date(now);
  day.setDate(day.getDate() - 1);
  day.setHours(0, 0, 0, 0);
  return day;
}
