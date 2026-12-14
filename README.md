# vuepo

Modern `gettext` implementation with support for JavaScript, TypeScript, Vue and Vite, inspired by Django. Features:

- Message extraction from JS(X), TS(X) and Vue files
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
npm install @vuepo/core
```

In your project root, create a config file for vuepo containing the locales of your app, and the locale used in your app's source (English in this example):

```ts
// vuepo.config.ts

import { defineConfig } from '@vuepo/core/config';

export default defineConfig({
  locales: ['en', 'de'],
  defaultLocale: 'en',
});
```

Add the vuepo plugin to your Vite config:

```ts
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [vuepo()],
});
```

Then, start using vuepo in your app:

```js
import { vuepo } from '@vuepo/core/vite-client';

await vuepo.setLocale('de');

const name = 'you';
const message = vuepo.gettext`Hello ${name}!`;

document.body.innerText = message;
```

or, using Vue components:

```ts
// main.ts
import { createApp } from 'vue';
import App from './App.vue';
import { vuepo } from '@vuepo/core/vite-client';
import { createVuepo } from '@vuepo/core/vue';

await vuepo.setLocale('en');

createApp(App).use(createVuepo, vuepo).mount('#app');
```

```vue
<script setup>
import { useVuepo, Translate } from '@vuepo/core/vue';

const { _, ngettext, t, setLocale } = useVuepo();
const n = 3;
</script>

<template>
    <button @click="setLocale('en')">Set locale to English</button>
    <button @click="setLocale('de')">Set locale to German</button>

    <h1>{{ _('Hello!') }}</h1>

    <span>{{ ngettext(t`${n} notification`, t`${n} notifications`, n) }}</span>
</template>
```

Now, extract the messages so you can translate them!

```sh
npx vuepo extract
```

Which will create `.po` files at `./src/locale/de/LC_MESSAGES/messages.po`. Translate them, and test it out! To make sure you haven't missed any translations, run:

```sh
npx vuepo check
```

When building for production (`npm run build`), the translation messages are placed alongside the chunks that need them:

```
dist
└───assets
│   │   translations
│   │   └───main-de-CxNuiLET.json
│   │   main-DGvoabug.js.de.json
```

Optionally, a manifest is also created, which is handy if you want to render preload tags such as `<link rel="preload" as="fetch" href="..." />` in your backend:

```json
{
    "assets/main-DGvoabug.js": {
        "de": "assets/translations/main-de-CxNuiLET.json"
    }
}
```

## API

TODO:
