import { vi, expect, test } from 'vitest';
import { t, Vuepo } from '..';
import type { Locale } from '../types';
import { translationsToTree } from '../utils';

test('template string', async () => {
  const a = t`foo ${1} bar`;
  const b = t`${1} bar`;
  const c = t`bar ${1}`;
  const d = t`bar ${1} foo ${2} baz ${3} ${4}`;

  expect(a).toEqual({
    string: 'foo {0} bar',
    values: [1],
  });
  expect(b).toEqual({
    string: '{0} bar',
    values: [1],
  });
  expect(c).toEqual({
    string: 'bar {0}',
    values: [1],
  });
  expect(d).toEqual({
    string: 'bar {0} foo {1} baz {2} {3}',
    values: [1, 2, 3, 4],
  });
});

test('client', async () => {
  const vuepo = new Vuepo(
    [
      { name: 'en', plural: (n) => (n === 1 ? 0 : 1), nPlurals: 2 },
      { name: 'de', plural: (n) => n !== 1, nPlurals: 2 },
    ],
    { name: 'en', plural: (n) => n !== 1, nPlurals: 2 },
  );

  await vuepo.setLocale('de');

  await vuepo.addMessages(
    'de',
    translationsToTree([
      {
        context: '',
        messageId: 'Hello World',
        messages: ['Hallo Welt'],
      },
      {
        context: '',
        messageId: 'Hello World!',
        pluralId: 'Hello Worlds!',
        messages: ['Hallo Welt!', 'Hallo Welten!'],
      },
      {
        context: '',
        messageId: 'Hello {0} World!',
        pluralId: 'Hello {0} Worlds!',
        messages: ['Hallo {0} Welt!', 'Hallo {0} Welten!'],
      },
      {
        context: '',
        messageId: 'Hello {0}',
        messages: ['Hallo {0}'],
      },
      {
        messageId: 'Hello World',
        messages: ['Hallo Kontext'],
        context: 'with context',
      },
      {
        messageId: 'Hello {0} World!',
        pluralId: 'Hello {0} Worlds!',
        messages: ['Hallo {0} Kontext!', 'Hallo {0} Kontexte!'],
        context: 'with another context',
      },
    ]),
  );

  const consoleMock = vi.spyOn(console, 'error');

  expect(vuepo.gettext('Hello World')).toBe('Hallo Welt');
  expect(vuepo.gettext`Hello World`).toBe('Hallo Welt');
  expect(vuepo.gettext`Hello ${'user'}`).toBe('Hallo user');
  expect(vuepo.ngettext('Hello World!', 'Hello Worlds!', 0)).toBe('Hallo Welten!');
  expect(vuepo.ngettext('Hello World!', 'Hello Worlds!', 1)).toBe('Hallo Welt!');
  expect(vuepo.ngettext('Hello World!', 'Hello Worlds!', 2)).toBe('Hallo Welten!');
  expect(vuepo.ngettext('Hello World!', 'Hello Worlds!', 2)).toBe('Hallo Welten!');
  expect(vuepo.pgettext('with context', 'Hello World')).toBe('Hallo Kontext');
  expect(
    vuepo.npgettext('with another context', t`Hello ${3} World!`, t`Hello ${4} Worlds!`, 0),
  ).toBe('Hallo 4 Kontexte!');
  expect(
    vuepo.npgettext('with another context', t`Hello ${3} World!`, t`Hello ${4} Worlds!`, 1),
  ).toBe('Hallo 3 Kontext!');
  expect(
    vuepo.npgettext('with another context', t`Hello ${3} World!`, t`Hello ${4} Worlds!`, 3),
  ).toBe('Hallo 4 Kontexte!');

  expect(consoleMock).not.toHaveBeenCalled();

  expect(vuepo.gettext('Does not exist')).toBe('Does not exist');
  expect(vuepo.gettext('Hello Context')).toBe('Hello Context');

  expect(consoleMock).toHaveBeenCalledWith(
    '[vuepo] Did not find translation for message',
    'Does not exist',
  );
  expect(consoleMock).toHaveBeenCalledWith(
    '[vuepo] Did not find translation for message',
    'Hello Context',
  );
});

