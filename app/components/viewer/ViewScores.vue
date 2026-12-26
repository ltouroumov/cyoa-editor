<template>
  <div v-if="scores.length > 0" class="obj-scores">
    <ViewScore v-for="(score, idx) in scores" :key="idx" :score="score" />
  </div>
</template>

<script setup lang="ts">
import ViewScore from '~/components/viewer/ViewScore.vue';
import type { Score } from '~/lib/types/v1';

const { scores } = defineProps<{ scores: Score[] }>();
</script>

<style lang="scss">
.obj-scores {
  display: flex;
  flex-direction: column;

  .obj-score {
    display: flex;
    flex-direction: row;
    justify-content: var(--obj-score-align, center);
    align-items: center;
    gap: 5px;
    padding: 0 0.5rem;
  }

  .obj-score.obj-score-stacked {
    // `align-items` rejects `left`/`right`; grid's `justify-items` takes them
    display: grid;
    justify-items: var(--obj-score-align, center);
  }
}
</style>
