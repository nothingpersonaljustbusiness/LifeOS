import { test, expect } from '@playwright/test';
test('basic board edits, moves, logs and persists tasks independently of lab', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Сегодня', exact: true }),
  ).toBeVisible();
  if (await page.getByRole('button', { name: 'Показать доски' }).isVisible())
    await page.getByRole('button', { name: 'Показать доски' }).click();
  await page.getByRole('button', { name: /Все задачи/ }).click();
  await expect(page.getByRole('heading', { name: 'Мои задачи' })).toBeVisible();
  await page.screenshot({
    animations: 'disabled',
    path: 'test-results/basic-board.png',
  });
  const todo = page.getByRole('region', { name: 'Нужно сделать', exact: true });
  await todo.getByRole('button', { name: 'Добавить карточку' }).click();
  await page
    .getByLabel('Название новой задачи: Нужно сделать')
    .fill('Проверить новую доску');
  await page
    .getByRole('button', { name: 'Добавить задачу', exact: true })
    .click();
  const card = page
    .locator('.basic-card')
    .filter({ hasText: 'Проверить новую доску' });
  await card.click();
  const sheet = page.getByRole('dialog', { name: 'Карточка задачи' });
  await sheet
    .getByRole('button', { name: 'Ответственный', exact: true })
    .click();
  await sheet.getByRole('button', { name: 'Я', exact: true }).click();
  await sheet.getByRole('button', { name: 'Дедлайн', exact: true }).click();
  await sheet.getByLabel('Дедлайн: ввести дату').fill('20.01.2027');
  await sheet.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await sheet.getByRole('button', { name: 'Добавить описание…' }).click();
  await sheet
    .getByLabel('Описание', { exact: true })
    .fill('Подготовить финальный макет');
  await sheet.getByRole('button', { name: 'Сохранить описание' }).click();
  await sheet.getByRole('button', { name: 'Колонка', exact: true }).click();
  await sheet.getByRole('button', { name: 'В работе', exact: true }).click();
  await expect(sheet.locator('.history-entry')).toHaveCount(5);
  await sheet.locator('.detail-main').evaluate((el) => {
    el.scrollTop = 0;
  });
  await page.screenshot({
    animations: 'disabled',
    path: 'test-results/basic-task.png',
  });
  await page.keyboard.press('Escape');
  await expect(
    page
      .getByRole('region', { name: 'В работе', exact: true })
      .locator('.basic-card')
      .filter({ hasText: 'Проверить новую доску' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Сегодня', exact: true }),
  ).toBeVisible();
  if (await page.getByRole('button', { name: 'Показать доски' }).isVisible())
    await page.getByRole('button', { name: 'Показать доски' }).click();
  await page.getByRole('button', { name: /Все задачи/ }).click();
  await expect(card).toBeVisible();
  await card.dragTo(page.getByRole('region', { name: 'Готово', exact: true }));
  await expect(
    page
      .getByRole('region', { name: 'Готово', exact: true })
      .locator('.basic-card')
      .filter({ hasText: 'Проверить новую доску' }),
  ).toBeVisible();
});
test('mobile board and right sheet fit the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Сегодня', exact: true }),
  ).toBeVisible();
  if (await page.getByRole('button', { name: 'Показать доски' }).isVisible())
    await page.getByRole('button', { name: 'Показать доски' }).click();
  await page.getByRole('button', { name: /Все задачи/ }).click();
  await expect(page.locator('.basic-card').first()).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    animations: 'disabled',
    path: 'test-results/basic-mobile.png',
  });
  await page.locator('.basic-card').first().click();
  const sheet = page.getByRole('dialog', { name: 'Карточка задачи' });
  await expect(sheet).toBeVisible();
  expect((await sheet.boundingBox())!.width).toBeCloseTo(390, 0);
  expect(await sheet.evaluate((e) => e.scrollWidth <= innerWidth)).toBeTruthy();
  await page.screenshot({
    animations: 'disabled',
    path: 'test-results/basic-mobile-task.png',
  });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Показать доски' }).click();
  await expect(page.getByRole('button', { name: 'Все задачи' })).toBeVisible();
});
