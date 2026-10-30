import { createApp } from 'vue';
import App from './App.vue';
import { vuepo } from 'vuepo:client';
import { createGettext } from 'vuepo/vue';

const gettext = createGettext(vuepo);

createApp(App).use(gettext).mount('#app');
