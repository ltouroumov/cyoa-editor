<template>
  <form class="flex flex-col items-stretch gap-2" @submit.prevent="doSave">
    <Fluid>
      <IftaLabel>
        <InputText v-model="props.name" />
        <label>Index Name</label>
      </IftaLabel>
    </Fluid>
    <div class="flex flex-row justify-end">
      <Button type="submit" :disabled="!props.name.trim()">Create</Button>
    </div>
  </form>
</template>

<script setup lang="ts">
import { clone } from 'ramda';

const dialogRef = inject<any>('dialogRef');

const props = ref({
  name: '',
});

const doSave = () => {
  if (!props.value.name.trim()) return;
  dialogRef.value.close(clone(props.value));
};
</script>

<style scoped lang="scss"></style>
