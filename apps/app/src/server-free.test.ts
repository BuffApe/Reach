import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * The app's bundle never reaches the server's code. A package's contract or page that imports an
 * entity pulls the database into the bundle, and Metro refuses to build it, so the app is blank (seen
 * after C-137, when a contract took its statuses from its entity). Unit tests run on Node, where the
 * import works, so only this walk catches it before the app is opened.
 */
const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = resolve(APP, '../..');
const SERVER_ONLY = /^(@buffcore\/(server|db)|@mikro-orm\/)/;
const IMPORTS =
  /(?:^|\n)\s*(?:import|export)\s+(type\s+)?(?:[^;'"]*?\sfrom\s+)?['"]([^'"]+)['"]|(?:import|require)\(\s*['"]([^'"]+)['"]\s*\)/g;

/** Each workspace package by its name: its folder and what it exports. */
function workspacePackages() {
  const found = new Map<string, { dir: string; exports: Record<string, string> }>();
  for (const group of ['packages', 'apps']) {
    for (const name of readdirSync(join(ROOT, group))) {
      const file = join(ROOT, group, name, 'package.json');
      if (!existsSync(file)) continue;
      const pkg = JSON.parse(readFileSync(file, 'utf8'));
      const exports = typeof pkg.exports === 'object' && pkg.exports ? pkg.exports : {};
      found.set(pkg.name, { dir: join(ROOT, group, name), exports });
    }
  }
  return found;
}

const asFile = (path: string) =>
  [path, `${path}.ts`, `${path}.tsx`, join(path, 'index.ts')].find(
    (one) => existsSync(one) && /\.(ts|tsx|js|mjs)$/.test(one),
  );

/** The file a specifier names, when it is the app's or a workspace package's; none otherwise. */
function resolved(from: string, spec: string, packages: ReturnType<typeof workspacePackages>) {
  if (spec.startsWith('.')) return asFile(resolve(dirname(from), spec));
  const parts = spec.split('/');
  const name = spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
  const pkg = name ? packages.get(name) : undefined;
  if (!pkg) return undefined;
  const sub = `.${spec.slice(name?.length ?? 0)}` || '.';
  const target = pkg.exports[sub === '.' ? '.' : sub];
  return typeof target === 'string' ? asFile(join(pkg.dir, target)) : undefined;
}

/** Every chain from the app's files to a server-only import, as `file → … → specifier`. */
function serverReaches(): string[] {
  const packages = workspacePackages();
  const starts = [join(APP, 'index.ts')];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name))
        starts.push(path);
    }
  };
  walk(join(APP, 'src'));
  const seen = new Map<string, string>();
  const queue = starts.map((file) => ({ file, via: file.slice(ROOT.length + 1) }));
  const reaches: string[] = [];
  while (queue.length > 0) {
    const next = queue.shift();
    if (!next || seen.has(next.file)) continue;
    seen.set(next.file, next.via);
    const source = readFileSync(next.file, 'utf8');
    for (const match of source.matchAll(IMPORTS)) {
      if (match[1]) continue; // `import type` and `export type` leave nothing in the bundle.
      const spec = match[2] ?? match[3];
      if (!spec || spec.endsWith('.json')) continue;
      if (SERVER_ONLY.test(spec)) {
        reaches.push(`${next.via} → ${spec}`);
        continue;
      }
      const file = resolved(next.file, spec, packages);
      if (file && !seen.has(file)) {
        queue.push({ file, via: `${next.via} → ${file.slice(ROOT.length + 1)}` });
      }
    }
  }
  return reaches;
}

describe("the app's bundle", () => {
  it('reaches no server code through the packages it imports', () => {
    expect(serverReaches()).toEqual([]);
  });
});
