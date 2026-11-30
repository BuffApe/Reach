import type { DomainRecord } from './entity.ts';
import { SPLIT_FAMILIES, type SplitFamily, type SplitState, WAIT_MS } from './vocabulary.ts';

/**
 * Where the test mail stands (C-117), from the route's row alone: working once she freed the
 * addresses up; they come to be freed once the test arrived; the steps before a test went; the
 * provider sent it back; nothing came within the hour (a lost one, which is only "not here yet"
 * until the hour is up); or still out.
 */
export function splitStateOf(
  route: DomainRecord,
  now: Date,
): { state: SplitState; why: 'returned' | 'silent' | null } {
  if (route.freed) return { state: 'on', why: null };
  if (route.found === 'arrived') return { state: 'free', why: null };
  if (!route.sent) return { state: 'steps', why: null };
  if (route.found === 'returned') return { state: 'failed', why: 'returned' };
  if (now.getTime() - route.sent.getTime() >= WAIT_MS) return { state: 'failed', why: 'silent' };
  return { state: 'waiting', why: null };
}

const isFamily = (value: string | null | undefined): value is SplitFamily =>
  (SPLIT_FAMILIES as readonly (string | null | undefined)[]).includes(value);

/**
 * Keeping a provider for some inboxes, from the rows of its two kinds: the route and the addresses
 * that stay at the provider. Null until the steps are asked for.
 */
export function splitOf(records: readonly DomainRecord[], now: Date) {
  const route = records.find((row) => row.purpose === 'route');
  if (!route || !isFamily(route.family) || !route.since) return null;
  const { state, why } = splitStateOf(route, now);
  return {
    family: route.family,
    host: route.value ?? '',
    route: route.route ?? '',
    test: route.test ?? '',
    state,
    why,
    sent: route.sent?.toISOString() ?? null,
    kept: records
      .filter((row) => row.purpose === 'kept')
      .sort((a, b) => a.position - b.position)
      .map((row) => row.name),
    since: route.since.toISOString(),
  };
}
