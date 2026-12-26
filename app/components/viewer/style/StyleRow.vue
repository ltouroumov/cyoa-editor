<template>
  <DynamicStyles :stylesheet="stylesheet" />
</template>

<script setup lang="ts">
import DynamicStyles from '~/components/utils/DynamicStyles.vue';
import { useSettingRefs } from '~/composables/viewer/useSettingStore';
import type { RowStyles } from '~/lib/types/v1/styles';
import {
  ObjStylesGen,
  RowStylesGen,
  createStyles,
} from '~/lib/viewer/style/engine';
import { withoutRemoteImages } from '~/lib/viewer/style/remoteImages';

const { styles, container } = defineProps<{
  styles: RowStyles;
  container: string;
}>();

const generators = [
  new RowStylesGen({ container }),
  new ObjStylesGen({ container }),
];
const { hideRemoteImages } = useSettingRefs();
const stylesheet = computed(() => {
  return createStyles(
    withoutRemoteImages(styles, hideRemoteImages.value),
    generators,
  );
});
</script>
