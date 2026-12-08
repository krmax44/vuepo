import path from 'node:path';
import { createServer, type ViteDevServer } from 'vite';
import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import type { AddressInfo } from 'node:net';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
let server: ViteDevServer;

test.beforeAll(async () => {
  server = await createServer({
    root: path.join(__dirname, '..', 'project'),
    configLoader: 'native',
  });

  await server.listen();
});

test.afterAll(async () => {
  await server.close();
});

test('vue', async ({ page }) => {
  const { port } = server.httpServer!.address() as AddressInfo;
  await page.goto(`http://localhost:${port}/vue.html`);

  await expect(page.locator('.nested')).toContainText('Hellotrue World!');
  await expect(page.locator('.greeting')).toContainText('message: Hello Max!');
  await expect(page.locator('.plural')).toContainText('1 item');
  await expect(page.locator('.context')).toContainText('Hello');
  await expect(page.locator('.cart')).toContainText('1 apple');
  await expect(page.locator('body')).toContainText('Hello from a context!');

  await page.getByRole('button', { name: 'de' }).click();

  await expect(page.locator('.nested')).toContainText('Hallotrue Welt!');
  await expect(page.locator('.greeting')).toContainText('message: Hallo Max!');
  await expect(page.locator('.plural')).toContainText('1 Stück');
  await expect(page.locator('.context')).toContainText('Hallo');
  await expect(page.locator('.cart')).toContainText('1 Apfel');
  await expect(page.locator('body')).toContainText('Hallo aus einem Kontext!');
  await expect(page.locator('body')).toContainText('Viele Dateien');

  await page.locator('.increment').click();

  await expect(page.locator('.plural')).toContainText('2 Stücke');
  await expect(page.locator('.cart')).toContainText('2 Äpfel');

  await page.getByRole('textbox').fill('Test');
  await expect(page.locator('.greeting')).toContainText('message: Hallo Test!');

  await page.getByRole('button', { name: 'en' }).click();
  await expect(page.locator('.greeting')).toContainText('message: Hello Test!');
  await expect(page.locator('.plural')).toContainText('2 items');
  await expect(page.locator('.context')).toContainText('Hello');
  await expect(page.locator('.cart')).toContainText('2 apples');
  await expect(page.locator('body')).toContainText('Many files');

  await page.getByRole('button', { name: 'fr' }).click();
  await expect(page.locator('.greeting')).toContainText('message: Bonjour Test!');
  await expect(page.locator('.plural')).toContainText('2 articles');
  await expect(page.locator('.context')).toContainText('Bonjour');
  await expect(page.locator('.cart')).toContainText('2 pommes');
  await expect(page.locator('body')).toContainText('Beaucoup de fichiers');
});

test('lazy loaded chunk', async ({ page }) => {
  const { port } = server.httpServer!.address() as AddressInfo;
  await page.goto(`http://localhost:${port}/vue.html`);

  await page.getByRole('button', { name: 'de' }).click();
  await page.getByRole('button', { name: 'load lazy' }).click();

  await expect(page.locator('.lazy-message')).toContainText('Nachricht aus dem Lazy-Chunk');

  await page.getByRole('button', { name: 'fr' }).click();
  await expect(page.locator('.lazy-message')).toContainText('Message chargé paresseusement');
});

test('js', async ({ page }) => {
  const { port } = server.httpServer!.address() as AddressInfo;
  await page.goto(`http://localhost:${port}/js.html`);

  await expect(page.locator('#dependency')).toContainText('Hallo von da unten!');
  await expect(page.locator('#greeting')).toContainText('Hallo you!');
  await expect(page.locator('#plural')).toContainText('Apfel');
  await expect(page.locator('#context')).toContainText('Öffnen');
  await expect(page.locator('#npgettext')).toContainText('Apfel');

  await page.getByRole('button', { name: 'many' }).click();
  await expect(page.locator('#plural')).toContainText('Äpfel');
  await expect(page.locator('#npgettext')).toContainText('Äpfel');

  await page.getByRole('button', { name: 'en' }).click();
  await expect(page.locator('#dependency')).toContainText('Hello from down there!');
  await expect(page.locator('#greeting')).toContainText('Hello you!');
  await expect(page.locator('#plural')).toContainText('apples');
  await expect(page.locator('#context')).toContainText('Open');
  await expect(page.locator('#npgettext')).toContainText('apples');

  await page.getByRole('button', { name: 'fr' }).click();
  await expect(page.locator('#dependency')).toContainText('Salut de là-bas!');
  await expect(page.locator('#greeting')).toContainText('Bonjour you!');
  await expect(page.locator('#plural')).toContainText('pommes');
  await expect(page.locator('#context')).toContainText('Ouvrir');
  await expect(page.locator('#npgettext')).toContainText('pommes');

  await page.getByRole('button', { name: 'one' }).click();
  await expect(page.locator('#plural')).toContainText('pomme');
  await expect(page.locator('#npgettext')).toContainText('pomme');
});
