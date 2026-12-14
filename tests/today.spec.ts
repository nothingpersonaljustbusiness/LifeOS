import { test, expect } from '@playwright/test';
test('Today uses existing tasks, survives edits and fits an iPhone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Сегодня', exact: true }),
  ).toBeVisible();
  const focus = page.getByRole('region', { name: 'Три главных дела' });
  await expect(focus.locator('.today-task')).toHaveCount(3);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await expect(page.getByRole('link', { name: /Тестовая версия/ })).toHaveCount(
    0,
  );
  await focus.getByRole('button', { name: /Собрать первый прототип/ }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  const title = sheet.getByLabel('Название задачи');
  await title.fill('Мой настоящий следующий шаг');
  await title.blur();
  await sheet.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await page.reload();
  await expect(focus.getByText('Мой настоящий следующий шаг')).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Будущие платежи' }),
  ).toContainText('пока не подключён');
  await page
    .getByRole('region', { name: 'Файлы', exact: true })
    .scrollIntoViewIfNeeded();
  await expect(
    page.getByRole('region', { name: 'Файлы', exact: true }),
  ).toBeInViewport();
  await page.locator('.today-page').evaluate((el) => (el.scrollTop = 0));
  await page.screenshot({
    path: '/tmp/lifeos-today-mobile.png',
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: '/tmp/lifeos-today-desktop.png',
    fullPage: true,
  });
});
test('archived route returns to Today without erasing experimental data', async ({
  page,
}) => {
  await page.goto('/');
  await page.evaluate(() =>
    localStorage.setItem('lifeos.lab.v1', 'archived-test'),
  );
  await page.goto('/lab/');
  await expect(page).toHaveURL('/');
  await expect(
    page.getByRole('heading', { name: 'Сегодня', exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('lifeos.lab.v1'))).toBe(
    'archived-test',
  );
});
