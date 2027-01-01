<template>
  <div class="flex flex-col items-center gap-2 p-8 text-center">
    <h3 class="text-xl font-bold text-primary">{{ title }}</h3>
    <div class="text-muted-color">{{ description }}</div>
    <div class="text-sm text-muted-color italic">Not built yet.</div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  title: string;
  description: string;
}>();
</script>

<style scoped lang="scss"></style>
