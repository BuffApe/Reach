import { accountMembers, findPeople, OWNER } from '@buffcore/modules/identity';
import type { Ctx } from '@buffcore/server';
import type { Line } from './flow-line.ts';
import { want } from './flow-step.ts';
import { isStopped } from './pause.ts';
import { quietHours } from './quiet.ts';
import type { AudiencePerson } from './update-audience.ts';

type Recipient = AudiencePerson & { email: string };
type Domain = { name: string; status: string; service?: string };
type Sender = Line & { address: string; personal: boolean; privateCodes?: boolean };
interface Page {
  items: AudiencePerson[];
  nextCursor: string | null;
}

export async function investorSender(ctx: Ctx, accountId: string) {
  const owner = (await accountMembers(ctx.em, accountId)).find((member) => member.role === OWNER);
  if (!owner) return { id: null, name: null, line: null };
  const query = { limit: 100 };
  const [people, lines, domains] = await Promise.all([
    findPeople(ctx.em, [owner.userId]),
    want<{ items: Sender[] }>(ctx, 'channels.list_lines', { query }),
    want<{ items: Domain[] }>(ctx, 'channels.list_domains', { query }),
  ]);
  const simulated = ['development', 'test'].includes(ctx.app.env.APE_ENV);
  const ready = new Set(
    'done' in domains
      ? domains.done.items
          .filter((domain) => domain.status === 'ready' && (simulated || domain.service === 'ses'))
          .map((domain) => domain.name)
      : [],
  );
  const line =
    'done' in lines
      ? lines.done.items.find(
          (one) =>
            one.kind === 'email' &&
            one.status === 'active' &&
            one.capabilities !== 'receive_only' &&
            one.personal &&
            !one.privateCodes &&
            one.ownerId === owner.userId &&
            ready.has(one.address.split('@').at(-1)?.toLowerCase() ?? ''),
        )
      : undefined;
  return { id: owner.userId, name: people[0]?.name || null, line: line ?? null };
}

export async function investorPeople(ctx: Ctx, accountId: string) {
  const people: Recipient[] = [];
  let cursor: string | null = null;
  do {
    const page: { done: Page } | { missing: string } = await want<Page>(ctx, 'contacts.audience', {
      query: { kind: 'investor', limit: 100, ...(cursor ? { cursor } : {}) },
    });
    if ('missing' in page) break;
    for (const one of page.done.items) {
      if (!one.email || one.consent === 'stopped' || (await isStopped(ctx, accountId, one.id)))
        continue;
      people.push({ ...one, email: one.email });
    }
    cursor = page.done.nextCursor;
  } while (cursor);
  return people.sort((a, b) => a.id.localeCompare(b.id));
}

export const quietFor = (people: readonly Recipient[], now: Date) =>
  people.some((one) => quietHours(one.zone.name, now).quiet);
