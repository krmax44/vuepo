import { vi, expect, test } from 'vitest';
import { t, Vuepo } from '..';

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

test('client', () => {
  const vuepo = new Vuepo(
    [
      { name: 'en', plural: (n) => (n === 1 ? 0 : 1) },
      { name: 'de', plural: (n) => n !== 1 },
    ],
    'en',
    'de',
  );

  vuepo.addMessages('de', [
    {
      messageId: 'Hello World',
      messages: ['Hallo Welt'],
    },
    {
      messageId: 'Hello World!',
      pluralId: 'Hello Worlds!',
      messages: ['Hallo Welt!', 'Hallo Welten!'],
    },
    {
      messageId: 'Hello {0} World!',
      pluralId: 'Hello {0} Worlds!',
      messages: ['Hallo {0} Welt!', 'Hallo {0} Welten!'],
    },
    {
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
  ]);

  expect(vuepo.gettext('Hello World')).toBe('Hallo Welt');
  expect(vuepo.gettext`Hello World`).toBe('Hallo Welt');
  expect(vuepo.gettext`Hello ${'user'}`).toBe('Hallo user');
  expect(vuepo.ngettext('Hello World!', 'Hello Worlds!', 0)).toBe(
    'Hallo Welten!',
  );
  expect(vuepo.ngettext('Hello World!', 'Hello Worlds!', 1)).toBe(
    'Hallo Welt!',
  );
  expect(vuepo.ngettext('Hello World!', 'Hello Worlds!', 2)).toBe(
    'Hallo Welten!',
  );
  expect(vuepo.ngettext('Hello World!', 'Hello Worlds!', 2)).toBe(
    'Hallo Welten!',
  );
  expect(vuepo.pgettext('with context', 'Hello World')).toBe('Hallo Kontext');
  expect(
    vuepo.npgettext(
      'with another context',
      t`Hello ${3} World!`,
      t`Hello ${4} Worlds!`,
      0,
    ),
  ).toBe('Hallo 3 Kontexte!');
  expect(
    vuepo.npgettext(
      'with another context',
      t`Hello ${3} World!`,
      t`Hello ${4} Worlds!`,
      1,
    ),
  ).toBe('Hallo 3 Kontext!');
  expect(
    vuepo.npgettext(
      'with another context',
      t`Hello ${3} World!`,
      t`Hello ${4} Worlds!`,
      3,
    ),
  ).toBe('Hallo 3 Kontexte!'); // interpolation values can't differ between message and plural id, always uses message id values

  const consoleMock = vi
    .spyOn(console, 'error')
    .mockImplementation(() => undefined);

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
