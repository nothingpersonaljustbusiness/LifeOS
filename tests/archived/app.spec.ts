import { test, expect } from '@playwright/test';

test('project → task → subtask → comment → completion → persistence', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/lab/');
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Проекты', exact: true })
    .click();
  await page.getByRole('button', { name: 'Новый проект', exact: true }).click();
  await page.getByLabel('Название', { exact: true }).fill('Тестовый проект');
  await page
    .getByRole('button', { name: 'Создать проект', exact: true })
    .click();
  await page
    .getByRole('button')
    .filter({
      has: page.getByRole('heading', { name: 'Тестовый проект', exact: true }),
    })
    .click();
  await page.getByRole('button', { name: 'Новая задача', exact: true }).click();
  await page
    .getByLabel('Название', { exact: true })
    .fill('Проверить полный цикл');
  await page
    .getByRole('button', { name: 'Создать задачу', exact: true })
    .click();
  await page.getByLabel('Новая подзадача').fill('Проверить вложенность');
  await page
    .getByRole('button', { name: 'Добавить подзадачу', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Проверить вложенность', exact: true }),
  ).toBeVisible();
  await page
    .getByLabel('Комментарий', { exact: true })
    .fill('Важный контекст задачи');
  await page.getByRole('button', { name: 'Отправить комментарий' }).click();
  await expect(
    page.getByText('Важный контекст задачи', { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel('Ссылка Google Диска')
    .fill('https://drive.google.com/file/d/demo/view');
  await page.getByRole('button', { name: 'Прикрепить ссылку' }).click();
  await expect(
    page.getByRole('link', { name: 'Файл на Google Диске' }),
  ).toHaveAttribute('rel', 'noopener noreferrer');
  await page
    .getByRole('combobox', { name: 'Статус', exact: true })
    .selectOption('Готово');
  await page.getByRole('button', { name: 'История', exact: true }).click();
  await expect(
    page.getByText('Статус: Входящие → Готово', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await page.reload();
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Задачи', exact: true })
    .click();
  await page.getByLabel('Поиск задач').fill('Проверить полный цикл');
  await page
    .getByRole('button')
    .filter({
      has: page.getByRole('heading', {
        name: 'Проверить полный цикл',
        exact: true,
      }),
    })
    .click();
  await expect(
    page.getByRole('combobox', { name: 'Статус', exact: true }),
  ).toHaveValue('Готово');
  await expect(
    page.getByText('Важный контекст задачи', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Проверить вложенность', exact: true }),
  ).toBeVisible();
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('lifeos.lab.v1')!),
  );
  expect(
    stored.tasks.find(
      (t: { title: string }) => t.title === 'Проверить полный цикл',
    ).closedAt,
  ).toBeTruthy();
  expect(errors).toEqual([]);
});

test('backlog conversion is recorded once and appears in feed', async ({
  page,
}) => {
  await page.goto('/lab/');
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Лента', exact: true })
    .click();
  await page.getByRole('button', { name: /Бэклог/ }).click();
  await page.getByLabel('Новая идея').fill('Идея для проверки');
  await page.getByRole('button', { name: 'Добавить', exact: true }).click();
  await page
    .locator('article')
    .filter({ hasText: 'Идея для проверки' })
    .getByRole('button', { name: 'Превратить в задачу' })
    .click();
  await page
    .getByRole('button', { name: 'Создать задачу', exact: true })
    .click();
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await expect(
    page
      .locator('article')
      .filter({ hasText: 'Идея для проверки' })
      .getByRole('button', { name: 'Открыть задачу' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Лента событий' }).click();
  await expect(
    page.getByText('Создана задача из бэклога', { exact: true }),
  ).toHaveCount(1);
});

test('RSS renders text safely and exposes API failures', async ({ page }) => {
  await page.route('**/api/rss?*', (route) =>
    route.fulfill({
      contentType: 'application/xml',
      body: '<rss><channel><item><title>&lt;img src=x onerror=alert(1)&gt;</title><link>https://example.com/news</link></item><item><title>Bad link</title><link>javascript:alert(1)</link></item></channel></rss>',
    }),
  );
  await page.goto('/lab/');
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Новости', exact: true })
    .click();
  await page.getByLabel('Название источника').fill('Моя ниша');
  await page.getByLabel('Адрес RSS').fill('https://example.com/feed');
  await page.getByRole('button', { name: 'Добавить', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '<img src=x onerror=alert(1)>' }),
  ).toBeVisible();
  await expect(page.locator('.news-card img')).toHaveCount(0);
  await expect(page.getByText('Bad link')).toHaveCount(0);
  await page.route('**/api/rss?*', (route) =>
    route.fulfill({ status: 403, body: 'Source not allowed' }),
  );
  await page.getByRole('button', { name: 'Обновить', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('RSS_FEEDS');
});

test('mobile navigation and no page-level overflow', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.goto('/lab/');
  await page.screenshot({ path: 'test-results/desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/lab/');
  for (const name of [
    'Дашборд',
    'Задачи',
    'Проекты',
    'Новости',
    'Лента',
    'Настройки',
  ]) {
    await page
      .getByRole('navigation')
      .getByRole('button', { name, exact: true })
      .click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  }
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Дашборд', exact: true })
    .click();
  await page.screenshot({ path: 'test-results/mobile.png', fullPage: true });
});
