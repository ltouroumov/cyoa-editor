<template>
  <ReadOnlyArea>
    <Fluid>
      <div class="flex flex-col gap-2 items-stretch">
        <div class="flex flex-row gap-2">
          <IftaLabel class="grow">
            <InputText v-model.lazy="name" />
            <label>Name</label>
          </IftaLabel>
          <IftaLabel>
            <InputText :model-value="id" disabled />
            <label>ID</label>
          </IftaLabel>
        </div>

        <div class="flex flex-col">
          <div class="border-b border-surface-700 pb-1 mb-2">
            <div class="text-xl font-bold text-primary">Header</div>
          </div>
          <slot name="header" />
        </div>
        <div v-if="$slots.selection" class="flex flex-col">
          <div class="border-b border-surface-700 pb-1 mb-2">
            <div class="text-xl font-bold text-primary">Selection</div>
          </div>
          <slot name="selection" />
        </div>
        <div class="flex flex-row gap-2">
          <div class="flex flex-col flex-2">
            <div class="border-b border-surface-700 pb-1 mb-2">
              <div class="text-xl font-bold text-primary">Components</div>
            </div>
            <slot name="components" />
          </div>
          <div class="flex flex-col flex-1">
            <div class="border-b border-surface-700 pb-1 mb-2">
              <div class="text-xl font-bold text-primary">{{ styleTitle }}</div>
            </div>
            <slot name="styles" />
          </div>
        </div>
      </div>
    </Fluid>
  </ReadOnlyArea>
</template>

<script setup lang="ts">
import ReadOnlyArea from '~/components/editor/utils/ReadOnlyArea.vue';

const name = defineModel<string>('name', { required: true });
defineProps<{
  id: string;
  styleTitle: string;
}>();
</script>
