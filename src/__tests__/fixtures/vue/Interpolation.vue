<template>
  <Translate>
    Hello
    <Foo />
    World
  </Translate>

  <Translate n="5">
    {{ i() + 3 }} Hello

    <Bar :foo="baz"> More </Bar>
    <template v-slot:plural> Hello Worlds! </template>

    World!
  </Translate>
</template>
