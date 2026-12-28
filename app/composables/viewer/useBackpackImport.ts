import { useViewerProjectStore } from '~/composables/viewer/useViewerProjectStore';
import { variableIds } from '~/lib/viewer/buttons/rules';
import { parseImportCode } from '~/lib/viewer/importCode';

export function useBackpackImport() {
  const store = useViewerProjectStore();

  const readImportCode = (code: string | undefined) =>
    parseImportCode(code, store.project ? variableIds(store.project.data) : []);

  return { readImportCode };
}
