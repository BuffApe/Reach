import { AppError, type Ctx, type JobDef } from '@buffcore/server';
import { EventEntity } from './entity.ts';
import { upsertPerson } from './people.ts';
import { recordStart } from './start-events.ts';
import { providerOf, type StripeAnswer, type StripeProvider } from './stripe.ts';
import { type StripeConnection, StripeConnectionEntity } from './stripe-entity.ts';
import { amountText, type Mapped, mapEvent, STRIPE_EVENT_TYPES } from './stripe-event-map.ts';

type Json = Record<string, unknown>;

/** The worker's own job that reads each connected account's new events (C-136). */
export const PAYMENTS_JOB = 'contacts.read_payments';
/** Every 5 minutes: BuffCore's `every` is a five-field cron in UTC. */
export const PAYMENTS_EVERY = '*/5 * * * *';

const text = (value: unknown): string | null =>
  typeof value === 'string' && value !== '' ? value : null;

/**
 * One page of her account's events since `since`, as Stripe lists them (newest first), with whether more
 * lie the way it turned; `refused` when Stripe won't list them, `gone` when it no longer keeps the event
 * the page turns from (it keeps 30 days), null when it did not answer.
 */
type Page = { rows: Json[]; more: boolean } | 'refused' | 'gone' | null;

async function page(
  ctx: Ctx,
  provider: StripeProvider,
  token: string,
  since: Date,
  turn: { starting_after?: string; ending_before?: string },
): Promise<Page> {
  const query = new URLSearchParams({
    limit: '100',
    'created[gte]': String(Math.floor(since.getTime() / 1000)),
  });
  for (const type of STRIPE_EVENT_TYPES) query.append('types[]', type);
  for (const [name, id] of Object.entries(turn)) if (id) query.set(name, id);
  const answer: StripeAnswer | null = await provider.read(ctx, token, `/v1/events?${query}`);
  if (answer?.status === 401 || answer?.status === 403) return 'refused';
  const error = (answer?.body.error ?? null) as Json | null;
  if (error?.code === 'resource_missing') return 'gone';
  const rows = answer?.status === 200 ? answer.body.data : null;
  if (!Array.isArray(rows)) return null;
  return { rows: rows as Json[], more: answer?.body.has_more === true };
}

/**
 * The oldest page since `since`: Stripe lists newest first, so it is the last one, turning back. `more`
 * says whether newer ones lie after it.
 */
async function oldestPage(ctx: Ctx, provider: StripeProvider, token: string, since: Date) {
  let after = '';
  for (;;) {
    const got = await page(ctx, provider, token, since, { starting_after: after });
    if (got === null || typeof got === 'string') return got;
    const last = text(got.rows.at(-1)?.id);
    if (!got.more || !last) return { rows: got.rows, more: after !== '' };
    after = last;
  }
}

/** The next page to read: the events just after the last one read, or the oldest since she connected. */
async function nextPage(ctx: Ctx, provider: StripeProvider, row: StripeConnection): Promise<Page> {
  const since = row.lastEventAt ?? row.connectedAt;
  const got = row.lastEventId
    ? await page(ctx, provider, row.stripeToken, since, { ending_before: row.lastEventId })
    : await oldestPage(ctx, provider, row.stripeToken, since);
  // The last one read is no longer kept: on from its moment, read again once (each is kept once).
  return got === 'gone' && row.lastEventId
    ? await oldestPage(ctx, provider, row.stripeToken, since)
    : got;
}

/** One read, answered: the body when Stripe said 200, else nothing. */
async function got(ctx: Ctx, provider: StripeProvider, token: string, path: string) {
  const answer = await provider.read(ctx, token, path);
  return answer?.status === 200 ? answer.body : null;
}

/** The plan a payment was for: the price's nickname, else its product's name; empty when Stripe won't say. */
async function planOf(ctx: Ctx, provider: StripeProvider, token: string, event: Mapped) {
  let price = event.price;
  if (!price && event.session) {
    const lines = await got(
      ctx,
      provider,
      token,
      `/v1/checkout/sessions/${event.session}/line_items`,
    );
    const first = (Array.isArray(lines?.data) ? lines.data[0] : null) as Json | null;
    const p = (first?.price ?? null) as Json | null;
    price = p ? { nickname: text(p.nickname), product: (p.product ?? null) as never } : null;
  }
  if (!price) return '';
  if (price.nickname) return price.nickname;
  if (price.product && typeof price.product === 'object') return text(price.product.name) ?? '';
  if (!price.product) return '';
  const product = await got(ctx, provider, token, `/v1/products/${price.product}`);
  return text(product?.name) ?? '';
}

