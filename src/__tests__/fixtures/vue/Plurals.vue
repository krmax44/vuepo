<template>
  <Translate n="3">
    Hello World

    <template #plural> Hello Worlds </template>
  </Translate>

  <Translate n="5">
    Hello

    <template v-slot:plural> Hello Worlds! </template>

    World!
  </Translate>

  <Translate n="7" message="Hello World" plural="Hello Worlds" />
</template>
