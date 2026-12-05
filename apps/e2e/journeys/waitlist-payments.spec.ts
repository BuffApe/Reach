import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { signInAsDeskOwner } from '../src/auth.ts';
import { expect, test } from '../src/fixtures.ts';
import { waitForMail } from '../src/mail.ts';
import { CONNECT_AND_TURN_ON_MS, waitClearOfRead } from '../src/stripe-read.ts';

/**
 * J18, the waitlist and payments start her flows (C-136). Priya joins her waitlist with her first name
 * and confirms; "Welcome them when they join" greets her by name with her place. Then Stripe, connected
 * read-only through the development simulator, says Iris paid for Pro, and her flow that starts "When
 * Stripe says they paid" thanks Iris from her own template. Both emails are transactional, so quiet hours
 * hold neither. Everyone is made up; the simulator's account is test mode and never real.
 *
 * Both are started by the worker: a confirmed place on its next minute's take (`flows.take_pending`),
 * a payment once Reach has read it, every 5 minutes (`contacts.read_payments`), then the take. Run with
 * the worker's schedules in place: see the README's REACH_E2E_KEEP_SEED.
 */
const TAKE_WAIT_MS = 120_000;
const PAYMENT_WAIT_MS = 7 * 60_000;

/** The waitlist's own page, opened when it isn't yet: answers its public address. */
async function openWaitlist(page: Page): Promise<URL> {
  const read = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/v1/ext/flows/waitlist' &&
      response.request().method() === 'GET',
  );
  await page.goto('/flows/playbooks/waitlist');
  const list = (await (await read).json()) as { url: string; state: string };
  if (list.state === 'ready') {
    await page.getByRole('button', { name: 'Open your page', exact: true }).click();
  }
  return new URL(list.url);
}

