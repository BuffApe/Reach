import { randomUUID } from 'node:crypto';
import { afternoonZone } from '../../api/src/modules/desk/reader.ts';
import { signInAsDeskOwner } from '../src/auth.ts';
import { targets } from '../src/environment.ts';
import { newEventKey } from '../src/event-key.ts';
import { expect, test } from '../src/fixtures.ts';
import { waitForMail } from '../src/mail.ts';

/**
 * J16, her product's words in an email (C-135): she writes a template with a variable from her
 * product's event and a word for each one that may be empty, her flow's Send step picks it, her product
 * sends the event with its properties, and the email arrives filled. The worker takes the event on its
 * next minute, as the flow she turned on. Tomas is made up, in a zone where it is afternoon now, so quiet
 * hours hold nothing whatever the time.
 */
const TAKE_WAIT_MS = 120_000;

test('an event’s properties fill the email her flow sends from her template', async ({
  page,
  request,
}) => {
  test.setTimeout(TAKE_WAIT_MS + 90_000);
  const run = randomUUID().slice(0, 8);
  const email = `reach-tomas-${run}@example.test`;
  const subject = `Thanks for upgrading ${run}`;
  await signInAsDeskOwner(page);
  const key = await newEventKey(page);

  // Her template: a receipt, so it goes without a marketing yes; {coupon} has her word for when it's empty.
  await page.goto('/flows/templates/new');
  await page.getByPlaceholder('Name', { exact: true }).fill(`Upgrade ${run}`);
  await page.getByText('Receipts, codes and resets', { exact: true }).click();
  await page.getByPlaceholder('Subject', { exact: true }).fill(subject);
  await page
    .getByPlaceholder('Write what it says', { exact: true })
    .fill('Hi {first name}, you are on {plan} now. {coupon}');
  const words = page.getByPlaceholder('Nothing, so the email waits', { exact: true });
  await expect(words).toHaveCount(3);
  await words.nth(2).fill('Enjoy it.');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/flows\/templates\/[0-9a-f-]{36}$/);

  // Her flow: a thank-you when someone pays, whose Send step sends her template; then on.
  await page.goto('/flows/new');
  await page.getByText('Thank someone who pays', { exact: true }).click();
  await page.getByRole('button', { name: 'Edit Send "Thank you"' }).click();
  await expect(page.getByText('Your templates', { exact: true })).toBeVisible();
  await page.getByText(`Upgrade ${run}`, { exact: true }).click();
  await page.getByText('Done', { exact: true }).click();
  await page.getByText('Use this recipe', { exact: true }).click();
  await expect(page).toHaveURL(/\/flows\/[0-9a-f-]{36}$/);
  // The flow's own switch comes first; "They reply" under "Stop when…" is another (C-138).
  const flowSwitch = page.getByRole('switch').first();
  await flowSwitch.click();
  await expect(flowSwitch).toBeChecked();

  // Her product says Tomas paid, with what plan; the worker starts her flow from it.
  const since = Date.now();
  const sent = await request.post(new URL('/v1/ext/contacts/events', targets.api).href, {
    data: {
      key,
      name: 'order_paid',
      person: { name: 'Tomas Rivera', email, zone: afternoonZone(new Date()) },
      properties: { plan: 'Pro', order_total: '$24.00' },
    },
    maxRedirects: 0,
  });
  expect(sent.ok(), `Event ingest returned HTTP ${sent.status()}`).toBe(true);

  // The worker's take runs once a minute (`* * * * *`), then the run's own job sends: up to two minutes.
  const mail = await waitForMail(
    'email filled from the event',
    since,
    (message) => message.to === email && message.subject === subject,
    TAKE_WAIT_MS,
  );
  expect(mail.text).toContain('Hi Tomas, you are on Pro now. Enjoy it.');

  // Sources shows the event with what it carried.
  await page.goto('/people/sources');
  await expect(page.getByText('Pro', { exact: true }).first()).toBeVisible();
});
