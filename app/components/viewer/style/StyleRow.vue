<template>
  <DynamicStyles :stylesheet="stylesheet" />
</template>

<script setup lang="ts">
import DynamicStyles from '~/components/utils/DynamicStyles.vue';
import type { RowStyles } from '~/lib/types/v1/styles';
import {
  ObjStylesGen,
  RowStylesGen,
  createStyles,
} from '~/lib/viewer/style/engine';

const { styles, rowId } = defineProps<{ styles: RowStyles; rowId: string }>();

const generators = [
  new RowStylesGen({ container: `#row-${rowId}` }),
  new ObjStylesGen({ container: `#row-${rowId}` }),
];
const stylesheet = computed(() => {
  return createStyles(styles, generators);
});
</script>
