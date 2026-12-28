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
import { formatText } from '~/lib/viewer/text';

const $props = defineProps<{
  req: ConditionTerm;
  showAlways?: boolean;
  showActive?: boolean;
}>();

const { nameRequirement } = useViewerProjectStore();

const { activeIds } = useViewerProjectRefs();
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

// `null` hides the line: it would name only unlabelled variables.
const condText = computed<string | null>(() => {
  let prefix: string = '';
  if (!$props.req.required && $props.showAlways) {
    prefix = 'Incompatible: ';
  } else if ($props.req.beforeText) {
    prefix = `${$props.req.beforeText.trim()} `;
  }

  let body: string = '';
  if ($props.req.type === 'id') {
    const name = nameRequirement($props.req.reqId);
    if (name === null) return null;
    body = name;
  } else if ($props.req.type === 'or') {
    const ids = $props.req.orRequired.map(({ req }) => req).filter(Boolean);
    const names = ids.map(nameRequirement).filter((name) => name !== null);
    if (ids.length > 0 && names.length === 0) return null;
    for (const [idx, name] of names.entries()) {
      if (idx > 0) {
        body += idx === names.length - 1 ? ', or ' : ', ';
      }
      body += name;
    }
  } else {
    body = '(err:unknown-condition)';
  }

  let suffix: string = '';
  if ($props.req.afterText) {
    suffix = ` ${$props.req.afterText.trim()}`;
  }

  return `${prefix}${body}${suffix}`;
});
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
