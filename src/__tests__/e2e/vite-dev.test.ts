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
    root: path.join(__dirname, 'project'),
    configLoader: 'native',
    logLevel: 'warn',
  });

  await server.listen();
});

test.afterAll(async () => {
  await server.close();
});

test('vue', async ({ page }) => {
  const { port } = server.httpServer!.address() as AddressInfo;
  await page.goto(`http://localhost:${port}/vue.html`);

  await expect(page.locator('span')).toContainText('message: Hello Max!');
  await page.getByRole('button', { name: 'de' }).click();
  await expect(page.locator('span')).toContainText('message: Hallo Max!');

  await page.getByRole('textbox').fill('Test');
  await expect(page.locator('span')).toContainText('message: Hallo Test!');
  await page.getByRole('button', { name: 'en' }).click();
  await expect(page.locator('span')).toContainText('message: Hello Test!');
});

test('js', async ({ page }) => {
  const { port } = server.httpServer!.address() as AddressInfo;
  await page.goto(`http://localhost:${port}/js.html`);

  await page.pause();
  await expect(page.locator('#app')).toContainText('Hallo von da unten!');
  await page.getByRole('button', { name: 'en' }).click();
  await expect(page.locator('#app')).toContainText('Hello from down there!');
  await page.getByRole('button', { name: 'fr' }).click();
  await expect(page.locator('#app')).toContainText('Salut de là-bas!');
});
