import { useProjectStore } from '~/composables/editor/useProjectStore';
import { searchChoices } from '~/lib/editor/search';

export function useChoiceSearch() {
  const projectStore = useProjectStore();

  const searchRaw = ref<string>('');
  const searchText = debouncedRef(searchRaw, 200);

  const results = computed(() =>
    searchChoices(projectStore.objects.values(), searchText.value),
  );

  return { search: searchRaw, results };
}
