# vuepo

Modern `gettext` implementation with support for JavaScript, TypeScript, Vue and Vite, inspired by Django. Features:

- Message extraction from JS(X), TS(X) and Vue files using GNU `xgettext`
- Smart bundling: Only the strings and languages needed are loaded by the client
- Customizable and versatile: Use your favorite i18n-library on the client, control how messages are loaded and integrate it with your backend.

## Getting Started

Make sure `gettext` is installed on your system:

```sh
sudo apt install gettext # on Debian/Ubuntu
brew install gettext # on macOS
```

Add `vuepo` to your project:

```sh
npm install vuepo
```
