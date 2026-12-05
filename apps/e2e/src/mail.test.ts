import assert from 'node:assert/strict';
import { mkdtemp, rmdir, unlink, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { codeFrom, type DevMail, findMail, preferencesLink } from './mail.ts';

const confirmation: DevMail = {
  to: 'member@example.test',
  subject: 'Your Reach code',
  text: 'Use this code to continue:\n\n012345\n\nIt works for 10 minutes.',
  html: '<p>012345</p>',
};

test('extracts a six-digit code, preserving leading zeroes', () => {
  assert.equal(codeFrom(confirmation), '012345');
  assert.equal(codeFrom({ ...confirmation, text: 'Your order was 1234567.' }), undefined);
});

test('keeps the mailed preferences link on the configured HTTPS app', () => {
  const app = new URL('https://localhost:4702');
  const footer = 'Unsubscribe or choose what you get: ';
  const href = 'https://localhost:4702/u/sample';
  assert.equal(preferencesLink({ ...confirmation, text: footer + href }, app)?.href, href);
  assert.equal(
    preferencesLink({ ...confirmation, text: `${footer}https://example.test/u/sample` }, app),
    undefined,
  );
  assert.equal(
    preferencesLink({ ...confirmation, text: `${footer}http://localhost:4702/u/sample` }, app),
    undefined,
  );
});

test('ignores stale mail, other recipients and incomplete writes', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'reach-e2e-mail-'));
  const paths: string[] = [];
  t.after(async () => {
    for (const path of paths) await unlink(path);
    await rmdir(dir);
  });
  const write = async (file: string, body: string) => {
    const path = join(dir, file);
    await writeFile(path, body);
    paths.push(path);
    return path;
  };
  const stale = await write('1-code.json', JSON.stringify(confirmation));
  const fresh = await write('2-code.json', JSON.stringify({ ...confirmation, text: '654321' }));
  await write('3-code.json', JSON.stringify({ ...confirmation, to: 'other@example.test' }));
  await write('4-incomplete.json', '{');
  const cutoff = new Date('2026-01-02T00:00:00Z');
  const older = new Date('2026-01-01T00:00:00Z');
  const newer = new Date('2026-01-03T00:00:00Z');
  await utimes(stale, older, older);
  await utimes(fresh, newer, newer);
  const found = await findMail(dir, +cutoff, (mail) => mail.to === confirmation.to);
  assert.equal(found && codeFrom(found), '654321');
  assert.equal(
    await findMail(
      dir,
      +cutoff,
      (mail) => codeFrom(mail) === '012345' && mail.to === confirmation.to,
    ),
    undefined,
  );
});
