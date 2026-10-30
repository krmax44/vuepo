<script lang="ts" setup>
import { ref } from 'vue';
import { Translate, useGettext } from 'vuepo/vue';

const { gettext, setLocale } = useGettext();

const name = ref('Max');
</script>

<template>
  <p>
    <Translate>
      Hello

      <em>{{ true }}</em>

      <template #plural> Hello Worlds </template>

      World!
    </Translate>
  </p>
  <input v-model="name" />
  <span>message: {{ gettext`Hello ${name}!` }}</span>
  <button @click="setLocale('en')">en</button>
  <button @click="setLocale('de')">de</button>
</template>
