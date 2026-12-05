import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { root } from './environment.ts';

// BuffCore server's mail.d.ts describes OutgoingMail and the development outbox.
export interface DevMail {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** The sender's name beside the service's address (C-139). */
  fromName?: string;
  /** A marketing email's one-click unsubscribe, when its address is https (C-139). */
  listUnsubscribe?: { url: string; oneClick?: boolean };
}

function isMissing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException | null)?.code === 'ENOENT';
}

function isDevMail(value: unknown): value is DevMail {
  if (typeof value !== 'object' || value === null) return false;
  return ['to', 'subject', 'text', 'html'].every(
    (key) => typeof Reflect.get(value, key) === 'string',
  );
}

async function readFreshMail(file: string, since: number): Promise<DevMail | undefined> {
  try {
    if ((await stat(file)).mtimeMs < since) return;
    const value: unknown = JSON.parse(await readFile(file, 'utf8'));
    if (isDevMail(value)) return value;
  } catch (error) {
    // A writer can be between creating the file and finishing its JSON.
    if (!(error instanceof SyntaxError) && !isMissing(error)) throw error;
  }
}

export async function findMail(
  directory: string,
  since: number,
  matches: (mail: DevMail) => boolean,
): Promise<DevMail | undefined> {
  const entries = await readdir(directory, { withFileTypes: true }).catch((error: unknown) => {
    if (isMissing(error)) return [];
    throw error;
  });
  const files = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => entry.name)
    .sort()
    .reverse();
  for (const name of files) {
    const mail = await readFreshMail(join(directory, name), since);
    if (mail && matches(mail)) return mail;
  }
}

export async function waitForMail(
  description: string,
  since: number,
  matches: (mail: DevMail) => boolean,
  /** How long to look: longer for mail a scheduled job sends (`flows.take_pending` runs each minute). */
  withinMs = 45_000,
): Promise<DevMail> {
  const directory = join(root, '.ape', 'emails');
  const deadline = Date.now() + withinMs;
  do {
    const found = await findMail(directory, since, matches);
    if (found) return found;
    await setTimeout(250);
  } while (Date.now() < deadline);
  throw new Error(`No fresh ${description} appeared in ${directory}.`);
}

export function codeFrom(mail: DevMail): string | undefined {
  return mail.text.match(/^\s*([0-9]{6})\s*$/m)?.[1];
}

/**
 * The person's own link at the foot of a marketing email, on the app being tested: https, or the
 * app's own http address on this machine, which development uses (C-139).
 */
export function preferencesLink(mail: DevMail, app: URL): URL | undefined {
  const match = mail.text.match(/Unsubscribe or choose what you get: (https?:\/\/\S+)/);
  if (!match?.[1] || !URL.canParse(match[1])) return undefined;
  const url = new URL(match[1]);
  if (url.origin === app.origin && /^\/u\/[^/]+$/.test(url.pathname)) return url;
}
