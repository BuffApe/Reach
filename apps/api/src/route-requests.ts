import { uuidv7 } from '@buffcore/db';
import type { BoundRoute } from '@buffcore/server';
import { z } from 'zod';

/**
 * Requests made from a route's own contract (its path, its params, its query and its body), for the
 * tests that call every route as someone: C-125's roles and C-126's acting workspace.
 */

interface Schema {
  type?: string | string[];
  format?: string;
  enum?: unknown[];
  const?: unknown;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  oneOf?: Schema[];
  anyOf?: Schema[];
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  pattern?: string;
}

const schemaOf = (schema: unknown): Schema | null =>
  schema
    ? (z.toJSONSchema(schema as z.ZodType, {
        io: 'input',
        unrepresentable: 'any',
        reused: 'inline',
      }) as Schema)
    : null;

const CANDIDATES = ['x', '/x', '<x@x.x>', 'x@x.x', 'x_x', '2030-01'];
// These queries validate the IDs after splitting the string, beyond the JSON Schema input shape.
const MESSAGE_ID_QUERIES = new Set([
  '/v1/ext/channels/message-opens',
  '/v1/ext/conversations/playbook-replies',
]);

function value(schema: Schema, name: string, variant: number): unknown {
  const branches = schema.oneOf ?? schema.anyOf;
  if (branches?.length) return value(branches[variant % branches.length] as Schema, name, variant);
  if (schema.const !== undefined) return schema.const;
  if (schema.enum?.length) return schema.enum[variant % schema.enum.length];
  const type = Array.isArray(schema.type)
    ? schema.type.find((kind) => kind !== 'null')
    : schema.type;
  if (type === 'string') {
    if (schema.format === 'uuid') return uuidv7();
    if (schema.format === 'email') return 'sam@example.com';
    if (schema.format === 'date-time') return '2030-01-01T00:00:00.000Z';
    if (schema.format === 'date') return '2030-01-01';
    const fitting = schema.pattern
      ? CANDIDATES.find((candidate) => new RegExp(schema.pattern as string).test(candidate))
      : undefined;
    return fitting ?? 'x'.repeat(Math.min(schema.minLength ?? 1, schema.maxLength ?? 1000));
  }
  if (type === 'integer' || type === 'number') {
    return Math.min(Math.max(schema.minimum ?? 1, 1), schema.maximum ?? Number.MAX_SAFE_INTEGER);
  }
  if (type === 'boolean') return variant % 2 === 1;
  if (type === 'array') return schema.items ? [value(schema.items, name, variant)] : [];
  if (type === 'object') return pick(schema, Object.keys(schema.properties ?? {}), variant);
  return undefined;
}

function pick(schema: Schema, names: string[], variant: number) {
  const out: Record<string, unknown> = {};
  for (const name of names) {
    const filled = value(schema.properties?.[name] as Schema, name, variant);
    if (filled !== undefined) out[name] = filled;
  }
  return out;
}

/** The shapes one object takes: everything, the required fields alone, and each optional one beside them. */
function shapes(schema: Schema | null): unknown[] {
  if (!schema) return [undefined];
  const branches = schema.oneOf ?? schema.anyOf;
  if (branches) return branches.flatMap((branch) => shapes(branch));
  const names = Object.keys(schema.properties ?? {});
  const required = names.filter((name) => schema.required?.includes(name));
  const optional = names.filter((name) => !required.includes(name));
  return [
    pick(schema, names, 0),
    pick(schema, required, 0),
    ...optional.map((name) => pick(schema, [...required, name], 0)),
  ];
}

/** The requests to try for a route: each shape of its params, query and body. */
export function candidatesFor(route: BoundRoute['route']): { url: string; body?: unknown }[] {
  const parts = route as unknown as {
    path: string;
    params?: unknown;
    query?: unknown;
    body?: unknown;
  };
  const out: { url: string; body?: unknown }[] = [];
  const queries = MESSAGE_ID_QUERIES.has(parts.path)
    ? [{ ids: uuidv7() }]
    : shapes(schemaOf(parts.query));
  for (const params of shapes(schemaOf(parts.params))) {
    const path = parts.path.replace(/:(\w+)/g, (_all, name) =>
      encodeURIComponent(
        String((params as Record<string, unknown> | undefined)?.[name] ?? uuidv7()),
      ),
    );
    for (const query of queries) {
      const search = new URLSearchParams(
        Object.entries((query ?? {}) as Record<string, unknown>).map(([k, v]): [string, string] => [
          k,
          String(v),
        ]),
      ).toString();
      for (const body of shapes(schemaOf(parts.body))) {
        out.push({
          url: search ? `${path}?${search}` : path,
          ...(body === undefined ? {} : { body }),
        });
      }
    }
  }
  return out;
}
