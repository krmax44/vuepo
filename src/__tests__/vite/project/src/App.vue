<script lang="ts" setup>
import { vuepo } from 'vuepo:client';
import { ref } from 'vue';
import { useGettext } from 'vuepo/vue';

const { gettext, setLocale } = useGettext(vuepo);

const name = ref('Max');
</script>

<template>
  <input v-model="name" />
  <span>message: {{ gettext`Hello ${name}!` }}</span>
  <button @click="setLocale('en')">en</button>
  <button @click="setLocale('de')">de</button>
</template>
