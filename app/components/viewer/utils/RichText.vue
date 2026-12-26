<template>
  <!-- eslint-disable-next-line vue/no-v-html, vue/no-v-text-v-html-on-component -->
  <component :is="tag" v-html="html" />
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { useWords } from '~/composables/viewer/useWords';
import { formatText } from '~/lib/viewer/text';

/** A project title or body text: words replaced, rendered as HTML. */
const $props = withDefaults(defineProps<{ text?: string; tag?: string }>(), {
  text: '',
  tag: 'div',
});

const { expand } = useWords();
const html = computed(() => formatText(expand.value($props.text ?? '')));
</script>
