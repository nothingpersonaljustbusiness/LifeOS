import { test, expect } from '@playwright/test';

test('compact board and right-hand sheet preserve keyboard access and header data', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.locator('.welcome-banner')).toHaveCount(0);
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Задачи', exact: true })
    .click();
  await page.screenshot({
    path: 'test-results/compact-board.png',
    fullPage: true,
  });
  const card = page
    .getByRole('button')
    .filter({
      has: page.getByRole('heading', {
        name: 'Собрать первый прототип',
        exact: true,
      }),
    });
  await card.click();
  const sheet = page.getByRole('dialog', { name: 'Карточка задачи' });
  await expect(sheet).toBeVisible();
  await expect(
    sheet.getByRole('combobox', { name: 'Ответственный', exact: true }),
  ).toBeVisible();
  await expect(sheet.getByText('Соисполнители', { exact: true })).toBeVisible();
  await expect(sheet.getByText('KPI · принято', { exact: true })).toBeVisible();
  await expect
    .poll(async () => Math.round((await sheet.boundingBox())!.x))
    .toBe(740);
  const bounds = await sheet.boundingBox();
  expect(bounds!.x + bounds!.width).toBeCloseTo(1440, 0);
  expect(bounds!.y).toBe(0);
  expect(bounds!.height).toBe(1000);
  expect(
    await page
      .locator('.task-card h3')
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(15);
  await page.screenshot({ path: 'test-results/compact-task-sheet.png' });
  await page.keyboard.press('Escape');
  await expect(sheet).not.toBeVisible();
  await expect(card).toBeFocused();
  await card.click();
  await page.mouse.click(40, 300);
  await expect(sheet).not.toBeVisible();
});

test('mobile sheets fit viewport and remain usable with large text', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Задачи', exact: true })
    .click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page
    .getByRole('button')
    .filter({
      has: page.getByRole('heading', {
        name: 'Собрать первый прототип',
        exact: true,
      }),
    })
    .click();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  expect(
    await sheet.evaluate((el) => el.scrollWidth <= innerWidth),
  ).toBeTruthy();
  expect(
    await sheet
      .getByLabel('Название задачи')
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(20);
  await page.screenshot({ path: 'test-results/compact-task-mobile.png' });
  await sheet.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await expect(sheet).not.toBeVisible();
});
