<template>
  <Dialog
    :visible="true"
    modal
    :header="header"
    class="w-96"
    @update:visible="emit('close')"
  >
    <form class="flex flex-col gap-2" @submit.prevent="save()">
      <InputText v-model="label" autofocus fluid aria-label="Label" />
      <small v-if="allowBlank" class="text-muted-color">
        Leave blank to use the page's name.
      </small>
      <Button type="submit" label="Save" :disabled="!canSave" />
    </form>
  </Dialog>
</template>

<script setup lang="ts">
const props = defineProps<{
  header: string;
  initial?: string;
  allowBlank?: boolean;
}>();
const emit = defineEmits<{
  save: [label: string];
  close: [];
}>();

const label = ref(props.initial ?? '');
const canSave = computed(
  () => props.allowBlank || label.value.trim().length > 0,
);

const save = () => {
  if (!canSave.value) return;
  emit('save', label.value);
  emit('close');
};
</script>
