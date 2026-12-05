import type { Page } from '@playwright/test';
import { expect } from './fixtures.ts';

/**
 * Her product's key, made new on Sources by the signed-in owner: the key card's "Make a new key"
 * (C-135 moved it there), confirmed in "Make a new key?". The desk keeps only a hash of the old one,
 * so the new key is shown whole once, in the card. Answers the key.
 */
export async function newEventKey(page: Page): Promise<string> {
  await page.goto('/people/sources');
  await page.getByRole('link', { name: 'Make a new key', exact: true }).click();
  const made = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/v1/ext/contacts/events/source' &&
      response.request().method() === 'POST',
  );
  await page
    .getByRole('dialog', { name: 'Make a new key?' })
    .getByRole('button', { name: 'Make a new key', exact: true })
    .click();
  const source = await made;
  expect(source.ok(), `Source key rotation returned HTTP ${source.status()}`).toBe(true);
  const { key } = (await source.json()) as { key: string };
  await expect(page.getByText(key, { exact: true }).first()).toBeVisible();
  return key;
}
