import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest';
import { projectDir, viteDev } from './utils';
import {
  cp,
  mkdtempDisposable,
  readFile,
  writeFile,
  type DisposableTempDir,
} from 'node:fs/promises';
import path from 'node:path';
import type { LocalizedTranslationTree, TranslationTree } from '../../types';
import type { AddressInfo } from 'node:net';
import type { ViteDevServer } from 'vite';

const devEntries = ['vue.html', 'js.html', './src/js.ts', './src/vue.ts'];

function serverBase(server: ViteDevServer) {
  const { port } = server.httpServer!.address() as AddressInfo;
  return `http://localhost:${port}/`;
}

async function warmUpDev(server: ViteDevServer) {
  const base = serverBase(server);
  for (const entry of devEntries) {
    await fetch(new URL(entry, base));
  }
}

async function fetchTranslations(server: ViteDevServer, locale: string) {
  const response = await fetch(new URL(`/@translations/?locale=${locale}`, serverBase(server)));
  return (await response.json()) as TranslationTree;
}

async function createProjectCopy() {
  const dir = await mkdtempDisposable(path.join(__dirname, 'vite-dev-'));
  await cp(path.join(projectDir, 'src'), path.join(dir.path, 'src'), { recursive: true });
  await Promise.all(
    ['vue.html', 'js.html', 'vuepo.config.ts'].map((file) =>
      cp(path.join(projectDir, file), path.join(dir.path, file)),
    ),
  );
  return dir;
}

let dir: DisposableTempDir;
let server: ViteDevServer;

beforeAll(async () => {
  dir = await createProjectCopy();
  server = await viteDev(dir.path);
  await warmUpDev(server);
});

afterAll(async () => {
  await server?.close();
  await dir?.remove();
});

afterEach(() => {
  vi.restoreAllMocks();
});

test('dev', async () => {
  const locales = ['de', 'en', 'fr'];
  const translations: LocalizedTranslationTree = {};

  for (const locale of locales) {
    translations[locale] = await fetchTranslations(server, locale);
  }

  await expect(translations).toMatchFileSnapshot('__snapshots__/vite/dev.json');
});

test('returns 404 for unknown or missing locales', async () => {
  for (const url of ['/@translations/?locale=xx', '/@translations/']) {
    const response = await fetch(new URL(url, serverBase(server)));
    expect(response.status).toBe(404);
  }
});

test('ignores changes to non-po files', async () => {
  const hotSend = vi.spyOn(server.hot, 'send');
  const file = path.join(dir.path, 'src/js.ts');

  await server.environments.client.pluginContainer.watchChange(file, { event: 'update' });

  expect(hotSend).not.toHaveBeenCalledWith(
    expect.objectContaining({ event: 'vuepo-locale-updated' }),
  );
});

test('ignores po files outside a locale directory', async () => {
  const hotSend = vi.spyOn(server.hot, 'send');

  server.watcher.emit('change', 'messages.po');

  expect(hotSend).not.toHaveBeenCalledWith(
    expect.objectContaining({ event: 'vuepo-locale-updated' }),
  );
});

test('sends the changed locale when a po file changes', async () => {
  const hotSend = vi.spyOn(server.hot, 'send');
  const poFile = path.join(dir.path, 'src/locale/fr/LC_MESSAGES/messages.po');

  server.watcher.emit('change', poFile);

  await vi.waitFor(() => {
    expect(hotSend).toHaveBeenCalledWith({
      type: 'custom',
      event: 'vuepo-locale-updated',
      data: { locale: 'fr' },
    });
  });
});

test('reloads translations when a po file changes', async () => {
  const poFile = path.join(dir.path, 'src/locale/de/LC_MESSAGES/messages.po');

  const before = await fetchTranslations(server, 'de');
  expect(before['']?.['Hello {0}!']).toEqual(['Hallo {0}!']);

  const source = await readFile(poFile, 'utf-8');
  await writeFile(poFile, source.replace('msgstr "Hallo {0}!"', 'msgstr "Hallo geändert {0}!"'));

  const hotSend = vi.spyOn(server.hot, 'send');
  server.watcher.emit('change', poFile);

  await vi.waitFor(() => {
    expect(hotSend).toHaveBeenCalledWith({
      type: 'custom',
      event: 'vuepo-locale-updated',
      data: { locale: 'de' },
    });
  });

  const after = await fetchTranslations(server, 'de');
  expect(after['']?.['Hello {0}!']).toEqual(['Hallo geändert {0}!']);
});
