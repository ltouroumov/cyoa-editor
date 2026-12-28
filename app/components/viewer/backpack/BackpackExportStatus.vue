<template>
  <div
    v-if="progress || failedImages > 0 || error"
    class="flex flex-col gap-2 p-3 rounded-lg shadow-lg bg-surface-900 text-surface-0"
  >
    <div v-if="progress" class="flex items-center gap-2" role="status">
      <span v-if="progress.total > 0">
        Rendering part {{ progress.part }} of {{ progress.total }}
      </span>
      <span v-else>Preparing …</span>
      <Button severity="secondary" variant="outlined" @click="$emit('cancel')">
        Cancel
      </Button>
    </div>
    <div v-if="failedImages > 0" role="alert">
      {{ failedImages }} images could not be read and were replaced by a
      placeholder
    </div>
    <div v-if="error" class="text-red-400" role="alert">
      The export failed: {{ error }}
    </div>
    <Button
      v-if="failedImages > 0 || error"
      class="self-end"
      severity="secondary"
      variant="outlined"
      @click="$emit('dismiss')"
    >
      Dismiss
    </Button>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  progress: { part: number; total: number } | null;
  failedImages: number;
  error: string | null;
}>();
defineEmits<{
  (e: 'cancel' | 'dismiss'): void;
}>();
</script>
