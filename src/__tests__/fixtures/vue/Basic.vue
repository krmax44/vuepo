<script setup>
gettext('Hello World from the script block!');
ngettext('Foo', 'Bar', 5);
</script>

<template>
  <Translate message="Hello World!" />
  <Translate>Hello World! This is a test! </Translate>
  {{ vuepo.ngettext('Foo', 'Bar', 3) }}
  {{ gettext`Hello ${name}!` }}
  <Greeting :msg="pgettext('greeting', t`Hello ${name}!`)" />
  {{ foo`bar` }} {{ foo('bar') }} 
</template>
