import { test, expect } from '@playwright/test';
test('optional task blocks, links and local file survive reload', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Сегодня', exact: true }),
  ).toBeVisible();
  if (await page.getByRole('button', { name: 'Показать доски' }).isVisible())
    await page.getByRole('button', { name: 'Показать доски' }).click();
  await page.getByRole('button', { name: /Все задачи/ }).click();
  await page
    .locator('.basic-card')
    .filter({ hasText: 'Собрать первый прототип' })
    .click();
  let sheet = page.getByRole('dialog', { name: 'Карточка задачи' });
  const add = async (name: string) => {
    await sheet
      .getByRole('button', { name: 'Добавить в карточку', exact: true })
      .click();
    await sheet.getByRole('button', { name, exact: true }).click();
  };
  await expect(sheet.getByRole('heading', { name: /Чек-лист/ })).toHaveCount(0);
  await add('Чек-лист');
  await sheet.getByLabel('Новый пункт чек-листа').fill('Проверить макет');
  await sheet
    .getByRole('button', { name: 'Добавить пункт', exact: true })
    .click();
  await sheet.getByRole('checkbox', { name: 'Проверить макет' }).check();
  await add('Метки');
  await sheet.getByLabel('Новая метка').fill('Контент');
  await sheet
    .getByRole('button', { name: 'Добавить метку', exact: true })
    .click();
  await add('Своё поле');
  await sheet.getByLabel('Название нового поля').fill('Критерий готовности');
  await sheet
    .getByRole('button', { name: 'Добавить поле', exact: true })
    .click();
  await sheet
    .getByLabel('Критерий готовности', { exact: true })
    .fill('Согласовано');
  await sheet.getByLabel('Критерий готовности', { exact: true }).blur();
  await add('Ссылка');
  await sheet.getByLabel('Адрес ссылки').fill('javascript:alert(1)');
  await sheet
    .getByRole('button', { name: 'Добавить ссылку', exact: true })
    .click();
  await expect(sheet.getByRole('alert')).toContainText('https://');
  await sheet.getByLabel('Адрес ссылки').fill('https://example.com/brief');
  await sheet.getByLabel('Название ссылки').fill('Бриф');
  await sheet
    .getByRole('button', { name: 'Добавить ссылку', exact: true })
    .click();
  await add('Файл');
  await sheet.getByLabel('Загрузить файл').setInputFiles({
    name: 'brief.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('LifeOS attachment test'),
  });
  await expect(
    sheet.getByRole('button', { name: 'Скачать: brief.txt' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Сегодня', exact: true }),
  ).toBeVisible();
  if (await page.getByRole('button', { name: 'Показать доски' }).isVisible())
    await page.getByRole('button', { name: 'Показать доски' }).click();
  await page.getByRole('button', { name: /Все задачи/ }).click();
  await page
    .locator('.basic-card')
    .filter({ hasText: 'Собрать первый прототип' })
    .click();
  sheet = page.getByRole('dialog', { name: 'Карточка задачи' });
  await expect(
    sheet.getByRole('checkbox', { name: 'Проверить макет' }),
  ).toBeChecked();
  await expect(
    sheet.getByLabel('Критерий готовности', { exact: true }),
  ).toHaveValue('Согласовано');
  await expect(sheet.getByRole('link', { name: 'Бриф' })).toHaveAttribute(
    'href',
    'https://example.com/brief',
  );
  const d = page.waitForEvent('download');
  await sheet.getByRole('button', { name: 'Скачать: brief.txt' }).click();
  const download = await d;
  expect(download.suggestedFilename()).toBe('brief.txt');
  const stream = await download.createReadStream();
  const parts = [];
  for await (const p of stream!) parts.push(p);
  expect(Buffer.concat(parts).toString()).toBe('LifeOS attachment test');
  await sheet.locator('.detail-main').evaluate((e) => (e.scrollTop = 220));
  await page.screenshot({
    path: 'test-results/task-blocks.png',
    animations: 'disabled',
  });
});
test('project widgets organize task resources, folders and members independently', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Сегодня', exact: true }),
  ).toBeVisible();
  if (await page.getByRole('button', { name: 'Показать доски' }).isVisible())
    await page.getByRole('button', { name: 'Показать доски' }).click();
  await page.getByRole('button', { name: /Все задачи/ }).click();
  await page
    .getByRole('button', { name: 'Мой супер-апп', exact: true })
    .click();
  await expect(
    page.getByRole('region', { name: 'Задачи проекта' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Создать папку', exact: true })
    .click();
  await page.getByLabel('Название папки').fill('Материалы');
  await page.getByRole('button', { name: 'Сохранить папку' }).click();
  await page
    .getByRole('button', { name: 'Материалы · 0', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Добавить документ', exact: true })
    .click();
  await page.getByRole('button', { name: 'Ссылка', exact: true }).click();
  await page.getByLabel('Адрес ссылки').fill('https://example.com/design');
  await page.getByLabel('Название ссылки').fill('Референсы');
  await page
    .getByRole('button', { name: 'Добавить ссылку', exact: true })
    .click();
  await page.getByRole('button', { name: 'Закрыть документы' }).click();
  await page
    .getByRole('button', { name: 'Выбрать участников проекта' })
    .click();
  await page.getByRole('checkbox', { name: 'SMM · 1', exact: true }).check();
  await page.keyboard.press('Escape');
  await expect(
    page
      .getByRole('region', { name: 'Команда проекта' })
      .locator('.widget-member')
      .filter({ hasText: 'SMM · 1' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Сегодня', exact: true }),
  ).toBeVisible();
  if (await page.getByRole('button', { name: 'Показать доски' }).isVisible())
    await page.getByRole('button', { name: 'Показать доски' }).click();
  await page.getByRole('button', { name: /Все задачи/ }).click();
  await page
    .getByRole('button', { name: 'Мой супер-апп', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Материалы · 1', exact: true })
    .click();
  await expect(page.getByRole('link', { name: 'Референсы' })).toBeVisible();
  await page.getByLabel('Папка: Референсы').selectOption('');
  const finder = page.getByRole('dialog', { name: 'Документы проекта' });
  await finder.getByRole('button', { name: /^Материалы/ }).click();
  await expect(page.getByRole('link', { name: 'Референсы' })).toHaveCount(0);
  await finder.getByRole('button', { name: /^Все документы/ }).click();
  await expect(finder.getByRole('link', { name: 'Референсы' })).toBeVisible();
  await finder.getByLabel('Поиск документов').fill('нет совпадений');
  await expect(finder.getByText('Ничего не найдено')).toBeVisible();
  await finder.getByLabel('Поиск документов').fill('Реф');
  await expect(finder.getByRole('link', { name: 'Референсы' })).toBeVisible();
  await page.screenshot({
    path: 'test-results/project-finder.png',
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Свернуть документы' }).click();
  await expect(finder).toHaveCount(0);
  await page
    .getByRole('navigation', { name: 'Панель рабочего стола' })
    .getByRole('button', { name: 'Документы проекта' })
    .click();
  await expect(page.getByRole('link', { name: 'Референсы' })).toBeVisible();
  await page.getByRole('button', { name: 'Развернуть документы' }).click();
  await expect(finder).toHaveClass(/maximized/);
  await page.getByRole('button', { name: 'Обычный размер окна' }).click();
  await page.getByRole('button', { name: 'Закрыть документы' }).click();
  await page.getByRole('button', { name: 'Скрыть виджет задач' }).click();
  await expect(
    page.getByRole('region', { name: 'Задачи проекта' }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Показать виджет задач' }).click();
  await expect(
    page.getByRole('region', { name: 'Задачи проекта' }),
  ).toBeVisible();
  await page.screenshot({
    path: 'test-results/project-desktop.png',
    animations: 'disabled',
  });
  await page
    .getByRole('button', { name: 'Цветочный сайт', exact: true })
    .click();
  await expect(page.getByRole('link', { name: 'Референсы' })).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Мой супер-апп', exact: true })
    .click();
  await page.getByRole('button', { name: 'Новая задача', exact: true }).click();
  await page
    .getByLabel('Название новой задачи: Нужно сделать')
    .fill('Задача из виджета');
  await page
    .getByRole('button', { name: 'Добавить задачу', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Задача из виджета' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Обзор', exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    path: 'test-results/project-desktop-mobile.png',
    animations: 'disabled',
  });
});

test('mobile desktop opens task and document windows without overflow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Сегодня', exact: true }),
  ).toBeVisible();
  if (await page.getByRole('button', { name: 'Показать доски' }).isVisible())
    await page.getByRole('button', { name: 'Показать доски' }).click();
  await page.getByRole('button', { name: /Все задачи/ }).click();
  await page.getByRole('button', { name: 'Показать доски' }).click();
  await page
    .getByRole('button', { name: 'Мой супер-апп', exact: true })
    .click();
  await page
    .getByRole('region', { name: 'Задачи проекта' })
    .getByRole('button', { name: /Собрать первый прототип/ })
    .click();
  await expect(
    page.getByRole('dialog', { name: 'Карточка задачи' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await page
    .getByRole('navigation', { name: 'Панель рабочего стола' })
    .getByRole('button', { name: 'Документы проекта' })
    .click();
  const finder = page.getByRole('dialog', { name: 'Документы проекта' });
  await expect(finder).toBeVisible();
  expect(
    await finder.evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBeTruthy();
  const box = await finder.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  await page.screenshot({
    path: 'test-results/project-finder-mobile.png',
    animations: 'disabled',
  });
  await page.keyboard.press('Escape');
  await expect(finder).toHaveCount(0);
});
