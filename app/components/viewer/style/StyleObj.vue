<template>
  <DynamicStyles :stylesheet="stylesheet" />
</template>

<script setup lang="ts">
import DynamicStyles from '~/components/utils/DynamicStyles.vue';
import type { ObjStyles } from '~/lib/types/v1/styles';
import { ObjStylesGen, createStyles } from '~/lib/viewer/style/engine';

const { styles, objId } = defineProps<{ styles: ObjStyles; objId: string }>();

const generators = [new ObjStylesGen({ container: `#obj-${objId}` })];
const stylesheet = computed(() => {
  return createStyles(styles, generators);
});
</script>
