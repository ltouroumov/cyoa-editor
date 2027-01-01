<template>
  <div class="flex flex-col gap-6">
    <NavigationSection />
    <SpecialPagesSection />
    <BackpackSection />
  </div>
</template>

<script setup lang="ts">
import BackpackSection from '~/components/editor/screens/content/layout/BackpackSection.vue';
import NavigationSection from '~/components/editor/screens/content/layout/NavigationSection.vue';
import SpecialPagesSection from '~/components/editor/screens/content/layout/SpecialPagesSection.vue';
</script>
