import { expect, test, type Page } from '@playwright/test';

const CANONICAL_PARAMS = ['count', 'digits', 'negative', 'op', 'seed'];

async function generateWithSettings(page: Page) {
  await page.locator('#count').fill('7');
  await page.locator('#allow-negative').check();
  await page.getByText('4-ciferné', { exact: true }).click();
  await page.getByText('Plus (+)', { exact: true }).click();
  await page.getByRole('button', { name: 'Generovať a Hrať' }).click();
}

function currentUrl(page: Page) {
  return new URL(page.url());
}

test('čistá URL nespustí hru', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('#game-area')).toBeHidden();
  await expect(page.locator('#problems-list li')).toHaveCount(0);
  await expect(page.locator('#new-problems-btn')).toBeHidden();
  expect(currentUrl(page).search).toBe('');
});

test('submit vytvorí kompletnú canonical URL a príklady', async ({ page }) => {
  await page.goto('/');
  await generateWithSettings(page);

  await expect(page.locator('#game-area')).toBeVisible();
  await expect(page.locator('#problems-list li')).toHaveCount(7);

  const url = currentUrl(page);
  expect([...url.searchParams.keys()].sort()).toEqual(CANONICAL_PARAMS);
  expect(url.searchParams.get('seed')).toMatch(/^[0-9a-f]{32}$/);
  expect(url.searchParams.get('count')).toBe('7');
  expect(url.searchParams.get('digits')).toBe('4');
  expect(url.searchParams.get('op')).toBe('add');
  expect(url.searchParams.get('negative')).toBe('1');
});

test('reload zachová rovnaký prvý príklad', async ({ page }) => {
  await page.goto('/');
  await generateWithSettings(page);

  const firstProblem = page.locator('#problems-list li').first();
  const originalText = await firstProblem.innerText();
  const originalUrl = page.url();

  await page.reload();

  await expect(page).toHaveURL(originalUrl);
  await expect(page.locator('#problems-list li')).toHaveCount(7);
  await expect(page.locator('#problems-list li').first()).toHaveText(originalText);
});

test('Daj nové príklady zmení seed a zachová nastavenia', async ({ page }) => {
  await page.goto('/');
  await generateWithSettings(page);

  const originalSeed = currentUrl(page).searchParams.get('seed');
  expect(originalSeed).not.toBeNull();

  await page.getByRole('button', { name: 'Daj nové príklady' }).click();

  const url = currentUrl(page);
  const newSeed = url.searchParams.get('seed');
  expect(newSeed).toMatch(/^[0-9a-f]{32}$/);
  expect(newSeed).not.toBe(originalSeed);
  expect(url.searchParams.get('count')).toBe('7');
  expect(url.searchParams.get('digits')).toBe('4');
  expect(url.searchParams.get('op')).toBe('add');
  expect(url.searchParams.get('negative')).toBe('1');

  await expect(page.locator('#count')).toHaveValue('7');
  await expect(page.locator('#allow-negative')).toBeChecked();
  await expect(page.locator('input[name="digits"][value="4"]')).toBeChecked();
  await expect(page.locator('input[name="operation"][value="add"]')).toBeChecked();
  await expect(page.locator('#seed')).toHaveValue(newSeed!);
  await expect(page.locator('#problems-list li')).toHaveCount(7);
});

test('heslo odomkne výsledky iba jednorazovo a nikdy nejde do URL', async ({ page }) => {
  await page.goto('/');
  await page.locator('#seed').fill('ucitelska-sada');
  await page.locator('#password').fill('ucitel');
  await page.getByRole('button', { name: 'Generovať a Hrať' }).click();

  await expect(page.locator('#results-column')).toBeVisible();
  await expect(page.locator('#results-list li')).toHaveCount(10);
  await expect(page.locator('#password')).toHaveValue('');
  expect(currentUrl(page).searchParams.has('pwd')).toBe(false);

  await page.getByRole('button', { name: 'Daj nové príklady' }).click();
  await expect(page.locator('#results-column')).toBeHidden();
  await expect(page.locator('#results-list li')).toHaveCount(0);
  expect(currentUrl(page).searchParams.has('pwd')).toBe(false);

  await page.reload();

  await expect(page.locator('#results-column')).toBeHidden();
  await expect(page.locator('#results-list li')).toHaveCount(0);
  await expect(page.locator('#password')).toHaveValue('');
  expect(currentUrl(page).searchParams.has('pwd')).toBe(false);
});
