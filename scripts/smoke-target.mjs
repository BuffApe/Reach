import { isIP } from 'node:net';
import { parseArgs } from 'node:util';
import { t } from './smoke.words.mjs';

function isPrivate(hostname) {
  const ip = hostname.replace(/^\[|\]$/g, '');
  if (isIP(ip) === 6) return ip === '::1' || /^f[cd]/i.test(ip);
  if (isIP(ip) !== 4) return false;
  const [first, second] = ip.split('.').map(Number);
  return (
    first === 10 ||
    first === 127 ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168)
  );
}

export function originOf(address) {
  let url;
  try {
    url = new URL(address);
  } catch {
    throw new Error(t('origin'));
  }
  const loopback = url.hostname.startsWith('127.') && isIP(url.hostname) === 4;
  const localHttp = url.protocol === 'http:' && (loopback || url.hostname === '[::1]');
  if (
    (url.protocol !== 'https:' && !localHttp) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error(t('origin'));
  }
  return url;
}

export function checkAddress(url, { insecure, production }) {
  if (insecure && !isPrivate(url.hostname)) throw new Error(t('privateTls', { url: url.origin }));
  if (!production && !isPrivate(url.hostname)) throw new Error(t('private', { url: url.origin }));
}

export function optionsOf(args, env) {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: { insecure: { type: 'boolean' }, production: { type: 'boolean' } },
  });
  if (positionals.length !== 1) throw new Error(t('usage'));
  const base = originOf(positionals[0]);
  checkAddress(base, values);

  const { SMOKE_EMAIL: email, SMOKE_PASSWORD: password } = env;
  if (Boolean(email) !== Boolean(password)) throw new Error(t('credentials'));
  return { ...values, base, credentials: email && password ? { email, password } : undefined };
}
