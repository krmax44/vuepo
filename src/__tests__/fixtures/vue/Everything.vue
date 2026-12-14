<script>
export default {
  mounted() {
    this.gettext('Options API message');
    this.ngettext('Options item', 'Options items', 2);
    this.pgettext('options', 'Options context');
    this.npgettext('options', 'Options item', 'Options items', 2);
  },
};
</script>

<script setup>
import { useVuepo } from '@vuepo/core/vue';

const { _, gettext, ngettext, npgettext, pgettext } = useVuepo();

_('Alias message');
gettext('Setup message');
ngettext('Setup item', 'Setup items', 2);
pgettext('setup', 'Setup context');
npgettext('setup', 'Setup item', 'Setup items', 2);
</script>

<template>
  <Translate message="Prop message" />
  <Translate>Slot message</Translate>
  <Translate>Hello <strong>World</strong>!</Translate>
  <Translate context="template" message="Context prop message" />
  <Translate message="Singular prop" plural="Plural prop" />
  <Translate context="template" message="Singular prop" plural="Plural prop" />
  <Translate>
    Singular slot
    <template #plural>Plural slot</template>
  </Translate>
  <Translate context="template">
    Contextual slot
    <template v-slot:plural>Contextual plural slot</template>
  </Translate>
  <Translate :message="boundMessage" />
  {{ gettext('Template gettext') }}
  {{ pgettext('template', 'Template pgettext') }}
  {{ ngettext('Template item', 'Template items', 2) }}
  {{ npgettext('template', 'Template item', 'Template items', 2) }}
</template>