test('locale management errors', async () => {
  const en: Locale = { name: 'en', plural: (n) => (n === 1 ? 0 : 1), nPlurals: 2 };
  const vuepo = new Vuepo([en], en);

  expect(() => vuepo.getMessage({ messageId: 'Hello' })).toThrow('No locale is currently set');
  expect(() => vuepo.getLocale('de')).toThrow(
    'The requested locale was not provided in `locales`.',
  );
  await expect(vuepo.setLocale('de')).rejects.toThrow(
    'The requested locale was not provided in `locales`.',
  );
  await expect(vuepo.addMessages('de', {})).rejects.toThrow('Unknown locale');
});

test('clearing messages falls back to source messages', async () => {
  const en: Locale = { name: 'en', plural: (n) => (n === 1 ? 0 : 1), nPlurals: 2 };
  const de: Locale = { name: 'de', plural: (n) => (n === 1 ? 0 : 1), nPlurals: 2 };
  const vuepo = new Vuepo([en, de], en);

  await vuepo.setLocale('de');
  await vuepo.addMessages('de', { '': { Hello: ['Hallo'] } });
  expect(vuepo.gettext('Hello')).toBe('Hallo');

  vuepo.clearMessages();
  expect(vuepo.messages).toEqual({});
  expect(vuepo.gettext('Hello')).toBe('Hello');
});

test('plural helpers handle missing, invalid, and out-of-range indexes', () => {
  const en: Locale = { name: 'en', plural: (n) => (n === 1 ? 0 : 1), nPlurals: 2 };
  const vuepo = new Vuepo([en], en);

  expect(vuepo.isPlural(undefined, en)).toBe(false);
  expect(vuepo.isPlural(1, en)).toBe(false);
  expect(vuepo.isPlural(2, en)).toBe(true);

  expect(vuepo.getMessageIndex(2, en)).toBe(1);
  expect(vuepo.getMessageIndex(2, { ...en, plural: () => Number.NaN })).toBe(0);
  expect(vuepo.getMessageIndex(2, { ...en, plural: () => -1 })).toBe(0);
  expect(vuepo.getMessageIndex(2, { ...en, plural: () => 99 })).toBe(1);
  expect(vuepo.getMessageIndex(2, { ...en, plural: () => 0.7 })).toBe(0);
});

test('logs fallbacks for the default locale when it needs a file', async () => {
  const ar: Locale = {
    name: 'ar',
    plural: (n) => (n === 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : n < 11 ? 3 : n < 100 ? 4 : 5),
    nPlurals: 6,
  };
  const vuepo = new Vuepo([ar], ar);
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

  await vuepo.setLocale('ar');

  expect(vuepo.gettext('Missing message')).toBe('Missing message');
  expect(consoleError).toHaveBeenCalledWith(
    '[vuepo] Did not find translation for message',
    'Missing message',
  );
});

test('locale events are triggered in order and on message updates', async () => {
  const en: Locale = { name: 'en', plural: (n) => (n === 1 ? 0 : 1), nPlurals: 2 };
  const de: Locale = { name: 'de', plural: (n) => (n === 1 ? 0 : 1), nPlurals: 2 };
  const vuepo = new Vuepo([en, de], en);

  const events: string[] = [];
  vuepo.on('pre-locale-change', (locale) => {
    events.push(`pre:${locale.name}`);
  });
  vuepo.on('locale-changed', (locale) => {
    events.push(`changed:${locale.name}`);
  });

  await vuepo.setLocale('de');
  expect(events).toEqual(['pre:de', 'changed:de']);

  await vuepo.addMessages('de', { '': { Hello: ['Hallo'] } });
  expect(events).toEqual(['pre:de', 'changed:de', 'changed:de']);

  await vuepo.addMessages('en', { '': { Hello: ['Hello'] } });
  expect(events).toEqual(['pre:de', 'changed:de', 'changed:de']);
});
