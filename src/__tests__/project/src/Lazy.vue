<script lang="ts" setup>
import { useVuepo } from 'vuepo/vue';

const { gettext } = useVuepo();
</script>

<template>
  <p class="lazy-message">{{ gettext('Lazy loaded message') }}</p>
</template>
