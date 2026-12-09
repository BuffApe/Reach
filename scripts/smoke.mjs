import { randomUUID } from 'node:crypto';
import { t } from './smoke.words.mjs';
import { checkAddress, optionsOf, originOf } from './smoke-target.mjs';

const number = new Intl.NumberFormat('en', { useGrouping: false });

async function request(origin, path, { status = 200, body, token } = {}) {
  const url = new URL(path, origin);
  const method = body ? 'POST' : 'GET';
  const asked = `${method} ${url.href}`;
  let response;
  try {
    response = await fetch(url, {
      method,
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
      headers: {
        ...(body && { 'content-type': 'application/json' }),
        ...(token && { authorization: `Bearer ${token}` }),
      },
      ...(body && { body: JSON.stringify(body) }),
    });
  } catch (error) {
    const code = error.cause?.code ?? error.name;
    throw new Error(t('network', { asked, code }));
  }
  const received = `${asked} → ${number.format(response.status)}`;
  const fail = (reason) => {
    throw new Error(`${received}. ${reason}`);
  };
  if (response.status !== status) {
    await response.body?.cancel();
    fail(t('status', { status: number.format(status) }));
  }
  return { response, received, fail };
}

async function json(check) {
  try {
    return await check.response.json();
  } catch {
    check.fail(t('json'));
  }
}

async function health(base) {
  const check = await request(base, '/health');
  const { status, queue } = (await json(check)) ?? {};
  if (status !== 'ok') check.fail(t('health'));
  if (queue === null || queue === undefined) {
    console.log(check.received);
    return;
  }
  const { waiting, oldestWaitSeconds } = queue;
  if (![waiting, oldestWaitSeconds].every((n) => Number.isSafeInteger(n) && n >= 0)) {
    check.fail(t('queue'));
  }
  console.log(
    check.received,
    t('queueNumbers', {
      waiting: number.format(waiting),
      oldestWaitSeconds: number.format(oldestWaitSeconds),
    }),
  );
}

function frontendMarkers(html) {
  // Skip comments and inline source so text that mentions the root does not count as an element.
  const tags =
    /<!--[\s\S]*?(?:-->|$)|<(script|style|template)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)|<([a-z][\w:-]*)(?=[\s/>])((?:"[^"]*"|'[^']*'|[^"'<>])*)>/gi;
  const attributes = /([^\s=/'"<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g;
  let root = false;
  let buildId;
  for (const [, , tag, attrs] of html.matchAll(tags)) {
    const name = tag?.toLowerCase();
    if (name !== 'div' && name !== 'meta') continue;
    const values = Object.fromEntries(
      Array.from(attrs.matchAll(attributes), ([, key, double, single, bare]) => [
        key.toLowerCase(),
        double ?? single ?? bare,
      ]),
    );
    if (name === 'div' && values.id === 'root') root = true;
    if (name === 'meta' && ['build-id', 'ape-release'].includes(values.name?.toLowerCase())) {
      buildId ||= values.content?.trim();
    }
  }
  return { root, buildId };
}

async function frontend(origin) {
  const check = await request(origin, '/');
  if (!/^text\/html(?:;|$)/i.test(check.response.headers.get('content-type') ?? '')) {
    await check.response.body?.cancel();
    check.fail(t('html'));
  }
  const html = await check.response.text().catch(() => check.fail(t('html')));
  const { root, buildId } = frontendMarkers(html);
  if (!root) check.fail(t('root'));
  console.log(check.received, ...(buildId ? [t('buildId', { id: JSON.stringify(buildId) })] : []));
}

async function deployedApp(options) {
  const check = await request(options.base, '/console.json');
  const settings = await json(check);
  if (settings?.environment !== 'staging' && !options.production) check.fail(t('environment'));
  if (settings?.environment !== 'staging' && options.credentials) check.fail(t('stagingSignIn'));
  let app;
  try {
    app = originOf(settings?.appUrl);
    checkAddress(app, options);
  } catch (error) {
    check.fail(error.message);
  }
  return app;
}

async function expectStatus(base, path, options) {
  const check = await request(base, path, options);
  await check.response.body?.cancel();
  console.log(check.received);
}

async function signIn(base, credentials) {
  // @buffcore/modules identity/plugin.d.ts and Better Auth's sign-in.d.mts declare this route.
  const signIn = await request(base, '/v1/auth/sign-in/email', { body: credentials });
  const { token, twoFactorRedirect } = (await json(signIn)) ?? {};
  if (twoFactorRedirect || typeof token !== 'string' || !/^\S+$/.test(token)) {
    signIn.fail(t('session'));
  }
  console.log(signIn.received);

  const me = await request(base, '/v1/me', { token });
  const { accounts } = (await json(me)) ?? {};
  const names = Array.isArray(accounts)
    ? accounts
        .map((account) => account?.displayId)
        .filter((name) => typeof name === 'string' && name.trim())
    : [];
  if (names.length === 0) me.fail(t('workspace'));
  console.log(me.received);
}

async function smoke(options) {
  const { base, credentials, insecure } = options;
  if (insecure) {
    console.log(t('insecure'));
    // The CLI only fetches validated private origins in this mode and never follows redirects.
    process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
  } else {
    // biome-ignore lint/suspicious/noUndeclaredEnvVars: This CLI runs outside of Turbo.
    if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0') throw new Error(t('tlsEnvironment'));
  }

  const app = await deployedApp(options);
  await health(base);
  await frontend(app);
  await frontend(base);
  await expectStatus(base, '/v1/me', { status: 401 });
  await expectStatus(base, '/v1/ext/contacts/events', {
    status: 401,
    body: { key: `smoke-invalid-${randomUUID()}`, name: 'smoke_check', person: {} },
  });
  await expectStatus(base, `/v1/ext/flows/join/smoke-missing-${randomUUID()}`, { status: 404 });
  if (credentials) await signIn(base, credentials);
  console.log(t('passed'));
}

try {
  await smoke(optionsOf(process.argv.slice(2), process.env));
} catch (error) {
  const message = error.code?.startsWith('ERR_PARSE_ARGS') ? t('usage') : error.message;
  console.error(t('failed', { message }));
  process.exitCode = 1;
}
