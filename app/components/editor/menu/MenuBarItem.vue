<template>
  <li
    ref="root"
    class="menu-item relative"
    :class="{ active: showMenu, current: item.active }"
  >
    <button
      type="button"
      class="item-link"
      :aria-expanded="item.menu ? showMenu : undefined"
      @click="onClick()"
    >
      <span class="item-icon hidden sm:inline-block" :class="item.icon"></span>
      <span class="item-label">{{ item.label }}</span>
      <span
        v-if="item.menu"
        class="iconify solar--alt-arrow-down-line-duotone size-4 text-muted-color"
      ></span>
    </button>
    <div
      v-if="item.menu"
      class="absolute top-full right-0 z-100 pt-1 md:right-auto md:left-0"
      :class="{ visible: showMenu, invisible: !showMenu }"
    >
      <Menu :model="entries" />
    </div>
  </li>
</template>

<script setup lang="ts">
import type { MenuItem } from 'primevue/menuitem';

import type { MenuBarItemData } from '~/lib/types/editor/menu';

const props = defineProps<{ item: MenuBarItemData }>();

const root = ref();
const showMenu = ref<boolean>(false);

const onClick = () => {
  if (props.item.menu) {
    showMenu.value = !showMenu.value;
  } else {
    props.item.command?.();
  }
};

/** Choosing an entry closes the menu. */
const entries = computed((): MenuItem[] =>
  (props.item.menu ?? []).map((entry) => ({
    ...entry,
    items: undefined,
    command: () => {
      showMenu.value = false;
      entry.command?.();
    },
  })),
);

// The whole item, so that opening another menu closes this one.
onClickOutside(root, () => {
  showMenu.value = false;
});
</script>

<style scoped lang="scss">
.menu-item {
  display: flex;

  color: var(--p-menubar-item-color);
  border-radius: var(--p-menubar-item-border-radius);

  border: 1px solid var(--color-surface-700);

  transition:
    background var(--p-menubar-transition-duration),
    color var(--p-menubar-transition-duration);
}

.menu-item:hover,
.menu-item.active {
  background: var(--p-menubar-item-focus-background);
}

.item-link {
  cursor: pointer;
  display: flex;
  align-items: center;
  border-radius: var(--p-menubar-item-border-radius);
  padding: var(--p-menubar-item-padding);
  gap: var(--p-menubar-item-gap);
  user-select: none;
}

.item-icon {
  color: var(--p-menubar-item-icon-color);
}

.item-label {
  line-height: 1;
}

.menu-item.current {
  border-color: var(--p-primary-color);

  > .item-link,
  > .item-link > .item-icon {
    color: var(--p-primary-color);
  }
}

:deep(.section-active .p-menu-item-label),
:deep(.section-active .p-menu-item-icon) {
  color: var(--p-primary-color);
}
</style>
