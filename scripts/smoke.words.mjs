const en = {
  usage: () => 'Usage: pnpm smoke <base address> [--insecure] [--production]',
  origin: () => 'Give an HTTPS origin with no credentials, path, query or fragment.',
  privateTls: ({ url }) => `--insecure requires a private IP address. Received ${url}.`,
  private: ({ url }) => `A public address requires --production. Received ${url}.`,
  credentials: () => 'Set both SMOKE_EMAIL and SMOKE_PASSWORD or leave both unset.',
  network: ({ asked, code }) => `${asked} failed to answer (${code}).`,
  status: ({ status }) => `Expected HTTP ${status}.`,
  json: () => 'Expected a JSON response.',
  health: () => 'Expected /health to report status ok.',
  queue: () => 'Expected nonnegative counts for waiting and oldestWaitSeconds.',
  queueNumbers: ({ waiting, oldestWaitSeconds }) =>
    `Queue waiting=${waiting}, oldestWaitSeconds=${oldestWaitSeconds}.`,
  html: () => 'Expected an HTML page.',
  root: () => 'Expected a div with id="root" in the HTML.',
  buildId: ({ id }) => `Build ID ${id}.`,
  environment: () => 'Expected a staging server. Other environments require --production.',
  stagingSignIn: () => 'The optional sign-in requires a staging server.',
  session: () => 'Expected a session token from password sign-in.',
  workspace: () => 'Expected /v1/me to name a workspace.',
  insecure: () =>
    'Using --insecure for private IP addresses. TLS certificates will not be verified.',
  tlsEnvironment: () => 'Unset NODE_TLS_REJECT_UNAUTHORIZED before running the smoke check.',
  passed: () => 'Smoke check passed.',
  failed: ({ message }) => `Smoke check failed. ${message}`,
};

const es = {
  usage: () => 'Uso: pnpm smoke <dirección base> [--insecure] [--production]',
  origin: () => 'Indica un origen HTTPS sin credenciales, ruta, consulta ni fragmento.',
  privateTls: ({ url }) => `--insecure requiere una dirección IP privada. Se recibió ${url}.`,
  private: ({ url }) => `Una dirección pública requiere --production. Se recibió ${url}.`,
  credentials: () => 'Define SMOKE_EMAIL y SMOKE_PASSWORD o deja ambas variables sin definir.',
  network: ({ asked, code }) => `${asked} no respondió (${code}).`,
  status: ({ status }) => `Se esperaba HTTP ${status}.`,
  json: () => 'Se esperaba una respuesta JSON.',
  health: () => 'Se esperaba que /health indicara el estado ok.',
  queue: () => 'Se esperaban valores no negativos para waiting y oldestWaitSeconds.',
  queueNumbers: ({ waiting, oldestWaitSeconds }) =>
    `Cola waiting=${waiting}, oldestWaitSeconds=${oldestWaitSeconds}.`,
  html: () => 'Se esperaba una página HTML.',
  root: () => 'Se esperaba un div con id="root" en el HTML.',
  buildId: ({ id }) => `ID de compilación ${id}.`,
  environment: () => 'Se esperaba un servidor de pruebas. Otros entornos requieren --production.',
  stagingSignIn: () => 'El inicio de sesión opcional requiere un servidor de pruebas.',
  session: () => 'Se esperaba un token de sesión al iniciar sesión con contraseña.',
  workspace: () => 'Se esperaba que /v1/me indicara un espacio de trabajo.',
  insecure: () => 'Se usa --insecure para IP privadas. No se verificarán los certificados TLS.',
  tlsEnvironment: () => 'Elimina NODE_TLS_REJECT_UNAUTHORIZED antes de ejecutar la comprobación.',
  passed: () => 'La comprobación pasó.',
  failed: ({ message }) => `La comprobación falló. ${message}`,
};

export function t(key, values) {
  const locale =
    process.env.APE_LOCALE ??
    new Intl.Locale(Intl.DateTimeFormat().resolvedOptions().locale).language;
  return (locale.toLowerCase().startsWith('es') ? es : en)[key](values);
}
