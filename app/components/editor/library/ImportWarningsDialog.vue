<template>
  <Dialog
    :visible="warnings.length > 0"
    modal
    header="Imported with changes"
    :style="{ width: '40rem', maxWidth: '95vw' }"
    @update:visible="emit('close')"
  >
    <p>Some parts of this project could not be carried over as they were.</p>
    <div class="max-h-[60vh] overflow-y-auto">
      <section v-for="(entries, code) in groups" :key="code" class="mb-4">
        <h3 class="font-bold">{{ code }} ({{ entries?.length }})</h3>
        <ul class="list-disc pl-5">
          <li v-for="(entry, index) in entries" :key="index">
            {{ entry.message }}
            <code v-if="entry.objectId" class="text-sm opacity-70">
              {{ entry.objectId }}
            </code>
          </li>
        </ul>
      </section>
    </div>
  </Dialog>
</template>

<script setup lang="ts">
import { groupBy } from 'ramda';

import type { ImportWarning } from '~/lib/import/warnings';

const props = defineProps<{ warnings: ImportWarning[] }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const groups = computed(() =>
  groupBy((warning: ImportWarning) => warning.code, props.warnings),
);
</script>
