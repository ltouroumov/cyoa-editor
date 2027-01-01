<template>
  <ObjectVisibilityForm
    v-if="choice.components.visibility"
    :condition="choice.components.visibility.condition"
    @update="updateCondition($event)"
  />
</template>

<script setup lang="ts">
import ObjectVisibilityForm from '~/components/editor/screens/content/object/ObjectVisibilityForm.vue';
import type { ConditionTerm } from '~/lib/types/v2/condition';
import type { ChoiceObject } from '~/lib/types/v2/objects';
import { ComponentType } from '~/lib/types/v2/objects/components/choice';

const choice = defineModel<ChoiceObject>({ required: true });

function updateCondition(condition: ConditionTerm | undefined) {
  if (condition === undefined) {
    delete choice.value.components.visibility;
  } else {
    choice.value.components[ComponentType.Visibility]!.condition = condition;
  }
}
</script>
