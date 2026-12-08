<template>
    {{ gettext(3) }}
    {{ pgettext('Foo', 'Bar', 3) }}
    <span v-test="pgettext('Foo')" />
    <Translate />
    <Translate :message="boundMessage" />
    <Translate v-bind="props" />
    <Translate message="" />
    <Translate context="only-context" />
    {{ gettext() }}
    {{ ngettext('Only singular') }}
</template>