test('a confirmed place is welcomed by first name, with its place in line', async ({ page }) => {
  test.setTimeout(TAKE_WAIT_MS + 120_000);
  const run = randomUUID().slice(0, 8);
  const email = `reach-priya-${run}@example.test`;
  await signInAsDeskOwner(page);
  const join = await openWaitlist(page);

  // Her welcome, turned on from its sheet; on already from an earlier run, it says so.
  const turnOn = page.getByRole('button', { name: 'Welcome them when they join', exact: true });
  const opened = page.getByRole('button', { name: 'Open the welcome', exact: true });
  await expect(turnOn.or(opened)).toBeVisible();
  if (await turnOn.isVisible()) {
    await turnOn.click();
    await expect(
      page.getByText('Goes to each person who confirms a place, from now on'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Turn it on', exact: true }).click();
  }
  await expect(opened).toBeVisible();

  // Priya joins with her first name, and confirms from the email.
  const since = Date.now();
  await page.goto(join.pathname);
  await page.getByPlaceholder('First name (optional)', { exact: true }).fill('Priya');
  await page.getByPlaceholder('you@example.com', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Join the list', exact: true }).click();
  const confirmation = await waitForMail(
    'waitlist confirmation',
    since,
    (message) => message.to === email && /[?&]key=/.test(message.text),
  );
  expect(confirmation.text).toContain('Hi Priya,');
  const link = confirmation.text.match(/https?:\/\/\S+[?&]key=[^\s&]+/)?.[0];
  if (!link) throw new Error('The confirmation email has no link to confirm with.');
  await page.goto(`${new URL(link).pathname}${new URL(link).search}`);
  await page.getByRole('button', { name: 'Confirm my place', exact: true }).click();
  await expect(page.getByText('You’re on the list, Priya', { exact: true })).toBeVisible();

  // The welcome, started by the worker from her confirmed place.
  const welcome = await waitForMail(
    'waitlist welcome',
    since,
    (message) => message.to === email && message.subject === 'You’re on the list, Priya',
    TAKE_WAIT_MS,
  );
  expect(welcome.text).toMatch(/number [\d,]+/);
  expect(welcome.text).not.toMatch(/[{}]/);
});

test('a payment Stripe reports starts the flow that waits for it, once', async ({ page }) => {
  test.setTimeout(PAYMENT_WAIT_MS + CONNECT_AND_TURN_ON_MS + 150_000);
  const run = randomUUID().slice(0, 8);
  const subject = `Thanks for choosing us ${run}`;
  await signInAsDeskOwner(page);

  // Stripe disconnected first: the new connection made below reads what its account says from then on.
  await page.goto('/people/import/stripe');
  const connect = page.getByRole('button', { name: 'Connect Stripe', exact: true });
  const disconnect = page.getByRole('button', { name: 'Disconnect', exact: true });
  await expect(connect.or(disconnect).first()).toBeVisible();
  if (await disconnect.isVisible()) {
    await disconnect.click();
    await expect(page.getByText('Stripe is disconnected', { exact: true })).toBeVisible();
    await page.goto('/people/import/stripe');
  }

  // Her receipt template and her flow, which starts when Stripe says they paid, kept off for now.
  await page.goto('/flows/templates/new');
  await page.getByPlaceholder('Name', { exact: true }).fill(`Stripe thanks ${run}`);
  await page.getByText('Receipts, codes and resets', { exact: true }).click();
  await page.getByPlaceholder('Subject', { exact: true }).fill(subject);
  await page
    .getByPlaceholder('Write what it says', { exact: true })
    .fill('Thanks, {first name}, you’re on {plan}.');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/flows\/templates\/[0-9a-f-]{36}$/);
  await page.goto('/flows/new');
  await page.getByText('Thank someone who pays', { exact: true }).click();
  await page.getByRole('button', { name: 'Edit Your product sends order_paid' }).click();
  await page.getByText('When Stripe says they paid', { exact: true }).click();
  await page.getByText('Done', { exact: true }).click();
  await page.getByRole('button', { name: 'Edit Send "Thank you"' }).click();
  await page.getByText(`Stripe thanks ${run}`, { exact: true }).click();
  await page.getByText('Done', { exact: true }).click();
  await page.getByText('Use this recipe', { exact: true }).click();
  await expect(page).toHaveURL(/\/flows\/[0-9a-f-]{36}$/);
  const flowPage = new URL(page.url()).pathname;

  // Its switch waits for Stripe, so connect first, then turn it on at once. The simulator's payment
  // happens when Reach first reads the new connection, on a 5-minute mark (`*/5`); started clear of
  // one, the flow is on before that read, so the payment comes after it and starts it once.
  const wait = waitClearOfRead(Date.now());
  if (wait > 0) await page.waitForTimeout(wait);
  const since = Date.now();
  await page.goto('/people/import/stripe');
  await connect.click();
  await expect(page.getByText(/^Connected to /).first()).toBeVisible();
  await page.goto(flowPage);
  const flowSwitch = page.getByRole('switch').first();
  await expect(flowSwitch).toBeEnabled();
  await flowSwitch.click();
  await expect(flowSwitch).toBeChecked();
  expect(Date.now() - since, 'connected and turned on before the next read').toBeLessThan(
    CONNECT_AND_TURN_ON_MS,
  );
  // Back on the Stripe page, connected (a new connection first offers to bring in her customers),
  // payments now start her flow.
  await page.goto('/people/import/stripe');
  await expect(page.getByText('Payments start your flows', { exact: true })).toBeVisible();

  // Within one read (every 5 minutes) and the next take: one thank-you, for the Checkout and its invoice.
  const thanks = await waitForMail(
    'thank-you from a Stripe payment',
    since,
    (message) => message.to === 'iris.novak@example.com' && message.subject === subject,
    PAYMENT_WAIT_MS,
  );
  expect(thanks.text).toContain('Thanks, Iris, you’re on Pro.');
  await page.goto('/people/import/stripe');
  // The plan and the amount are joined by a no-break space and a dot, as the app writes them.
  await expect(page.getByText(/Pro\s·\s\$24\.00 from Iris Novak/)).toBeVisible();
});
