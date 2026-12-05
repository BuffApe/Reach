import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../../../', import.meta.url));

export function isLoopback(host: string): boolean {
  return host === 'localhost' || host === '[::1]' || /^127(?:\.\d+){3}$/.test(host);
}

function devOrigin(value: string, name: string): URL {
  const url = URL.canParse(value) ? new URL(value) : null;
  if (
    !url ||
    !['http:', 'https:'].includes(url.protocol) ||
    !isLoopback(url.hostname) ||
    url.username ||
    url.password ||
    url.href !== `${url.origin}/`
  ) {
    throw new Error(`${name} must be an HTTP or HTTPS loopback origin.`);
  }
  return url;
}

export function devTargets(env: NodeJS.ProcessEnv) {
  return {
    api: devOrigin(env.APE_API_URL ?? 'http://127.0.0.1:4700', 'APE_API_URL'),
    app: devOrigin(env.APE_APP_URL ?? 'http://127.0.0.1:4702', 'APE_APP_URL'),
    admin: devOrigin(env.APE_ADMIN_URL ?? 'http://127.0.0.1:4701', 'APE_ADMIN_URL'),
  };
}

export function requireFixtureMode(env: NodeJS.ProcessEnv) {
  if (env.APE_ENV !== undefined && env.APE_ENV !== 'development') {
    throw new Error('End-to-end journeys require APE_ENV=development.');
  }
  if (env.APE_AI_MODE !== 'fixture') {
    throw new Error('Set APE_AI_MODE=fixture before starting ape dev and running pnpm test:e2e.');
  }
}

export const targets = devTargets(process.env);
