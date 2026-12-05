import { randomUUID } from 'node:crypto';
import { signInAsDeskOwner } from '../src/auth.ts';
import { targets } from '../src/environment.ts';
import { newEventKey } from '../src/event-key.ts';
import { expect, test } from '../src/fixtures.ts';

/**
 * J17, timing she sets (C-138): her product says someone finished setup, so the event is one she can
 * pick. On a new flow she sets its wait to 9 am their time on a weekday, then to "up to 5 days for them
 * to finish setup", and the recipe reads each back. Under "Stop when…" she turns the reply off and
 * adds the setup event; all of it is kept, so a reload reads it the same. A Decide comes from a
 * playbook or the API: the app adds only a step to tell the team.
 */
test('she sets a wait their time, a wait for her product’s event, and when it stops', async ({
  page,
  request,
}) => {
  const run = randomUUID().slice(0, 8);
  const event = `setup_done_${run}`;
  await signInAsDeskOwner(page);
  const key = await newEventKey(page);

  // Her product says Dana finished setup: now her newest event.
  const sent = await request.post(new URL('/v1/ext/contacts/events', targets.api).href, {
    data: {
      key,
      name: event,
      person: { name: 'Dana Fields', email: `reach-dana-${run}@example.test` },
    },
    maxRedirects: 0,
  });
  expect(sent.ok(), `Event ingest returned HTTP ${sent.status()}`).toBe(true);

  await page.goto('/flows/new');
  await page.getByText('Follow up after a trial ends', { exact: true }).click();
  await page.getByText('Use this recipe', { exact: true }).click();
  await expect(page).toHaveURL(/\/flows\/[0-9a-f-]{36}$/);

  // 9 am on their own clock, weekdays only.
  await page.getByRole('button', { name: 'Edit Then, 3 days later' }).click();
  await page.getByText('Until a time, their time', { exact: true }).click();
  await page.getByRole('switch', { name: 'Weekdays only' }).click();
  await page.getByText('Done', { exact: true }).click();
  const morning = 'Then, at 9:00 AM their time on a weekday';
  await expect(page.getByText(morning, { exact: true })).toBeVisible();

  // Then up to 5 days for them to finish setup.
  await page.getByRole('button', { name: `Edit ${morning}` }).click();
  await page.getByText('Until they do something', { exact: true }).click();
  await page.getByText(event, { exact: true }).last().click();
  await page.getByLabel('Give up after').fill('5');
  await page.getByText('Days', { exact: true }).click();
  await page.getByText('Done', { exact: true }).click();
  const waits = `Then, wait up to 5 days for ${event}`;
  await expect(page.getByText(waits, { exact: true })).toBeVisible();

  // Stop when: not on a reply, but when they finish setup.
  await expect(page.getByText('Stops when they reply', { exact: true })).toBeVisible();
  await page.getByRole('switch', { name: 'They reply' }).click();
  await page.getByText('Add an event', { exact: true }).click();
  await page.getByText(event, { exact: true }).last().click();
  const stops = `Stops when they do ${event}`;
  await expect(page.getByText(stops, { exact: true })).toBeVisible();

  // Kept: a reload reads the same.
  await page.reload();
  await expect(page.getByText(waits, { exact: true })).toBeVisible();
  await expect(page.getByText(stops, { exact: true })).toBeVisible();
  await expect(page.getByRole('switch', { name: 'They reply' })).not.toBeChecked();
});
