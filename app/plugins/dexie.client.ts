import { defineNuxtPlugin } from '#app/nuxt';
import { DexieProvider } from '~/composables/shared/useDexie';
import { createDexie } from '~/lib/shared/db';

export default defineNuxtPlugin(async (nuxtApp) => {
  nuxtApp.vueApp.provide(DexieProvider, createDexie());
});
