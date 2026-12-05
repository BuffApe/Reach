import { randomUUID } from 'node:crypto';
import { signInAsDeskOwner } from '../src/auth.ts';
import { targets } from '../src/environment.ts';
import { newEventKey } from '../src/event-key.ts';
import { expect, test } from '../src/fixtures.ts';
import { waitForMail } from '../src/mail.ts';

/**
 * J16, steps 4 and 5 (C-137): Tomas forgets his password; her product calls Reach once with her Password
 * reset template, his address, the link and its own key for the email. The call answers queued at once,
 * the same key answers the same, an empty variable is refused, and the worker sends it on its next
 * minute, filled in, as the product. Its status says sent, the email arrives, and it is in Sent "From
 * your product". Every name is new on each run, so the journey needs no fresh seed.
 */
const TAKE_WAIT_MS = 120_000;

test('her product sends one email with one call, and she sees it in Sent', async ({
  page,
  request,
}) => {
  test.setTimeout(TAKE_WAIT_MS + 120_000);
  const run = randomUUID().slice(0, 8);
  const email = `reach-tomas-${run}@example.test`;
  const name = `Password reset ${run}`;
  const subject = `Reset your password ${run}`;
  await signInAsDeskOwner(page);
  const key = await newEventKey(page);

  // Her template: for receipts, codes and resets, so it can be sent from her product.
  await page.goto('/flows/templates/new');
  await page.getByPlaceholder('Name', { exact: true }).fill(name);
  await page.getByText('Receipts, codes and resets', { exact: true }).click();
  await page.getByPlaceholder('Subject', { exact: true }).fill(subject);
  await page
    .getByPlaceholder('Write what it says', { exact: true })
    .fill('Hi {first name}, choose a new password here: {reset link}');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/flows\/templates\/[0-9a-f-]{36}$/);
  await expect(page.getByText('Send from your product', { exact: true })).toBeVisible();

  const call = (path: string, data: object) =>
    request.post(new URL(`/v1/ext/flows/send${path}`, targets.api).href, {
      data: { key, ...data },
      maxRedirects: 0,
    });
  const reset = {
    template: name,
    to: { email, name: 'Tomas Rivera' },
    data: { reset_link: `https://app.example.test/reset/${run}` },
    idempotencyKey: `reset-${run}`,
  };

  // A variable with no value answers 422 at once, naming it, and keeps nothing.
  const refused = await call('', { ...reset, data: {}, idempotencyKey: `empty-${run}` });
  expect(refused.status()).toBe(422);
  expect(((await refused.json()) as { message: string }).message).toContain('reset link');

  const since = Date.now();
  const first = await call('', reset);
  expect(first.ok(), `Send returned HTTP ${first.status()}`).toBe(true);
  const answer = (await first.json()) as { id: string; status: string };
  expect(answer.status).toBe('queued');
  // The same key within a day answers the first answer, and sends nothing again.
  const again = await call('', reset);
  expect(await again.json()).toEqual(answer);

  // The worker's take runs once a minute (`* * * * *`): up to two minutes.
  const mail = await waitForMail(
    'email from her product',
    since,
    (message) => message.to === email && message.subject === subject,
    TAKE_WAIT_MS,
  );
  expect(mail.text).toContain(
    `Hi Tomas, choose a new password here: https://app.example.test/reset/${run}`,
  );
  // The worker's take keeps what it did when the take ends, a moment after the email is written.
  await expect
    .poll(async () => (await call('/status', { id: answer.id })).json(), { timeout: 30_000 })
    .toEqual({ id: answer.id, status: 'sent', why: '' });

  // In Sent, said as her product's: opened from the Inbox (opening /inbox/sent afresh lands on For
  // me, a polish item).
  await page.goto('/inbox');
  await page.getByText('Sent', { exact: true }).first().click();
  await expect(page).toHaveURL(/\/inbox\/sent$/);
  await expect(page.getByText(subject, { exact: true }).first()).toBeVisible();
  await expect(page.getByText(`From your product · ${name}`).first()).toBeVisible();
});
