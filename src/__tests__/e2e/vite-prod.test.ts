import path from 'node:path';
import { build, preview, type InlineConfig, type PreviewServer } from 'vite';
import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import type { AddressInfo } from 'node:net';
import { mkdtempDisposable, type DisposableTempDir } from 'node:fs/promises';
import { tmpdir } from 'node:os';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let server: PreviewServer;
let tmp: DisposableTempDir;
let url: string;

test.beforeAll(async () => {
  tmp = await mkdtempDisposable(path.join(tmpdir(), 'vite-prod-'));

  const config: InlineConfig = {
    root: path.join(__dirname, 'project'),
    build: { outDir: tmp.path },
    configLoader: 'native',
    logLevel: 'warn',
  };

  await build(config);

  server = await preview(config);

  const { port } = server.httpServer.address() as AddressInfo;
  url = `http://localhost:${port}`;
});

test.afterAll(async () => {
  await tmp.remove();
  await server.close();
});

test('vue', async ({ page }) => {
  await page.goto(`${url}/vue.html`);

  await expect(page.locator('span')).toContainText('message: Hello Max!');
  await page.getByRole('button', { name: 'de' }).click();
  await expect(page.locator('span')).toContainText('message: Hallo Max!');

  await page.getByRole('textbox').fill('Test');
  await expect(page.locator('span')).toContainText('message: Hallo Test!');
  await page.getByRole('button', { name: 'en' }).click();
  await expect(page.locator('span')).toContainText('message: Hello Test!');
});

test('js', async ({ page }) => {
  await page.goto(`${url}/js.html`);

  await expect(page.locator('#app')).toContainText('Hallo von da unten!');
  await page.getByRole('button', { name: 'en' }).click();
  await expect(page.locator('#app')).toContainText('Hello from down there!');
  await page.getByRole('button', { name: 'fr' }).click();
  await expect(page.locator('#app')).toContainText('Salut de là-bas!');
});
