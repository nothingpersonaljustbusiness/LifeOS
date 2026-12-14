import { test, expect, type Page } from '@playwright/test';
async function open(page: Page) {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Сегодня', exact: true }),
  ).toBeVisible();
  if (await page.getByRole('button', { name: 'Показать доски' }).isVisible())
    await page.getByRole('button', { name: 'Показать доски' }).click();
  await page.getByRole('button', { name: /Все задачи/ }).click();
  await page
    .locator('.basic-card')
    .filter({
      has: page.getByRole('heading', {
        name: 'Собрать первый прототип',
        exact: true,
      }),
    })
    .click();
  return page.getByRole('dialog', { name: 'Карточка задачи' });
}
async function saved(page: Page) {
  return page.evaluate(() =>
    JSON.parse(localStorage.getItem('lifeos.v1')!).tasks.find(
      (t: { id: string }) => t.id === 't1',
    ),
  );
}
async function date(page: Page, label: string, value: string) {
  await page.getByRole('button', { name: label, exact: true }).click();
  await page.getByLabel(label + ': ввести дату').fill(value);
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
}
test('date picker validates range, preserves storage and clears dates', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let sheet = await open(page);
  await date(page, 'Дедлайн', '20.01.2027');
  await date(page, 'Дата начала', '10.01.2027');
  expect(await saved(page)).toMatchObject({
    start: '2027-01-10',
    due: '2027-01-20',
  });
  await date(page, 'Дата начала', '01.02.2027');
  await expect(sheet.getByRole('alert')).toHaveText(
    'Дата начала не может быть позже дедлайна.',
  );
  expect((await saved(page)).start).toBe('2027-01-10');
  await page.keyboard.press('Escape');
  await expect(sheet).toBeVisible();
  await page.screenshot({
    path: 'test-results/task-detail-desktop.png',
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Дедлайн', exact: true }).click();
  await page.screenshot({
    path: 'test-results/task-date-picker.png',
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Следующий месяц' }).click();
  await page.getByRole('button', { name: 'Предыдущий месяц' }).click();
  await page
    .getByRole('button', { name: '21 января 2027 г.', exact: true })
    .click();
  expect((await saved(page)).due).toBe('2027-01-21');
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Сегодня', exact: true }),
  ).toBeVisible();
  if (await page.getByRole('button', { name: 'Показать доски' }).isVisible())
    await page.getByRole('button', { name: 'Показать доски' }).click();
  await page.getByRole('button', { name: /Все задачи/ }).click();
  sheet = await open(page);
  await expect(
    sheet.getByRole('button', { name: 'Дедлайн', exact: true }),
  ).toContainText('21 янв.');
  for (const label of ['Дата начала', 'Дедлайн']) {
    await sheet.getByRole('button', { name: label, exact: true }).click();
    await sheet
      .getByRole('button', { name: 'Убрать дату', exact: true })
      .click();
  }
  expect((await saved(page)).start).toBeUndefined();
  expect((await saved(page)).due).toBe('');
});
test('title drafts can be discarded; completion logs transitions', async ({
  page,
}) => {
  let sheet = await open(page);
  await sheet.getByLabel('Название задачи').fill('Несохраненный заголовок');
  await page.keyboard.press('Escape');
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button', { name: 'Закрыть без сохранения' }).click();
  sheet = await open(page);
  await expect(sheet.getByLabel('Название задачи')).toHaveValue(
    'Собрать первый прототип',
  );
  await sheet.getByRole('button', { name: 'Завершить', exact: true }).click();
  expect((await saved(page)).stage).toBe('Готово');
  await sheet.getByRole('button', { name: 'Вернуть в работу' }).click();
  expect((await saved(page)).closedAt).toBeUndefined();
  await expect(
    sheet.getByText('Статус: Готово → В работе', { exact: true }),
  ).toBeVisible();
});
test('mobile people search, keyboard selection and calendar fit viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const sheet = await open(page);
  await sheet
    .getByRole('button', { name: 'Ответственный', exact: true })
    .click();
  await sheet.getByLabel('Поиск сотрудника').fill('SMM');
  await sheet.getByLabel('Поиск сотрудника').press('ArrowDown');
  await page.keyboard.press('Enter');
  expect((await saved(page)).ownerId).toBe('smm1');
  await sheet
    .getByRole('button', { name: 'Ответственный', exact: true })
    .click();
  await sheet.getByLabel('Поиск сотрудника').fill('zzz');
  await expect(sheet.getByText(/Никого не нашли/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(
    sheet.getByRole('button', { name: 'Ответственный', exact: true }),
  ).toBeFocused();
  await page.screenshot({
    path: 'test-results/task-detail-mobile.png',
    animations: 'disabled',
  });
  await sheet.getByRole('button', { name: 'Дата начала', exact: true }).click();
  const popup = sheet.getByRole('dialog', { name: 'Выбор: Дата начала' });
  await expect(popup).toBeVisible();
  const bounds = (await popup.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(391);
  await page.screenshot({
    path: 'test-results/task-picker-mobile.png',
    animations: 'disabled',
  });
  await page.keyboard.press('Escape');
  await sheet.getByRole('tab', { name: /История/ }).click();
  await expect(sheet.getByText(/Ответственный: Я →/)).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});
