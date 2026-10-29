<script>
export default {
  mounted() {
    gettext('Hello World from the script block!');
    ngettext('Foo', 'Bar', 5);
  },
};
</script>

<template>
  <Translate message="Hello World!" />
  <Translate>Hello World! This is a test! </Translate>
</template>
