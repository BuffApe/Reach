import { READER_EMAIL } from '../../api/src/modules/desk/reader.ts';
import { targets } from '../src/environment.ts';
import { expect, test } from '../src/fixtures.ts';
import { type DevMail, preferencesLink, waitForMail } from '../src/mail.ts';

/**
 * The reader's copy of the desk's update. The seed puts this one reader where it is afternoon when it
 * runs (reader.ts); the gate's quiet hours hold everyone else at night, so the journey doesn't depend on
 * the time of day.
 */
const readersCopy = (message: DevMail) =>
  message.to === READER_EMAIL && preferencesLink(message, targets.app) !== undefined;

// Development's marketing mail carries its own http address as the link (C-139), so this runs there too.
test('a reader turns off Product updates from a marketing email', async ({ page }) => {
  const since = Number(process.env.REACH_E2E_SEED_STARTED_AT);
  expect(since, 'The desk seed must run before the journey.').toBeGreaterThan(0);
  const mail = await waitForMail('desk marketing email', since, readersCopy);
  const link = preferencesLink(mail, targets.app);
  if (!link) throw new Error('The marketing email has no link to the local preferences page.');

  await page.goto(link.href);
  await expect(page.getByText('Your emails from Lumen Notes', { exact: true })).toBeVisible();
  await expect(
    page.getByText(`These go to ${mail.to}. Choose what you want to hear about.`),
  ).toBeVisible();
  const updates = page.getByRole('checkbox', { name: 'Product updates' });
  await expect(updates).toBeChecked();
  await updates.click();
  await page.getByRole('button', { name: 'Save my choices' }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();

  await page.reload();
  await expect(updates).toBeVisible();
  await expect(updates).not.toBeChecked();
});

// The mailbox's own Unsubscribe button (C-139, RFC 8058). BuffCore sends the header with an https
// address only, so development's mail, on its http address, carries the link in its words alone.
test('the marketing email carries the one-click unsubscribe where the API is https', async ({
  request,
}) => {
  const since = Number(process.env.REACH_E2E_SEED_STARTED_AT);
  const mail = await waitForMail('desk marketing email', since, readersCopy);
  expect(mail.fromName, 'Every email carries a sender name.').toBeTruthy();
  if (targets.app.protocol !== 'https:') {
    expect(mail.listUnsubscribe).toBeUndefined();
    return;
  }
  expect(mail.listUnsubscribe?.oneClick).toBe(true);
  const url = mail.listUnsubscribe?.url ?? '';
  const answer = await request.post(url, {
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    data: 'List-Unsubscribe=One-Click',
  });
  expect(answer.ok()).toBe(true);
});
