import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect } from './fixtures.ts';
import { codeFrom, waitForMail } from './mail.ts';

// The desk fills BuffCore's minimal workspace, which is owned by its seeded member.
const deskOwner = 'member@example.test';

async function confirmCode(page: Page, email: string, since: number) {
  const codeInput = page.getByRole('textbox', { name: 'Code', exact: true });
  await expect(codeInput).toBeVisible();
  const mail = await waitForMail(
    'email confirmation code',
    since,
    (message) => message.to === email && codeFrom(message) !== undefined,
  );
  const code = codeFrom(mail);
  if (!code) throw new Error('The confirmation email has no six-digit code.');
  await codeInput.fill(code);
}

export async function signInAsDeskOwner(page: Page) {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill(deskOwner);
  const since = Date.now();
  await page.getByRole('button', { name: 'Email me a code', exact: true }).click();
  await confirmCode(page, deskOwner, since);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Email me a code', exact: true })).toBeHidden();
  await expect(page.getByRole('textbox', { name: 'Code', exact: true })).toBeHidden();
}

export async function signUp(page: Page, email: string) {
  await page.goto('/');
  await page.getByRole('button', { name: /Create an account/ }).click();
  await page.getByRole('textbox', { name: 'Your name' }).fill('Sol Day');
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(`Aa1!${randomUUID()}`);
  const since = Date.now();
  await page.getByRole('button', { name: 'Create account' }).click();
  await confirmCode(page, email, since);
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await page.getByRole('button', { name: 'Get started', exact: true }).click();
}
