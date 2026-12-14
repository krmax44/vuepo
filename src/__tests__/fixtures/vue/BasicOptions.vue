<script>
import { translateMixin } from '@vuepo/core/vue';

export default {
  mixins: [translateMixin],
  mounted() {
    this.gettext('Hello World from the script block!');
    this.ngettext('Foo', 'Bar', 5);
  },
};
</script>

<template>
  <Translate message="Hello World!" />
  <Translate>Hello World! This is a test! </Translate>
</template>
