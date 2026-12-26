<template>
  <DynamicStyles :stylesheet="stylesheet" />
</template>

<script setup lang="ts">
import DynamicStyles from '~/components/utils/DynamicStyles.vue';
import { useSettingRefs } from '~/composables/viewer/useSettingStore';
import type { ObjStyles } from '~/lib/types/v1/styles';
import { ObjStylesGen, createStyles } from '~/lib/viewer/style/engine';
import { withoutRemoteImages } from '~/lib/viewer/style/remoteImages';

const { styles, objId } = defineProps<{ styles: ObjStyles; objId: string }>();

const generators = [new ObjStylesGen({ container: `#obj-${objId}` })];
const { hideRemoteImages } = useSettingRefs();
const stylesheet = computed(() => {
  return createStyles(
    withoutRemoteImages(styles, hideRemoteImages.value),
    generators,
  );
});
</script>
