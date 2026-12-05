import { createApp } from 'vue';
import App from './App.vue';
import { vuepo } from 'vuepo/vite-client';
import { createVuepo } from 'vuepo/vue';

await vuepo.setLocale("en")
const gettext = createVuepo(vuepo);

createApp(App).use(gettext).mount('#app');

