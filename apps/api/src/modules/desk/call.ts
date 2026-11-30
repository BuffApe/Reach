import type { EntityManager } from '@buffcore/db';
import type { Actor, App, BoundRoute, Ctx } from '@buffcore/server';

/** What a route is asked with: the parts its contract names. */
export interface Asked {
  params?: Record<string, unknown>;
  query?: Record<string, unknown>;
  body?: Record<string, unknown>;
}

/** A package's route by its key (`contacts.upsert`), as the composed app holds it. */
function boundRoute(app: App, key: string): { owner: string; bound: BoundRoute } {
  const [owner = '', name = ''] = key.split('.');
  const bound = app.modules
    .find((one) => one.key === owner)
    ?.routes?.find((one) => one.route.name === name);
  if (!bound) throw new Error(`The desk seed asked for a route that is not there: ${key}`);
  return { owner, bound };
}

/**
 * Ask a package's route as a person, inside the seed's own transaction: the route's own handler runs,
 * with its own rights check, on the rows the seed has written so far and not yet committed (`app.ctx()`
 * alone would fork another entity manager that cannot see them). What a route queues (the AI's sort, an
 * update's sends) is queued when the seed commits. The input goes through the contract's own schemas
 * first, as the HTTP door does, so defaults and limits apply.
 */
export async function ask(
  app: App,
  em: EntityManager,
  actor: Actor,
  key: string,
  asked: Asked = {},
) {
  const { owner, bound } = boundRoute(app, key);
  const { route } = bound;
  const ctx: Ctx = { ...app.ctx({ actor }), em, extension: owner };
  const request = {
    params: route.params ? route.params.parse(asked.params ?? {}) : {},
    query: route.query ? route.query.parse(asked.query ?? {}) : {},
    body: route.body ? route.body.parse(asked.body ?? {}) : undefined,
  };
  const answer = await bound.handler(request as never, ctx);
  await em.flush();
  return answer;
}
