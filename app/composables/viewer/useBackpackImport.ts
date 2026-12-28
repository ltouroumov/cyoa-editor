import { useViewerProjectStore } from '~/composables/viewer/useViewerProjectStore';
import { parseImportCode } from '~/lib/viewer/importCode';

export function useBackpackImport() {
  const store = useViewerProjectStore();

  const readImportCode = (code: string | undefined) =>
    parseImportCode(code, store.knownVariables);

  return { readImportCode };
}
