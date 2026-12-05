import { randomUUID } from 'node:crypto';
import { signUp } from '../src/auth.ts';
import { expect, test } from '../src/fixtures.ts';
import { waitForMail } from '../src/mail.ts';

test('a new owner answers the setup questions and sends the first email to herself', async ({
  page,
}) => {
  const email = `reach-e2e-${randomUUID()}@example.test`;
  await signUp(page, email);
  const paste = page.getByRole('button', { name: 'Paste your website', exact: true });
  const noWebsite = page.getByRole('button', { name: "I don't have one", exact: true });
  await expect(paste.or(noWebsite).first()).toBeVisible();
  if (await paste.isVisible()) await paste.click();
  await noWebsite.click();

  await page.getByRole('textbox', { name: "What's it called?" }).fill('Sol Day Notes');
  await page.getByRole('textbox', { name: 'What does your product do?' }).fill('Keeps notes');
  await page.getByRole('textbox', { name: 'Who is it for?' }).fill('Small design teams');
  await page.getByRole('textbox', { name: 'How should we sound?' }).fill('Friendly and plain');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Looks right' }).click();

  const send = page.getByRole('button', { name: 'Send it to yourself' });
  await expect(send).toBeEnabled();
  const since = Date.now();
  await send.click();
  await waitForMail(
    'first email with the Reach footer',
    since,
    (mail) => mail.to === email && mail.text.includes('Sent with BuffApe Reach'),
  );
  await page.getByRole('button', { name: 'Go to home' }).click();
  // Read Home's own card in main: an earlier, hidden copy of the line stays mounted outside it.
  await expect(
    page.getByRole('main').getByText('Next: bring in your people', { exact: true }),
  ).toBeVisible();
});
