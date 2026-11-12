# vuepo

Modern `gettext` implementation with support for JavaScript, TypeScript, Vue and Vite, inspired by Django. Features:

- Message extraction from JS(X), TS(X) and Vue files using GNU `xgettext`
- Smart bundling: Only the strings and languages needed are loaded by the client
- Customizable and versatile: Use your favorite i18n-library on the client, control how messages are loaded and integrate it with your backend.

It consists of a message extractor, a Vite plugin and a translation client, which can be used independently.

## Getting Started with Vite

Make sure `gettext` is installed on your system:

```sh
sudo apt install gettext # on Debian/Ubuntu
brew install gettext # on macOS
```

Create a new Vite project and add `vuepo`:

```sh
npm create vite@latest
npm install vuepo
```

Add the vuepo plugin to your Vite config:

```ts
export default defineConfig({
  plugins: [
    vuepo({
      localeDir: './src/locale',
      locales: ['de', 'en'],
      defaultLocale: 'en',
    }),
  ],
  
  // optional
  build: {
    manifest: true,
  }
});
```

Then, start using vuepo in your app:

```js
// main.js

import { vuepo } from 'vuepo/vite-client';

await vuepo.setLocale('de');

const name = 'you';
const message = vuepo.gettext`Hello ${name}!`;

document.body.innerText = message;
```

or, using Vue components:

```vue
<script setup>
import { useVuepo, Translate } from 'vuepo/vue';

const { _, ngettext, t } = useVuepo();
const n = 3;
</script>

<template>
    <h1>{{ _('Hello!') }}</h1>

    <span>{{ ngettext(t`${n} notifications`, t`${n} notifications`, n) }}</span>

    <Translate>
        or use the component!
    </Translate>
</template>
```

Now, extract the messages so you can translate them!

```sh
vuepo extract --default-locale en --locales de --locales en --output-dir ./src/locale
```

Which will create `.po` files at `./src/locale/de/LC_MESSAGES/messages.po`.

When building for production (`npm run build`), the translation messages are placed alongside the chunks that need them:

```
dist
└───assets
│   │   main-DGvoabug.js
│   │   main-DGvoabug.js.de.json
```

Optionally, a manifest is also created, which is handy if you want to render preload tags such as `<link rel="preload" as="fetch" href="..." />` in your backend:

```json
{
    "assets/main-DGvoabug.js": {
        "de": "assets/main-DGvoabug.js.de.json"
    }
}
```

## API

TODO:
