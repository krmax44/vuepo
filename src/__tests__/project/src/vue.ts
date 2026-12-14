import { createApp } from 'vue';
import App from './App.vue';
import { vuepo } from '@vuepo/core/vite-client';
import { createVuepo } from '@vuepo/core/vue';

await vuepo.setLocale('en');

createApp(App).use(createVuepo, vuepo).mount('#app');
