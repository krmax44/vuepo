<script lang="ts" setup>
import { defineAsyncComponent, ref } from 'vue';
import { Translate, useVuepo } from '@vuepo/core/vue';

const { gettext, ngettext, npgettext, pgettext, setLocale, t } = useVuepo();

const name = ref('Max');
const count = ref(1);
const showLazy = ref(false);
const Lazy = defineAsyncComponent(() => import('./Lazy.vue'));
</script>

<template>
  <p class="nested">
    <Translate>
      Hello<em>{{ true }}</em>
      World!
    </Translate>
  </p>
  <Translate context="page">Hello from a context!</Translate>
  <Translate :n="2">
    One file
    <template #plural>Many files</template>
  </Translate>
  <Translate message="Prop based message" />
  <input v-model="name" />
  <span class="greeting">message: {{ gettext`Hello ${name}!` }}</span>
  <span class="plural">{{ ngettext(t`${count} item`, t`${count} items`, count) }}</span>
  <span class="context">{{ pgettext('greeting', 'Hello') }}</span>
  <span class="cart">{{ npgettext('cart', t`${count} apple`, t`${count} apples`, count) }}</span>
  <button @click="setLocale('en')">en</button>
  <button @click="setLocale('de')">de</button>
  <button @click="setLocale('fr')">fr</button>
  <button class="increment" @click="count++">+</button>
  <button class="lazy" @click="showLazy = true">load lazy</button>
  <Lazy v-if="showLazy" />
</template>
