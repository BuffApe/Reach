import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { after, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const script = fileURLToPath(new URL('./smoke.mjs', import.meta.url));
const run = promisify(execFile);
const html = '<!doctype html><html><head></head><body><div id="root"></div></body></html>';
const credentials = { email: 'smoke@member.invalid', password: 'fixture-smoke-password' };
const env = {
  ...process.env,
  APE_LOCALE: 'en',
  SMOKE_EMAIL: '',
  SMOKE_PASSWORD: '',
  NODE_TLS_REJECT_UNAUTHORIZED: '',
};
const signInEnv = { SMOKE_EMAIL: credentials.email, SMOKE_PASSWORD: credentials.password };

const routes = {
  settings: 'GET /console.json',
  health: 'GET /health',
  app: 'GET app/',
  console: 'GET /',
  anon: 'GET /v1/me',
  events: 'POST /v1/ext/contacts/events',
  waitlist: 'GET /v1/ext/flows/join/',
  signIn: 'POST /v1/auth/sign-in/email',
  member: 'GET member/v1/me',
};
const ordered = Object.values(routes);
const unsigned = ordered.slice(0, 7);
const goodHealth = {
  status: 'ok',
  checks: { database: 'ok', redis: 'ok', storage: 'ok' },
  queue: { waiting: 2, oldestWaitSeconds: 17 },
};

const requests = [];
let answers;
let base;
let app;

function handle(surface) {
  return async (req, res) => {
    const body = [];
    for await (const chunk of req) body.push(chunk);
    const path = req.url.startsWith('/v1/ext/flows/join/') ? '/v1/ext/flows/join/' : req.url;
    const role = req.headers.authorization && path === '/v1/me' ? 'member' : surface;
    const route = `${req.method} ${role}${path}`;
    requests.push({
      route,
      path: req.url,
      auth: req.headers.authorization,
      body: Buffer.concat(body).toString(),
    });
    const [status, result, headers] = answers[route] ?? [500, {}];
    res.writeHead(status, {
      'content-type': typeof result === 'string' ? 'text/html; charset=utf-8' : 'application/json',
      ...headers,
    });
    res.end(typeof result === 'string' ? result : JSON.stringify(result));
  };
}

const apiServer = createServer(handle(''));
const appServer = createServer(handle('app'));

async function origin(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return `http://127.0.0.1:${server.address().port}`;
}

before(async () => {
  base = await origin(apiServer);
  app = await origin(appServer);
});

after(async () => {
  await Promise.all(
    [apiServer, appServer]
      .filter((server) => server.listening)
      .map(async (server) => {
        const closed = once(server, 'close');
        server.close();
        await closed;
      }),
  );
});

beforeEach(() => {
  requests.length = 0;
  answers = {
    [routes.health]: [200, goodHealth],
    [routes.settings]: [200, { appUrl: app, environment: 'staging' }],
    [routes.app]: [200, html],
    [routes.console]: [200, html],
    [routes.anon]: [401, {}],
    [routes.events]: [401, {}],
    [routes.waitlist]: [404, {}],
    [routes.signIn]: [200, { token: 'fixture-session' }],
    [routes.member]: [
      200,
      { accounts: [{ id: 'fixture-workspace', displayId: 'Fixture workspace' }] },
    ],
  };
});

function smoke(args = [base], extraEnv = {}) {
  return run(process.execPath, [script, ...args], {
    env: { ...env, ...extraEnv },
    timeout: 15_000,
  });
}

const seen = () => requests.map(({ route }) => route);
const secretOutput = /fixture-smoke-password|fixture-session|smoke@member.invalid/;

async function refused(args, message, extraEnv) {
  await assert.rejects(smoke(args, extraEnv), (error) => {
    assert.equal(error.code, 1);
    assert.match(error.stderr, message);
    assert.doesNotMatch(error.stderr + error.stdout, secretOutput);
    return true;
  });
}

test('checks an unsigned deployment in order', async () => {
  const result = await smoke();
  assert.match(result.stdout, /Smoke check passed\./);
  assert.match(result.stdout, /Queue waiting=2, oldestWaitSeconds=17/);
  assert.doesNotMatch(result.stdout, /Build ID/);
  assert.deepEqual(seen(), unsigned);
  const payload = JSON.parse(requests[5].body);
  assert.match(payload.key, /^smoke-invalid-/);
  assert.deepEqual(payload.person, {});
  assert.match(requests[6].path, /^\/v1\/ext\/flows\/join\/smoke-missing-/);
  assert.ok(requests.every(({ auth }) => auth === undefined));
});

for (const queue of [undefined, null]) {
  test(`accepts healthy JSON with queue ${queue}`, async () => {
    answers[routes.health] = [200, { status: 'ok', queue }];
    const result = await smoke();
    assert.match(result.stdout, /Smoke check passed\./);
    assert.doesNotMatch(result.stdout, /Queue waiting=/);
    assert.deepEqual(seen(), unsigned);
  });
}

test('prints optional frontend build IDs even when they differ', async () => {
  answers[routes.health] = [200, { ...goodHealth, release: 'api-build' }];
  answers[routes.app] = [
    200,
    html.replace('</head>', '<meta content="app-build" name="ape-release"></head>'),
  ];
  answers[routes.console] = [
    200,
    '<meta name="build-id" content="console-build"><DIV class="mount" ID=root></DIV>',
  ];
  const result = await smoke();
  assert.match(result.stdout, /Build ID "app-build"/);
  assert.match(result.stdout, /Build ID "console-build"/);
  assert.deepEqual(seen(), unsigned);
});

test('signs in and uses the session only on the final /v1/me', async () => {
  const result = await smoke([base], signInEnv);
  assert.match(result.stdout, /Smoke check passed/);
  assert.deepEqual(seen(), ordered);
  assert.deepEqual(JSON.parse(requests[7].body), credentials);
  assert.equal(requests[8].auth, 'Bearer fixture-session');
  assert.ok(requests.slice(0, 8).every(({ auth }) => auth === undefined));
  assert.doesNotMatch(result.stdout, secretOutput);
});

const failures = [
  ['unhealthy API', routes.health, [503, {}], /GET .*\/health → 503.*Expected HTTP 200/],
  ['invalid health JSON', routes.health, [200, '<html>'], /Expected a JSON response/],
  [
    'health JSON reports down',
    routes.health,
    [200, { ...goodHealth, status: 'down' }],
    /Expected \/health to report status ok/,
  ],
  [
    'bad queue number',
    routes.health,
    [200, { ...goodHealth, queue: { waiting: 0, oldestWaitSeconds: '1' } }],
    /waiting and oldestWaitSeconds/,
  ],
  [
    'incomplete queue',
    routes.health,
    [200, { ...goodHealth, queue: { waiting: 2 } }],
    /waiting and oldestWaitSeconds/,
  ],
  ['missing console settings', routes.settings, [404, {}], /GET .*\/console.json → 404/],
  ['app down', routes.app, [503, {}], /GET .* → 503/],
  ['app without HTML', routes.app, [200, {}], /Expected an HTML page/],
  [
    'app HTML without its root',
    routes.app,
    [200, '<meta name="build-id" content="app-build"><div id="missing"></div>'],
    /Expected a div with id="root"/,
  ],
  ['console down', routes.console, [503, {}], /GET .* → 503/],
  [
    'console HTML with root markup only in a comment or script',
    routes.console,
    [200, '<!-- <div id="root"></div> --><script>const sample = \'<div id="root">\';</script>'],
    /Expected a div with id="root"/,
  ],
  ['unprotected me', routes.anon, [200, {}], /GET .*\/v1\/me → 200.*Expected HTTP 401/],
  [
    'accepted inauthentic event',
    routes.events,
    [200, {}],
    /POST .*\/events → 200.*Expected HTTP 401/,
  ],
  ['broken waitlist', routes.waitlist, [500, {}], /GET .*\/join\/.* → 500.*Expected HTTP 404/],
  ['rejected password', routes.signIn, [401, credentials], /POST .*\/sign-in\/email → 401/],
  [
    'second step required',
    routes.signIn,
    [200, { twoFactorRedirect: true }],
    /Expected a session token/,
  ],
  ['me refuses session', routes.member, [401, {}], /GET .*\/v1\/me → 401.*Expected HTTP 200/],
  [
    'no named workspace',
    routes.member,
    [200, { accounts: [{ displayId: '' }] }],
    /Expected .* to name a workspace/,
  ],
];

for (const [name, route, answer, message] of failures) {
  test(`stops on ${name}`, async () => {
    answers[route] = answer;
    await refused([base], message, signInEnv);
    assert.deepEqual(seen(), ordered.slice(0, ordered.indexOf(route) + 1));
  });
}

test('refuses public addresses without an opt-in and public TLS bypass even with it', async () => {
  await refused(['https://reach.invalid'], /public address requires --production/);
  await refused(['https://reach.invalid', '--production', '--insecure'], /requires a private IP/);
  assert.deepEqual(seen(), []);
});

test('requires an opt-in for private production and runs the same checks with it', async () => {
  answers[routes.settings] = [200, { appUrl: app, environment: 'production' }];
  await refused([base], /Expected a staging server/);
  assert.deepEqual(seen(), unsigned.slice(0, 1));
  requests.length = 0;
  await smoke([base, '--production']);
  assert.deepEqual(seen(), unsigned);
  requests.length = 0;
  await refused([base, '--production'], /optional sign-in requires a staging server/, signInEnv);
  assert.deepEqual(seen(), unsigned.slice(0, 1));
});

test('reports --insecure and refuses a public app origin in that mode', async () => {
  const result = await smoke([base, '--insecure']);
  assert.match(result.stdout, /Using --insecure/);
  assert.deepEqual(seen(), unsigned);
  requests.length = 0;
  answers[routes.settings] = [200, { appUrl: 'https://reach.invalid', environment: 'staging' }];
  await refused([base, '--insecure'], /requires a private IP/);
  assert.deepEqual(seen(), unsigned.slice(0, 1));
});

test('refuses a request redirect before following it', async () => {
  answers[routes.health] = [302, {}, { location: app }];
  await refused([base, '--insecure'], /GET .*\/health → 302/);
  assert.deepEqual(seen(), unsigned.slice(0, 2));
});

test('requires both credentials and refuses a bypass inherited from the environment', async () => {
  await refused([base], /Set both SMOKE_EMAIL and SMOKE_PASSWORD/, {
    SMOKE_EMAIL: credentials.email,
  });
  await refused([base], /Unset NODE_TLS_REJECT_UNAUTHORIZED/, {
    NODE_TLS_REJECT_UNAUTHORIZED: '0',
  });
  assert.deepEqual(seen(), []);
});
