<script lang="ts" setup>
import { useVuepo } from '@vuepo/core/vue';

const { gettext } = useVuepo();
</script>

<template>
  <p class="lazy-message">{{ gettext('Lazy loaded message') }}</p>
</template>
