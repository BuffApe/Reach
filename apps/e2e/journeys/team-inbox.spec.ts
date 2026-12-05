import { randomUUID } from 'node:crypto';
import { signInAsDeskOwner } from '../src/auth.ts';
import { expect, test } from '../src/fixtures.ts';
import { waitForMail } from '../src/mail.ts';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test('the workspace owner replies from the phone inbox', async ({ page }) => {
  const recipient = 'tomas.rivera@example.com';
  const subject = 'Team plan for 8 people?';
  const greeting = 'Hi Tomas, we can help your team.';
  const reference = `Reference ${randomUUID()}.`;

  await signInAsDeskOwner(page);
  await page.goto('/inbox');
  // A phone opens the Inbox on its places; Everything lists every conversation.
  await page.getByRole('button', { name: /^Everything(, \d+)?$/ }).click();
  // A row names who wrote and the address it came to (subjects aren't listed yet, C-074).
  await page.getByRole('button', { name: /^Tomas Rivera\. hello@/ }).click();
  // The screens opened on the way stay mounted, hidden, under the thread: read the one in view.
  const thread = page.getByRole('main');
  await expect(thread.getByText(subject).first()).toBeVisible();
  const composer = page.getByPlaceholder('Reply to Tomas…').filter({ visible: true });
  await expect(composer).toBeInViewport();
  const resting = await composer.boundingBox();
  // Return adds a line and never sends (C-134): the reply is written on two lines, and the field
  // grows with them instead of hiding one.
  await composer.fill(greeting);
  await composer.press('Enter');
  await composer.pressSequentially(reference);
  await expect(composer).toHaveValue(`${greeting}\n${reference}`);
  await expect(thread.getByText(reference)).toHaveCount(0);
  const grown = await composer.boundingBox();
  expect(grown?.height ?? 0).toBeGreaterThan(resting?.height ?? 0);
  const send = page.getByRole('button', { name: 'Send', exact: true });
  await expect(send).toBeInViewport();
  const sentAt = Date.now();
  await send.click();
  await expect(thread.getByText(reference, { exact: false })).toBeVisible();
  // A reply keeps the conversation's subject, once (C-139), and carries the shared address's name.
  const reply = await waitForMail(
    'inbox reply',
    sentAt,
    (mail) =>
      mail.to === recipient && mail.text.includes(greeting) && mail.text.includes(reference),
  );
  expect(reply.subject).toBe(`Re: ${subject}`);
  expect(reply.fromName).toBe('Lumen Notes');
});
