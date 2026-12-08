<script lang="ts" setup>
import { ref } from 'vue';
import { Translate, useVuepo } from 'vuepo/vue';

const { gettext, setLocale } = useVuepo();

const name = ref('Max');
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
