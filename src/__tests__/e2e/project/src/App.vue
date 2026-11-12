<script lang="ts" setup>
import { ref } from 'vue';
import { Translate, useGettext } from 'vuepo/vue';

const { gettext, setLocale } = useGettext();

const name = ref('Max');

console.log(import.meta.url)
</script>

<template>
  <p>
    <Translate>
      Hello<em>{{ true }}</em>
      World!
    </Translate>
  </p>
  <input v-model="name" />
  <span>message: {{ gettext`Hello ${name}!` }}</span>
  <button @click="setLocale('en')">en</button>
  <button @click="setLocale('de')">de</button>
</template>
