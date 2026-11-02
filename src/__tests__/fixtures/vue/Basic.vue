<script setup>
gettext('Hello World from the script block!');
ngettext('Foo', 'Bar', 5);
</script>

<template>
  <Translate message="Hello World!" />
  <Translate>Hello World! This is a test! </Translate>
  {{ gettext('Foo') }}
  <Greeting :msg="pgettext('greeting', t`Hello ${name}!`)" />
</template>