/** Who it is about: the email and name the event gives, else the customer's, read from Stripe. */
async function whoOf(ctx: Ctx, provider: StripeProvider, token: string, event: Mapped) {
  if (event.email || !event.customer) return { email: event.email, name: event.who };
  const customer = await got(ctx, provider, token, `/v1/customers/${event.customer}`);
  return { email: text(customer?.email), name: event.who ?? text(customer?.name) };
}

/**
 * One event as Reach keeps it: the person matched by email or added (Stripe as their source, and no
 * consent: a receipt is transactional), and the event recorded with Stripe as its origin, once.
 */
async function take(ctx: Ctx, provider: StripeProvider, row: StripeConnection, event: Mapped) {
  const token = row.stripeToken;
  const known = { accountId: row.accountId, sourceId: row.id, ref: event.ref };
  if (await ctx.em.findOne(EventEntity, known, { fields: ['id'] })) return;
  const who = await whoOf(ctx, provider, token, event);
  if (!who.email) return;
  const plan = await planOf(ctx, provider, token, event);
  const total =
    event.amount !== undefined && event.currency ? amountText(event.amount, event.currency) : null;
  const caller = { accountId: row.accountId, userId: '', role: 'owner' as const };
  const { person, created } = await upsertPerson(ctx, caller, {
    email: who.email,
    ...(who.name ? { name: who.name } : {}),
    tags: [],
    origin: { source: 'stripe', detail: row.name, at: event.at.toISOString() },
  });
  const kept = await recordStart(ctx, {
    accountId: row.accountId,
    origin: 'stripe',
    sourceId: row.id,
    name: event.name,
    personId: person.id,
    created,
    ref: event.ref,
    at: event.at,
    properties: {
      ...(plan ? { plan } : {}),
      ...(total ? { order_total: total } : {}),
      ...(event.customer ? { stripe_customer: event.customer } : {}),
    },
  });
  if (kept && event.name === 'order_paid' && event.amount !== undefined) {
    row.lastPayment = {
      plan,
      amount: event.amount,
      currency: (event.currency ?? 'usd').toUpperCase(),
      who: who.name ?? who.email,
      at: event.at.toISOString(),
      personId: person.id,
    };
  }
}

/**
 * `take`, in its own write. A person who can't be added (an address someone asked to be forgotten, C-042)
 * is passed over, as an event with no email is; anything else stops the read, to try again next time.
 */
async function takeOrPass(
  ctx: Ctx,
  provider: StripeProvider,
  row: StripeConnection,
  event: Mapped,
) {
  try {
    await ctx.em.transactional((em) => take({ ...ctx, em }, provider, row, event));
  } catch (error) {
    if (!(error instanceof AppError)) throw error;
  }
}

/**
 * Read one connected account's new events through its read-only connection: on from the last one read (or
 * since it was connected, so nothing before starts a flow), oldest first, a page at a time, until none
 * are left (C-143: never only the newest). Each becomes what it starts, once; the last one read and when
 * are kept with the connection after each, so the next read goes on from there and never past one not
 * read. A connection Stripe won't list events for is marked, and she connects again; Stripe not
 * answering stops the read where it is, until the next one.
 */
export async function readPayments(ctx: Ctx, row: StripeConnection, provider: StripeProvider) {
  for (;;) {
    const got = await nextPage(ctx, provider, row);
    if (got === null || got === 'gone') return;
    row.paymentsRefused = got === 'refused';
    if (got === 'refused') return await ctx.em.flush();
    const from = row.lastEventId;
    // Stripe lists newest first: the page is read from its end.
    for (const event of [...got.rows].reverse()) {
      const mapped = mapEvent(event);
      if (mapped) await takeOrPass(ctx, provider, row, mapped);
      row.lastEventId = text(event.id);
      row.lastEventAt = new Date(Number(event.created) * 1000);
    }
    row.eventsReadAt = new Date();
    await ctx.em.flush();
    if (!got.more || row.lastEventId === from) return;
  }
}

/** Every connected account, each on its own, so one that fails leaves the others read. */
export async function readAllPayments(ctx: Ctx) {
  const provider = providerOf(ctx);
  if (!provider) return;
  const rows = await ctx.em.find(StripeConnectionEntity, { paymentsRefused: false });
  for (const { id } of rows) {
    const em = ctx.em.fork();
    try {
      // One disconnected since the list was read is logged with the rest.
      const row = await em.findOneOrFail(StripeConnectionEntity, { id });
      await readPayments({ ...ctx, em }, row, provider);
    } catch (error) {
      ctx.log.warn({ err: error, connection: id }, 'contacts: Stripe payments not read');
    }
  }
}

/** On the worker, every 5 minutes, as the system. */
export const readPaymentsJob: JobDef = {
  name: PAYMENTS_JOB,
  every: PAYMENTS_EVERY,
  run: async (_payload, ctx) => readAllPayments(ctx),
};
