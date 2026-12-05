import { randomUUID } from 'node:crypto';
import { signInAsDeskOwner } from '../src/auth.ts';
import { targets } from '../src/environment.ts';
import { newEventKey } from '../src/event-key.ts';
import { expect, test } from '../src/fixtures.ts';

test('a product event adds a person and appears on the sources screen', async ({
  page,
  request,
}) => {
  const email = `reach-person-${randomUUID()}@example.test`;
  const name = 'End to End Signup';
  await signInAsDeskOwner(page);
  const key = await newEventKey(page);

  const received = await request.post(new URL('/v1/ext/contacts/events', targets.api).href, {
    data: { key, name: 'signed_up', person: { name, email } },
    maxRedirects: 0,
  });
  expect(received.ok(), `Event ingest returned HTTP ${received.status()}`).toBe(true);
  const result = (await received.json()) as { created: boolean; personId: string };
  expect(result.created).toBe(true);

  await page.reload();
  await expect(page.getByText('The last events', { exact: true })).toBeVisible();
  await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
  await page.goto(`/people/${encodeURIComponent(result.personId)}`);
  await expect(page.getByText(email, { exact: true }).first()).toBeVisible();
});
