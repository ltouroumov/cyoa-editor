<template>
  <div
    v-if="(req.showRequired || showAlways) && condText !== null"
    class="obj-requirement break-normal"
    :class="{ disabled: !isEnabled }"
  >
    <!-- eslint-disable-next-line vue/no-v-html -->
    <span v-html="formatText(expand(condText ?? ''))"></span>
    <span
      v-if="isActive && showActive"
      class="iconify solar--check-circle-bold ms-1"
    ></span>
  </div>
</template>

<script setup lang="ts">
import { usePoints } from '~/composables/viewer/usePoints';
import {
  useViewerProjectRefs,
  useViewerProjectStore,
} from '~/composables/viewer/useViewerProjectStore';
import { useWords } from '~/composables/viewer/useWords';
import type { ConditionTerm } from '~/lib/types/v1';
import { buildConditions, buildRootCondition } from '~/lib/viewer/conditions';
import { requirementText } from '~/lib/viewer/requirementText';
import { formatText } from '~/lib/viewer/text';

const $props = defineProps<{
  req: ConditionTerm;
  showAlways?: boolean;
  showActive?: boolean;
}>();

const { nameRequirement } = useViewerProjectStore();

const { activeIds, getPointType } = useViewerProjectRefs();
const { points } = usePoints();
const { expand } = useWords();

const enabledCond = computed(() => buildConditions($props.req));
const isEnabled = computed<boolean>(() =>
  enabledCond.value(activeIds.value, points.value),
);

const activeCond = computed(() => buildRootCondition([$props.req]));
const isActive = computed<boolean>(() => {
  const { exec } = activeCond.value;
  return exec(activeIds.value, points.value);
});

const condText = computed<string | null>(() =>
  requirementText(
    $props.req,
    {
      requirementName: nameRequirement,
      pointTypeName: (id) => getPointType.value(id)?.name,
    },
    $props.showAlways,
  ),
);
</script>

<style lang="scss">
@reference "#main.css";

.obj-requirement {
  //display: inline-flex;
  //align-items: center;
  //flex-wrap: wrap;

  .req-before-text {
    //margin-right: 0.2rem;
  }

  &.disabled {
    @apply line-through;
  }

  .active {
    font-weight: bold;
  }
}
</style>
