import path from 'node:path';
import { build, preview, type InlineConfig, type PreviewServer } from 'vite';
import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import type { AddressInfo } from 'node:net';
import { mkdtempDisposable, type DisposableTempDir } from 'node:fs/promises';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let server: PreviewServer;
let tmp: DisposableTempDir;

test.beforeAll(async () => {
  tmp = await mkdtempDisposable('vite-prod-test-');

  const config: InlineConfig = {
    root: path.join(__dirname, 'project'),
    build: { outDir: tmp.path },
    configLoader: 'native',
  };

  await build(config);

  server = await preview(config);
});

test.afterAll(async () => {
  await server.close();
  await tmp.remove();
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

  await expect(page.locator('#app')).toContainText('Hallo von da unten!');
  await page.getByRole('button', { name: 'en' }).click();
  await expect(page.locator('#app')).toContainText('Hello from down there!');
  await page.getByRole('button', { name: 'fr' }).click();
  await expect(page.locator('#app')).toContainText('Salut de là-bas!');
});
