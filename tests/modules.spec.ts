import { test, expect } from '@playwright/test';

test('KPI acceptance, shared bonus, end-of-month calculation and paid history', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-03-15T12:00:00Z') });
  await page.goto('/lab/');
  await page
    .getByRole('button', { name: 'Команда и KPI', exact: true })
    .click();
  await page.getByRole('button', { name: 'Каталог KPI', exact: true }).click();
  await page.getByLabel('Название KPI').fill('Партнерское размещение');
  await page.getByLabel('Ставка KPI', { exact: true }).fill('300');
  await page.getByRole('button', { name: 'Добавить KPI', exact: true }).click();
  await page.getByRole('button', { name: 'Приемка', exact: true }).click();
  await page.getByRole('button', { name: 'Подать результат' }).click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByLabel('Название результата')
    .fill('Коллаборация с партнером');
  await dialog.getByLabel('Партнер / площадка').fill('Партнер');
  await dialog
    .getByLabel('Ссылка на размещение')
    .fill('https://example.com/partner');
  await dialog.getByLabel('Партнерское размещение · 300,00').fill('1');
  await dialog.getByLabel('SMM · 1, ч', { exact: true }).fill('2');
  await dialog.getByLabel('SMM · 2, ч', { exact: true }).fill('4');
  await dialog.getByRole('button', { name: 'Отправить на приемку' }).click();
  await page.getByRole('button', { name: 'Принять', exact: true }).click();
  await expect(page.getByText('Подтвержден', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Выплаты', exact: true }).click();
  await page.getByRole('button', { name: 'Утвердить расчет месяца' }).click();
  await expect(page.getByRole('alert')).toContainText('после окончания месяца');
  await page.clock.setFixedTime(new Date('2026-04-02T12:00:00Z'));
  await page.getByRole('button', { name: 'Утвердить расчет месяца' }).click();
  await page.getByRole('button', { name: 'Отметить полную оплату' }).click();
  await page.getByRole('button', { name: 'Подтверждаю полную оплату' }).click();
  await expect(page.getByText(/Месяц оплачен/)).toBeVisible();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('lifeos.lab.v1')!),
  );
  expect(saved.payrolls[0].bonusCents).toBe(10000);
  expect(saved.payrolls[0].paidAt).toBe('2026-04-02');
});

test('article ↔ manual post, calendar, Telegram import and no duplicate on resync', async ({
  page,
}) => {
  await page.route('**/api/telegram?*', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        posts: [
          {
            key: 'channel:1',
            channel: 'Мой канал',
            text: 'Пост из Telegram',
            date: '2026-12-10T12:00:00Z',
            url: 'https://t.me/example/1',
          },
        ],
        cursor: 1,
        hasMore: false,
      }),
    }),
  );
  await page.goto('/lab/');
  await page
    .getByRole('button', { name: 'Контент и Telegram', exact: true })
    .click();
  await page.getByRole('button', { name: 'Статьи', exact: true }).click();
  await page.getByRole('button', { name: 'Добавить статью' }).click();
  await page.getByLabel('Название', { exact: true }).fill('Моя статья');
  await page
    .getByLabel('Ссылка', { exact: true })
    .fill('https://example.com/article');
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await page.getByRole('button', { name: 'Контент-план', exact: true }).click();
  await page.getByRole('button', { name: 'Добавить пост' }).click();
  await page.getByLabel('Название', { exact: true }).fill('Пост о статье');
  await page.getByLabel('Моя статья', { exact: true }).check();
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await page.getByRole('button', { name: 'Календарь', exact: true }).click();
  await expect(
    page.getByRole('button', { name: /Пост о статье/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Telegram', exact: true }).click();
  await page.getByLabel('Ключ чтения Telegram').fill('x'.repeat(32));
  await page.getByRole('button', { name: 'Подключить', exact: true }).click();
  await expect(page.getByRole('status')).toContainText(
    'Последняя синхронизация',
  );
  await page.getByRole('button', { name: 'Обновить посты' }).click();
  await expect(
    page.getByRole('button', { name: 'Обновить посты' }),
  ).toBeEnabled();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('lifeos.lab.v1')!),
  );
  expect(
    saved.posts.filter((p: { telegramKey?: string }) => p.telegramKey),
  ).toHaveLength(1);
  expect(saved.posts[0].articleIds).toHaveLength(1);
  expect(JSON.stringify(saved)).not.toContain('x'.repeat(32));
});

test('review workflow logs description, tags, coauthors and monthly task views', async ({
  page,
}) => {
  await page.goto('/lab/');
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Задачи', exact: true })
    .click();
  await page
    .getByRole('button')
    .filter({
      has: page.getByRole('heading', {
        name: 'Собрать первый прототип',
        exact: true,
      }),
    })
    .click();
  await page
    .getByRole('textbox', { name: 'Описание', exact: true })
    .fill('Новая версия описания');
  await page.getByLabel('Метки', { exact: true }).fill('PR, партнеры');
  await page.getByLabel('SMM · 1', { exact: true }).check();
  await page.getByRole('button', { name: 'Сдать на проверку' }).click();
  await expect(
    page.getByText('Сдано сотрудником · ожидает приемки'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Вернуть с комментарием' }).click();
  await page.getByLabel('Причина возврата').fill('Добавить скриншот');
  await page
    .getByRole('button', { name: 'Вернуть задачу', exact: true })
    .click();
  await expect(page.getByText('Возврат: Добавить скриншот')).toBeVisible();
  await page.getByRole('button', { name: 'История', exact: true }).click();
  await expect(page.getByText(/Описание изменено. Было:/)).toContainText(
    'Новая версия описания',
  );
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await page.getByRole('button', { name: 'Таблица', exact: true }).click();
  await expect(
    page.getByRole('cell', { name: 'PR, партнеры', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Календарь задач' }).click();
  await expect(
    page.getByRole('button', { name: /Собрать первый прототип/ }),
  ).toBeVisible();
});

test('new modules fit mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/lab/');
  for (const name of ['Команда и KPI', 'Контент и Telegram']) {
    await page.getByRole('button', { name, exact: true }).click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  }
  await page.getByRole('button', { name: 'Telegram', exact: true }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    path: 'test-results/telegram-mobile.png',
    fullPage: true,
  });
});
