<template>
  <div v-if="compact ? hasNote : true" class="row-note">
    <div class="row-note-header">
      <span class="note-label">Section Notes</span>
      <AddNoteButton v-if="!hasNote && editable" @click="createNote(noteId)" />
      <RemoveNoteButton
        v-if="hasNote && editable"
        @click="removeNote(noteId)"
      />
    </div>
    <Textarea
      v-if="hasNote && editable"
      v-model="buildNotes[noteId].text"
      class="note-text w-full"
      placeholder="Add notes here..."
      @update:model-value="markNotesModified"
    ></Textarea>
    <div v-if="hasNote && !editable" class="note-text">
      {{ buildNotes[noteId].text }}
    </div>
  </div>
</template>
<script setup lang="ts">
import { useBuildNotes } from '~/composables/viewer/useBuildNotes';
import type { ProjectRow } from '~/lib/types/v1';

const {
  buildNotes,
  hasNote: _hasNote,
  createNote,
  removeNote,
  markNotesModified,
} = useBuildNotes();

const $props = defineProps<{
  packRow: ProjectRow;
  editable: boolean;
  compact: boolean;
}>();

const noteId = computed(() => {
  return `row:${$props.packRow.id}`;
});
const hasNote = computed(() => {
  return _hasNote(noteId.value);
});
</script>

<style scoped lang="scss">
.row-note {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}
.row-note-header {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
}

.note-label {
  font-style: italic;
}

.note-text {
  min-height: 6rem;
  field-sizing: content;
}
</style>
